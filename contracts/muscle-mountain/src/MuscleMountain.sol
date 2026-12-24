/**
 * SPDX-License-Identifier: MIT
 */
pragma solidity 0.8.30;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {VRFConsumerBaseV2} from "@chainlink/contracts/src/v0.8/vrf/VRFConsumerBaseV2.sol";
import {
    IVRFCoordinatorV2Plus
} from "@chainlink/contracts/src/v0.8/vrf/dev/interfaces/IVRFCoordinatorV2Plus.sol";
import {VRFV2PlusClient} from "@chainlink/contracts/src/v0.8/vrf/dev/libraries/VRFV2PlusClient.sol";

/**
 * @title Forgotten Prison Status
 * @notice The part of the Forgotten Prison auction read when it refuses a Warrior.
 */
interface IPrisonStatus {
    /**
     * @notice Whether the auction has shut down for good and refuses all stock.
     */
    function closed() external view returns (bool);
}

/**
 * @notice Delegate.xyz v2 checks wallet, collection and token grants in one call.
 */
interface IDelegateRegistryV2 {
    /**
     * @notice Check the delegate's rights from the holder for one ERC-721. Zero rights means full grants only.
     */
    function checkDelegateForERC721(
        address delegate,
        address holder,
        address collection,
        uint256 tokenId,
        bytes32 rights
    ) external view returns (bool);
}

/**
 * @notice Delegate.xyz v1 supports existing wallet, collection and token grants.
 */
interface IDelegateRegistryV1 {
    /**
     * @notice Check whether the holder delegated this token or a broader scope to the wallet.
     */
    function checkDelegateForToken(address delegate, address holder, address collection, uint256 tokenId)
        external
        view
        returns (bool);
}

/**
 * @title King of the Mountain (Muscle Mountain)
 * @notice One-time single-elimination tournament for Forgotten Runes Warriors. Holders enter any number of
 *   Warriors, with no cap on the field, by transferring them here during sign-up. Entries are final once the field
 *   reaches the minimum. Every match is a fair coin flip, and the loser rolls
 *   against a death chance that rises toward the final: a fallen Warrior is sent to the burn address, a
 *   surviving loser is imprisoned or freed. Only the original holder can claim a freed Warrior or champion,
 *   even when an approved operator or Delegate.xyz wallet entered it.
 * @dev Chainlink VRF supplies one random word to seed each bracket and one per round. The owner or keeper
 *   advances a season: close sign-up, seed the bracket, start a round, and resolve matches in batches. Once
 *   a move has been due for MOVE_GRACE, anyone may make it, so the event cannot be held hostage. The owner
 *   schedules seasons and may abort one only while no randomness is pending or revealed; the owner can never
 *   choose a winner, seed, pairing, or which Warrior falls, and can never move an entered Warrior except back
 *   to its owner's claim.
 */
