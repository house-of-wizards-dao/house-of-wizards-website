/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";
import {SmallField} from "./SmallField.sol";
import {MockERC721} from "./mocks/MockERC721.sol";
import {MockVRFCoordinator} from "./mocks/MockVRFCoordinator.sol";
import {MockPrison} from "./mocks/MockPrison.sol";

/**
 * @title Muscle Mountain Test Fixture
 * @notice Shared tournament, collection, oracle, and season helpers for unit and fuzz tests.
 */
abstract contract MountainTestBase is Test {
    MuscleMountain internal mountain;
    MockERC721 internal warriors;
    MockVRFCoordinator internal vrf;
    MockPrison internal prison;
    address internal constant BURN = 0x000000000000000000000000000000000000dEaD;

    /**
     * @notice Deploy the mock collection, coordinator, and tournament at a fixed start time.
     */
    function setUp() public virtual {
        vm.warp(1_700_000_000);
        warriors = new MockERC721();
        vrf = new MockVRFCoordinator();
        prison = new MockPrison();
        mountain = new MuscleMountain(address(this), address(warriors), address(prison), _vrfConfig());
    }

    /**
     * @dev Native-payment VRF settings for the mock coordinator.
     * @return Mock subscription configuration with 200,000 callback gas and three confirmations.
     */
    function _vrfConfig() internal view returns (MuscleMountain.VRFConfig memory) {
        return MuscleMountain.VRFConfig(address(vrf), 1, bytes32(uint256(1)), 200_000, 3, true);
    }

    /**
     * @dev The proposed rising death chances: 50% final, 35% semis, 25% quarters, 15% last 16, 10% earlier.
     * @return Death chances in basis points by rounds remaining.
     */
    function _risingOdds() internal pure returns (uint16[5] memory) {
        return [uint16(5000), 3500, 2500, 1500, 1000];
    }

    /**
     * @dev The same death chance in every round.
     * @param bps Death chance in basis points.
     * @return Death chances in basis points by rounds remaining.
     */
    function _flatOdds(uint16 bps) internal pure returns (uint16[5] memory) {
        return [bps, bps, bps, bps, bps];
    }

    /**
     * @dev Season rules opening now for 14 days with two-day rounds.
     * @param minEntrants Smallest field that runs.
     * @param odds Death chances by rounds remaining.
     * @return Season rules.
     */
    function _rules(uint16 minEntrants, uint16[5] memory odds)
        internal
        view
        returns (MuscleMountain.SeasonConfig memory)
    {
        return _rules(minEntrants, odds, _flatOdds(0));
    }

    /**
     * @dev Season rules opening now for 14 days with two-day rounds, with prison chances.
     * @param minEntrants Smallest field that runs.
     * @param odds Death chances by rounds remaining.
     * @param jail Prison chances by rounds remaining.
     * @return Season rules.
     */
    function _rules(uint16 minEntrants, uint16[5] memory odds, uint16[5] memory jail)
        internal
        view
        returns (MuscleMountain.SeasonConfig memory)
    {
        return MuscleMountain.SeasonConfig({
            signupStart: uint64(block.timestamp),
            roundInterval: 2 days,
            minEntrants: minEntrants,
            deathBps: odds,
            prisonBps: jail
        });
    }

    /**
     * @dev Create a season with the given minimum and odds.
     * @return seasonId New season.
     */
    function _create(uint16 minEntrants, uint16[5] memory odds) internal returns (uint256 seasonId) {
        return SmallField.create(mountain, _rules(minEntrants, odds));
    }

    /**
     * @dev Create a season with the given minimum, death odds and prison odds.
     * @return seasonId New season.
     */
    function _create(uint16 minEntrants, uint16[5] memory odds, uint16[5] memory jail)
        internal
        returns (uint256 seasonId)
    {
        return SmallField.create(mountain, _rules(minEntrants, odds, jail));
    }

    /**
     * @dev Deterministic player wallet for an index.
     * @param index Player number.
     * @return Wallet address.
     */
    function _player(uint256 index) internal pure returns (address) {
        return address(uint160(0x10000 + index));
    }

    /**
     * @dev Mint a Warrior to a wallet and enter it with a safe transfer.
     * @param wallet Entering holder.
     * @param tokenId Warrior to mint and enter.
     */
    function _enter(address wallet, uint256 tokenId) internal {
        warriors.mint(wallet, tokenId);
        vm.prank(wallet);
        warriors.safeTransferFrom(wallet, address(mountain), tokenId);
    }

    /**
     * @dev Enter Warriors 0 to count - 1, each from its own player wallet.
     * @param count Number of entrants.
     */
    function _enterMany(uint256 count) internal {
        for (uint256 i = 0; i < count; i++) {
            _enter(_player(i), i);
        }
    }

    /**
     * @dev The current season record.
     * @return Season record.
     */
    function _season() internal view returns (MuscleMountain.Season memory) {
        return mountain.getSeason(mountain.currentSeason());
    }

    /**
     * @dev Warp to the end of the sign-up countdown and close it. The field must have reached the minimum.
     */
    function _close() internal {
        vm.warp(_season().signupEnd);
        mountain.closeSignup();
    }

    /**
     * @dev Fulfill the season's open request.
     * @param word Randomness delivered.
     */
    function _fulfill(uint256 word) internal {
        vrf.fulfill(address(mountain), _season().requestId, word);
    }

    /**
     * @dev Deliver the bracket seed and apply the whole shuffle.
     * @param word Seed randomness.
     */
    function _seed(uint256 word) internal {
        _fulfill(word);
        mountain.seedBracket(type(uint256).max);
    }

    /**
     * @dev Start, fulfill, and fully resolve the next round once due.
     * @param word Round randomness.
     */
    function _playRound(uint256 word) internal {
        vm.warp(_season().nextRoundAt);
        mountain.startRound();
        _fulfill(word);
        mountain.resolveMatches(type(uint256).max);
    }

    /**
     * @dev Play rounds until the season finishes, deriving each round word from a base word.
     * @param word Base randomness.
     */
    function _playToEnd(uint256 word) internal {
        while (_season().status == MuscleMountain.SeasonStatus.Running) {
            _playRound(uint256(keccak256(abi.encode(word, _season().round))));
        }
    }

    /**
     * @dev Create a season, enter count Warriors, close sign-up, and seed the bracket.
     * @param count Entrants, at least two.
     * @param odds Death chances by rounds remaining.
     * @param word Seed randomness.
     */
    function _startSeason(uint256 count, uint16[5] memory odds, uint256 word) internal {
        _create(2, odds);
        _enterMany(count);
        _close();
        _seed(word);
    }

    /**
     * @dev Status of an entered Warrior in the current season.
     * @param tokenId Warrior to read.
     * @return Entrant status.
     */
    function _statusOf(uint256 tokenId) internal view returns (MuscleMountain.EntrantStatus) {
        return mountain.entrantOf(mountain.currentSeason(), tokenId).status;
    }
}
