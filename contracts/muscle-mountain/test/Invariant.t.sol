/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";
import {SmallField} from "./SmallField.sol";
import {MockERC721} from "./mocks/MockERC721.sol";
import {MockVRFCoordinator} from "./mocks/MockVRFCoordinator.sol";
import {MockPrison} from "./mocks/MockPrison.sol";
import {MockDelegateRegistry} from "./mocks/MockDelegateRegistry.sol";

/**
 * @title Muscle Mountain Handler
 * @notice Drives the tournament through random sequences of entries, withdrawals, season steps, claims,
 *   owner aborts, stray transfers and prison closure, and records anything that should never succeed.
 * @dev The handler owns the tournament. Every action checks its own preconditions so no call reverts
 *   unexpectedly; calls that must fail are attempted with try/catch and recorded if they succeed.
 */
contract MountainHandler is Test {
    MuscleMountain public immutable mountain;
    MockERC721 public immutable warriors;
    MockVRFCoordinator public immutable vrf;
    MockPrison public immutable prison;

    /**
     * @notice Number of player wallets that enter Warriors.
     */
    uint256 internal constant PLAYERS = 6;
    /**
     * @notice A wallet that never enters anything and tries to take other people's Warriors.
     */
    address public constant STRANGER = address(0x5157);

    uint256 internal _nextToken = 1;
    uint256[] internal _strays;
    /**
     * @notice Holder each Warrior was entered for in each season, as seen by the handler.
     */
    mapping(uint256 seasonId => mapping(uint256 tokenId => address)) public enteredBy;
    /**
     * @notice Strays sent in and not yet rescued.
     */
    uint256 public strayCount;
    /**
     * @notice Something that must always fail succeeded, or something that must succeed failed.
     */
    string public violation;

    constructor(MuscleMountain mountain_, MockERC721 warriors_, MockVRFCoordinator vrf_, MockPrison prison_) {
        mountain = mountain_;
        warriors = warriors_;
        vrf = vrf_;
        prison = prison_;
    }

    /**
     * @notice Accept ownership offered by the test, then schedule the first season.
     */
    function begin() external {
        mountain.acceptOwnership();
        _create(2);
    }

    /**
     * @notice A player enters a fresh Warrior while sign-up is running.
     */
    function enter(uint256 playerSeed) external {
        if (!_signupRunning()) return;
        address player = _player(playerSeed);
        uint256 tokenId = _nextToken++;
        warriors.mint(player, tokenId);
        vm.prank(player);
        warriors.safeTransferFrom(player, address(mountain), tokenId);
        enteredBy[mountain.currentSeason()][tokenId] = player;
    }

    /**
     * @notice A delegate enters a player's Warrior. A stranger cannot, nor can the delegate take it out.
     */
    function enterFor(uint256 playerSeed, bool collectionApproval) external {
        if (!_signupRunning()) return;
        address player = _player(playerSeed);
        uint256 tokenId = _nextToken++;
        uint256 seasonId = mountain.currentSeason();
        address delegate = address(0xDE1E);
        warriors.mint(player, tokenId);
        // Without the holder's approval, a delegation alone moves nothing.
        if (!warriors.isApprovedForAll(player, address(mountain))) {
            vm.prank(delegate);
            try mountain.enterFor(seasonId, player, tokenId) {
                violation = "a delegate entered a Warrior without the holder's approval";
            } catch {}
        }
        vm.prank(player);
        if (collectionApproval) warriors.setApprovalForAll(address(mountain), true);
        else warriors.approve(address(mountain), tokenId);
        vm.prank(STRANGER);
        try mountain.enterFor(seasonId, player, tokenId) {
            violation = "a stranger entered a Warrior";
        } catch {}
        vm.prank(delegate);
        mountain.enterFor(seasonId, player, tokenId);
        enteredBy[seasonId][tokenId] = player;
        vm.prank(delegate);
        try mountain.withdraw(tokenId, delegate) {
            violation = "a delegate pulled out a Warrior";
        } catch {}
    }

    /**
     * @notice A stranger tries to pull out someone's Warrior, then its owner pulls it out if entries are not final yet.
     */
    function withdraw(uint256 indexSeed) external {
        uint256 seasonId = mountain.currentSeason();
        uint256 count = mountain.entrantCount(seasonId);
        if (count == 0) return;
        MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, indexSeed % count);
        vm.prank(STRANGER);
        try mountain.withdraw(entrant.tokenId, STRANGER) {
            violation = "a stranger pulled out a Warrior";
        } catch {}
        MuscleMountain.Season memory season = mountain.getSeason(seasonId);
        if (season.status != MuscleMountain.SeasonStatus.Signup || season.signupEnd != 0) {
            vm.prank(entrant.owner);
            try mountain.withdraw(entrant.tokenId, entrant.owner) {
                violation = "a Warrior was pulled out after entries were final";
            } catch {}
            return;
        }
        vm.prank(entrant.owner);
        mountain.withdraw(entrant.tokenId, entrant.owner);
    }

    /**
     * @notice Make whichever permissionless move is due, as the keeper would, in random batch sizes.
     */
    function advance(uint256 word, uint256 batchSeed) external {
        uint256 seasonId = mountain.currentSeason();
        MuscleMountain.Season memory season = mountain.getSeason(seasonId);
        uint256 batch = bound(batchSeed, 1, 8);
        // Now and then let a move become a day overdue, so strangers may step in.
        uint256 late = word % 4 == 0 ? mountain.MOVE_GRACE() : 0;
        if (season.status == MuscleMountain.SeasonStatus.Signup) {
            if (season.signupEnd == 0) return;
            if (block.timestamp < season.signupEnd + late) vm.warp(season.signupEnd + late);
            _move(abi.encodeCall(MuscleMountain.closeSignup, ()), season.signupEnd);
        } else if (season.status == MuscleMountain.SeasonStatus.Seeding) {
            if (!season.randomnessReady) {
                vrf.fulfill(address(mountain), season.requestId, word);
                return;
            }
            vm.warp(block.timestamp + late);
            _move(abi.encodeCall(MuscleMountain.seedBracket, (batch)), season.readyAt);
        } else if (season.status == MuscleMountain.SeasonStatus.Running) {
            if (season.requestId == 0) {
                if (block.timestamp < season.nextRoundAt + late) vm.warp(season.nextRoundAt + late);
                _move(abi.encodeCall(MuscleMountain.startRound, ()), season.nextRoundAt);
            } else if (!season.randomnessReady) {
                vrf.fulfill(address(mountain), season.requestId, word);
            } else {
                vm.warp(block.timestamp + late);
                _move(abi.encodeCall(MuscleMountain.resolveMatches, (batch)), season.readyAt);
            }
        }
    }

    /**
     * @dev A stranger tries the move first: it must fail until the move is a day overdue and succeed after.
     *   If the stranger could not make it, the owner does.
     */
    function _move(bytes memory call, uint256 dueAt) private {
        bool overdue = block.timestamp >= dueAt + mountain.MOVE_GRACE();
        vm.prank(STRANGER);
        (bool ok,) = address(mountain).call(call);
        if (ok && !overdue) violation = "a stranger made a move before it was a day overdue";
        if (!ok && overdue) violation = "a stranger could not make a move a day overdue";
        if (ok) return;
        (ok,) = address(mountain).call(call);
        if (!ok) violation = "the owner could not make a due move";
    }

    /**
     * @notice A stranger tries to claim someone's Warrior; its owner claims it exactly when it is claimable.
     */
    function claim(uint256 seasonSeed, uint256 indexSeed) external {
        uint256 seasonId = bound(seasonSeed, 1, mountain.currentSeason());
        uint256 count = mountain.entrantCount(seasonId);
        if (count == 0) return;
        MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, indexSeed % count);
        vm.prank(STRANGER);
        try mountain.claim(seasonId, entrant.tokenId, STRANGER) {
            violation = "a stranger claimed a Warrior";
        } catch {}
        MuscleMountain.SeasonStatus status = mountain.getSeason(seasonId).status;
        bool claimable = entrant.status == MuscleMountain.EntrantStatus.Eliminated
            || (entrant.status == MuscleMountain.EntrantStatus.Champion
                && status == MuscleMountain.SeasonStatus.Finished)
            || (entrant.status == MuscleMountain.EntrantStatus.Entered
                && status == MuscleMountain.SeasonStatus.Aborted);
        vm.prank(entrant.owner);
        try mountain.claim(seasonId, entrant.tokenId, entrant.owner) {
            if (!claimable) violation = "a Warrior was claimed that should not be";
        } catch {
            if (claimable) violation = "a claimable Warrior could not be claimed";
        }
    }

    /**
     * @notice The owner sometimes aborts and reschedules, and always fails to take an entered Warrior.
     */
    function ownerActs(uint256 indexSeed, uint256 minSeed) external {
        uint256 seasonId = mountain.currentSeason();
        uint256 count = mountain.entrantCount(seasonId);
        if (count != 0) {
            MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, indexSeed % count);
            if (warriors.ownerOf(entrant.tokenId) == address(mountain)) {
                try mountain.rescueStray(entrant.tokenId, address(this)) {
                    violation = "the owner took an entered Warrior";
                } catch {}
            }
        }
        MuscleMountain.Season memory season = mountain.getSeason(seasonId);
        if (season.status == MuscleMountain.SeasonStatus.Finished) return;
        if (season.status == MuscleMountain.SeasonStatus.Aborted) {
            _create(minSeed);
            return;
        }
        bool abortable = season.status == MuscleMountain.SeasonStatus.Signup
            || (season.status == MuscleMountain.SeasonStatus.Running && season.requestId == 0);
        // Abort rarely, so most runs reach the final.
        if (abortable && indexSeed % 8 == 0) mountain.abortSeason();
    }

    /**
     * @notice Someone sends a Warrior with a plain transfer; the owner rescues a stray now and then.
     */
    function stray(bool rescue) external {
        if (rescue && _strays.length != 0) {
            uint256 tokenId = _strays[_strays.length - 1];
            _strays.pop();
            strayCount--;
            mountain.rescueStray(tokenId, STRANGER);
            return;
        }
        uint256 tokenId = _nextToken++;
        warriors.mint(STRANGER, tokenId);
        vm.prank(STRANGER);
        warriors.transferFrom(STRANGER, address(mountain), tokenId);
        _strays.push(tokenId);
        strayCount++;
    }

    /**
     * @notice The prison auction shuts, so later prisoners are freed instead.
     */
    function closePrison(uint256 seed) external {
        if (seed % 16 == 0) prison.close();
    }

    function _create(uint256 minSeed) private {
        // Higher than the event's odds, so small fields often reach every fate.
        uint16[5] memory death = [uint16(2500), 2500, 2500, 2500, 2500];
        uint16[5] memory jail = [uint16(3500), 3500, 3500, 3500, 3500];
        SmallField.create(
            mountain,
            MuscleMountain.SeasonConfig({
                signupStart: uint64(block.timestamp),
                roundInterval: 1 days,
                // forge-lint: disable-next-line(unsafe-typecast)
                minEntrants: uint16(bound(minSeed, 2, 6)),
                deathBps: death,
                prisonBps: jail
            })
        );
    }

    function _signupRunning() private view returns (bool) {
        MuscleMountain.Season memory season = mountain.getSeason(mountain.currentSeason());
        return season.status == MuscleMountain.SeasonStatus.Signup
            && (season.signupEnd == 0 || block.timestamp < season.signupEnd);
    }

    function _player(uint256 seed) private pure returns (address) {
        return address(uint160(0x10000 + seed % PLAYERS));
    }
}

