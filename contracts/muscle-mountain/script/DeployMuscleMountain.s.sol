/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import {Script, console2} from "forge-std/Script.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";
import {Mainnet} from "./Mainnet.sol";

/**
 * @title Deploy Muscle Mountain
 * @notice Deploys the tournament contract to Ethereum mainnet. It does not create the event: see
 *   CreateSeason.s.sol, which the owner runs afterwards.
 * @dev Reads its settings from the environment (see .env.example). Dry run, then broadcast:
 *   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet
 *   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet --broadcast --browser --sender <address>
 */
contract DeployMuscleMountain is Script {
    using SafeCast for uint256;

    /**
     * @notice Everything the constructor needs.
     */
    struct Settings {
        address owner;
        address warriors;
        address prison;
        MuscleMountain.VRFConfig vrf;
    }

    /**
     * @notice Read settings from the environment, check them against the chain, and deploy.
     * @return mountain The deployed tournament.
     */
    function run() external returns (MuscleMountain mountain) {
        Settings memory settings = settingsFromEnv();
        check(settings);
        vm.startBroadcast();
        mountain = deploy(settings);
        vm.stopBroadcast();
        report(mountain);
    }

    /**
     * @notice Settings from the environment. The VRF numbers default to the values the tests use.
     * @return settings Constructor arguments.
     */
    function settingsFromEnv() public view returns (Settings memory settings) {
        settings.owner = vm.envAddress("MOUNTAIN_OWNER");
        settings.warriors = vm.envAddress("WARRIOR_COLLECTION");
        settings.prison = vm.envAddress("PRISON_AUCTION");
        settings.vrf = MuscleMountain.VRFConfig({
            coordinator: vm.envAddress("VRF_COORDINATOR"),
            subscriptionId: vm.envUint("VRF_SUBSCRIPTION_ID"),
            keyHash: vm.envBytes32("VRF_KEY_HASH"),
            callbackGasLimit: vm.envOr("VRF_CALLBACK_GAS_LIMIT", uint256(200_000)).toUint32(),
            requestConfirmations: vm.envOr("VRF_REQUEST_CONFIRMATIONS", uint256(10)).toUint16(),
            nativePayment: vm.envOr("VRF_NATIVE_PAYMENT", true)
        });
    }

    /**
     * @notice Refuse settings that would deploy something broken or unintended.
     * @dev The constructor checks the VRF numbers and that every address is a contract. None of these can be
     *   changed after deployment, so this compares them with the release record and the live contracts.
     * @param settings Constructor arguments.
     */
    function check(Settings memory settings) public view {
        require(block.chainid == Mainnet.CHAIN_ID, "Not Ethereum mainnet");
        require(settings.owner != address(0), "MOUNTAIN_OWNER is not set");
        require(
            settings.warriors == Mainnet.WARRIORS, "WARRIOR_COLLECTION is not the Forgotten Runes Warriors"
        );
        (bool linked, bytes memory collection) =
            settings.prison.staticcall(abi.encodeWithSignature("warriorCollection()"));
        require(
            linked && abi.decode(collection, (address)) == settings.warriors,
            "PRISON_AUCTION does not take these Warriors"
        );
        require(settings.prison == Mainnet.PRISON, "PRISON_AUCTION is not the Forgotten Prison");
        require(
            settings.vrf.coordinator == Mainnet.VRF_COORDINATOR,
            "VRF_COORDINATOR is not Chainlink's mainnet coordinator"
        );
        require(settings.vrf.keyHash == Mainnet.VRF_KEY_HASH, "VRF_KEY_HASH is not the 200 gwei lane");
        require(settings.vrf.nativePayment, "VRF_NATIVE_PAYMENT must be true: the subscription holds ETH");
        Mainnet.checkSubscriptionOwner(settings.vrf.coordinator, settings.vrf.subscriptionId, settings.owner);
    }

    /**
     * @notice Deploy the tournament with the given settings.
     * @param settings Constructor arguments.
     * @return The deployed tournament.
     */
    function deploy(Settings memory settings) public returns (MuscleMountain) {
        return new MuscleMountain(settings.owner, settings.warriors, settings.prison, settings.vrf);
    }

    /**
     * @dev Print the address and what is left to do.
     */
    function report(MuscleMountain mountain) internal pure {
        console2.log("MuscleMountain deployed at", address(mountain));
        console2.log("Next:");
        console2.log("  1. Add it as a consumer of the Chainlink VRF subscription, and fund that.");
        console2.log("  2. Verify the source on Etherscan.");
        console2.log("  3. Create the event with script/CreateSeason.s.sol.");
        console2.log("  4. Set the address in src/config/muscle-mountain.ts and the keeper's variable.");
    }
}
