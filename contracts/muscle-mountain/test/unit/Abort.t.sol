/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Abort Tests
 * @notice Bulloak scenarios for stalled seasons and the owner's emergency stop.
 */
contract AbortTest is MountainTestBase {
    /**
     * @notice Verify: abort and let survivors claim.
     * @dev Scenario: when randomness stalls for seven days.
     */
    function test_WhenRandomnessStallsForSevenDays() external {
        _startSeason(4, _flatOdds(0), 1);
        mountain.startRound();
        vm.warp(block.timestamp + 7 days);
        vm.prank(_player(42));
        mountain.abortStalledSeason();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Aborted));
        _claimAll(4);
    }

    /**
     * @notice Verify: not allow a stall abort.
     * @dev Scenario: when the season is progressing normally.
     */
    function test_WhenTheSeasonIsProgressingNormally() external {
        _create(2, _risingOdds());
        _enterMany(4);
        vm.warp(uint256(_season().signupEnd) + 7 days - 1);
        _expectNoStallAbort();

        mountain.closeSignup();
        vm.warp(block.timestamp + 7 days - 1);
        _expectNoStallAbort();

        _fulfill(1);
        vm.warp(block.timestamp + 30 days);
        _expectNoStallAbort();

        mountain.seedBracket(type(uint256).max);
        _playRound(2);
        vm.warp(uint256(_season().nextRoundAt) + 7 days - 1);
        _expectNoStallAbort();
        vm.warp(uint256(_season().nextRoundAt) + 7 days);
        mountain.abortStalledSeason();
    }

    /**
     * @notice Verify: never allow a stall abort.
     * @dev Scenario: when sign-up never reaches the minimum.
     */
    function test_WhenSign_upNeverReachesTheMinimum() external {
        _create(4, _risingOdds());
        _enterMany(3);
        vm.warp(block.timestamp + 3650 days);
        _expectNoStallAbort();
        // The owner's emergency stop still works.
        mountain.abortSeason();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Aborted));
    }

    /**
     * @notice Verify: let survivors claim.
     * @dev Scenario: when the owner aborts between rounds.
     */
    function test_WhenTheOwnerAbortsBetweenRounds() external {
        _startSeason(4, _flatOdds(0), 1);
        _playRound(2);

        vm.prank(_player(0));
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, _player(0)));
        mountain.abortSeason();

        mountain.abortSeason();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Aborted));
        _claimAll(4);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the owner aborts while randomness is pending.
     */
    function test_RevertWhen_TheOwnerAbortsWhileRandomnessIsPending() external {
        _create(2, _risingOdds());
        _enterMany(4);
        _close();
        vm.expectRevert(MuscleMountain.CannotAbort.selector);
        mountain.abortSeason();

        _seed(1);
        mountain.startRound();
        vm.expectRevert(MuscleMountain.CannotAbort.selector);
        mountain.abortSeason();

        _fulfill(2);
        vm.expectRevert(MuscleMountain.CannotAbort.selector);
        mountain.abortSeason();
    }

    /**
     * @notice Verify: ignore it.
     * @dev Scenario: when a late callback follows an abort.
     */
    function test_WhenALateCallbackFollowsAnAbort() external {
        _startSeason(4, _flatOdds(0), 1);
        mountain.startRound();
        uint256 requestId = _season().requestId;
        vm.warp(block.timestamp + 7 days);
        mountain.abortStalledSeason();

        vrf.fulfill(address(mountain), requestId, 5);
        MuscleMountain.Season memory season = _season();
        assertEq(uint256(season.status), uint256(MuscleMountain.SeasonStatus.Aborted));
        assertFalse(season.randomnessReady);
        assertEq(mountain.roundWord(1, 1), 0);
    }

    /**
     * @dev Every entrant among Warriors 0 to count - 1 claims back to itself.
     */
    function _claimAll(uint256 count) private {
        for (uint256 i = 0; i < count; i++) {
            vm.prank(_player(i));
            mountain.claim(1, i, _player(i));
            assertEq(warriors.ownerOf(i), _player(i));
        }
        assertEq(warriors.balanceOf(address(mountain)), 0);
    }

    /**
     * @dev Expect a stall abort to revert with CannotAbort.
     */
    function _expectNoStallAbort() private {
        vm.expectRevert(MuscleMountain.CannotAbort.selector);
        mountain.abortStalledSeason();
    }
}
