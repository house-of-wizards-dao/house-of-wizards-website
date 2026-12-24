/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Keeper Tests
 * @notice Bulloak scenarios for who may advance a season: the owner or keeper, and anyone once a move is a
 *   day overdue.
 */
contract KeeperTest is MountainTestBase {
    address internal constant KEEPER = address(0x4EE9);
    address internal constant STRANGER = address(0x5157);

    /**
     * @notice Verify: revert.
     * @dev Scenario: when a stranger sets the keeper.
     */
    function test_RevertWhen_AStrangerSetsTheKeeper() external {
        vm.prank(STRANGER);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, STRANGER));
        mountain.setKeeper(STRANGER);
    }

    /**
     * @notice Verify: store it and emit.
     * @dev Scenario: when the owner sets the keeper.
     */
    function test_WhenTheOwnerSetsTheKeeper() external {
        vm.expectEmit(address(mountain));
        emit MuscleMountain.KeeperChanged(address(0), KEEPER);
        mountain.setKeeper(KEEPER);
        assertEq(mountain.keeper(), KEEPER);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when a stranger makes a move before it is a day overdue. Checks each kind of move just
     *   before the grace period ends.
     */
    function test_RevertWhen_AStrangerMakesAMoveBeforeItIsADayOverdue() external {
        _create(2, _flatOdds(0));
        _enterMany(4);
        uint256 grace = mountain.MOVE_GRACE();

        vm.warp(_season().signupEnd + grace - 1);
        vm.prank(STRANGER);
        vm.expectRevert(MuscleMountain.NotKeeper.selector);
        mountain.closeSignup();
        mountain.closeSignup();

        _fulfill(1);
        vm.warp(block.timestamp + grace - 1);
        vm.prank(STRANGER);
        vm.expectRevert(MuscleMountain.NotKeeper.selector);
        mountain.seedBracket(type(uint256).max);
        mountain.seedBracket(type(uint256).max);

        vm.warp(_season().nextRoundAt + grace - 1);
        vm.prank(STRANGER);
        vm.expectRevert(MuscleMountain.NotKeeper.selector);
        mountain.startRound();
        mountain.startRound();

        _fulfill(2);
        vm.warp(block.timestamp + grace - 1);
        vm.prank(STRANGER);
        vm.expectRevert(MuscleMountain.NotKeeper.selector);
        mountain.resolveMatches(type(uint256).max);
    }

    /**
     * @notice Verify: run the season to a champion.
     * @dev Scenario: when the keeper makes every move, with no time added beyond each move's due time.
     */
    function test_WhenTheKeeperMakesEveryMove() external {
        mountain.setKeeper(KEEPER);
        _create(2, _flatOdds(5000));
        _enterMany(5);
        _playAs(KEEPER, 0);
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));
    }

    /**
     * @notice Verify: run the season to a champion.
     * @dev Scenario: when a stranger makes moves once each is a day overdue.
     */
    function test_WhenAStrangerMakesMovesOnceEachIsADayOverdue() external {
        _create(2, _flatOdds(5000));
        _enterMany(5);
        _playAs(STRANGER, mountain.MOVE_GRACE());
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Finished));
    }

    /**
     * @notice Verify: abort it.
     * @dev Scenario: when a stranger aborts a stalled season. The emergency exit never needs the keeper.
     */
    function test_WhenAStrangerAbortsAStalledSeason() external {
        _create(2, _flatOdds(0));
        _enterMany(2);
        _close();
        vm.warp(block.timestamp + mountain.STALL_TIMEOUT());
        vm.prank(STRANGER);
        mountain.abortStalledSeason();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Aborted));
    }

    /**
     * @dev Play the whole season as one caller, waiting `delay` past each move's due time.
     */
    function _playAs(address caller, uint256 delay) private {
        vm.warp(_season().signupEnd + delay);
        vm.prank(caller);
        mountain.closeSignup();
        _fulfill(7);
        vm.warp(block.timestamp + delay);
        vm.prank(caller);
        mountain.seedBracket(type(uint256).max);
        while (_season().status == MuscleMountain.SeasonStatus.Running) {
            vm.warp(_season().nextRoundAt + delay);
            vm.prank(caller);
            mountain.startRound();
            _fulfill(uint256(keccak256(abi.encode(11, _season().round))));
            vm.warp(block.timestamp + delay);
            vm.prank(caller);
            mountain.resolveMatches(type(uint256).max);
        }
    }
}
