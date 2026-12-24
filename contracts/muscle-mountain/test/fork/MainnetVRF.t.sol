/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {MuscleMountain} from "../../src/MuscleMountain.sol";
import {SmallField} from "../SmallField.sol";
import {MockPrison} from "../mocks/MockPrison.sol";
import {MockERC721} from "../mocks/MockERC721.sol";
import {
    IVRFCoordinatorV2Plus
} from "@chainlink/contracts/src/v0.8/vrf/dev/interfaces/IVRFCoordinatorV2Plus.sol";

/**
 * @title Mainnet VRF Integration Test
 * @notice Validate V2.5 subscription requests against the real coordinator in a pinned local fork.
 */
contract MainnetVRFTest is Test {
    /**
     * @dev Official Ethereum mainnet V2.5 coordinator; recheck the deployment before production use.
     */
    address internal constant COORDINATOR = 0xD7f86b4b8Cae7D942340FF628F82735b7a20893a;
    bytes32 internal constant KEY_HASH = 0x8077df514608a09f83e4e8d300645594e5d7234665448ba83f51a50f842bd3d9;
    uint256 internal constant FORK_BLOCK = 26_327_000;

    /**
     * @notice Verify the seed and a round request each create a real coordinator commitment, and that the
     *   coordinator's callback drives the season.
     * @dev Requires MAINNET_RPC_URL and forks block 26,327,000. Subscription changes occur only locally. The
     *   callbacks impersonate the coordinator solely to test the consumer ABI and authentication; no
     *   cryptographic proof or live oracle availability is tested. No transactions are broadcast.
     */
    function testFork_RealCoordinatorAcceptsSeedAndRoundRequests() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        assertEq(block.chainid, 1);
        assertGt(COORDINATOR.code.length, 0);
        IVRFCoordinatorV2Plus coordinator = IVRFCoordinatorV2Plus(COORDINATOR);
        uint256 subId = coordinator.createSubscription();
        vm.deal(address(this), 2 ether);
        coordinator.fundSubscriptionWithNative{value: 1 ether}(subId);

        MockERC721 nft = new MockERC721();
        MuscleMountain mountain = new MuscleMountain(
            address(this),
            address(nft),
            address(new MockPrison()),
            MuscleMountain.VRFConfig(COORDINATOR, subId, KEY_HASH, 200_000, 10, true)
        );
        coordinator.addConsumer(subId, address(mountain));
        uint256 seasonId = SmallField.create(
            mountain,
            MuscleMountain.SeasonConfig({
                signupStart: uint64(block.timestamp),
                roundInterval: 1 days,
                minEntrants: 2,
                deathBps: [uint16(5000), 3500, 2500, 1500, 1000],
                prisonBps: [uint16(0), 0, 0, 0, 0]
            })
        );
        for (uint256 i = 0; i < 2; i++) {
            address holder = address(uint160(0xB1D + i));
            nft.mint(holder, i);
            vm.prank(holder);
            nft.safeTransferFrom(holder, address(mountain), i);
        }

        vm.warp(block.timestamp + 1 days);
        mountain.closeSignup();
        _assertCommitted(mountain.getSeason(seasonId).requestId);
        assertTrue(coordinator.pendingRequestExists(subId));
        _deliver(mountain, mountain.getSeason(seasonId).requestId, 123);
        mountain.seedBracket(type(uint256).max);

        mountain.startRound();
        _assertCommitted(mountain.getSeason(seasonId).requestId);
        _deliver(mountain, mountain.getSeason(seasonId).requestId, 456);
        mountain.resolveMatches(1);
        assertEq(uint256(mountain.getSeason(seasonId).status), uint256(MuscleMountain.SeasonStatus.Finished));
        (bool crowned,,) = mountain.championOf(seasonId);
        assertTrue(crowned);
    }

    /**
     * @dev Assert the coordinator stored a commitment for a request.
     */
    function _assertCommitted(uint256 requestId) private view {
        (bool ok, bytes memory data) =
            COORDINATOR.staticcall(abi.encodeWithSignature("s_requestCommitments(uint256)", requestId));
        assertTrue(ok);
        assertTrue(abi.decode(data, (bytes32)) != bytes32(0));
    }

    /**
     * @dev Deliver a word through the consumer callback as the coordinator.
     */
    function _deliver(MuscleMountain mountain, uint256 requestId, uint256 word) private {
        uint256[] memory words = new uint256[](1);
        words[0] = word;
        vm.prank(COORDINATOR);
        mountain.rawFulfillRandomWords(requestId, words);
    }
}
