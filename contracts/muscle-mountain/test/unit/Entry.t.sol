/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Entry and Withdrawal Tests
 * @notice Bulloak scenarios for signing Warriors up and leaving during sign-up.
 */
contract EntryTest is MountainTestBase {
    address internal alice = _player(1);
    address internal bob = _player(2);
    address internal carol = _player(3);

    /**
     * @notice Verify: record the holder as the entrant.
     * @dev Scenario: when a holder safe-transfers a Warrior during sign-up.
     */
    function test_WhenAHolderSafe_transfersAWarriorDuringSign_up() external {
        uint256 seasonId = _create(2, _risingOdds());
        _enter(alice, 7);
        MuscleMountain.Entrant memory entrant = mountain.entrantOf(seasonId, 7);
        assertEq(entrant.tokenId, 7);
        assertEq(entrant.owner, alice);
        assertEq(uint256(entrant.status), uint256(MuscleMountain.EntrantStatus.Entered));
        assertEq(warriors.ownerOf(7), address(mountain));
        assertEq(mountain.custodySeason(7), seasonId);
        assertEq(mountain.entrantCount(seasonId), 1);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when sign-up is not open.
     */
    function test_RevertWhen_Sign_upIsNotOpen() external {
        _expectEntryRevert(alice, 1, MuscleMountain.SignupNotOpen.selector);

        MuscleMountain.SeasonConfig memory rules = _rules(2, _risingOdds());
        rules.signupStart = uint64(block.timestamp + 1 days);
        SmallField.create(mountain, rules);
        _expectEntryRevert(alice, 2, MuscleMountain.SignupNotOpen.selector);

        vm.warp(rules.signupStart);
        _enter(alice, 3);
        _enter(bob, 4);
        vm.warp(_season().signupEnd);
        _expectEntryRevert(carol, 5, MuscleMountain.SignupNotOpen.selector);
        mountain.closeSignup();
        vm.prank(alice);
        vm.expectRevert(MuscleMountain.SignupNotOpen.selector);
        mountain.withdraw(3, alice);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when another collection is sent.
     */
    function test_RevertWhen_AnotherCollectionIsSent() external {
        _create(2, _risingOdds());
        MockERC721 wizards = new MockERC721();
        wizards.mint(alice, 1);
        vm.prank(alice);
        vm.expectRevert(MuscleMountain.NotWarrior.selector);
        wizards.safeTransferFrom(alice, address(mountain), 1);
    }

    /**
     * @notice Verify: accept each one.
     * @dev Scenario: when a wallet enters several Warriors.
     */
    function test_WhenAWalletEntersSeveralWarriors() external {
        uint256 seasonId = _create(4, _risingOdds());
        _enter(alice, 1);
        _enter(alice, 2);
        _enter(alice, 3);
        assertEq(mountain.entrantCount(seasonId), 3);
        for (uint256 tokenId = 1; tokenId <= 3; tokenId++) {
            assertEq(mountain.entrantOf(seasonId, tokenId).owner, alice);
        }

        vm.prank(alice);
        mountain.withdraw(2, alice);
        assertEq(mountain.entrantCount(seasonId), 2);
        assertEq(mountain.entrantOf(seasonId, 3).owner, alice);
    }

    /**
     * @notice Verify: keep accepting entries.
     * @dev Scenario: when the field grows past a thousand Warriors.
     */
    function test_WhenTheFieldGrowsPastAThousandWarriors() external {
        uint256 seasonId = _create(2, _risingOdds());
        _enterMany(1100);
        assertEq(mountain.entrantCount(seasonId), 1100);
        _close();
        MuscleMountain.Season memory season = _season();
        assertEq(season.bracketSize, 2048);
        assertEq(season.byes, 948);
        assertEq(season.totalRounds, 11);
    }

    /**
     * @notice Verify: return the Warrior and allow re-entry.
     * @dev Scenario: when an entrant withdraws before the field reaches the minimum.
     */
    function test_WhenAnEntrantWithdrawsBeforeTheFieldReachesTheMinimum() external {
        uint256 seasonId = _create(4, _risingOdds());
        _enter(alice, 7);
        _enter(bob, 8);
        _enter(carol, 9);

        vm.prank(alice);
        mountain.withdraw(7, alice);
        assertEq(warriors.ownerOf(7), alice);
        assertEq(mountain.entrantCount(seasonId), 2);
        assertEq(uint256(mountain.entrantOf(seasonId, 7).status), uint256(MuscleMountain.EntrantStatus.None));
        assertEq(mountain.entrantOf(seasonId, 8).owner, bob);
        assertEq(mountain.entrantOf(seasonId, 9).owner, carol);
        assertEq(mountain.custodySeason(7), 0);

        vm.prank(alice);
        warriors.safeTransferFrom(alice, address(mountain), 7);
        assertEq(mountain.entrantOf(seasonId, 7).owner, alice);
        assertEq(mountain.entrantCount(seasonId), 3);
    }

    /**
     * @notice Verify: close sign-up a day later and keep taking entries until then.
     * @dev Scenario: when the field reaches the minimum.
     */
    function test_WhenTheFieldReachesTheMinimum() external {
        uint256 seasonId = _create(3, _risingOdds());
        _enter(alice, 1);
        _enter(bob, 2);
        assertEq(_season().signupEnd, 0);

        vm.warp(block.timestamp + 30 days);
        warriors.mint(carol, 3);
        vm.expectEmit(true, false, false, true, address(mountain));
        emit MuscleMountain.SignupCountdownStarted(seasonId, block.timestamp + 24 hours);
        vm.prank(carol);
        warriors.safeTransferFrom(carol, address(mountain), 3);
        uint256 end = _season().signupEnd;
        assertEq(end, block.timestamp + 24 hours);

        // Latecomers get in right up to the last second, and don't move the deadline.
        vm.warp(end - 1);
        _enter(_player(4), 4);
        assertEq(_season().signupEnd, end);
        assertEq(mountain.entrantCount(seasonId), 4);
        vm.expectRevert(MuscleMountain.SignupOpen.selector);
        mountain.closeSignup();

        vm.warp(end);
        _expectEntryRevert(_player(5), 5, MuscleMountain.SignupNotOpen.selector);
        mountain.closeSignup();
        assertEq(uint256(_season().status), uint256(MuscleMountain.SeasonStatus.Seeding));
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when an entrant withdraws after the field reaches the minimum.
     */
    function test_RevertWhen_AnEntrantWithdrawsAfterTheFieldReachesTheMinimum() external {
        uint256 seasonId = _create(2, _risingOdds());
        _enter(alice, 1);
        _enter(bob, 2);
        uint256 end = _season().signupEnd;

        // The early entrant, the one who reached the minimum and a latecomer are all locked in.
        _enter(carol, 3);
        _expectLocked(alice, 1);
        _expectLocked(bob, 2);
        _expectLocked(carol, 3);
        vm.warp(end - 1);
        _expectLocked(alice, 1);
        vm.warp(end);
        _expectLocked(alice, 1);
        assertEq(mountain.entrantCount(seasonId), 3);
        assertEq(_season().signupEnd, end);

        // The owner's emergency stop still lets them all go home.
        mountain.abortSeason();
        vm.prank(alice);
        mountain.claim(seasonId, 1, alice);
        assertEq(warriors.ownerOf(1), alice);
    }

    /**
     * @notice Verify: return them in index order.
     * @dev Scenario: when entrants are read in pages.
     */
    function test_WhenEntrantsAreReadInPages() external {
        _create(2, _risingOdds());
        _enterMany(5);
        MuscleMountain.Entrant[] memory page = mountain.entrantsPage(1, 1, 3);
        assertEq(page.length, 3);
        for (uint256 i = 0; i < 3; i++) {
            assertEq(page[i].tokenId, i + 1);
            assertEq(page[i].owner, _player(i + 1));
        }
        assertEq(mountain.entrantsPage(1, 3, 10).length, 2);
        assertEq(mountain.entrantsPage(1, 5, 10).length, 0);
        assertEq(mountain.entrantsPage(1, 9, 10).length, 0);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when someone else withdraws an entrant's Warrior.
     */
    function test_RevertWhen_SomeoneElseWithdrawsAnEntrantsWarrior() external {
        _create(2, _risingOdds());
        _enter(alice, 7);
        vm.prank(bob);
        vm.expectRevert(MuscleMountain.NotEntrantOwner.selector);
        mountain.withdraw(7, bob);

        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.NotEntrant.selector, 8));
        mountain.withdraw(8, bob);

        vm.prank(alice);
        vm.expectRevert(MuscleMountain.InvalidRecipient.selector);
        mountain.withdraw(7, address(mountain));
    }

    /**
     * @notice Verify: be rescuable by the owner only while not entered.
     * @dev Scenario: when a Warrior arrives by plain transfer.
     */
    function test_WhenAWarriorArrivesByPlainTransfer() external {
        uint256 seasonId = _create(2, _risingOdds());
        warriors.mint(alice, 5);
        vm.prank(alice);
        warriors.transferFrom(alice, address(mountain), 5);
        assertEq(mountain.entrantCount(seasonId), 0);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        mountain.rescueStray(5, alice);

        mountain.rescueStray(5, alice);
        assertEq(warriors.ownerOf(5), alice);

        _enter(bob, 6);
        vm.expectRevert(abi.encodeWithSelector(MuscleMountain.InCustody.selector, 6));
        mountain.rescueStray(6, address(this));
    }

    /**
     * @dev Expect an entrant's withdrawal to revert because entries are final.
     * @param wallet Wallet that entered the Warrior.
     * @param tokenId Entered Warrior.
     */
    function _expectLocked(address wallet, uint256 tokenId) private {
        vm.prank(wallet);
        vm.expectRevert(MuscleMountain.EntriesLocked.selector);
        mountain.withdraw(tokenId, wallet);
    }

    /**
     * @dev Mint a Warrior and expect its safe transfer into the tournament to revert.
     * @param wallet Holder attempting entry.
     * @param tokenId Warrior to mint and send.
     * @param selector Expected custom error.
     */
    function _expectEntryRevert(address wallet, uint256 tokenId, bytes4 selector) private {
        warriors.mint(wallet, tokenId);
        vm.prank(wallet);
        vm.expectRevert(selector);
        warriors.safeTransferFrom(wallet, address(mountain), tokenId);
        assertEq(warriors.ownerOf(tokenId), wallet);
    }
}
