/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;
import {Test} from "forge-std/Test.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {MuscleMountain} from "../../src/MuscleMountain.sol";
import {SmallField} from "../SmallField.sol";
import {MockVRFCoordinator} from "../mocks/MockVRFCoordinator.sol";
import {DeployMuscleMountain} from "../../script/DeployMuscleMountain.s.sol";
import {CreateSeason} from "../../script/CreateSeason.s.sol";
import {
    IVRFCoordinatorV2Plus
} from "@chainlink/contracts/src/v0.8/vrf/dev/interfaces/IVRFCoordinatorV2Plus.sol";

/**
 * @notice The parts of the deployed Forgotten Prison this test reads.
 */
interface IForgottenPrison {
    function closed() external view returns (bool);
    function tokenStatus(address collection, uint256 tokenId) external view returns (uint8);
}

/**
 * @notice Runs a script as its caller. Its code is placed at the owner's address, since Foundry cannot
 *   impersonate an account and broadcast at the same time.
 */
contract ScriptRunner {
    /**
     * @notice Call a script's run function and hand back whatever it did.
     */
    function start(address script) external returns (bool ok, bytes memory data) {
        return script.call(abi.encodeWithSignature("run()"));
    }
}

/**
 * @title Mainnet Launch Test
 * @notice Run the deploy and create-season scripts against the real Warriors, Chainlink coordinator and
 *   Forgotten Prison, and hand real losers to the real prison.
 * @dev Forks a block after the prison's deployment using MAINNET_RPC_URL. Holders are impersonated only in
 *   local fork state and nothing is broadcast.
 */
