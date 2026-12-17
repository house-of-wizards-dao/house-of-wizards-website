/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

/**
 * @title Test Forgotten Prison
 * @notice Accepts Warriors like the prison auction's receiver, and can be closed to refuse them.
 */
contract MockPrison is IERC721Receiver {
    bool public closed;
    uint256 public received;

    /**
     * @notice Refuse every later Warrior, as the real auction does after shutdown.
     */
    function close() external {
        closed = true;
    }

    /**
     * @notice Accept a Warrior unless closed.
     */
    function onERC721Received(address, address, uint256, bytes calldata) external returns (bytes4) {
        require(!closed, "closed");
        received++;
        return IERC721Receiver.onERC721Received.selector;
    }
}