/**
 * @title Muscle Mountain Invariants
 * @notice Rules that hold after every step of any sequence the handler can produce.
 */
contract InvariantTest is Test {
    address internal constant BURN = 0x000000000000000000000000000000000000dEaD;

    MuscleMountain internal mountain;
    MockERC721 internal warriors;
    MockPrison internal prison;
    MountainHandler internal handler;

    /**
     * @notice Deploy the tournament and hand ownership to the handler, which drives every call.
     */
    function setUp() external {
        vm.warp(1_700_000_000);
        warriors = new MockERC721();
        MockVRFCoordinator vrf = new MockVRFCoordinator();
        prison = new MockPrison();
        mountain = new MuscleMountain(
            address(this),
            address(warriors),
            address(prison),
            MuscleMountain.VRFConfig(address(vrf), 1, bytes32(uint256(1)), 200_000, 3, true)
        );
        vm.etch(address(mountain.DELEGATE_V2()), address(new MockDelegateRegistry()).code);
        handler = new MountainHandler(mountain, warriors, vrf, prison);
        mountain.transferOwnership(address(handler));
        handler.begin();
        targetContract(address(handler));
        bytes4[] memory actions = new bytes4[](8);
        actions[0] = MountainHandler.enter.selector;
        actions[1] = MountainHandler.withdraw.selector;
        actions[2] = MountainHandler.advance.selector;
        actions[3] = MountainHandler.claim.selector;
        actions[4] = MountainHandler.ownerActs.selector;
        actions[5] = MountainHandler.stray.selector;
        actions[6] = MountainHandler.closePrison.selector;
        actions[7] = MountainHandler.enterFor.selector;
        targetSelector(StdInvariant.FuzzSelector({addr: address(handler), selectors: actions}));
    }

    /**
     * @notice Nothing that must fail ever succeeded, and nothing that must succeed ever failed.
     */
    function invariant_NoForbiddenMoveSucceeded() external view {
        assertEq(handler.violation(), "");
    }

    /**
     * @notice The contract holds exactly the Warriors still owed to someone, plus unrescued strays, and every
     *   Warrior's owner and custody match its fate.
     */
    function invariant_EveryWarriorIsAccountedFor() external view {
        uint256 owed = 0;
        for (uint256 seasonId = 1; seasonId <= mountain.currentSeason(); seasonId++) {
            uint256 count = mountain.entrantCount(seasonId);
            for (uint256 i = 0; i < count; i++) {
                MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, i);
                MuscleMountain.EntrantStatus status = entrant.status;
                address holder = warriors.ownerOf(entrant.tokenId);
                if (
                    status == MuscleMountain.EntrantStatus.Entered
                        || status == MuscleMountain.EntrantStatus.Eliminated
                        || status == MuscleMountain.EntrantStatus.Champion
                ) {
                    owed++;
                    assertEq(holder, address(mountain));
                    assertEq(mountain.custodySeason(entrant.tokenId), seasonId);
                } else if (status == MuscleMountain.EntrantStatus.Fallen) {
                    assertEq(holder, BURN);
                } else if (status == MuscleMountain.EntrantStatus.Imprisoned) {
                    assertEq(holder, address(prison));
                } else {
                    assertTrue(holder != address(mountain));
                }
            }
        }
        assertEq(warriors.balanceOf(address(mountain)), owed + handler.strayCount());
    }

    /**
     * @notice The wallet recorded for a Warrior is always the one that entered it.
     */
    function invariant_EntrantOwnersNeverChange() external view {
        for (uint256 seasonId = 1; seasonId <= mountain.currentSeason(); seasonId++) {
            uint256 count = mountain.entrantCount(seasonId);
            for (uint256 i = 0; i < count; i++) {
                MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, i);
                assertEq(entrant.owner, handler.enteredBy(seasonId, entrant.tokenId));
            }
        }
    }

    /**
     * @notice Fallen and imprisoned counters match entrant fates, and a champion exists exactly when the
     *   season has finished.
     */
    function invariant_TalliesMatchFates() external view {
        for (uint256 seasonId = 1; seasonId <= mountain.currentSeason(); seasonId++) {
            MuscleMountain.Season memory season = mountain.getSeason(seasonId);
            uint256 count = mountain.entrantCount(seasonId);
            uint256 fallen = 0;
            uint256 jailed = 0;
            uint256 champions = 0;
            for (uint256 i = 0; i < count; i++) {
                MuscleMountain.Entrant memory entrant = mountain.entrantAt(seasonId, i);
                if (entrant.status == MuscleMountain.EntrantStatus.Fallen) fallen++;
                if (entrant.status == MuscleMountain.EntrantStatus.Imprisoned) jailed++;
                if (entrant.status == MuscleMountain.EntrantStatus.Champion) champions++;
            }
            assertEq(season.fallen, fallen);
            assertEq(season.imprisoned, jailed);
            (bool crowned,,) = mountain.championOf(seasonId);
            bool finished = season.status == MuscleMountain.SeasonStatus.Finished;
            assertEq(crowned, finished);
            // A claimed champion is Returned, so at most one is still marked Champion.
            assertLe(champions, 1);
        }
    }

    /**
     * @notice Only the latest season can be live, every earlier one ended in an abort, and nothing is
     *   scheduled after a finished season.
     */
    function invariant_OneTimeEvent() external view {
        uint256 current = mountain.currentSeason();
        for (uint256 seasonId = 1; seasonId < current; seasonId++) {
            assertEq(
                uint256(mountain.getSeason(seasonId).status), uint256(MuscleMountain.SeasonStatus.Aborted)
            );
        }
    }

    /**
     * @notice During sign-up the countdown runs exactly when the field is at or above the minimum.
     */
    function invariant_CountdownMatchesField() external view {
        uint256 seasonId = mountain.currentSeason();
        MuscleMountain.Season memory season = mountain.getSeason(seasonId);
        if (season.status != MuscleMountain.SeasonStatus.Signup) return;
        assertEq(season.signupEnd != 0, mountain.entrantCount(seasonId) >= season.config.minEntrants);
    }
}
