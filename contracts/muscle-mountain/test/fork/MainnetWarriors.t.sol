/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC721Metadata} from "@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol";
import {MuscleMountain} from "../../src/MuscleMountain.sol";
import {MockPrison} from "../mocks/MockPrison.sol";
import {MockVRFCoordinator} from "../mocks/MockVRFCoordinator.sol";

/**
 * @title Mainnet Warriors Integration Test
 * @notice Validate real Warriors entry, withdrawal, burning, claiming, and stray rescue in a pinned fork.
 */
contract MainnetWarriorsTest is Test {
    address internal constant WARRIORS = 0x9690b63Eb85467BE5267A3603f770589Ab12Dc95;
    address internal constant BURN = 0x000000000000000000000000000000000000dEaD;
    uint256 internal constant FORK_BLOCK = 26_327_000;
    uint256 internal constant FIELD = 4;

    IERC721 internal warriors = IERC721(WARRIORS);
    MuscleMountain internal mountain;
    MockVRFCoordinator internal vrf;
    uint256[] internal tokens;
    address[] internal holders;

    /**
     * @notice Run a whole season with real Warriors where every loser falls, then return the champion.
     * @dev Forks block 26,327,000 using MAINNET_RPC_URL. Holders are impersonated only in local fork state;
     *   the oracle is a mock and nothing is broadcast. A 100% death chance forces burns to the real
     *   collection's burn-address path.
     */
    function testFork_RealWarriorsCanEnterFallAndBeReturned() external {
        _setUp();
        uint256 burnedBefore = warriors.balanceOf(BURN);
        uint256 seasonId = mountain.createSeason(_rules(10_000));
        for (uint256 i = 0; i < FIELD; i++) {
            vm.prank(holders[i]);
            warriors.safeTransferFrom(holders[i], address(mountain), tokens[i]);
            assertEq(mountain.entrantOf(seasonId, tokens[i]).owner, holders[i]);
        }
        assertEq(warriors.balanceOf(address(mountain)), FIELD);

        vm.warp(mountain.getSeason(seasonId).config.signupEnd);
        mountain.closeSignup();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 0xF02C);
        mountain.seedBracket(type(uint256).max);
        while (mountain.getSeason(seasonId).status == MuscleMountain.SeasonStatus.Running) {
            vm.warp(mountain.getSeason(seasonId).nextRoundAt);
            mountain.startRound();
            vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, block.timestamp);
            mountain.resolveMatches(type(uint256).max);
        }

        assertEq(warriors.balanceOf(BURN), burnedBefore + FIELD - 1);
        (bool crowned, uint256 champion, address owner) = mountain.championOf(seasonId);
        assertTrue(crowned);
        for (uint256 i = 0; i < FIELD; i++) {
            if (tokens[i] == champion) continue;
            assertEq(warriors.ownerOf(tokens[i]), BURN);
        }
        vm.prank(owner);
        mountain.claim(seasonId, champion, owner);
        assertEq(warriors.ownerOf(champion), owner);
        assertEq(warriors.balanceOf(address(mountain)), 0);
    }

    /**
     * @notice Withdraw a real Warrior during sign-up, and rescue one sent by plain transfer.
     * @dev Same fork and impersonation rules as the season test.
     */
    function testFork_RealWarriorsCanWithdrawAndBeRescued() external {
        _setUp();
        uint256 seasonId = mountain.createSeason(_rules(2500));
        vm.prank(holders[0]);
        warriors.safeTransferFrom(holders[0], address(mountain), tokens[0]);
        vm.prank(holders[0]);
        mountain.withdraw(tokens[0], holders[0]);
        assertEq(warriors.ownerOf(tokens[0]), holders[0]);
        assertEq(mountain.entrantCount(seasonId), 0);

        vm.prank(holders[1]);
        warriors.transferFrom(holders[1], address(mountain), tokens[1]);
        assertEq(mountain.entrantCount(seasonId), 0);
        mountain.rescueStray(tokens[1], holders[1]);
        assertEq(warriors.ownerOf(tokens[1]), holders[1]);
    }

    /**
     * @dev Fork mainnet, check the collection's identity, deploy against a mock oracle, and pick Warriors
     *   held by FIELD distinct wallets.
     */
    function _setUp() private {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        assertEq(block.chainid, 1);
        assertGt(WARRIORS.code.length, 0);
        assertTrue(warriors.supportsInterface(0x80ac58cd));
        assertEq(IERC721Metadata(WARRIORS).name(), "ForgottenRunesWarriorsGuild");
        vrf = new MockVRFCoordinator();
        mountain = new MuscleMountain(
            address(this),
            WARRIORS,
            address(new MockPrison()),
            MuscleMountain.VRFConfig(address(vrf), 1, bytes32(uint256(1)), 200_000, 3, true)
        );
        for (uint256 id = 1; tokens.length < FIELD && id < 500; id++) {
            address holder;
            try warriors.ownerOf(id) returns (address current) {
                holder = current;
            } catch {
                continue;
            }
            if (holder.code.length != 0 || holder == BURN || _isHolder(holder)) continue;
            tokens.push(id);
            holders.push(holder);
        }
        assertEq(tokens.length, FIELD);
    }

    /**
     * @dev Season rules open now for one day, with the given death chance in every round.
     */
    function _rules(uint16 bps) private view returns (MuscleMountain.SeasonConfig memory) {
        return MuscleMountain.SeasonConfig({
            signupStart: uint64(block.timestamp),
            signupEnd: uint64(block.timestamp + 1 days),
            roundInterval: 1 days,
            minEntrants: 2,
            deathBps: [bps, bps, bps, bps, bps],
            prisonBps: [uint16(0), 0, 0, 0, 0]
        });
    }

    /**
     * @dev Whether a wallet already holds one of the chosen Warriors.
     */
    function _isHolder(address wallet) private view returns (bool) {
        for (uint256 i = 0; i < holders.length; i++) {
            if (holders[i] == wallet) return true;
        }
        return false;
    }
}
