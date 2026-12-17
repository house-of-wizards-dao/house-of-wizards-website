/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import "./Base.t.sol";

/**
 * @title Season Fuzz and Scale Tests
 * @notice Whole seasons with random field sizes, odds, randomness, and batch sizes.
 */
contract FuzzTest is MountainTestBase {
    /**
     * @notice Every Warrior ends a season exactly once as champion, freed, fallen, or imprisoned, custody
     *   matches those states, and every Warrior still held can be claimed back by its owner.
     * @param count Field size, bounded to 2-70.
     * @param word Base randomness for the seed and every round.
     * @param bps Death chance in every round, bounded to 0-10,000.
     * @param jailBps Prison chance in every round, bounded so death plus prison is at most 10,000.
     */
    function testFuzz_EveryWarriorIsAccountedFor(uint256 count, uint256 word, uint256 bps, uint256 jailBps)
        external
    {
        count = bound(count, 2, 70);
        // forge-lint: disable-next-line(unsafe-typecast)
        uint16 odds = uint16(bound(bps, 0, BPS));
        // forge-lint: disable-next-line(unsafe-typecast)
        uint16 jail = uint16(bound(jailBps, 0, BPS - odds));
        _create(2, _flatOdds(odds), _flatOdds(jail));
        _enterMany(count);
        _close();
        _seed(word);
        _playToEnd(word);

        uint256 champions = 0;
        uint256 eliminated = 0;
        uint256 fallen = 0;
        uint256 jailed = 0;
        for (uint256 i = 0; i < count; i++) {
            MuscleMountain.EntrantStatus status = _statusOf(i);
            if (status == MuscleMountain.EntrantStatus.Champion) champions++;
            else if (status == MuscleMountain.EntrantStatus.Eliminated) eliminated++;
            else if (status == MuscleMountain.EntrantStatus.Fallen) fallen++;
            else if (status == MuscleMountain.EntrantStatus.Imprisoned) jailed++;
            else revert("unexpected status");
        }
        assertEq(champions, 1);
        assertEq(eliminated + fallen + jailed, count - 1);
        assertEq(_season().fallen, fallen);
        assertEq(_season().imprisoned, jailed);
        assertEq(warriors.balanceOf(BURN), fallen);
        assertEq(warriors.balanceOf(address(prison)), jailed);
        assertEq(warriors.balanceOf(address(mountain)), count - fallen - jailed);
        if (odds == 0) assertEq(fallen, 0);
        if (jail == 0) assertEq(jailed, 0);
        if (odds == BPS) assertEq(fallen, count - 1);
        if (uint256(odds) + jail == BPS) assertEq(eliminated, 0);

        for (uint256 i = 0; i < count; i++) {
            MuscleMountain.EntrantStatus gone = _statusOf(i);
            if (
                gone == MuscleMountain.EntrantStatus.Fallen || gone == MuscleMountain.EntrantStatus.Imprisoned
            ) {
                continue;
            }
            vm.prank(_player(i));
            mountain.claim(1, i, _player(i));
            assertEq(warriors.ownerOf(i), _player(i));
            assertEq(mountain.custodySeason(i), 0);
        }
        assertEq(warriors.balanceOf(address(mountain)), 0);
    }

    /**
     * @notice Seeding and resolving in batches of any size gives the same season as single calls.
     * @param count Field size, bounded to 2-48.
     * @param word Base randomness.
     * @param batch Batch size, bounded to 1-9.
     */
    function testFuzz_BatchSizeDoesNotChangeResults(uint256 count, uint256 word, uint256 batch) external {
        count = bound(count, 2, 48);
        batch = bound(batch, 1, 9);
        _create(2, _risingOdds());
        _enterMany(count);
        _close();
        _fulfill(word);
        uint256 snapshot = vm.snapshotState();

        mountain.seedBracket(type(uint256).max);
        _playToEnd(word);
        uint256[] memory single = _statuses(count);
        (, uint256 singleChampion,) = mountain.championOf(1);

        vm.revertToState(snapshot);
        while (_season().status == MuscleMountain.SeasonStatus.Seeding) {
            mountain.seedBracket(batch);
        }
        while (_season().status == MuscleMountain.SeasonStatus.Running) {
            vm.warp(_season().nextRoundAt);
            mountain.startRound();
            _fulfill(uint256(keccak256(abi.encode(word, _season().round))));
            uint256 round = _season().round;
            while (_season().round == round && _season().status == MuscleMountain.SeasonStatus.Running) {
                mountain.resolveMatches(batch);
            }
        }
        (, uint256 batchedChampion,) = mountain.championOf(1);
        assertEq(_statuses(count), single);
        assertEq(batchedChampion, singleChampion);
    }

    /**
     * @notice A full 1,024-Warrior season runs in batches far below the block gas limit, and the share of
     *   losers who fall tracks the configured chance.
     */
    function test_MaxSeasonFitsInBlocks() external {
        _create(2, _flatOdds(2500));
        _enterMany(1024);
        _close();
        _fulfill(0x5EED);
        uint256 maxGas = 0;
        while (_season().status == MuscleMountain.SeasonStatus.Seeding) {
            uint256 before = gasleft();
            mountain.seedBracket(256);
            maxGas = _max(maxGas, before - gasleft());
        }
        while (_season().status == MuscleMountain.SeasonStatus.Running) {
            vm.warp(_season().nextRoundAt);
            mountain.startRound();
            _fulfill(uint256(keccak256(abi.encode(0x5EED, _season().round))));
            uint256 round = _season().round;
            while (_season().round == round && _season().status == MuscleMountain.SeasonStatus.Running) {
                uint256 before = gasleft();
                mountain.resolveMatches(128);
                maxGas = _max(maxGas, before - gasleft());
            }
        }
        assertLt(maxGas, 12_000_000);
        uint256 fallen = _season().fallen;
        assertGt(fallen, 195);
        assertLt(fallen, 316);
        emit log_named_uint("largest batch gas", maxGas);
        emit log_named_uint("fallen of 1,023 losers at 25%", fallen);
    }

    /**
     * @dev Entrant statuses for Warriors 0 to count - 1 in the current season.
     */
    function _statuses(uint256 count) private view returns (uint256[] memory statuses) {
        statuses = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            statuses[i] = uint256(_statusOf(i));
        }
    }

    /**
     * @dev Larger of two values.
     */
    function _max(uint256 a, uint256 b) private pure returns (uint256) {
        return a > b ? a : b;
    }

    uint256 private constant BPS = 10_000;
}
