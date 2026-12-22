/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {MuscleMountain} from "../../src/MuscleMountain.sol";

/**
 * @notice The parts of the prison auction the attack uses.
 */
interface IBidRefunder {
    function bid() external payable;
    function cancelBid(address payable recipient) external;
}

/**
 * @title Test Jailbreaker
 * @notice Tries to free prisoners by settling a round from inside a prison refund, while the prison's
 *   reentrancy guard makes it refuse every Warrior.
 */
contract Jailbreaker {
    IBidRefunder private immutable _prison;
    MuscleMountain private immutable _mountain;

    /**
     * @notice Choose the prison to reenter from and the tournament to settle.
     */
    constructor(address prison, MuscleMountain mountain) {
        _prison = IBidRefunder(prison);
        _mountain = mountain;
    }

    /**
     * @notice Place the bid whose refund will hand over control.
     */
    function arm() external payable {
        _prison.bid{value: msg.value}();
    }

    /**
     * @notice Cancel the bid, which calls receive while the prison is locked.
     */
    function attack() external {
        _prison.cancelBid(payable(address(this)));
    }

    /**
     * @notice Settle the round from inside the refund.
     */
    receive() external payable {
        _mountain.resolveMatches(type(uint256).max);
    }
}
