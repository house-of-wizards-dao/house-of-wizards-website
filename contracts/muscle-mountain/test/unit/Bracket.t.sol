/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";

/**
 * @title Sign-up Close and Bracket Seeding Tests
 * @notice Bulloak scenarios for ending sign-up and shuffling the bracket.
 */
contract BracketTest is MountainTestBase {
    /**
     * @notice Verify: revert.
     * @dev Scenario: when sign-up closes too early.
     */
    function test_RevertWhen_Sign_upClosesTooEarly() external {
        _create(2, _risingOdds());
        _enterMany(2);
        vm.warp(_season().signupEnd - 1);
        vm.expectRevert(MuscleMountain.SignupOpen.selector);
        mountain.closeSignup();
    }

    /**
     * @notice Verify: stay open however long it takes.
     * @dev Scenario: when sign-up is still short of the minimum.
     */
    function test_WhenSign_upIsStillShortOfTheMinimum() external {
        uint256 seasonId = _create(4, _risingOdds());
        _enterMany(3);
        assertEq(_season().signupEnd, 0);

        vm.warp(block.timestamp + 365 days);
        vm.expectRevert(MuscleMountain.SignupOpen.selector);
        mountain.closeSignup();
        vm.prank(_player(0));
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotClaimable.selector, 0));
        mountain.claim(seasonId, 0, _player(0));

        // A year on, the fourth Warrior still gets in and starts the countdown.
        _enter(_player(3), 3);
        assertEq(_season().signupEnd, block.timestamp + mountain.SIGNUP_GRACE());
        assertEq(vrf.requestCount(), 0);
    }

    /**
     * @notice Verify: size the bracket and request a seed.
     * @dev Scenario: when sign-up closes with enough entrants.
     */
    function test_WhenSign_upClosesWithEnoughEntrants() external {
        _create(2, _risingOdds());
        _enterMany(5);
        _close();
        MuscleMountain.Season memory season = _season();
        assertEq(uint256(season.status), uint256(MuscleMountain.SeasonStatus.Seeding));
        assertEq(season.bracketSize, 8);
        assertEq(season.totalRounds, 3);
        assertEq(season.byes, 3);
        assertEq(season.requestId, 1);
        assertEq(vrf.lastRequest().numWords, 1);

        vm.expectRevert(MuscleMountain.WrongStatus.selector);
        mountain.closeSignup();
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when seeding runs before the seed arrives.
     */
    function test_RevertWhen_SeedingRunsBeforeTheSeedArrives() external {
        _create(2, _risingOdds());
        _enterMany(4);
        _close();
        vm.expectRevert(MuscleMountain.RandomnessNotReady.selector);
        mountain.seedBracket(10);
        _fulfill(1);
        vm.expectRevert(MuscleMountain.ZeroBatch.selector);
        mountain.seedBracket(0);
    }

    /**
     * @notice Verify: place every entrant exactly once.
     * @dev Scenario: when seeding runs in batches.
     */
    function test_WhenSeedingRunsInBatches() external {
        _create(2, _risingOdds());
        _enterMany(37);
        _close();
        _fulfill(0xBEEF);
        uint256 batches = 0;
        while (_season().status == MuscleMountain.SeasonStatus.Seeding) {
            mountain.seedBracket(5);
            batches++;
        }
        assertEq(batches, 8);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Running));
        assertEq(_season().round, 1);

        bool[] memory seen = new bool[](37);
        uint256 placed = 0;
        uint256 seasonId = mountain.currentSeason();
        for (uint256 i = 0; i < 32; i++) {
            (uint256 a, uint256 b, bool isBye) = mountain.matchAt(seasonId, 1, i);
            assertFalse(seen[a]);
            seen[a] = true;
            placed++;
            if (isBye) continue;
            assertFalse(seen[b]);
            seen[b] = true;
            placed++;
        }
        assertEq(placed, 37);
    }

    /**
     * @notice Verify: give the right number of first-round byes.
     * @dev Scenario: when the entrant count is not a power of two.
     */
    function test_WhenTheEntrantCountIsNotAPowerOfTwo() external {
        _startSeason(37, _risingOdds(), 0xF00D);
        MuscleMountain.Season memory season = _season();
        assertEq(season.bracketSize, 64);
        assertEq(season.totalRounds, 6);
        assertEq(season.byes, 27);
        uint256 byes = 0;
        for (uint256 i = 0; i < 32; i++) {
            (,, bool isBye) = mountain.matchAt(mountain.currentSeason(), 1, i);
            if (isBye) byes++;
        }
        assertEq(byes, 27);
    }
}
