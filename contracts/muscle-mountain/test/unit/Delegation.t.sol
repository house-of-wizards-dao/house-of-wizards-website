/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import "../Base.t.sol";
import {IDelegateRegistryV2} from "../../src/MuscleMountain.sol";

/**
 * @notice Exercise entry permissions separately from withdrawals and claims.
 */
contract DelegationTest is MountainTestBase {
    address private constant HOLDER = address(0xA11CE);
    address private constant DELEGATE = address(0xB0B);
    address private constant OTHER = address(0xCA11);

    /**
     * @notice Use a production-sized minimum and an empty delegation registry.
     */
    function setUp() public override {
        super.setUp();
        mountain.createSeason(_rules(32, _flatOdds(0)));
        warriors.mint(HOLDER, 0);
        warriors.mint(HOLDER, 1);
        address registry = address(mountain.DELEGATE_V2());
        vm.etch(registry, hex"00");
        vm.mockCall(
            registry,
            abi.encodeWithSelector(IDelegateRegistryV2.checkDelegateForERC721.selector),
            abi.encode(false)
        );
    }

    /**
     * @dev Set the grant from HOLDER to DELEGATE for Warrior zero only.
     */
    function _grant(bool enabled) private {
        vm.mockCall(
            address(mountain.DELEGATE_V2()),
            abi.encodeCall(
                IDelegateRegistryV2.checkDelegateForERC721,
                (DELEGATE, HOLDER, address(warriors), 0, bytes32(0))
            ),
            abi.encode(enabled)
        );
    }

    /**
     * @notice Standard ERC-721 approvals work through the collection without a separate registry grant.
     */
    function test_WhenATokenOrCollectionOperatorEnters() external {
        vm.prank(HOLDER);
        warriors.approve(DELEGATE, 0);
        _checkAccess(0, MuscleMountain.EntryAccess.Operator, MuscleMountain.TransferApproval.None);
        _checkAccess(1, MuscleMountain.EntryAccess.None, MuscleMountain.TransferApproval.None);
        vm.prank(DELEGATE);
        warriors.safeTransferFrom(HOLDER, address(mountain), 0);
        assertEq(mountain.entrantOf(1, 0).owner, HOLDER);
        vm.prank(HOLDER);
        warriors.setApprovalForAll(DELEGATE, true);
        _checkAccess(1, MuscleMountain.EntryAccess.Operator, MuscleMountain.TransferApproval.None);
        vm.prank(DELEGATE);
        warriors.safeTransferFrom(HOLDER, address(mountain), 1);
        assertEq(mountain.entrantOf(1, 1).owner, HOLDER);
        assertEq(mountain.entrantCount(1), 2);
    }

    /**
     * @notice A delegate never receives custody or authority over refunds.
     */
    function test_WhenARegistryDelegateEnters() external {
        _grant(true);
        vm.prank(HOLDER);
        warriors.approve(address(mountain), 0);
        _checkAccess(0, MuscleMountain.EntryAccess.Delegate, MuscleMountain.TransferApproval.Token);
        vm.expectEmit(true, true, true, true, address(mountain));
        emit MuscleMountain.Entered(1, 0, HOLDER);
        vm.prank(DELEGATE);
        mountain.enterFor(1, HOLDER, 0);
        assertEq(mountain.entrantOf(1, 0).owner, HOLDER);
        assertEq(mountain.custodySeason(0), 1);
        assertEq(warriors.ownerOf(0), address(mountain));
        vm.prank(DELEGATE);
        vm.expectRevert(MuscleMountain.NotEntrantOwner.selector);
        mountain.withdraw(0, DELEGATE);
        vm.prank(HOLDER);
        mountain.withdraw(0, HOLDER);
        assertEq(warriors.ownerOf(0), HOLDER);
        _checkAccess(0, MuscleMountain.EntryAccess.Delegate, MuscleMountain.TransferApproval.None);
        vm.prank(HOLDER);
        warriors.setApprovalForAll(address(mountain), true);
        _checkAccess(0, MuscleMountain.EntryAccess.Delegate, MuscleMountain.TransferApproval.Collection);
        vm.prank(DELEGATE);
        mountain.enterFor(1, HOLDER, 0);
        mountain.abortSeason();
        mountain.createSeason(_rules(32, _flatOdds(0)));
        vm.prank(DELEGATE);
        vm.expectRevert(MuscleMountain.NotEntrantOwner.selector);
        mountain.claim(1, 0, DELEGATE);
        vm.prank(HOLDER);
        mountain.claim(1, 0, HOLDER);
        assertEq(warriors.ownerOf(0), HOLDER);
        vm.prank(DELEGATE);
        vm.expectRevert(MuscleMountain.WrongStatus.selector);
        mountain.enterFor(1, HOLDER, 0);
    }

    /**
     * @notice Registry rights alone cannot move an NFT.
     */
    function test_RevertWhen_TheHolderRevokesTransferApproval() external {
        _grant(true);
        vm.startPrank(HOLDER);
        warriors.approve(address(mountain), 0);
        warriors.approve(address(0), 0);
        vm.stopPrank();
        vm.prank(DELEGATE);
        vm.expectRevert(MuscleMountain.EntryApprovalRequired.selector);
        mountain.enterFor(1, HOLDER, 0);
        assertEq(warriors.ownerOf(0), HOLDER);
        assertEq(mountain.entrantCount(1), 0);
    }

    /**
     * @notice A tournament approval alone grants no caller entry rights. Recheck the exact wallet and token.
     */
    function test_RevertWhen_TheCallerLacksACurrentDelegation() external {
        vm.prank(HOLDER);
        warriors.setApprovalForAll(address(mountain), true);
        _grant(true);
        _expectDenied(OTHER, HOLDER, 0);
        _expectDenied(DELEGATE, HOLDER, 1);
        _grant(false);
        _expectDenied(DELEGATE, HOLDER, 0);
        assertEq(mountain.entrantCount(1), 0);
    }

    /**
     * @notice The old holder's grant cannot carry over to a new owner.
     */
    function test_RevertWhen_TheWarriorChangesHands() external {
        _grant(true);
        vm.prank(HOLDER);
        warriors.transferFrom(HOLDER, OTHER, 0);
        vm.prank(OTHER);
        warriors.approve(address(mountain), 0);
        _expectDenied(DELEGATE, HOLDER, 0);
        _expectDenied(DELEGATE, OTHER, 0);
        assertEq(warriors.ownerOf(0), OTHER);
    }

    /**
     * @notice A delegated entry locks the field, and a late submission changes neither ownership nor count.
     */
    function test_WhenTheDelegateCompletesTheMinimumField() external {
        _grant(true);
        vm.prank(HOLDER);
        warriors.approve(address(mountain), 0);
        for (uint256 i = 2; i <= 32; i++) {
            _enter(_player(i), i);
        }
        uint256 snapshot = vm.snapshotState();
        vm.prank(DELEGATE);
        mountain.enterFor(1, HOLDER, 0);
        assertEq(_season().signupEnd, block.timestamp + 1 days);
        vm.prank(HOLDER);
        vm.expectRevert(MuscleMountain.EntriesLocked.selector);
        mountain.withdraw(0, HOLDER);
        vm.revertToState(snapshot);
        _enter(_player(33), 33);
        vm.warp(_season().signupEnd);
        vm.prank(DELEGATE);
        vm.expectRevert(MuscleMountain.SignupNotOpen.selector);
        mountain.enterFor(1, HOLDER, 0);
        assertEq(warriors.ownerOf(0), HOLDER);
        assertEq(mountain.entrantCount(1), 32);
    }

    /**
     * @dev Check the route and current tournament approval shown to the delegate.
     */
    function _checkAccess(
        uint256 id,
        MuscleMountain.EntryAccess expected,
        MuscleMountain.TransferApproval scope
    ) private view {
        (address holder, MuscleMountain.EntryAccess access, MuscleMountain.TransferApproval approval) =
            mountain.entryAccess(DELEGATE, id);
        assertEq(holder, HOLDER);
        assertEq(uint256(access), uint256(expected));
        assertEq(uint256(approval), uint256(scope));
    }

    /**
     * @dev Check a caller without a matching grant.
     */
    function _expectDenied(address sender, address holder, uint256 id) private {
        vm.prank(sender);
        vm.expectRevert(MuscleMountain.NotEntryDelegate.selector);
        mountain.enterFor(1, holder, id);
    }
}
