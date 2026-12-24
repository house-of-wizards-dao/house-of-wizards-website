/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {MuscleMountain} from "../../src/MuscleMountain.sol";
import {SmallField} from "../SmallField.sol";
import {MockVRFCoordinator} from "../mocks/MockVRFCoordinator.sol";
import {Jailbreaker} from "../mocks/Jailbreaker.sol";

/**
 * @notice The parts of the deployed Forgotten Prison this test uses.
 */
interface IPrisonAuction {
    function closed() external view returns (bool);
    function nextDrawAt() external view returns (uint256);
    function startDailyDraw() external returns (uint256);
}

/**
 * @title Mainnet Jailbreak Test
 * @notice Settling a round from inside a refund by the real Forgotten Prison must not free its prisoners.
 * @dev Forks a block after the prison's deployment using MAINNET_RPC_URL; nothing is broadcast.
 */
contract MainnetJailbreakTest is Test {
    address internal constant WARRIORS = 0x9690b63Eb85467BE5267A3603f770589Ab12Dc95;
    address internal constant PRISON = 0x7a258A7ed776d88Ec7E19a03019a632c4F097EF8;
    uint256 internal constant FORK_BLOCK = 26_450_000;

    /**
     * @notice With certain imprisonment, neither the keeper nor a stranger can free losers this way, and the
     *   round still settles afterwards.
     */
    function testFork_ARefundCannotFreePrisoners() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        MockVRFCoordinator vrf = new MockVRFCoordinator();
        MuscleMountain mountain = new MuscleMountain(
            address(this),
            WARRIORS,
            PRISON,
            MuscleMountain.VRFConfig(address(vrf), 1, bytes32(uint256(1)), 200_000, 3, true)
        );
        uint256 seasonId = SmallField.create(
            mountain,
            MuscleMountain.SeasonConfig({
                signupStart: uint64(block.timestamp),
                roundInterval: 1 days,
                minEntrants: 2,
                deathBps: [uint16(0), 0, 0, 0, 0],
                prisonBps: [uint16(10_000), 10_000, 10_000, 10_000, 10_000]
            })
        );
        uint256 entered = 0;
        for (uint256 id = 1; entered < 4; id++) {
            address holder = IERC721(WARRIORS).ownerOf(id);
            if (holder.code.length != 0) continue;
            vm.prank(holder);
            IERC721(WARRIORS).safeTransferFrom(holder, address(mountain), id);
            entered++;
        }
        vm.warp(mountain.getSeason(seasonId).signupEnd);
        mountain.closeSignup();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 7);
        mountain.seedBracket(type(uint256).max);
        mountain.startRound();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 11);

        vm.warp(block.timestamp + mountain.MOVE_GRACE());
        if (block.timestamp >= IPrisonAuction(PRISON).nextDrawAt()) IPrisonAuction(PRISON).startDailyDraw();
        assertFalse(IPrisonAuction(PRISON).closed());
        Jailbreaker jailbreaker = new Jailbreaker(PRISON, mountain);
        jailbreaker.arm{value: 0.01 ether}();
        vm.expectRevert(abi.encodeWithSignature("TransferFailed()"));
        jailbreaker.attack();
        mountain.setKeeper(address(jailbreaker));
        vm.expectRevert(abi.encodeWithSignature("TransferFailed()"));
        jailbreaker.attack();

        mountain.resolveMatches(type(uint256).max);
        assertEq(mountain.getSeason(seasonId).imprisoned, 2);
    }
}
