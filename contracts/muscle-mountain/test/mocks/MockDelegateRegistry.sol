/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

/**
 * @title Test Delegate Registry
 * @notice Stands in for Delegate.xyz v2, treating one wallet as everybody's delegate.
 * @dev Holds no storage, so its code can be etched at the real registry's address.
 */
contract MockDelegateRegistry {
    /**
     * @notice The wallet every holder has delegated to.
     */
    address public constant DELEGATE = address(0xDE1E);

    /**
     * @notice Report whether a wallet is the delegate, whoever holds the token.
     */
    function checkDelegateForERC721(address delegate, address, address, uint256, bytes32)
        external
        pure
        returns (bool)
    {
        return delegate == DELEGATE;
    }
}