contract MainnetLaunchTest is Test {
    address internal constant WARRIORS = 0x9690b63Eb85467BE5267A3603f770589Ab12Dc95;
    address internal constant PRISON = 0x7a258A7ed776d88Ec7E19a03019a632c4F097EF8;
    address internal constant COORDINATOR = 0xD7f86b4b8Cae7D942340FF628F82735b7a20893a;
    bytes32 internal constant KEY_HASH = 0x8077df514608a09f83e4e8d300645594e5d7234665448ba83f51a50f842bd3d9;
    address internal constant BURN = 0x000000000000000000000000000000000000dEaD;
    // The prison was deployed in block 26,428,270.
    uint256 internal constant FORK_BLOCK = 26_450_000;
    uint256 internal constant FIELD = 4;
    // The prison's TokenStatus.Available: received and waiting to be drawn.
    uint8 internal constant PRISON_AVAILABLE = 1;

    IERC721 internal warriors = IERC721(WARRIORS);
    uint256[] internal tokens;
    address[] internal holders;

    /**
     * @notice The deploy script accepts the real contracts, wires them in, and the event can be created.
     */
    function testFork_DeployScriptWiresTheRealContracts() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        IVRFCoordinatorV2Plus coordinator = IVRFCoordinatorV2Plus(COORDINATOR);
        uint256 subId = coordinator.createSubscription();

        DeployMuscleMountain deployer = new DeployMuscleMountain();
        DeployMuscleMountain.Settings memory settings = DeployMuscleMountain.Settings({
            owner: address(this),
            warriors: WARRIORS,
            prison: PRISON,
            vrf: MuscleMountain.VRFConfig(COORDINATOR, subId, KEY_HASH, 200_000, 10, true)
        });
        deployer.check(settings);
        MuscleMountain mountain = deployer.deploy(settings);
        assertEq(mountain.owner(), address(this));
        assertEq(address(mountain.warriors()), WARRIORS);
        assertEq(mountain.prison(), PRISON);
        assertEq(mountain.subscriptionId(), subId);

        CreateSeason scheduler = new CreateSeason();
        scheduler.checkPrison(mountain);
        vm.mockCall(PRISON, abi.encodeCall(IForgottenPrison.closed, ()), abi.encode(true));
        vm.expectRevert(bytes("Prison is closed"));
        scheduler.checkPrison(mountain);
        vm.clearMockedCalls();
        uint256 seasonId = mountain.createSeason(scheduler.proposedRules(uint64(block.timestamp), 2 days));
        MuscleMountain.Season memory season = mountain.getSeason(seasonId);
        assertEq(season.config.minEntrants, 32);
        assertEq(season.config.deathBps[0], 3000);
        assertEq(season.config.prisonBps[4], 500);
        assertEq(season.signupEnd, 0);

        // Mixed-up addresses are refused before anything is deployed.
        settings.prison = WARRIORS;
        vm.expectRevert(bytes("PRISON_AUCTION does not take these Warriors"));
        deployer.check(settings);
        settings.prison = PRISON;
        settings.warriors = PRISON;
        vm.expectRevert(bytes("WARRIOR_COLLECTION is not the Forgotten Runes Warriors"));
        deployer.check(settings);
    }

    /**
     * @notice Run both scripts whole, as on launch day, and meet every refusal along the way.
     */
    function testFork_ScriptsRunFromDeployToSchedule() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        IVRFCoordinatorV2Plus coordinator = IVRFCoordinatorV2Plus(COORDINATOR);
        // The account scripts broadcast from by default.
        address owner = DEFAULT_SENDER;
        address keeper = makeAddr("keeper");
        vm.deal(owner, 1 ether);
        vm.etch(owner, address(new ScriptRunner()).code);
        vm.prank(owner);
        uint256 subId = coordinator.createSubscription();
        vm.setEnv("MOUNTAIN_OWNER", vm.toString(owner));
        vm.setEnv("WARRIOR_COLLECTION", vm.toString(WARRIORS));
        vm.setEnv("PRISON_AUCTION", vm.toString(PRISON));
        vm.setEnv("VRF_COORDINATOR", vm.toString(COORDINATOR));
        vm.setEnv("VRF_KEY_HASH", vm.toString(KEY_HASH));
        vm.setEnv("KEEPER_ADDRESS", vm.toString(keeper));
        vm.setEnv("SIGNUP_START", vm.toString(block.timestamp + 1 hours));

        DeployMuscleMountain deployer = new DeployMuscleMountain();
        vm.setEnv("VRF_SUBSCRIPTION_ID", vm.toString(subId + 1));
        _refused(address(deployer), owner, "VRF subscription does not exist");
        vm.setEnv("VRF_SUBSCRIPTION_ID", vm.toString(subId));
        vm.setEnv("MOUNTAIN_OWNER", vm.toString(address(this)));
        _refused(address(deployer), owner, "VRF subscription belongs to another wallet");
        vm.setEnv("MOUNTAIN_OWNER", vm.toString(owner));
        vm.setEnv("VRF_KEY_HASH", vm.toString(bytes32(uint256(1))));
        _refused(address(deployer), owner, "VRF_KEY_HASH is not the 200 gwei lane");
        vm.setEnv("VRF_KEY_HASH", vm.toString(KEY_HASH));
        (bool ok, bytes memory data) = ScriptRunner(owner).start(address(deployer));
        assertTrue(ok);
        MuscleMountain mountain = MuscleMountain(abi.decode(data, (address)));
        assertEq(mountain.owner(), owner);

        CreateSeason scheduler = new CreateSeason();
        vm.setEnv("MUSCLE_MOUNTAIN_ADDRESS", vm.toString(keeper));
        _refused(address(scheduler), owner, "MUSCLE_MOUNTAIN_ADDRESS is not a contract");
        vm.setEnv("MUSCLE_MOUNTAIN_ADDRESS", vm.toString(address(mountain)));
        vm.chainId(11155111);
        _refused(address(scheduler), owner, "Not Ethereum mainnet");
        vm.chainId(1);
        vm.setEnv("VRF_SUBSCRIPTION_ID", "1");
        _refused(address(scheduler), owner, "The tournament was deployed with other settings");
        vm.setEnv("VRF_SUBSCRIPTION_ID", vm.toString(subId));
        _refused(address(scheduler), owner, "Add the tournament as a consumer of the VRF subscription");
        vm.startPrank(owner);
        coordinator.addConsumer(subId, address(mountain));
        coordinator.fundSubscriptionWithNative{value: 0.09 ether}(subId);
        vm.stopPrank();
        _refused(address(scheduler), owner, "Fund the VRF subscription with at least 0.1 ETH");
        vm.prank(owner);
        coordinator.fundSubscriptionWithNative{value: 0.06 ether}(subId);
        _refused(address(scheduler), owner, "KEEPER_ADDRESS has no ETH for gas");
        vm.deal(keeper, 0.02 ether);
        vm.setEnv("SIGNUP_START", vm.toString(block.timestamp - 1));
        _refused(address(scheduler), owner, "SIGNUP_START is in the past");
        vm.setEnv("SIGNUP_START", vm.toString((block.timestamp + 1 hours) * 1000));
        _refused(address(scheduler), owner, "SIGNUP_START is over 30 days away; use Unix seconds");
        assertEq(mountain.currentSeason(), 0);

        uint256 start = block.timestamp + 1 hours;
        vm.setEnv("SIGNUP_START", vm.toString(start));
        (ok,) = ScriptRunner(owner).start(address(scheduler));
        assertTrue(ok);
        assertEq(mountain.keeper(), keeper);
        MuscleMountain.Season memory season = mountain.getSeason(1);
        assertEq(season.config.signupStart, start);
        assertEq(season.config.roundInterval, 1 days);
        assertEq(season.config.minEntrants, 32);
    }

    /**
     * @dev Run a whole script and expect it to stop with this message.
     */
    function _refused(address script, address sender, string memory reason) private {
        (bool ok, bytes memory data) = ScriptRunner(sender).start(script);
        assertFalse(ok, reason);
        assertEq(data, abi.encodeWithSignature("Error(string)", reason));
    }

    /**
     * @notice With certain imprisonment, every loser ends up in the real prison's auction stock.
     */
    function testFork_LosersReachTheRealPrison() external {
        vm.createSelectFork(vm.envString("MAINNET_RPC_URL"), FORK_BLOCK);
        IForgottenPrison prison = IForgottenPrison(PRISON);
        assertFalse(prison.closed());
        MockVRFCoordinator vrf = new MockVRFCoordinator();
        MuscleMountain mountain = new MuscleMountain(
            address(this),
            WARRIORS,
            PRISON,
            MuscleMountain.VRFConfig(address(vrf), 1, bytes32(uint256(1)), 200_000, 3, true)
        );
        uint256 seasonId = SmallField.create(
            mountain,
            MuscleMountain.SeasonConfig({
                signupStart: uint64(block.timestamp),
                roundInterval: 1 days,
                minEntrants: 2,
                deathBps: [uint16(0), 0, 0, 0, 0],
                prisonBps: [uint16(10_000), 10_000, 10_000, 10_000, 10_000]
            })
        );
        _pickWarriors();
        for (uint256 i = 0; i < FIELD; i++) {
            vm.prank(holders[i]);
            warriors.safeTransferFrom(holders[i], address(mountain), tokens[i]);
        }

        vm.warp(mountain.getSeason(seasonId).signupEnd);
        mountain.closeSignup();
        vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, 0xC311);
        mountain.seedBracket(type(uint256).max);
        while (mountain.getSeason(seasonId).status == MuscleMountain.SeasonStatus.Running) {
            vm.warp(mountain.getSeason(seasonId).nextRoundAt);
            mountain.startRound();
            vrf.fulfill(address(mountain), mountain.getSeason(seasonId).requestId, block.timestamp);
            mountain.resolveMatches(type(uint256).max);
        }

        assertEq(mountain.getSeason(seasonId).imprisoned, FIELD - 1);
        (, uint256 champion,) = mountain.championOf(seasonId);
        for (uint256 i = 0; i < FIELD; i++) {
            if (tokens[i] == champion) {
                assertEq(warriors.ownerOf(tokens[i]), address(mountain));
                continue;
            }
            assertEq(warriors.ownerOf(tokens[i]), PRISON);
            assertEq(prison.tokenStatus(WARRIORS, tokens[i]), PRISON_AVAILABLE);
            assertEq(
                uint256(mountain.entrantOf(seasonId, tokens[i]).status),
                uint256(MuscleMountain.EntrantStatus.Imprisoned)
            );
        }
    }

    /**
     * @dev Pick Warriors held by FIELD distinct wallets that are not contracts.
     */
    function _pickWarriors() private {
        for (uint256 id = 1; tokens.length < FIELD && id < 500; id++) {
            address holder;
            try warriors.ownerOf(id) returns (address current) {
                holder = current;
            } catch {
                continue;
            }
            if (holder.code.length != 0 || holder == BURN || holder == PRISON || _isHolder(holder)) continue;
            tokens.push(id);
            holders.push(holder);
        }
        assertEq(tokens.length, FIELD);
    }

    /**
     * @dev Whether a wallet already holds one of the chosen Warriors.
     */
    function _isHolder(address wallet) private view returns (bool) {
        for (uint256 i = 0; i < holders.length; i++) {
            if (holders[i] == wallet) return true;
        }
        return false;
    }
}
