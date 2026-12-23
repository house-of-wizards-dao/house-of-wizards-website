/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import {Script, console2} from "forge-std/Script.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";

/**
 * @notice Read the auction configuration immediately before scheduling.
 */
interface IPrisonReadiness {
    function closed() external view returns (bool);
    function warriorCollection() external view returns (address);
}

/**
 * @title Create the Muscle Mountain event
 * @notice Schedules the one-time event on a deployed tournament with the agreed rules: sign-up opens at
 *   SIGNUP_START and closes a day after 32 Warriors enter; rounds are ROUND_INTERVAL apart, doubled before the final; losers burn or
 *   go to the Forgotten Prison with the proposed odds.
 *   It also makes KEEPER_ADDRESS the keeper, the account that makes every move from then on.
 * @dev Only the owner can create the event. If the signer is the owner the script sends it; otherwise,
 *   as when the owner is a Safe, it prints the transaction to propose there instead.
 *   forge script script/CreateSeason.s.sol --rpc-url mainnet
 *   forge script script/CreateSeason.s.sol --rpc-url mainnet --broadcast --ledger --sender <owner>
 */
contract CreateSeason is Script {
    /**
     * @notice The minimum field, at which entries become final and the day-long sign-up countdown starts.
     */
    uint16 internal constant MIN_ENTRANTS = 32;

    /**
     * @notice Read the rules from the environment and create the event, or print it for a Safe.
     */
    function run() external {
        MuscleMountain mountain = MuscleMountain(vm.envAddress("MUSCLE_MOUNTAIN_ADDRESS"));
        checkPrison(mountain);
        MuscleMountain.SeasonConfig memory rules = rulesFromEnv();
        address owner = mountain.owner();
        address newKeeper = vm.envAddress("KEEPER_ADDRESS");
        require(newKeeper != address(0), "KEEPER_ADDRESS is not set");
        bool keeperSet = mountain.keeper() == newKeeper;
        bytes memory call = abi.encodeCall(MuscleMountain.createSeason, (rules));
        bytes memory keeperCall = abi.encodeCall(MuscleMountain.setKeeper, (newKeeper));
        console2.log("Tournament:", address(mountain));
        console2.log("Owner:", owner);
        console2.log("Sign-up opens at (Unix seconds):", uint256(rules.signupStart));
        console2.log("Round interval (seconds):", uint256(rules.roundInterval));
        // Mirrors FINAL_REST_INTERVALS in MuscleMountain.sol.
        console2.log("Wait before the final (seconds):", uint256(rules.roundInterval) * 2);
        console2.log("Keeper:", newKeeper, keeperSet ? "(already set)" : "");
        if (msg.sender != owner) {
            console2.log("The signer is not the owner. Propose these transactions from the owner instead,");
            console2.log("to", address(mountain), "with value 0:");
            if (!keeperSet) {
                console2.log("  1. Set the keeper, data:");
                console2.logBytes(keeperCall);
            }
            console2.log("  2. Create the event, data:");
            console2.logBytes(call);
            return;
        }
        vm.startBroadcast();
        if (!keeperSet) mountain.setKeeper(newKeeper);
        uint256 seasonId = mountain.createSeason(rules);
        vm.stopBroadcast();
        console2.log("Created season", seasonId);
    }

    /**
     * @notice Refuse scheduling when the connected auction is closed or takes another collection.
     * @param mountain Tournament whose immutable prison will receive losers.
     */
    function checkPrison(MuscleMountain mountain) public view {
        IPrisonReadiness auction = IPrisonReadiness(mountain.prison());
        require(auction.warriorCollection() == address(mountain.warriors()), "Prison collection mismatch");
        require(!auction.closed(), "Prison is closed");
    }

    /**
     * @notice The event's rules. SIGNUP_START is required; ROUND_INTERVAL defaults to one day.
     * @return rules Season configuration.
     */
    function rulesFromEnv() public view returns (MuscleMountain.SeasonConfig memory rules) {
        rules = proposedRules(
            uint64(vm.envUint("SIGNUP_START")), uint64(vm.envOr("ROUND_INTERVAL", uint256(1 days)))
        );
    }

    /**
     * @notice The agreed rules with the given timing. Odds are by rounds remaining: final, semifinals,
     *   quarterfinals, round of 16, earlier rounds.
     * @param signupStart Unix seconds when sign-up opens.
     * @param roundInterval Seconds between rounds; the final waits twice as long.
     * @return Season configuration.
     */
    function proposedRules(uint64 signupStart, uint64 roundInterval)
        public
        pure
        returns (MuscleMountain.SeasonConfig memory)
    {
        return MuscleMountain.SeasonConfig({
            signupStart: signupStart,
            roundInterval: roundInterval,
            minEntrants: MIN_ENTRANTS,
            deathBps: [uint16(3000), 2000, 1500, 1000, 500],
            prisonBps: [uint16(2000), 1500, 1000, 500, 500]
        });
    }
}
