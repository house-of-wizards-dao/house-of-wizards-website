/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import {Script, console2} from "forge-std/Script.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";

/**
 * @title Deploy Muscle Mountain
 * @notice Deploys the tournament contract to Ethereum mainnet. It does not create the event: see
 *   CreateSeason.s.sol, which the owner runs afterwards.
 * @dev Reads its settings from the environment (see .env.example). Dry run, then broadcast:
 *   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet
 *   forge script script/DeployMuscleMountain.s.sol --rpc-url mainnet --broadcast --ledger --sender <address>
 */
contract DeployMuscleMountain is Script {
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
     * @notice Ethereum mainnet's chain ID.
     */
    uint256 internal constant MAINNET = 1;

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
            callbackGasLimit: uint32(vm.envOr("VRF_CALLBACK_GAS_LIMIT", uint256(200_000))),
            requestConfirmations: uint16(vm.envOr("VRF_REQUEST_CONFIRMATIONS", uint256(10))),
            nativePayment: vm.envOr("VRF_NATIVE_PAYMENT", true)
        });
    }

    /**
     * @notice Refuse settings that would deploy something broken or unintended.
     * @dev The constructor checks the VRF numbers and that every address is a contract; this adds the
     *   chain, the owner, and the identity of the Warriors and prison contracts.
     * @param settings Constructor arguments.
     */
    function check(Settings memory settings) public view {
        require(block.chainid == MAINNET, "Not Ethereum mainnet");
        require(settings.owner != address(0), "MOUNTAIN_OWNER is not set");
        (bool named, bytes memory name) = settings.warriors.staticcall(abi.encodeWithSignature("name()"));
        require(
            named && keccak256(abi.decode(name, (bytes))) == keccak256("ForgottenRunesWarriorsGuild"),
            "WARRIOR_COLLECTION is not the Forgotten Runes Warriors"
        );
        (bool linked, bytes memory collection) =
            settings.prison.staticcall(abi.encodeWithSignature("warriorCollection()"));
        require(
            linked && abi.decode(collection, (address)) == settings.warriors,
            "PRISON_AUCTION does not take these Warriors"
        );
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
        console2.log("  1. Add it as a consumer of the Chainlink VRF subscription.");
        console2.log("  2. Verify the source on Etherscan.");
        console2.log("  3. Create the event with script/CreateSeason.s.sol.");
        console2.log("  4. Set MUSCLE_MOUNTAIN_ADDRESS for the site and the keeper.");
    }
}
