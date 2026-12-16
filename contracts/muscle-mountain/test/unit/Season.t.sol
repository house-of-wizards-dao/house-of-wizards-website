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
        MuscleMountain.SeasonConfig memory rules = _rules(32, 1024, _risingOdds());
        vm.prank(_player(1));
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, _player(1)));
        mountain.createSeason(rules);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the rules are invalid.
     */
    function test_RevertWhen_TheRulesAreInvalid() external {
        MuscleMountain.SeasonConfig memory rules = _rules(32, 1024, _risingOdds());
        rules.signupEnd = rules.signupStart;
        _expectInvalid(rules);

        rules = _rules(32, 1024, _risingOdds());
        rules.signupStart = uint64(block.timestamp - 2 days);
        rules.signupEnd = uint64(block.timestamp);
        _expectInvalid(rules);

        rules = _rules(32, 1024, _risingOdds());
        rules.roundInterval = 1 hours - 1;
        _expectInvalid(rules);

        _expectInvalid(_rules(1, 1024, _risingOdds()));
        _expectInvalid(_rules(32, 31, _risingOdds()));
        _expectInvalid(_rules(32, 1025, _risingOdds()));

        uint16[5] memory odds = _risingOdds();
        odds[4] = 10_001;
        _expectInvalid(_rules(32, 1024, odds));
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the previous season is still active.
     */
    function test_RevertWhen_ThePreviousSeasonIsStillActive() external {
        _create(2, 1024, _risingOdds());
        MuscleMountain.SeasonConfig memory rules = _rules(2, 1024, _risingOdds());
        vm.expectRevert(MuscleMountain.SeasonActive.selector);
        mountain.createSeason(rules);
    }

    /**
     * @notice Verify: open the next season.
     * @dev Scenario: when the previous season has ended.
     */
    function test_WhenThePreviousSeasonHasEnded() external {
        assertEq(_create(2, 1024, _risingOdds()), 1);
        _close();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Cancelled));

        assertEq(_create(2, 64, _flatOdds(2500)), 2);
        MuscleMountain.Season memory season = _season();
        assertEq(mountain.currentSeason(), 2);
        assertEq(uint256(season.status), uint256(MuscleMountain.SeasonStatus.Signup));
        assertEq(season.config.maxEntrants, 64);
        assertEq(season.config.deathBps[0], 2500);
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
