/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import {
    IVRFCoordinatorV2Plus
} from "@chainlink/contracts/src/v0.8/vrf/dev/interfaces/IVRFCoordinatorV2Plus.sol";

/**
 * @title Mainnet Release Record
 * @notice The contracts and oracle settings the event is meant to use. The deploy and create-season
 *   scripts compare the environment and the chain against these before anything is sent.
 */
library Mainnet {
    /**
     * @notice Ethereum mainnet's chain ID.
     */
    uint256 internal constant CHAIN_ID = 1;
    /**
     * @notice Forgotten Runes Warriors.
     */
    address internal constant WARRIORS = 0x9690b63Eb85467BE5267A3603f770589Ab12Dc95;
    /**
     * @notice The Forgotten Prison auction.
     */
    address internal constant PRISON = 0x7a258A7ed776d88Ec7E19a03019a632c4F097EF8;
    /**
     * @notice Chainlink's VRF V2.5 coordinator.
     */
    address internal constant VRF_COORDINATOR = 0xD7f86b4b8Cae7D942340FF628F82735b7a20893a;
    /**
     * @notice Chainlink's 200 gwei gas lane.
     */
    bytes32 internal constant VRF_KEY_HASH =
        0x8077df514608a09f83e4e8d300645594e5d7234665448ba83f51a50f842bd3d9;
    /**
     * @notice ETH the subscription must hold before Chainlink answers. An unanswered request expires after
     *   24 hours and cannot be retried.
     * @dev Lane price x (verification + callback gas) x premium: 200 gwei x 400,000 x 1.24 = 0.0992 ETH.
     */
    uint96 internal constant MIN_SUBSCRIPTION_ETH = 0.1 ether;

    /**
     * @notice Refuse a subscription that does not exist or belongs to someone else.
     * @dev The tournament can never change its subscription, so a mistyped ID would be permanent.
     */
    function checkSubscriptionOwner(address coordinator, uint256 subscriptionId, address owner)
        internal
        view
    {
        try IVRFCoordinatorV2Plus(coordinator).getSubscription(subscriptionId) returns (
            uint96, uint96, uint64, address subscriptionOwner, address[] memory
        ) {
            require(subscriptionOwner == owner, "VRF subscription belongs to another wallet");
        } catch {
            revert("VRF subscription does not exist");
        }
    }

    /**
     * @notice Refuse a subscription that would leave this tournament's requests unanswered.
     */
    function checkSubscriptionReady(address coordinator, uint256 subscriptionId, address tournament)
        internal
        view
    {
        (, uint96 balance,,, address[] memory consumers) =
            IVRFCoordinatorV2Plus(coordinator).getSubscription(subscriptionId);
        bool added = false;
        for (uint256 i = 0; i < consumers.length; i++) {
            if (consumers[i] == tournament) added = true;
        }
        require(added, "Add the tournament as a consumer of the VRF subscription");
        require(balance >= MIN_SUBSCRIPTION_ETH, "Fund the VRF subscription with at least 0.1 ETH");
    }
}
