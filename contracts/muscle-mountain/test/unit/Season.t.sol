/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Season Scheduling Tests
 * @notice Bulloak scenarios for creating seasons.
 */
contract SeasonTest is MountainTestBase {
    /**
     * @notice Verify: revert.
     * @dev Scenario: when a non-owner creates a season.
     */
    function test_RevertWhen_ANon_ownerCreatesASeason() external {
        MuscleMountain.SeasonConfig memory rules = _rules(32, _risingOdds());
        vm.prank(_player(1));
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, _player(1)));
        mountain.createSeason(rules);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the rules are invalid.
     */
    function test_RevertWhen_TheRulesAreInvalid() external {
        MuscleMountain.SeasonConfig memory rules = _rules(32, _risingOdds());
        rules.roundInterval = 1 hours - 1;
        _expectInvalid(rules);
        rules.roundInterval = 30 days + 1;
        _expectInvalid(rules);
        rules.roundInterval = type(uint64).max;
        _expectInvalid(rules);

        // No season may run with fewer than 32 Warriors.
        assertEq(mountain.MIN_ENTRANTS(), 32);
        _expectInvalid(_rules(31, _risingOdds()));

        uint16[5] memory odds = _risingOdds();
        odds[4] = 10_001;
        _expectInvalid(_rules(32, odds));
        // Death plus prison may not exceed certainty in any round.
        uint16[5] memory jail = _flatOdds(0);
        jail[0] = 5001;
        _expectInvalid(_rules(32, _risingOdds(), jail));
        jail[0] = 5000;
        mountain.createSeason(_rules(32, _risingOdds(), jail));
    }

    /**
     * @notice Verify: play to a champion.
     * @dev Scenario: when the round interval is the longest allowed.
     */
    function test_WhenTheRoundIntervalIsTheLongestAllowed() external {
        MuscleMountain.SeasonConfig memory rules = _rules(2, _risingOdds());
        rules.roundInterval = 30 days;
        SmallField.create(mountain, rules);
        _enterMany(4);
        _close();
        _seed(7);
        _playRound(11);
        // Four Warriors: the next round is the final, which waits twice the interval.
        assertEq(uint256(_season().nextRoundAt), block.timestamp + 60 days);
        _playToEnd(13);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the previous season is still active.
     */
    function test_RevertWhen_ThePreviousSeasonIsStillActive() external {
        _create(2, _risingOdds());
        MuscleMountain.SeasonConfig memory rules = _rules(32, _risingOdds());
        vm.expectRevert(MuscleMountain.SeasonActive.selector);
        mountain.createSeason(rules);
    }

    /**
     * @notice Verify: allow rescheduling.
     * @dev Scenario: when an earlier season was aborted.
     */
    function test_WhenAnEarlierSeasonWasAborted() external {
        assertEq(_create(2, _risingOdds()), 1);
        mountain.abortSeason();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Aborted));

        assertEq(_create(2, _flatOdds(2500)), 2);
        MuscleMountain.Season memory season = _season();
        assertEq(mountain.currentSeason(), 2);
        assertEq(uint256(season.status), uint256(MuscleMountain.SeasonStatus.Signup));
        assertEq(season.config.deathBps[0], 2500);
    }

    /**
     * @notice Verify: refuse another season.
     * @dev Scenario: when a season has finished.
     */
    function test_WhenASeasonHasFinished() external {
        _startSeason(4, _flatOdds(0), 7);
        _playToEnd(11);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));

        MuscleMountain.SeasonConfig memory rules = _rules(32, _risingOdds());
        vm.expectRevert(MuscleMountain.EventHeld.selector);
        mountain.createSeason(rules);
    }

    /**
     * @dev Expect createSeason to revert with InvalidSeasonConfig.
     * @param rules Season rules under test.
     */
    function _expectInvalid(MuscleMountain.SeasonConfig memory rules) private {
        vm.expectRevert(MuscleMountain.InvalidSeasonConfig.selector);
        mountain.createSeason(rules);
    }
}
