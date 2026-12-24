/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";

/**
 * @title Test Forgotten Prison
 * @notice Accepts Warriors like the prison auction's receiver, and can be closed to refuse them.
 * @dev Like the real auction, it also refuses Warriors while one of its own guarded calls is running, and
 *   cancelBid hands control to the caller during such a call.
 */
contract MockPrison is IERC721Receiver, ReentrancyGuardTransient {
    bool public closed;
    uint256 public received;

    /**
     * @notice Refuse every later Warrior, as the real auction does after shutdown.
     */
    function close() external {
        closed = true;
    }

    /**
     * @notice Call the recipient while the guard is held, as the real auction does to refund a bid.
     * @param recipient Account called with no value.
     */
    function cancelBid(address payable recipient) external nonReentrant {
        (bool success,) = recipient.call("");
        require(success, "transfer failed");
    }

    /**
     * @notice Accept a Warrior unless closed.
     */
    function onERC721Received(address, address, uint256, bytes calldata)
        external
        nonReentrant
        returns (bytes4)
    {
        require(!closed, "closed");
        received++;
        return IERC721Receiver.onERC721Received.selector;
    }
}
