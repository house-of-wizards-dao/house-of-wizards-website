/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";
import {Jailbreaker} from "../mocks/Jailbreaker.sol";
import {VRFConsumerBaseV2} from "@chainlink/contracts/src/v0.8/vrf/VRFConsumerBaseV2.sol";

/**
 * @title Round Resolution Tests
 * @notice Bulloak scenarios for starting rounds, rolling deaths, and crowning the champion.
 */
contract RoundsTest is MountainTestBase {
    /**
     * @notice The 31 byes cannot start the clock before the single fight is settled.
     */
    function test_WhenASingleQualifierSettlesInBatches() external {
        _startSeason(33, _flatOdds(0), 1);
        mountain.startRound();
        _fulfill(2);
        mountain.resolveMatches(31);
        assertEq(_season().round, 1);
        vm.warp(block.timestamp + 3 minutes);
        uint256 due = vm.getBlockTimestamp() + 15 minutes;
        vm.expectEmit(true, true, false, true);
        emit MuscleMountain.RoundCompleted(1, 1, due);
        mountain.resolveMatches(1);
        assertEq(_season().round, 2);
        assertEq(_season().nextRoundAt, due);
        vm.warp(due - 1);
        vm.expectRevert(MuscleMountain.TooEarly.selector);
        mountain.startRound();
        vm.warp(due);
        mountain.startRound();
        _fulfill(3);
        mountain.resolveMatches(16);
        assertEq(_season().round, 3);
        assertEq(_season().nextRoundAt, due + 2 days);
    }

    /**
     * @notice All 16 play-ins share one break before the first full round.
     */
    function test_WhenSeveralQualifiersSettle() external {
        _startSeason(48, _flatOdds(0), 1);
        _playRound(2);
        assertEq(_season().nextRoundAt, block.timestamp + 15 minutes);
        _playRound(3);
        assertEq(_season().nextRoundAt, block.timestamp + 2 days);
    }

    /**
     * @notice A power-of-two field has no preliminary round.
     */
    function test_WhenTheOpeningFieldHasNoByes() external {
        _startSeason(32, _flatOdds(0), 1);
        _playRound(2);
        assertEq(_season().nextRoundAt, block.timestamp + 2 days);
    }

    /**
     * @notice With one-day rounds, the finalists rest for two days and nobody else does.
     */
    function test_WhenTheSemifinalsSettle() external {
        MuscleMountain.SeasonConfig memory rules = _rules(48, _flatOdds(0));
        rules.roundInterval = 1 days;
        SmallField.create(mountain, rules);
        _enterMany(48);
        _close();
        _seed(1);
        assertEq(_season().totalRounds, 6);
        _playRound(2);
        assertEq(_season().nextRoundAt, vm.getBlockTimestamp() + 15 minutes);
        for (uint256 round = 2; round <= 4; round++) {
            _playRound(round + 1);
            assertEq(_season().nextRoundAt, vm.getBlockTimestamp() + 1 days);
        }
        _playRound(6);
        assertEq(_season().round, _season().totalRounds);
        uint256 due = vm.getBlockTimestamp() + 2 days;
        assertEq(_season().nextRoundAt, due);
        vm.warp(due - 1);
        vm.expectRevert(MuscleMountain.TooEarly.selector);
        mountain.startRound();
        _playRound(7);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when a round starts before it is due.
     */
    function test_RevertWhen_ARoundStartsBeforeItIsDue() external {
        _startSeason(4, _risingOdds(), 1);
        _playRound(2);
        vm.warp(_season().nextRoundAt - 1);
        vm.expectRevert(MuscleMountain.TooEarly.selector);
        mountain.startRound();

        vm.warp(_season().nextRoundAt);
        mountain.startRound();
        vm.expectRevert(MuscleMountain.RandomnessPending.selector);
        mountain.startRound();
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when matches resolve before randomness arrives.
     */
    function test_RevertWhen_MatchesResolveBeforeRandomnessArrives() external {
        _startSeason(4, _risingOdds(), 1);
        vm.expectRevert(MuscleMountain.RandomnessNotReady.selector);
        mountain.resolveMatches(1);
        mountain.startRound();
        vm.expectRevert(MuscleMountain.RandomnessNotReady.selector);
        mountain.resolveMatches(1);
    }

    /**
     * @notice Verify: burn every loser.
     * @dev Scenario: when every loser rolls under the death chance.
     */
    function test_WhenEveryLoserRollsUnderTheDeathChance() external {
        _startSeason(8, _flatOdds(10_000), 3);
        _playToEnd(4);
        assertEq(warriors.balanceOf(BURN), 7);
        assertEq(warriors.balanceOf(address(mountain)), 1);
        assertEq(_season().fallen, 7);
        uint256 champions = 0;
        for (uint256 i = 0; i < 8; i++) {
            MuscleMountain.EntrantStatus status = _statusOf(i);
            if (status == MuscleMountain.EntrantStatus.Champion) {
                champions++;
                assertEq(mountain.custodySeason(i), 1);
            } else {
                assertEq(uint256(status), uint256(MuscleMountain.EntrantStatus.Fallen));
                assertEq(warriors.ownerOf(i), BURN);
                assertEq(mountain.custodySeason(i), 0);
            }
        }
        assertEq(champions, 1);
    }

    /**
     * @notice Verify: make every loser claimable.
     * @dev Scenario: when the death chance is zero.
     */
    function test_WhenTheDeathChanceIsZero() external {
        _startSeason(8, _flatOdds(0), 5);
        _playToEnd(6);
        assertEq(warriors.balanceOf(BURN), 0);
        assertEq(warriors.balanceOf(address(mountain)), 8);
        uint256 eliminated = 0;
        for (uint256 i = 0; i < 8; i++) {
            if (_statusOf(i) == MuscleMountain.EntrantStatus.Eliminated) eliminated++;
        }
        assertEq(eliminated, 7);
    }

    /**
     * @notice Verify: send every loser to the prison.
     * @dev Scenario: when every loser rolls into prison.
     */
    function test_WhenEveryLoserRollsIntoPrison() external {
        _create(2, _flatOdds(0), _flatOdds(10_000));
        _enterMany(8);
        _close();
        _seed(5);
        _playToEnd(6);
        assertEq(warriors.balanceOf(address(prison)), 7);
        assertEq(prison.received(), 7);
        assertEq(warriors.balanceOf(BURN), 0);
        assertEq(_season().imprisoned, 7);
        for (uint256 i = 0; i < 8; i++) {
            if (_statusOf(i) == MuscleMountain.EntrantStatus.Champion) continue;
            assertEq(uint256(_statusOf(i)), uint256(MuscleMountain.EntrantStatus.Imprisoned));
            assertEq(warriors.ownerOf(i), address(prison));
            assertEq(mountain.custodySeason(i), 0);
            vm.prank(_player(i));
            vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotClaimable.selector, i));
            mountain.claim(1, i, _player(i));
        }
    }

    /**
     * @notice Verify: free that Warrior instead.
     * @dev Scenario: when the prison has closed.
     */
    function test_WhenThePrisonHasClosed() external {
        _create(2, _flatOdds(0), _flatOdds(10_000));
        _enterMany(8);
        _close();
        _seed(5);
        prison.close();
        _playToEnd(6);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));
        assertEq(warriors.balanceOf(address(prison)), 0);
        assertEq(warriors.balanceOf(address(mountain)), 8);
        assertEq(_season().imprisoned, 0);
        for (uint256 i = 0; i < 8; i++) {
            if (_statusOf(i) == MuscleMountain.EntrantStatus.Champion) continue;
            assertEq(uint256(_statusOf(i)), uint256(MuscleMountain.EntrantStatus.Eliminated));
            assertEq(mountain.custodySeason(i), 1);
            vm.prank(_player(i));
            mountain.claim(1, i, _player(i));
            assertEq(warriors.ownerOf(i), _player(i));
        }
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when a round is settled from inside a call to the open prison. Its reentrancy guard
     *   refuses every Warrior then, which must not free the ones the dice imprisoned.
     */
    function test_RevertWhen_ARoundIsSettledFromInsideACallToTheOpenPrison() external {
        _create(2, _flatOdds(0), _flatOdds(10_000));
        _enterMany(8);
        _close();
        _seed(5);
        mountain.startRound();
        _fulfill(9);
        Jailbreaker jailbreaker = new Jailbreaker(address(prison), mountain);

        // Neither the keeper nor, once the move is a day overdue, a stranger can do it.
        mountain.setKeeper(address(jailbreaker));
        vm.expectRevert(bytes("transfer failed"));
        jailbreaker.attack();
        mountain.setKeeper(address(0));
        vm.warp(block.timestamp + mountain.MOVE_GRACE());
        vm.expectRevert(bytes("transfer failed"));
        jailbreaker.attack();
        assertEq(_season().cursor, 0);

        // The round still settles normally, and every loser goes to prison.
        mountain.resolveMatches(type(uint256).max);
        assertEq(_season().imprisoned, 4);
        assertEq(prison.received(), 4);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the caller leaves too little gas for the prison handoff. Starving the transfer
     *   would otherwise look like a refusal and free a Warrior the dice imprisoned.
     */
    function test_RevertWhen_TheCallerLeavesTooLittleGasForThePrisonHandoff() external {
        _create(2, _flatOdds(0), _flatOdds(10_000));
        _enterMany(2);
        _close();
        _seed(5);
        mountain.startRound();
        _fulfill(9);
        (bool ok, bytes memory reason) =
            address(mountain).call{gas: 400_000}(abi.encodeCall(MuscleMountain.resolveMatches, (1)));
        assertFalse(ok);
        assertEq(reason, abi.encodeWithSelector(MuscleMountain.InsufficientGas.selector));
        assertEq(_season().imprisoned, 0);
        mountain.resolveMatches(1);
        assertEq(_season().imprisoned, 1);
        assertEq(prison.received(), 1);
    }

    /**
     * @notice Verify: account for every fate.
     * @dev Scenario: when losers roll across every fate.
     */
    function test_WhenLosersRollAcrossEveryFate() external {
        _create(2, _flatOdds(3000), _flatOdds(3000));
        _enterMany(64);
        _close();
        _seed(21);
        _playRound(22);
        uint256[4] memory counts;
        for (uint256 i = 0; i < 64; i++) {
            MuscleMountain.EntrantStatus status = _statusOf(i);
            if (status == MuscleMountain.EntrantStatus.Fallen) counts[0]++;
            else if (status == MuscleMountain.EntrantStatus.Imprisoned) counts[1]++;
            else if (status == MuscleMountain.EntrantStatus.Eliminated) counts[2]++;
            else counts[3]++;
        }
        assertGt(counts[0], 0);
        assertGt(counts[1], 0);
        assertGt(counts[2], 0);
        assertEq(counts[0] + counts[1] + counts[2], 32);
        assertEq(counts[3], 32);
        assertEq(_season().fallen, counts[0]);
        assertEq(_season().imprisoned, counts[1]);
        assertEq(warriors.balanceOf(BURN), counts[0]);
        assertEq(warriors.balanceOf(address(prison)), counts[1]);
        assertEq(warriors.balanceOf(address(mountain)), counts[2] + counts[3]);
    }

    /**
     * @notice Verify: match a single-batch result.
     * @dev Scenario: when a round resolves in batches.
     */
    function test_WhenARoundResolvesInBatches() external {
        _startSeason(29, _risingOdds(), 7);
        mountain.startRound();
        _fulfill(8);
        uint256 snapshot = vm.snapshotState();

        mountain.resolveMatches(type(uint256).max);
        uint256[] memory single = _statuses(29);
        MuscleMountain.Season memory singleSeason = _season();

        vm.revertToState(snapshot);
        while (_season().round == 1) {
            mountain.resolveMatches(3);
        }
        uint256[] memory batched = _statuses(29);
        assertEq(batched, single);
        assertEq(_season().fallen, singleSeason.fallen);
        assertEq(_season().nextRoundAt, singleSeason.nextRoundAt);
    }

    /**
     * @notice Verify: crown a living champion.
     * @dev Scenario: when the final resolves.
     */
    function test_WhenTheFinalResolves() external {
        _startSeason(2, _flatOdds(10_000), 9);
        assertEq(_season().totalRounds, 1);
        _playRound(10);
        MuscleMountain.Season memory season = _season();
        assertEq(uint256(season.status), uint256(MuscleMountain.SeasonStatus.Finished));
        (bool crowned, uint256 tokenId, address owner) = mountain.championOf(1);
        assertTrue(crowned);
        assertEq(owner, _player(tokenId));
        assertEq(warriors.ownerOf(tokenId), address(mountain));
        assertEq(uint256(_statusOf(tokenId)), uint256(MuscleMountain.EntrantStatus.Champion));
        assertEq(warriors.ownerOf(1 - tokenId), BURN);

        vm.expectRevert(MuscleMountain.WrongStatus.selector);
        mountain.startRound();
    }

    /**
     * @notice Verify: ignore it.
     * @dev Scenario: when a stale or duplicate callback arrives.
     */
    function test_WhenAStaleOrDuplicateCallbackArrives() external {
        _startSeason(4, _risingOdds(), 1);
        mountain.startRound();
        uint256 requestId = _season().requestId;

        vrf.fulfill(address(mountain), requestId - 1, 111);
        assertFalse(_season().randomnessReady);
        vrf.fulfillWords(address(mountain), requestId, new uint256[](0));
        assertFalse(_season().randomnessReady);

        vrf.fulfill(address(mountain), requestId, 222);
        vrf.fulfill(address(mountain), requestId, 333);
        assertEq(_season().randomWord, 222);
        assertEq(mountain.roundWord(1, 1), 222);

        uint256[] memory words = new uint256[](1);
        vm.expectRevert(
            abi.encodeWithSelector(VRFConsumerBaseV2.OnlyCoordinatorCanFulfill.selector, address(this), vrf)
        );
        mountain.rawFulfillRandomWords(requestId, words);
    }

    /**
     * @dev Entrant statuses for Warriors 0 to count - 1 in the current season.
     */
    function _statuses(uint256 count) private view returns (uint256[] memory statuses) {
        statuses = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            statuses[i] = uint256(_statusOf(i));
        }
    }
}