contract MuscleMountain is Ownable2Step, ReentrancyGuardTransient, IERC721Receiver, VRFConsumerBaseV2 {
    using SafeCast for uint256;

    /**
     * @notice Fixed Ethereum mainnet Delegate.xyz registries.
     */
    IDelegateRegistryV2 public constant DELEGATE_V2 =
        IDelegateRegistryV2(0x00000000000000447e69651d841bD8D104Bed493);
    /**
     * @notice Legacy Ethereum mainnet registry for v1 grants.
     */
    IDelegateRegistryV1 public constant DELEGATE_V1 =
        IDelegateRegistryV1(0x00000000000076A84feF008CDAbe6409d2FE638B);

    /**
     * @notice Minimum configurable interval between full rounds, in seconds.
     */
    uint256 public constant MIN_ROUND_INTERVAL = 1 hours;
    /**
     * @notice Maximum configurable interval between full rounds, in seconds, so a mistaken interval can neither
     *   strand the field nor overflow the next round's start time. The final waits twice the interval, so at
     *   most 60 days.
     */
    uint256 public constant MAX_ROUND_INTERVAL = 30 days;
    /**
     * @dev Opening night pauses only briefly between the play-ins and the first full round.
     */
    uint256 private constant PLAY_IN_BREAK = 15 minutes;
    /**
     * @dev Round intervals between the semifinals and the final, so the finalists arrive well rested.
     */
    uint256 private constant FINAL_REST_INTERVALS = 2;
    /**
     * @notice Delay in seconds after which a season that cannot progress may be aborted by anyone.
     */
    uint256 public constant STALL_TIMEOUT = 7 days;
    /**
     * @notice Smallest field any season may be configured to run with.
     */
    uint256 public constant MIN_ENTRANTS = 32;
    /**
     * @notice Seconds sign-up stays open after the field reaches the minimum, so latecomers can join.
     */
    uint256 public constant SIGNUP_GRACE = 24 hours;
    /**
     * @notice Seconds a move must be overdue before anyone, not just the owner or keeper, may make it.
     */
    uint256 public constant MOVE_GRACE = 24 hours;
    /**
     * @notice Denominator for death chances expressed in basis points.
     */
    uint256 public constant BPS = 10_000;
    /**
     * @notice Number of death-chance tiers: final, semifinals, quarterfinals, round of 16, earlier rounds.
     */
    uint256 public constant DEATH_TIERS = 5;
    /**
     * @notice Address that receives fallen Warriors. Nobody controls it, so the transfer is a burn.
     */
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;
    /**
     * @notice Gas that must remain before each hand-off to the Forgotten Prison, so a caller cannot starve
     *   the transfer of gas and have a refusal free a Warrior the dice imprisoned. The real prison uses
     *   about 160,000 to accept a Warrior.
     */
    uint256 public constant PRISON_TRANSFER_GAS = 500_000;

    /**
     * @notice Lifecycle of a season.
     * @dev Signup accepts entries until its countdown ends. Seeding waits for and applies the bracket shuffle.
     *   Running plays rounds. Finished and Aborted are terminal.
     */
    enum SeasonStatus {
        None,
        Signup,
        Seeding,
        Running,
        Finished,
        Aborted
    }

    /**
     * @notice State of one entered Warrior within a season.
     * @dev Entered covers sign-up and every round survived. Eliminated (freed) and Champion await a claim;
     *   Fallen is burned; Imprisoned was handed to the Forgotten Prison's auction; Returned has been claimed
     *   back by its owner.
     */
    enum EntrantStatus {
        None,
        Entered,
        Eliminated,
        Fallen,
        Champion,
        Returned,
        Imprisoned
    }

    /**
     * @notice What happened to the loser of a fought match.
     */
    enum LoserFate {
        Freed,
        Fell,
        Imprisoned
    }

    /**
     * @notice Holders and ERC-721 operators transfer directly. Registry delegates use enterFor.
     */
    enum EntryAccess {
        None,
        Holder,
        Operator,
        Delegate
    }

    /**
     * @notice Transfer permission the Warriors collection gives this tournament.
     */
    enum TransferApproval {
        None,
        Token,
        Collection
    }

    /**
     * @notice Immutable Chainlink V2.5 subscription configuration supplied at deployment.
     * @dev callbackGasLimit is gas, requestConfirmations is blocks, and nativePayment selects ETH instead of
     *   LINK billing.
     */
    struct VRFConfig {
        address coordinator;
        uint256 subscriptionId;
        bytes32 keyHash;
        uint32 callbackGasLimit;
        uint16 requestConfirmations;
        bool nativePayment;
    }

    /**
     * @notice Rules of one season, fixed when the season is created.
     * @dev Timestamps are Unix seconds and roundInterval applies after full rounds, and
     *   FINAL_REST_INTERVALS times over before the final. Sign-up has no fixed end: it closes
     *   SIGNUP_GRACE after minEntrants Warriors are entered, and stays open until then. minEntrants is at least
     *   MIN_ENTRANTS. deathBps and prisonBps are indexed by
     *   rounds remaining: 0 is the final, 1 the semifinals, 2 the quarterfinals, 3 the round of 16, and 4
     *   every earlier round. In each tier death plus prison is at most BPS; the rest is freedom.
     */
    struct SeasonConfig {
        uint64 signupStart;
        uint64 roundInterval;
        uint16 minEntrants;
        uint16[5] deathBps;
        uint16[5] prisonBps;
    }

    /**
     * @notice Progress and results of one season.
     * @dev signupEnd is zero until the field reaches minEntrants, then the end of sign-up. Once it is set no
     *   Warrior can be withdrawn, so it never changes again. round is zero while seeding and one-based while
     *   running. cursor counts remaining shuffle steps
     *   while seeding and the next match index while running. requestId is zero when no randomness is
     *   requested for the current step. champion is an entrant index plus one, zero until crowned.
     */
    struct Season {
        SeasonConfig config;
        SeasonStatus status;
        uint8 totalRounds;
        uint8 round;
        bool randomnessReady;
        uint32 bracketSize;
        uint32 byes;
        uint32 cursor;
        uint32 fallen;
        uint32 imprisoned;
        uint64 requestedAt;
        uint64 nextRoundAt;
        uint64 signupEnd;
        uint64 readyAt;
        uint256 requestId;
        uint256 randomWord;
        uint256 champion;
    }

    /**
     * @notice One Warrior entered in a season and its holder at entry, who alone can withdraw or claim it.
     * @dev roundOut is the one-based round in which the Warrior was eliminated or fell, zero otherwise.
     */
    struct Entrant {
        uint256 tokenId;
        address owner;
        EntrantStatus status;
        uint8 roundOut;
    }

    /**
     * @notice The coordinator or a VRF setting is unsupported or invalid.
     */
    error InvalidConfiguration();
    /**
     * @notice Season rules are invalid.
     */
    error InvalidSeasonConfig();
    /**
     * @notice A recipient is zero or this contract.
     */
    error InvalidRecipient();
    /**
     * @notice The previous season has not reached a terminal state.
     */
    error SeasonActive();
    /**
     * @notice The tournament has already been held: a season finished with a champion.
     */
    error EventHeld();
    /**
     * @notice The season is not in the state this action requires.
     */
    error WrongStatus();
    /**
     * @notice Sign-up is not open at this time.
     */
    error SignupNotOpen();
    /**
     * @notice The field has reached the minimum, so entries are final.
     */
    error EntriesLocked();
    /**
     * @notice Sign-up has not ended yet.
     */
    error SignupOpen();
    /**
     * @notice Only Warriors can be entered.
     */
    error NotWarrior();
    /**
     * @notice The caller lacks an active delegation from the current Warrior holder.
     */
    error NotEntryDelegate();
    /**
     * @notice The holder must approve the tournament to transfer this Warrior for a registry delegate.
     */
    error EntryApprovalRequired();
    /**
     * @notice The Warrior is not held by this contract.
     */
    error NotHeld(uint256 tokenId);
    /**
     * @notice The Warrior is not entered in the season.
     */
    error NotEntrant(uint256 tokenId);
    /**
     * @notice The caller did not enter this Warrior.
     */
    error NotEntrantOwner();
    /**
     * @notice The Warrior cannot be claimed in its current state.
     */
    error NotClaimable(uint256 tokenId);
    /**
     * @notice Randomness for the current step is already requested or revealed.
     */
    error RandomnessPending();
    /**
     * @notice Randomness for the current step has not arrived.
     */
    error RandomnessNotReady();
    /**
     * @notice The next round cannot start yet.
     */
    error TooEarly();
    /**
     * @notice The season is progressing and cannot be aborted.
     */
    error CannotAbort();
    /**
     * @notice A batch size of zero was supplied.
     */
    error ZeroBatch();
    /**
     * @notice The Warrior is held for a season and cannot be rescued.
     */
    error InCustody(uint256 tokenId);

    /**
     * @notice Too little gas remains to hand a Warrior to the Forgotten Prison; retry with a higher limit.
     */
    error InsufficientGas();

    /**
     * @notice The prison refused a Warrior although its auction is open, as it does during its own calls;
     *   settle the match in a separate transaction.
     */
    error PrisonBusy();

    /**
     * @notice Only the owner or keeper may make this move until it has been due for MOVE_GRACE.
     */
    error NotKeeper();

    /**
     * @notice A season was scheduled.
     */
    event SeasonCreated(uint256 indexed seasonId, SeasonConfig config);
    /**
     * @notice A Warrior was entered by its owner.
     */
    event Entered(uint256 indexed seasonId, uint256 indexed tokenId, address indexed owner);
    /**
     * @notice A Warrior left during sign-up and was returned.
     */
    event Withdrawn(
        uint256 indexed seasonId, uint256 indexed tokenId, address indexed owner, address recipient
    );
    /**
     * @notice The field reached the minimum: every entry is now final and sign-up closes at signupEnd.
     */
    event SignupCountdownStarted(uint256 indexed seasonId, uint256 signupEnd);
    /**
     * @notice Sign-up ended with enough entrants and the bracket shape was fixed.
     */
    event SignupClosed(uint256 indexed seasonId, uint256 entrants, uint256 bracketSize, uint256 byes);
    /**
     * @notice Randomness was requested for the bracket (round zero) or a round.
     */
    event RandomnessRequested(uint256 indexed seasonId, uint256 indexed round, uint256 requestId);
    /**
     * @notice Randomness arrived for the bracket (round zero) or a round.
     */
    event RandomnessReceived(uint256 indexed seasonId, uint256 indexed round, uint256 randomWord);
    /**
     * @notice The bracket shuffle is complete and round one may start.
     */
    event BracketSeeded(uint256 indexed seasonId);
    /**
     * @notice A Warrior drew a first-round bye and advanced without fighting.
     */
    event ByeAdvanced(uint256 indexed seasonId, uint256 indexed tokenId);
    /**
     * @notice A match was decided. matchSeed is the randomness the site uses to replay the fight.
     */
    event MatchResolved(
        uint256 indexed seasonId,
        uint256 indexed round,
        uint256 matchIndex,
        uint256 winnerTokenId,
        uint256 loserTokenId,
        LoserFate loserFate,
        bytes32 matchSeed
    );
    /**
     * @notice A losing Warrior died and was sent to the burn address.
     */
    event WarriorFell(
        uint256 indexed seasonId, uint256 indexed round, uint256 indexed tokenId, address owner
    );
    /**
     * @notice Every match of a round is decided and the next round may start at nextRoundAt.
     */
    event RoundCompleted(uint256 indexed seasonId, uint256 indexed round, uint256 nextRoundAt);
    /**
     * @notice A losing Warrior was sent to the Forgotten Prison's auction.
     */
    event WarriorImprisoned(
        uint256 indexed seasonId, uint256 indexed round, uint256 indexed tokenId, address owner
    );
    /**
     * @notice The closed prison refused a Warrior, so it was freed instead and is claimable by its owner.
     */
    event PrisonRefused(uint256 indexed seasonId, uint256 indexed tokenId);
    /**
     * @notice The last Warrior standing was crowned.
     */
    event ChampionCrowned(uint256 indexed seasonId, uint256 indexed tokenId, address indexed owner);
    /**
     * @notice An eliminated, champion, or refunded Warrior was claimed back by its owner.
     */
    event WarriorReturned(
        uint256 indexed seasonId, uint256 indexed tokenId, address indexed owner, address recipient
    );
    /**
     * @notice A season was aborted; every Warrior still entered is claimable.
     */
    event SeasonAborted(uint256 indexed seasonId, bool byOwner);
    /**
     * @notice A Warrior sent here without entering was returned by the owner.
     */
    event StrayRescued(uint256 indexed tokenId, address indexed recipient);

    /**
     * @notice The account allowed to advance seasons alongside the owner changed.
     */
    event KeeperChanged(address indexed previousKeeper, address indexed newKeeper);

    /**
     * @notice The Forgotten Runes Warriors collection.
     */
    IERC721 public immutable warriors;
    /**
     * @notice Chainlink VRF V2.5 coordinator that fulfills requests.
     */
    IVRFCoordinatorV2Plus public immutable coordinator;
    /**
     * @notice Forgotten Prison auction that receives imprisoned Warriors as auction stock.
     */
    address public immutable prison;
    /**
     * @notice Subscription billed for randomness.
     */
    uint256 public immutable subscriptionId;
    /**
     * @notice VRF gas lane key hash.
     */
    bytes32 public immutable keyHash;
    /**
     * @notice Gas forwarded to the randomness callback.
     */
    uint32 public immutable callbackGasLimit;
    /**
     * @notice Block confirmations before fulfillment.
     */
    uint16 public immutable requestConfirmations;
    /**
     * @notice Whether VRF is billed in ETH instead of LINK.
     */
    bool public immutable nativePayment;

    /**
     * @notice Account that advances seasons alongside the owner; zero until the owner sets one.
     */
    address public keeper;
    /**
     * @notice Most recently created season, zero before the first.
     */
    uint256 public currentSeason;
    /**
     * @notice Season that holds each Warrior in custody, zero when it is not held for a season.
     */
    mapping(uint256 tokenId => uint256 seasonId) public custodySeason;
    /**
     * @notice Random word delivered for each season step; step zero seeds the bracket.
     */
    mapping(uint256 seasonId => mapping(uint256 round => uint256)) public roundWord;

    mapping(uint256 seasonId => Season) private _seasons;
    mapping(uint256 seasonId => Entrant[]) private _entrants;
    mapping(uint256 seasonId => mapping(uint256 tokenId => uint256)) private _entrantIndex;
    mapping(uint256 seasonId => mapping(uint256 position => uint256)) private _order;
    mapping(uint256 seasonId => mapping(uint256 round => uint256[])) private _slots;

    /**
     * @notice Bind the Warriors collection, Forgotten Prison, VRF settings, and initial owner.
     * @dev Reverts with InvalidConfiguration for a codeless collection, prison or coordinator, a zero subscription or
     *   key hash, or callback gas and confirmation counts outside Chainlink's practical ranges.
     * @param initialOwner Account that schedules seasons.
     * @param warriorCollection Warriors ERC721 address.
     * @param prisonAuction Forgotten Prison auction address.
     * @param config Chainlink VRF V2.5 subscription settings.
     */
    constructor(
        address initialOwner,
        address warriorCollection,
        // The code-length check below already rules out the zero address.
        // forge-lint: disable-next-line(missing-zero-check)
        address prisonAuction,
        VRFConfig memory config
    ) Ownable(initialOwner) VRFConsumerBaseV2(config.coordinator) {
        require(
            warriorCollection.code.length != 0 && prisonAuction.code.length != 0
                && config.coordinator.code.length != 0 && config.subscriptionId != 0
                && config.keyHash != bytes32(0) && config.callbackGasLimit >= 100_000
                && config.callbackGasLimit <= 2_500_000 && config.requestConfirmations >= 3
                && config.requestConfirmations <= 200,
            InvalidConfiguration()
        );
        warriors = IERC721(warriorCollection);
        prison = prisonAuction;
        coordinator = IVRFCoordinatorV2Plus(config.coordinator);
        subscriptionId = config.subscriptionId;
        keyHash = config.keyHash;
        callbackGasLimit = config.callbackGasLimit;
        requestConfirmations = config.requestConfirmations;
        nativePayment = config.nativePayment;
    }

    /**
     * @notice Set the account that advances seasons alongside the owner, or zero to leave it to the owner.
     * @dev Owner only. The keeper can only make moves that are already due; it cannot change any result.
     * @param newKeeper New keeper account.
     */
    function setKeeper(address newKeeper) external onlyOwner {
        emit KeeperChanged(keeper, newKeeper);
        // Zero is allowed: it leaves every move to the owner.
        // slither-disable-next-line missing-zero-check
        keeper = newKeeper;
    }

    /**
     * @notice Schedule the tournament. It is held once: after a season finishes with a champion no other
     *   season can be created. An aborted season may be rescheduled.
     * @dev Owner only. Rules are fixed for the season's lifetime. Reverts with SeasonActive while the
     *   previous season is not terminal, EventHeld once a season has finished, and InvalidSeasonConfig for
     *   invalid rules.
     * @param config Sign-up start, round spacing, minimum entrants, and death and prison chances by round.
     * @return seasonId Identifier of the new season.
     */
    function createSeason(SeasonConfig calldata config) external onlyOwner returns (uint256 seasonId) {
        uint256 previous = currentSeason;
        if (previous != 0) {
            SeasonStatus status = _seasons[previous].status;
            require(status != SeasonStatus.Finished, EventHeld());
            require(_isTerminal(status), SeasonActive());
        }
        require(
            config.roundInterval >= MIN_ROUND_INTERVAL && config.roundInterval <= MAX_ROUND_INTERVAL
                && config.minEntrants >= MIN_ENTRANTS,
            InvalidSeasonConfig()
        );
        uint256 riskiest = 0;
        for (uint256 i = 0; i < DEATH_TIERS; i++) {
            uint256 risk = uint256(config.deathBps[i]) + config.prisonBps[i];
            if (risk > riskiest) riskiest = risk;
        }
        require(riskiest <= BPS, InvalidSeasonConfig());
        seasonId = previous + 1;
        currentSeason = seasonId;
        Season storage season = _seasons[seasonId];
        season.config = config;
        season.status = SeasonStatus.Signup;
        emit SeasonCreated(seasonId, config);
    }

    /**
     * @notice Look up the entry route for a wallet independently of the sign-up window.
     * @param wallet Prospective sender.
     * @param tokenId Warrior to look up.
     * @return holder Current owner according to the Warriors collection.
     * @return access Direct transfer takes precedence over a registry delegation.
     * @return approval Whether the tournament may transfer the token on a delegate's request.
     */
    function entryAccess(address wallet, uint256 tokenId)
        external
        view
        returns (address holder, EntryAccess access, TransferApproval approval)
    {
        holder = warriors.ownerOf(tokenId);
        if (wallet == address(0) || holder == address(this)) return (holder, access, approval);
        address approved = warriors.getApproved(tokenId);
        approval = _transferApproval(holder, approved);
        if (wallet == holder) {
            access = EntryAccess.Holder;
        } else if (wallet == approved || warriors.isApprovedForAll(holder, wallet)) {
            access = EntryAccess.Operator;
        } else if (_delegated(wallet, holder, tokenId)) {
            access = EntryAccess.Delegate;
        }
    }

    /**
     * @notice Enter a Warrior as its holder's active Delegate.xyz wallet. The holder retains every claim.
     * @dev Delegation grants no transfer rights. The holder separately approves this tournament on Warriors.
     *   Only the tournament can receive this transfer. Record it through the same checks as a safe transfer.
     * @param seasonId Season reviewed by the delegate.
     * @param holder Expected current owner of the Warrior.
     * @param tokenId Warrior to enter.
     */
    function enterFor(uint256 seasonId, address holder, uint256 tokenId) external nonReentrant {
        require(seasonId == currentSeason, WrongStatus());
        require(
            holder != address(this) && holder != address(0) && warriors.ownerOf(tokenId) == holder
                && _delegated(msg.sender, holder, tokenId),
            NotEntryDelegate()
        );
        require(
            _transferApproval(holder, warriors.getApproved(tokenId)) != TransferApproval.None,
            EntryApprovalRequired()
        );
        _recordEntry(holder, tokenId);
        // The recipient is this contract. Avoid a second registration via the receiver callback.
        warriors.transferFrom(holder, address(this), tokenId);
        require(warriors.ownerOf(tokenId) == address(this), NotHeld(tokenId));
    }

    /**
     * @dev Return the scope of the tournament's ERC-721 approval for a token.
     */
    function _transferApproval(address holder, address approved) private view returns (TransferApproval) {
        if (warriors.isApprovedForAll(holder, address(this))) return TransferApproval.Collection;
        return approved == address(this) ? TransferApproval.Token : TransferApproval.None;
    }

    /**
     * @dev Check live grants only. Ignore rights restricted to other uses. Local chains may lack registries.
     */
    function _delegated(address wallet, address holder, uint256 tokenId) private view returns (bool) {
        return (address(DELEGATE_V2).code.length != 0
                && DELEGATE_V2.checkDelegateForERC721(wallet, holder, address(warriors), tokenId, bytes32(0)))
            || (address(DELEGATE_V1).code.length != 0
                && DELEGATE_V1.checkDelegateForToken(wallet, holder, address(warriors), tokenId));
    }

    /**
     * @notice Enter a Warrior by safe-transferring it to this contract during sign-up.
     * @dev Called by the Warriors collection. The previous owner (from) becomes the entrant. Reverts, which
     *   returns the Warrior to its sender, outside sign-up or for other collections. A wallet may enter
     *   any number of Warriors, and the field has no cap. The entry that reaches the minimum starts the
     *   countdown and makes every entry final, including its own and those that follow. The collection enforces
     *   holder, token approval or operator authorization before this callback and clears token approval on transfer.
     * @param from Holder immediately before the transfer.
     * @param tokenId Warrior being entered.
     * @return ERC721 receiver acceptance selector.
     */
    function onERC721Received(address, address from, uint256 tokenId, bytes calldata)
        external
        nonReentrant
        returns (bytes4)
    {
        require(msg.sender == address(warriors), NotWarrior());
        require(from != address(0) && from != address(this), NotWarrior());
        require(warriors.ownerOf(tokenId) == address(this), NotHeld(tokenId));
        _recordEntry(from, tokenId);
        return IERC721Receiver.onERC721Received.selector;
    }

    /**
     * @dev Register a Warrior for its holder and apply the shared entry lock. Both callers verify custody.
     */
    function _recordEntry(address from, uint256 tokenId) private {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(
            season.status == SeasonStatus.Signup && block.timestamp >= season.config.signupStart
                && _signupRunning(season),
            SignupNotOpen()
        );
        Entrant[] storage entrants = _entrants[seasonId];
        entrants.push(Entrant(tokenId, from, EntrantStatus.Entered, 0));
        _entrantIndex[seasonId][tokenId] = entrants.length;
        custodySeason[tokenId] = seasonId;
        emit Entered(seasonId, tokenId, from);
        if (season.signupEnd == 0 && entrants.length >= season.config.minEntrants) {
            uint256 signupEnd = block.timestamp + SIGNUP_GRACE;
            season.signupEnd = signupEnd.toUint64();
            emit SignupCountdownStarted(seasonId, signupEnd);
        }
    }

    /**
     * @notice Leave the current season and take the Warrior back, before the field reaches the minimum.
     * @dev Only the recorded holder, never a delegate. Reverts with EntriesLocked from the moment the field
     *   reaches the minimum, so nobody can shrink the field or restart the countdown.
     * @param tokenId Entered Warrior.
     * @param recipient Address receiving the Warrior.
     */
    function withdraw(uint256 tokenId, address recipient) external nonReentrant {
        _checkRecipient(recipient);
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(season.status == SeasonStatus.Signup, SignupNotOpen());
        require(season.signupEnd == 0, EntriesLocked());
        uint256 position = _entrantIndex[seasonId][tokenId];
        require(position != 0, NotEntrant(tokenId));
        Entrant[] storage entrants = _entrants[seasonId];
        address entrantOwner = entrants[position - 1].owner;
        require(msg.sender == entrantOwner, NotEntrantOwner());
        Entrant memory last = entrants[entrants.length - 1];
        entrants[position - 1] = last;
        _entrantIndex[seasonId][last.tokenId] = position;
        entrants.pop();
        delete _entrantIndex[seasonId][tokenId];
        delete custodySeason[tokenId];
        emit Withdrawn(seasonId, tokenId, entrantOwner, recipient);
        warriors.safeTransferFrom(address(this), recipient, tokenId);
    }

    /**
     * @notice End sign-up: fix the bracket and request its seed.
     * @dev The owner or keeper may call once the countdown started by the field reaching the minimum has run
     *   out, and anyone MOVE_GRACE after that. The
     *   field is then at least minEntrants, since entries are final once the countdown starts. The bracket is
     *   the next power of two at or above the entrant count, with the difference filled by first-round byes.
     */
    function closeSignup() external nonReentrant {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(season.status == SeasonStatus.Signup, WrongStatus());
        require(season.signupEnd != 0 && block.timestamp >= season.signupEnd, SignupOpen());
        _checkMover(season.signupEnd);
        uint256 count = _entrants[seasonId].length;
        uint256 size = 1;
        uint256 rounds = 0;
        while (size < count) {
            size <<= 1;
            rounds++;
        }
        season.status = SeasonStatus.Seeding;
        season.bracketSize = size.toUint32();
        season.totalRounds = rounds.toUint8();
        season.byes = (size - count).toUint32();
        season.cursor = (count - 1).toUint32();
        emit SignupClosed(seasonId, count, size, size - count);
        _requestRandomness(seasonId, season);
    }

    /**
     * @notice Apply up to maxSteps steps of the bracket shuffle once its seed has arrived.
     * @dev The owner or keeper, or anyone once the seed has been in for MOVE_GRACE. A Fisher-Yates shuffle of the entrants driven by the seed word; the final step
     *   opens round one immediately.
     * @param maxSteps Most shuffle steps to apply in this call.
     */
    function seedBracket(uint256 maxSteps) external nonReentrant {
        require(maxSteps != 0, ZeroBatch());
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(season.status == SeasonStatus.Seeding, WrongStatus());
        require(season.randomnessReady, RandomnessNotReady());
        _checkMover(season.readyAt);
        uint256 i = season.cursor;
        uint256 word = season.randomWord;
        mapping(uint256 => uint256) storage order = _order[seasonId];
        for (uint256 steps = 0; i != 0 && steps < maxSteps; steps++) {
            uint256 j = uint256(keccak256(abi.encode(word, i))) % (i + 1);
            if (j != i) {
                uint256 atI = _orderAt(order, i);
                order[i] = _orderAt(order, j);
                order[j] = atI;
            }
            i--;
        }
        season.cursor = i.toUint32();
        if (i == 0) {
            season.status = SeasonStatus.Running;
            season.round = 1;
            season.requestId = 0;
            season.randomnessReady = false;
            season.nextRoundAt = block.timestamp.toUint64();
            emit BracketSeeded(seasonId);
        }
    }

    /**
     * @notice Request randomness for the next round once it is due.
     * @dev The owner or keeper, or anyone once the round has been due for MOVE_GRACE, so a missing keeper
     *   cannot halt the season.
     */
    function startRound() external nonReentrant {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(season.status == SeasonStatus.Running, WrongStatus());
        require(season.requestId == 0, RandomnessPending());
        require(block.timestamp >= season.nextRoundAt, TooEarly());
        _checkMover(season.nextRoundAt);
        _requestRandomness(seasonId, season);
    }

    /**
     * @notice Decide up to maxMatches matches of the current round once its randomness has arrived.
     * @dev The owner or keeper, or anyone once the round's randomness has been in for MOVE_GRACE. Each match's seed is derived from the round word and the match index. The loser
     *   of a fought match rolls once: under the death chance it dies and is sent to BURN_ADDRESS; under death
     *   plus prison it is sent to the Forgotten Prison; otherwise it is freed and becomes claimable. If the
     *   prison's auction has closed, that Warrior is freed instead, so a shutdown cannot block a round. A
     *   refusal while the auction is open reverts with PrisonBusy: the prison refuses everything during its
     *   own calls, so settling from inside one would otherwise free Warriors the dice imprisoned. Reverts with InsufficientGas when less than PRISON_TRANSFER_GAS remains
     *   before a prison hand-off. A bye advances without a roll. Completing the final crowns the champion.
     * @param maxMatches Most matches to decide in this call.
     */
    function resolveMatches(uint256 maxMatches) external nonReentrant {
        require(maxMatches != 0, ZeroBatch());
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(season.status == SeasonStatus.Running, WrongStatus());
        require(season.randomnessReady, RandomnessNotReady());
        _checkMover(season.readyAt);
        uint256 round = season.round;
        uint256 matchCount = uint256(season.bracketSize) >> round;
        uint256 tier = _tier(season.totalRounds, round);
        uint256 deathBps = season.config.deathBps[tier];
        uint256 jailBps = deathBps + season.config.prisonBps[tier];
        uint256 next = season.cursor;
        uint256 end = maxMatches < matchCount - next ? next + maxMatches : matchCount;
        uint256[] storage winners = _slots[seasonId][round + 1];
        uint256[] memory burns = new uint256[](end - next);
        uint256 burnCount = 0;
        uint256[] memory jailed = new uint256[](end - next);
        uint256 jailCount = 0;
        for (; next < end; next++) {
            (uint256 a, uint256 b) = _pairing(seasonId, season, round, next);
            if (b == 0) {
                winners.push(a);
                emit ByeAdvanced(seasonId, _entrants[seasonId][a - 1].tokenId);
                continue;
            }
            bytes32 seed = keccak256(abi.encode(season.randomWord, next));
            (uint256 winner, uint256 loser) = uint256(seed) & 1 == 0 ? (a, b) : (b, a);
            winners.push(winner);
            uint256 roll = (uint256(seed) >> 128) % BPS;
            LoserFate fate =
                roll < deathBps ? LoserFate.Fell : roll < jailBps ? LoserFate.Imprisoned : LoserFate.Freed;
            uint256 loserToken = _settleLoser(seasonId, season, round, loser - 1, fate);
            if (fate == LoserFate.Fell) burns[burnCount++] = loserToken;
            else if (fate == LoserFate.Imprisoned) jailed[jailCount++] = loserToken;
            emit MatchResolved(
                seasonId, round, next, _entrants[seasonId][winner - 1].tokenId, loserToken, fate, seed
            );
        }
        season.cursor = next.toUint32();
        if (next == matchCount) _completeRound(seasonId, season, round, winners);
        for (uint256 i = 0; i < burnCount; i++) {
            // Bounded by maxMatches, and the target is the immutable Warriors collection. Every entry point
            // is nonReentrant, so the later prison refusal bookkeeping cannot be reentered.
            // forge-lint: disable-next-line(calls-loop, reentrancy-no-eth)
            warriors.transferFrom(address(this), BURN_ADDRESS, burns[i]);
        }
        for (uint256 i = 0; i < jailCount; i++) {
            // Bounded by maxMatches; the prison is immutable. A closed prison frees the Warrior rather than
            // blocking the round, so the call must not be able to fail for lack of gas.
            require(gasleft() >= PRISON_TRANSFER_GAS, InsufficientGas());
            // forge-lint: disable-next-line(calls-loop, reentrancy-no-eth)
            try warriors.safeTransferFrom(address(this), prison, jailed[i]) {}
            catch {
                // forge-lint: disable-next-line(calls-loop)
                require(IPrisonStatus(prison).closed(), PrisonBusy());
                _release(seasonId, season, jailed[i]);
            }
        }
    }

    /**
     * @notice Claim back a Warrior that is eliminated, crowned, or refunded by an aborted season.
     * @dev Only the recorded holder, never a delegate. Each Warrior can be claimed once per season.
     * @param seasonId Season the Warrior was entered in.
     * @param tokenId Warrior to claim.
     * @param recipient Address receiving the Warrior.
     */
    function claim(uint256 seasonId, uint256 tokenId, address recipient) external nonReentrant {
        _checkRecipient(recipient);
        uint256 position = _entrantIndex[seasonId][tokenId];
        require(position != 0, NotEntrant(tokenId));
        Entrant storage entrant = _entrants[seasonId][position - 1];
        require(msg.sender == entrant.owner, NotEntrantOwner());
        SeasonStatus status = _seasons[seasonId].status;
        EntrantStatus state = entrant.status;
        require(
            state == EntrantStatus.Eliminated
                || (state == EntrantStatus.Champion && status == SeasonStatus.Finished)
                || (state == EntrantStatus.Entered && status == SeasonStatus.Aborted),
            NotClaimable(tokenId)
        );
        entrant.status = EntrantStatus.Returned;
        delete custodySeason[tokenId];
        emit WarriorReturned(seasonId, tokenId, entrant.owner, recipient);
        warriors.safeTransferFrom(address(this), recipient, tokenId);
    }

    /**
     * @notice Abort a season that cannot progress, making every entered Warrior claimable.
     * @dev Anyone may call after STALL_TIMEOUT when a finished sign-up countdown was never closed, randomness never arrived,
     *   or a due round was never started. Revealed randomness can always be applied, so it never stalls.
     */
    function abortStalledSeason() external nonReentrant {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        SeasonStatus status = season.status;
        bool stalled = false;
        if (status == SeasonStatus.Signup) {
            // A field still short of the minimum waits as long as it takes; only a sign-up whose countdown
            // ran out without anyone closing it counts as stalled.
            stalled = season.signupEnd != 0 && block.timestamp >= uint256(season.signupEnd) + STALL_TIMEOUT;
        } else if (status == SeasonStatus.Seeding || status == SeasonStatus.Running) {
            if (season.requestId != 0 && !season.randomnessReady) {
                stalled = block.timestamp >= uint256(season.requestedAt) + STALL_TIMEOUT;
            } else if (status == SeasonStatus.Running && season.requestId == 0) {
                stalled = block.timestamp >= uint256(season.nextRoundAt) + STALL_TIMEOUT;
            }
        }
        require(stalled, CannotAbort());
        _abort(seasonId, season, false);
    }

    /**
     * @notice Emergency stop by the owner, making every entered Warrior claimable.
     * @dev Owner only, and only during sign-up or between rounds, when no randomness is requested or revealed,
     *   so the owner can never react to a known or imminent result.
     */
    function abortSeason() external nonReentrant onlyOwner {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        require(
            season.status == SeasonStatus.Signup
                || (season.status == SeasonStatus.Running && season.requestId == 0),
            CannotAbort()
        );
        _abort(seasonId, season, true);
    }

    /**
     * @notice Return a Warrior that reached this contract without being entered, such as by a plain transfer.
     * @dev Owner only. Reverts for any Warrior held for a season.
     * @param tokenId Stray Warrior.
     * @param recipient Address receiving it, normally the sender of the stray transfer.
     */
    function rescueStray(uint256 tokenId, address recipient) external nonReentrant onlyOwner {
        _checkRecipient(recipient);
        require(custodySeason[tokenId] == 0, InCustody(tokenId));
        require(warriors.ownerOf(tokenId) == address(this), NotHeld(tokenId));
        emit StrayRescued(tokenId, recipient);
        warriors.safeTransferFrom(address(this), recipient, tokenId);
    }

    /**
     * @notice Read a season's rules and progress.
     * @param seasonId Season to read.
     * @return Season record.
     */
    function getSeason(uint256 seasonId) external view returns (Season memory) {
        return _seasons[seasonId];
    }

    /**
     * @notice Number of Warriors entered in a season.
     * @param seasonId Season to read.
     * @return Entrant count.
     */
    function entrantCount(uint256 seasonId) external view returns (uint256) {
        return _entrants[seasonId].length;
    }

    /**
     * @notice Read an entrant by index.
     * @param seasonId Season to read.
     * @param index Zero-based entrant index.
     * @return Entrant record.
     */
    function entrantAt(uint256 seasonId, uint256 index) external view returns (Entrant memory) {
        return _entrants[seasonId][index];
    }

    /**
     * @notice Read a page of entrants in entrant-index order, for indexers and the live bracket.
     * @dev Returns fewer than count records at the end of the list and none past it.
     * @param seasonId Season to read.
     * @param start Zero-based index of the first entrant.
     * @param count Most entrants to return.
     * @return page Entrant records from start.
     */
    function entrantsPage(uint256 seasonId, uint256 start, uint256 count)
        external
        view
        returns (Entrant[] memory page)
    {
        Entrant[] storage entrants = _entrants[seasonId];
        uint256 total = entrants.length;
        uint256 end = start >= total ? start : (count < total - start ? start + count : total);
        page = new Entrant[](end - start);
        for (uint256 i = start; i < end; i++) {
            page[i - start] = entrants[i];
        }
    }

    /**
     * @notice Read the entrant record for a Warrior.
     * @param seasonId Season to read.
     * @param tokenId Warrior to look up.
     * @return Entrant record; status None when the Warrior is not entered.
     */
    function entrantOf(uint256 seasonId, uint256 tokenId) external view returns (Entrant memory) {
        uint256 position = _entrantIndex[seasonId][tokenId];
        if (position == 0) return Entrant(0, address(0), EntrantStatus.None, 0);
        return _entrants[seasonId][position - 1];
    }

    /**
     * @notice Read a season's champion for the Hall of Champions.
     * @param seasonId Season to read.
     * @return crowned Whether a champion exists.
     * @return tokenId Champion Warrior.
     * @return owner Wallet that entered it.
     */
    function championOf(uint256 seasonId)
        external
        view
        returns (bool crowned, uint256 tokenId, address owner)
    {
        uint256 position = _seasons[seasonId].champion;
        if (position == 0) return (false, 0, address(0));
        Entrant storage entrant = _entrants[seasonId][position - 1];
        return (true, entrant.tokenId, entrant.owner);
    }

    /**
     * @notice Read the Warriors meeting in one match of a seeded bracket.
     * @dev A bye returns tokenB as zero with isBye true; Warrior zero is a valid token ID.
     * @param seasonId Season to read.
     * @param round One-based round.
     * @param matchIndex Zero-based match index within the round.
     * @return tokenA First Warrior.
     * @return tokenB Second Warrior, zero for a bye.
     * @return isBye Whether tokenA advances without fighting.
     */
    function matchAt(uint256 seasonId, uint256 round, uint256 matchIndex)
        external
        view
        returns (uint256 tokenA, uint256 tokenB, bool isBye)
    {
        Season storage season = _seasons[seasonId];
        require(
            round != 0 && round <= season.round && matchIndex < (uint256(season.bracketSize) >> round),
            WrongStatus()
        );
        (uint256 a, uint256 b) = _pairing(seasonId, season, round, matchIndex);
        tokenA = _entrants[seasonId][a - 1].tokenId;
        if (b == 0) return (tokenA, 0, true);
        tokenB = _entrants[seasonId][b - 1].tokenId;
    }

    /**
     * @dev Store a round's or the bracket's random word if it answers the season's open request.
     *   Stale, duplicate, or malformed callbacks are ignored rather than reverted.
     * @param requestId Fulfilled request.
     * @param randomWords Delivered randomness; only the first word is used.
     */
    function fulfillRandomWords(uint256 requestId, uint256[] memory randomWords) internal override {
        uint256 seasonId = currentSeason;
        Season storage season = _seasons[seasonId];
        if (
            requestId == 0 || season.requestId != requestId || season.randomnessReady
                || randomWords.length == 0
                || (season.status != SeasonStatus.Seeding && season.status != SeasonStatus.Running)
        ) return;
        season.randomWord = randomWords[0];
        season.randomnessReady = true;
        season.readyAt = block.timestamp.toUint64();
        roundWord[seasonId][season.round] = randomWords[0];
        emit RandomnessReceived(seasonId, season.round, randomWords[0]);
    }

    /**
     * @dev Request one random word for the season's current step.
     */
    function _requestRandomness(uint256 seasonId, Season storage season) private {
        uint256 requestId = coordinator.requestRandomWords(
            VRFV2PlusClient.RandomWordsRequest({
                keyHash: keyHash,
                subId: subscriptionId,
                requestConfirmations: requestConfirmations,
                callbackGasLimit: callbackGasLimit,
                numWords: 1,
                extraArgs: VRFV2PlusClient._argsToBytes(
                    VRFV2PlusClient.ExtraArgsV1({nativePayment: nativePayment})
                )
            })
        );
        season.requestId = requestId;
        season.requestedAt = block.timestamp.toUint64();
        season.randomnessReady = false;
        // The request ID only exists after the call; the coordinator is immutable and entry points are guarded.
        // forge-lint: disable-next-line(reentrancy-events)
        emit RandomnessRequested(seasonId, season.round, requestId);
    }

    /**
     * @dev Mark a loser freed, fallen, or imprisoned. The caller burns fallen Warriors and sends imprisoned
     *   ones to the prison after all state changes.
     * @return tokenId The loser's Warrior.
     */
    function _settleLoser(
        uint256 seasonId,
        Season storage season,
        uint256 round,
        uint256 index,
        LoserFate fate
    ) private returns (uint256 tokenId) {
        Entrant storage loser = _entrants[seasonId][index];
        tokenId = loser.tokenId;
        loser.roundOut = round.toUint8();
        if (fate == LoserFate.Freed) {
            loser.status = EntrantStatus.Eliminated;
            return tokenId;
        }
        delete custodySeason[tokenId];
        if (fate == LoserFate.Fell) {
            loser.status = EntrantStatus.Fallen;
            season.fallen++;
            emit WarriorFell(seasonId, round, tokenId, loser.owner);
        } else {
            loser.status = EntrantStatus.Imprisoned;
            season.imprisoned++;
            emit WarriorImprisoned(seasonId, round, tokenId, loser.owner);
        }
    }

    /**
     * @dev Free a Warrior the closed prison refused: it stays in custody and becomes claimable by its owner.
     */
    function _release(uint256 seasonId, Season storage season, uint256 tokenId) private {
        _entrants[seasonId][_entrantIndex[seasonId][tokenId] - 1].status = EntrantStatus.Eliminated;
        season.imprisoned--;
        custodySeason[tokenId] = seasonId;
        // Runs after a refused transfer; every entry point is nonReentrant, so logs cannot be reordered.
        // forge-lint: disable-next-line(reentrancy-events)
        emit PrisonRefused(seasonId, tokenId);
    }

    /**
     * @dev Close a round: crown the champion after the final, otherwise schedule the next round.
     */
    function _completeRound(uint256 seasonId, Season storage season, uint256 round, uint256[] storage winners)
        private
    {
        season.requestId = 0;
        season.randomnessReady = false;
        season.cursor = 0;
        if (round == season.totalRounds) {
            uint256 champion = winners[0];
            Entrant storage entrant = _entrants[seasonId][champion - 1];
            entrant.status = EntrantStatus.Champion;
            season.champion = champion;
            season.status = SeasonStatus.Finished;
            emit ChampionCrowned(seasonId, entrant.tokenId, entrant.owner);
            return;
        }
        season.round = (round + 1).toUint8();
        uint256 delay = season.config.roundInterval;
        if (round == 1 && season.byes != 0) delay = PLAY_IN_BREAK;
        else if (round + 1 == season.totalRounds) delay *= FINAL_REST_INTERVALS;
        season.nextRoundAt = (block.timestamp + delay).toUint64();
        emit RoundCompleted(seasonId, round, season.nextRoundAt);
    }

    /**
     * @dev Mark a season aborted and close any open request.
     */
    function _abort(uint256 seasonId, Season storage season, bool byOwner) private {
        season.status = SeasonStatus.Aborted;
        season.requestId = 0;
        season.randomnessReady = false;
        emit SeasonAborted(seasonId, byOwner);
    }

    /**
     * @dev Entrant positions (index plus one) meeting in a match; b is zero for a bye. Round one reads the
     *   shuffled order, giving the first byes positions a bye; later rounds pair consecutive winners.
     */
    function _pairing(uint256 seasonId, Season storage season, uint256 round, uint256 matchIndex)
        private
        view
        returns (uint256 a, uint256 b)
    {
        if (round == 1) {
            mapping(uint256 => uint256) storage order = _order[seasonId];
            uint256 byes = season.byes;
            if (matchIndex < byes) return (_orderAt(order, matchIndex), 0);
            uint256 base = byes + 2 * (matchIndex - byes);
            return (_orderAt(order, base), _orderAt(order, base + 1));
        }
        uint256[] storage slots = _slots[seasonId][round];
        return (slots[2 * matchIndex], slots[2 * matchIndex + 1]);
    }

    /**
     * @dev Entrant position (index plus one) at a shuffled position; unset positions hold their identity.
     */
    function _orderAt(mapping(uint256 => uint256) storage order, uint256 position)
        private
        view
        returns (uint256)
    {
        uint256 value = order[position];
        return value == 0 ? position + 1 : value;
    }

    /**
     * @dev Death-chance tier for a one-based round: 0 for the final up to 4 for any round before the last 16.
     */
    function _tier(uint256 totalRounds, uint256 round) private pure returns (uint256) {
        uint256 remaining = totalRounds - round;
        return remaining < DEATH_TIERS - 1 ? remaining : DEATH_TIERS - 1;
    }

    /**
     * @dev Whether sign-up still takes entries: always until the field reaches the
     *   minimum, then until the countdown ends.
     */
    function _signupRunning(Season storage season) private view returns (bool) {
        return season.signupEnd == 0 || block.timestamp < season.signupEnd;
    }

    /**
     * @dev Allow the owner or keeper to make a move, and anyone once it has been due for MOVE_GRACE.
     * @param dueAt When the move became due.
     */
    function _checkMover(uint256 dueAt) private view {
        require(
            msg.sender == owner() || msg.sender == keeper || block.timestamp >= dueAt + MOVE_GRACE,
            NotKeeper()
        );
    }

    /**
     * @dev Whether a season status is terminal.
     */
    function _isTerminal(SeasonStatus status) private pure returns (bool) {
        return status == SeasonStatus.Finished || status == SeasonStatus.Aborted;
    }

    /**
     * @dev Reject the zero address and this contract as recipients.
     */
    function _checkRecipient(address recipient) private view {
        require(recipient != address(0) && recipient != address(this), InvalidRecipient());
    }
}
