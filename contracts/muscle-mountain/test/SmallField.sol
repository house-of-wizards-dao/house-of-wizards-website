/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Vm} from "forge-std/Vm.sol";
import {MuscleMountain} from "../src/MuscleMountain.sol";

/**
 * @title Small Field Fixture
 * @notice Creates seasons whose minimum is below MIN_ENTRANTS, so tests can play brackets of a few Warriors.
 * @dev The contract refuses such rules, so the season is created with the real minimum, which is then
 *   lowered directly in storage. Every other rule goes through createSeason unchanged.
 */
library SmallField {
    Vm private constant VM = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    /**
     * @dev Storage slot of the _seasons mapping; see `forge inspect MuscleMountain storage-layout`.
     */
    uint256 private constant SEASONS_SLOT = 6;
    /**
     * @dev Bit offset of minEntrants in a season's first word, after two uint64 fields.
     */
    uint256 private constant MIN_ENTRANTS_OFFSET = 128;

    /**
     * @notice Create a season as the current caller, lowering the stored minimum if it is below the floor.
     * @param mountain Tournament to schedule on; the calling contract must own it.
     * @param rules Season rules, with any minimum of two or more.
     * @return seasonId New season.
     */
    function create(MuscleMountain mountain, MuscleMountain.SeasonConfig memory rules)
        internal
        returns (uint256 seasonId)
    {
        uint16 wanted = rules.minEntrants;
        uint256 floor = mountain.MIN_ENTRANTS();
        if (wanted >= floor) return mountain.createSeason(rules);
        // forge-lint: disable-next-line(unsafe-typecast)
        rules.minEntrants = uint16(floor);
        seasonId = mountain.createSeason(rules);
        rules.minEntrants = wanted;
        bytes32 slot = keccak256(abi.encode(seasonId, SEASONS_SLOT));
        uint256 word = uint256(VM.load(address(mountain), slot));
        word &= ~(uint256(type(uint16).max) << MIN_ENTRANTS_OFFSET);
        word |= uint256(wanted) << MIN_ENTRANTS_OFFSET;
        VM.store(address(mountain), slot, bytes32(word));
        MuscleMountain.SeasonConfig memory stored = mountain.getSeason(seasonId).config;
        require(keccak256(abi.encode(stored)) == keccak256(abi.encode(rules)), "storage layout changed");
    }
}
