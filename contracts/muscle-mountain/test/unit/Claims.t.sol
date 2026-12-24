/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";

/**
 * @title Claim Tests
 * @notice Bulloak scenarios for returning eliminated and champion Warriors to their owners.
 */
contract ClaimsTest is MountainTestBase {
    /**
     * @notice Verify: revert.
     * @dev Scenario: when a non-entrant claims.
     */
    function test_RevertWhen_ANon_entrantClaims() external {
        _startSeason(4, _flatOdds(0), 1);
        _playRound(2);
        uint256 loser = _firstWithStatus(4, MuscleMountain.EntrantStatus.Eliminated);

        vm.prank(_player(99));
        vm.expectRevert(MuscleMountain.NotEntrantOwner.selector);
        mountain.claim(1, loser, _player(99));

        vm.prank(_player(loser));
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotEntrant.selector, 50));
        mountain.claim(1, 50, _player(loser));

        vm.prank(_player(loser));
        vm.expectRevert(MuscleMountain.InvalidRecipient.selector);
        mountain.claim(1, loser, address(0));
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when a Warrior still in the bracket is claimed.
     */
    function test_RevertWhen_AWarriorStillInTheBracketIsClaimed() external {
        _startSeason(4, _flatOdds(0), 1);
        _playRound(2);
        uint256 survivor = _firstWithStatus(4, MuscleMountain.EntrantStatus.Entered);
        vm.prank(_player(survivor));
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotClaimable.selector, survivor));
        mountain.claim(1, survivor, _player(survivor));
    }

    /**
     * @notice Verify: revert on the second claim.
     * @dev Scenario: when an eliminated Warrior is claimed twice.
     */
    function test_WhenAnEliminatedWarriorIsClaimedTwice() external {
        _startSeason(4, _flatOdds(0), 1);
        _playRound(2);
        uint256 loser = _firstWithStatus(4, MuscleMountain.EntrantStatus.Eliminated);
        address recipient = _player(1000);

        vm.prank(_player(loser));
        mountain.claim(1, loser, recipient);
        assertEq(warriors.ownerOf(loser), recipient);
        assertEq(mountain.custodySeason(loser), 0);
        assertEq(uint256(_statusOf(loser)), uint256(MuscleMountain.EntrantStatus.Returned));

        vm.prank(_player(loser));
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotClaimable.selector, loser));
        mountain.claim(1, loser, recipient);
    }

    /**
     * @notice Verify: return the champion.
     * @dev Scenario: when the champion claims after the final.
     */
    function test_WhenTheChampionClaimsAfterTheFinal() external {
        _startSeason(4, _flatOdds(0), 1);
        _playToEnd(2);
        (, uint256 champion,) = mountain.championOf(1);
        vm.prank(_player(champion));
        mountain.claim(1, champion, _player(champion));
        assertEq(warriors.ownerOf(champion), _player(champion));
        assertEq(warriors.balanceOf(address(mountain)), 3);

        (bool crowned, uint256 stillChampion,) = mountain.championOf(1);
        assertTrue(crowned);
        assertEq(stillChampion, champion);
    }

    /**
     * @dev First Warrior among 0 to count - 1 with the given status in the current season.
     */
    function _firstWithStatus(uint256 count, MuscleMountain.EntrantStatus status)
        private
        view
        returns (uint256)
    {
        for (uint256 i = 0; i < count; i++) {
            if (_statusOf(i) == status) return i;
        }
        revert("no entrant with status");
    }
}
