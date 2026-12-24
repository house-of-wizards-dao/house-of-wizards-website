/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {MuscleMountain} from "../../src/MuscleMountain.sol";
import {SmallField} from "../SmallField.sol";
import {MockVRFCoordinator} from "../mocks/MockVRFCoordinator.sol";

/**
 * @title Mainnet Prison Gas Test
 * @notice Settling a match must never let a caller starve the hand-off to the real Forgotten Prison of gas,
 *   which would free a Warrior the dice sent to prison.
 * @dev Forks a block after the prison's deployment using MAINNET_RPC_URL; nothing is broadcast.
 */
contract MainnetPrisonGasTest is Test {
    address internal constant WARRIORS = 0x9690b63Eb85467BE5267A3603f770589Ab12Dc95;
    address internal constant PRISON = 0x7a258A7ed776d88Ec7E19a03019a632c4F097EF8;
    uint256 internal constant FORK_BLOCK = 26_450_000;

    /**
     * @notice With certain imprisonment, no gas limit settles the final while freeing its loser.
     * @dev Tries every gas limit from 150,000 to 450,000 in steps of 250 against a two-Warrior final.
     */
    function testFork_NoGasLimitFreesACertainPrisoner() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        IERC721 warriors = IERC721(WARRIORS);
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
        for (uint256 id = 1; entered < 2; id++) {
            address holder = warriors.ownerOf(id);
            if (holder.code.length != 0) continue;
            vm.prank(holder);
            warriors.safeTransferFrom(holder, address(mountain), id);
            entered++;
        }
        vm.warp(mountain.getSeason(seasonId).signupEnd);
        mountain.closeSignup();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 7);
        mountain.seedBracket(type(uint256).max);
        mountain.startRound();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 11);

        bytes memory call = abi.encodeCall(MuscleMountain.resolveMatches, (1));
        uint256 snapshot = vm.snapshotState();
        for (uint256 gasLimit = 150_000; gasLimit <= 450_000; gasLimit += 250) {
            (bool ok,) = address(mountain).call{gas: gasLimit}(call);
            if (ok) assertEq(mountain.getSeason(seasonId).imprisoned, 1, "a certain prisoner walked free");
            vm.revertToState(snapshot);
        }
    }
}
