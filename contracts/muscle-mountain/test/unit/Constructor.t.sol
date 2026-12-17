/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "../Base.t.sol";

/**
 * @title Constructor Tests
 * @notice Bulloak scenarios for deployment validation.
 */
contract ConstructorTest is MountainTestBase {
    /**
     * @notice Verify: store the collection, prison and VRF settings.
     * @dev Scenario: when the configuration is valid.
     */
    function test_WhenTheConfigurationIsValid() external view {
        assertEq(address(mountain.warriors()), address(warriors));
        assertEq(address(mountain.coordinator()), address(vrf));
        assertEq(mountain.prison(), address(prison));
        assertEq(mountain.subscriptionId(), 1);
        assertEq(mountain.keyHash(), bytes32(uint256(1)));
        assertEq(mountain.callbackGasLimit(), 200_000);
        assertEq(mountain.requestConfirmations(), 3);
        assertTrue(mountain.nativePayment());
        assertEq(mountain.owner(), address(this));
        assertEq(mountain.currentSeason(), 0);
    }

    /**
     * @notice Verify: revert.
     * @dev Scenario: when the configuration is invalid.
     */
    function test_RevertWhen_TheConfigurationIsInvalid() external {
        MuscleMountain.VRFConfig memory config = _vrfConfig();
        vm.expectRevert(MuscleMountain.InvalidConfiguration.selector);
        new MuscleMountain(address(this), address(0xBEEF), address(prison), config);
        vm.expectRevert(MuscleMountain.InvalidConfiguration.selector);
        new MuscleMountain(address(this), address(warriors), address(0xBEEF), config);

        config.subscriptionId = 0;
        _expectInvalid(config);
        config = _vrfConfig();
        config.keyHash = bytes32(0);
        _expectInvalid(config);
        config = _vrfConfig();
        config.callbackGasLimit = 99_999;
        _expectInvalid(config);
        config.callbackGasLimit = 2_500_001;
        _expectInvalid(config);
        config = _vrfConfig();
        config.requestConfirmations = 2;
        _expectInvalid(config);
        config.requestConfirmations = 201;
        _expectInvalid(config);
        config = _vrfConfig();
        config.coordinator = address(0xC0FFEE);
        _expectInvalid(config);
    }

    /**
     * @dev Expect deployment with the given VRF settings to revert with InvalidConfiguration.
     * @param config VRF settings under test.
     */
    function _expectInvalid(MuscleMountain.VRFConfig memory config) private {
        vm.expectRevert(MuscleMountain.InvalidConfiguration.selector);
        new MuscleMountain(address(this), address(warriors), address(prison), config);
    }
}
