// Generated from MuscleMountain.sol by scripts/generate-muscle-mountain-abi.mjs.
export const muscleMountainAbi = [
  {
    type: "constructor",
    inputs: [
      {
        name: "initialOwner",
        type: "address",
        internalType: "address",
      },
      {
        name: "warriorCollection",
        type: "address",
        internalType: "address",
      },
      {
        name: "prisonAuction",
        type: "address",
        internalType: "address",
      },
      {
        name: "config",
        type: "tuple",
        internalType: "struct MuscleMountain.VRFConfig",
        components: [
          {
            name: "coordinator",
            type: "address",
            internalType: "address",
          },
          {
            name: "subscriptionId",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "keyHash",
            type: "bytes32",
            internalType: "bytes32",
          },
          {
            name: "callbackGasLimit",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "requestConfirmations",
            type: "uint16",
            internalType: "uint16",
          },
          {
            name: "nativePayment",
            type: "bool",
            internalType: "bool",
          },
        ],
      },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "BPS",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "BURN_ADDRESS",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "DEATH_TIERS",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "DELEGATE_V1",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "contract IDelegateRegistryV1",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "DELEGATE_V2",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "contract IDelegateRegistryV2",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MAX_ROUND_INTERVAL",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_ENTRANTS",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MIN_ROUND_INTERVAL",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "MOVE_GRACE",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "PRISON_TRANSFER_GAS",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "SIGNUP_GRACE",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "STALL_TIMEOUT",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "abortSeason",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "abortStalledSeason",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "acceptOwnership",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "callbackGasLimit",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint32",
        internalType: "uint32",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "championOf",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "crowned",
        type: "bool",
        internalType: "bool",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "claim",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "recipient",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "closeSignup",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "coordinator",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "contract IVRFCoordinatorV2Plus",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "createSeason",
    inputs: [
      {
        name: "config",
        type: "tuple",
        internalType: "struct MuscleMountain.SeasonConfig",
        components: [
          {
            name: "signupStart",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "roundInterval",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "minEntrants",
            type: "uint16",
            internalType: "uint16",
          },
          {
            name: "deathBps",
            type: "uint16[5]",
            internalType: "uint16[5]",
          },
          {
            name: "prisonBps",
            type: "uint16[5]",
            internalType: "uint16[5]",
          },
        ],
      },
    ],
    outputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "currentSeason",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "custodySeason",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "enterFor",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "holder",
        type: "address",
        internalType: "address",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "entrantAt",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "index",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        internalType: "struct MuscleMountain.Entrant",
        components: [
          {
            name: "tokenId",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "owner",
            type: "address",
            internalType: "address",
          },
          {
            name: "status",
            type: "uint8",
            internalType: "enum MuscleMountain.EntrantStatus",
          },
          {
            name: "roundOut",
            type: "uint8",
            internalType: "uint8",
          },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "entrantCount",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "entrantOf",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        internalType: "struct MuscleMountain.Entrant",
        components: [
          {
            name: "tokenId",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "owner",
            type: "address",
            internalType: "address",
          },
          {
            name: "status",
            type: "uint8",
            internalType: "enum MuscleMountain.EntrantStatus",
          },
          {
            name: "roundOut",
            type: "uint8",
            internalType: "uint8",
          },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "entrantsPage",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "start",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "count",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "page",
        type: "tuple[]",
        internalType: "struct MuscleMountain.Entrant[]",
        components: [
          {
            name: "tokenId",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "owner",
            type: "address",
            internalType: "address",
          },
          {
            name: "status",
            type: "uint8",
            internalType: "enum MuscleMountain.EntrantStatus",
          },
          {
            name: "roundOut",
            type: "uint8",
            internalType: "uint8",
          },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "entryAccess",
    inputs: [
      {
        name: "wallet",
        type: "address",
        internalType: "address",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "holder",
        type: "address",
        internalType: "address",
      },
      {
        name: "access",
        type: "uint8",
        internalType: "enum MuscleMountain.EntryAccess",
      },
      {
        name: "approval",
        type: "uint8",
        internalType: "enum MuscleMountain.TransferApproval",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSeason",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "",
        type: "tuple",
        internalType: "struct MuscleMountain.Season",
        components: [
          {
            name: "config",
            type: "tuple",
            internalType: "struct MuscleMountain.SeasonConfig",
            components: [
              {
                name: "signupStart",
                type: "uint64",
                internalType: "uint64",
              },
              {
                name: "roundInterval",
                type: "uint64",
                internalType: "uint64",
              },
              {
                name: "minEntrants",
                type: "uint16",
                internalType: "uint16",
              },
              {
                name: "deathBps",
                type: "uint16[5]",
                internalType: "uint16[5]",
              },
              {
                name: "prisonBps",
                type: "uint16[5]",
                internalType: "uint16[5]",
              },
            ],
          },
          {
            name: "status",
            type: "uint8",
            internalType: "enum MuscleMountain.SeasonStatus",
          },
          {
            name: "totalRounds",
            type: "uint8",
            internalType: "uint8",
          },
          {
            name: "round",
            type: "uint8",
            internalType: "uint8",
          },
          {
            name: "randomnessReady",
            type: "bool",
            internalType: "bool",
          },
          {
            name: "bracketSize",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "byes",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "cursor",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "fallen",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "imprisoned",
            type: "uint32",
            internalType: "uint32",
          },
          {
            name: "requestedAt",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "nextRoundAt",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "signupEnd",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "readyAt",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "requestId",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "randomWord",
            type: "uint256",
            internalType: "uint256",
          },
          {
            name: "champion",
            type: "uint256",
            internalType: "uint256",
          },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "keeper",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "keyHash",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "bytes32",
        internalType: "bytes32",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "matchAt",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "matchIndex",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "tokenA",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "tokenB",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "isBye",
        type: "bool",
        internalType: "bool",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "nativePayment",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "bool",
        internalType: "bool",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "onERC721Received",
    inputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
      {
        name: "from",
        type: "address",
        internalType: "address",
      },
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "",
        type: "bytes",
        internalType: "bytes",
      },
    ],
    outputs: [
      {
        name: "",
        type: "bytes4",
        internalType: "bytes4",
      },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "owner",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "pendingOwner",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "prison",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "address",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "rawFulfillRandomWords",
    inputs: [
      {
        name: "requestId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "randomWords",
        type: "uint256[]",
        internalType: "uint256[]",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "renounceOwnership",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "requestConfirmations",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint16",
        internalType: "uint16",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "rescueStray",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "recipient",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "resolveMatches",
    inputs: [
      {
        name: "maxMatches",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "roundWord",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "seedBracket",
    inputs: [
      {
        name: "maxSteps",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setKeeper",
    inputs: [
      {
        name: "newKeeper",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "startRound",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "subscriptionId",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "uint256",
        internalType: "uint256",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "transferOwnership",
    inputs: [
      {
        name: "newOwner",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "warriors",
    inputs: [],
    outputs: [
      {
        name: "",
        type: "address",
        internalType: "contract IERC721",
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "withdraw",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
      {
        name: "recipient",
        type: "address",
        internalType: "address",
      },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "event",
    name: "BracketSeeded",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "ByeAdvanced",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "ChampionCrowned",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "Entered",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "KeeperChanged",
    inputs: [
      {
        name: "previousKeeper",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "newKeeper",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "MatchResolved",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "matchIndex",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
      {
        name: "winnerTokenId",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
      {
        name: "loserTokenId",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
      {
        name: "loserFate",
        type: "uint8",
        indexed: false,
        internalType: "enum MuscleMountain.LoserFate",
      },
      {
        name: "matchSeed",
        type: "bytes32",
        indexed: false,
        internalType: "bytes32",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "OwnershipTransferStarted",
    inputs: [
      {
        name: "previousOwner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "newOwner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "OwnershipTransferred",
    inputs: [
      {
        name: "previousOwner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "newOwner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "PrisonRefused",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RandomnessReceived",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "randomWord",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RandomnessRequested",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "requestId",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "RoundCompleted",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "nextRoundAt",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "SeasonAborted",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "byOwner",
        type: "bool",
        indexed: false,
        internalType: "bool",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "SeasonCreated",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "config",
        type: "tuple",
        indexed: false,
        internalType: "struct MuscleMountain.SeasonConfig",
        components: [
          {
            name: "signupStart",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "roundInterval",
            type: "uint64",
            internalType: "uint64",
          },
          {
            name: "minEntrants",
            type: "uint16",
            internalType: "uint16",
          },
          {
            name: "deathBps",
            type: "uint16[5]",
            internalType: "uint16[5]",
          },
          {
            name: "prisonBps",
            type: "uint16[5]",
            internalType: "uint16[5]",
          },
        ],
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "SignupClosed",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "entrants",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
      {
        name: "bracketSize",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
      {
        name: "byes",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "SignupCountdownStarted",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "signupEnd",
        type: "uint256",
        indexed: false,
        internalType: "uint256",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "StrayRescued",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "recipient",
        type: "address",
        indexed: true,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "WarriorFell",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "WarriorImprisoned",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "round",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "WarriorReturned",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "recipient",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "Withdrawn",
    inputs: [
      {
        name: "seasonId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "tokenId",
        type: "uint256",
        indexed: true,
        internalType: "uint256",
      },
      {
        name: "owner",
        type: "address",
        indexed: true,
        internalType: "address",
      },
      {
        name: "recipient",
        type: "address",
        indexed: false,
        internalType: "address",
      },
    ],
    anonymous: false,
  },
  {
    type: "error",
    name: "CannotAbort",
    inputs: [],
  },
  {
    type: "error",
    name: "EntriesLocked",
    inputs: [],
  },
  {
    type: "error",
    name: "EntryApprovalRequired",
    inputs: [],
  },
  {
    type: "error",
    name: "EventHeld",
    inputs: [],
  },
  {
    type: "error",
    name: "InCustody",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
  },
  {
    type: "error",
    name: "InsufficientGas",
    inputs: [],
  },
  {
    type: "error",
    name: "InvalidConfiguration",
    inputs: [],
  },
  {
    type: "error",
    name: "InvalidRecipient",
    inputs: [],
  },
  {
    type: "error",
    name: "InvalidSeasonConfig",
    inputs: [],
  },
  {
    type: "error",
    name: "NotClaimable",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
  },
  {
    type: "error",
    name: "NotEntrant",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
  },
  {
    type: "error",
    name: "NotEntrantOwner",
    inputs: [],
  },
  {
    type: "error",
    name: "NotEntryDelegate",
    inputs: [],
  },
  {
    type: "error",
    name: "NotHeld",
    inputs: [
      {
        name: "tokenId",
        type: "uint256",
        internalType: "uint256",
      },
    ],
  },
  {
    type: "error",
    name: "NotKeeper",
    inputs: [],
  },
  {
    type: "error",
    name: "NotWarrior",
    inputs: [],
  },
  {
    type: "error",
    name: "OnlyCoordinatorCanFulfill",
    inputs: [
      {
        name: "have",
        type: "address",
        internalType: "address",
      },
      {
        name: "want",
        type: "address",
        internalType: "address",
      },
    ],
  },
  {
    type: "error",
    name: "OwnableInvalidOwner",
    inputs: [
      {
        name: "owner",
        type: "address",
        internalType: "address",
      },
    ],
  },
  {
    type: "error",
    name: "OwnableUnauthorizedAccount",
    inputs: [
      {
        name: "account",
        type: "address",
        internalType: "address",
      },
    ],
  },
  {
    type: "error",
    name: "PrisonBusy",
    inputs: [],
  },
  {
    type: "error",
    name: "RandomnessNotReady",
    inputs: [],
  },
  {
    type: "error",
    name: "RandomnessPending",
    inputs: [],
  },
  {
    type: "error",
    name: "ReentrancyGuardReentrantCall",
    inputs: [],
  },
  {
    type: "error",
    name: "SafeCastOverflowedUintDowncast",
    inputs: [
      {
        name: "bits",
        type: "uint8",
        internalType: "uint8",
      },
      {
        name: "value",
        type: "uint256",
        internalType: "uint256",
      },
    ],
  },
  {
    type: "error",
    name: "SeasonActive",
    inputs: [],
  },
  {
    type: "error",
    name: "SignupNotOpen",
    inputs: [],
  },
  {
    type: "error",
    name: "SignupOpen",
    inputs: [],
  },
  {
    type: "error",
    name: "TooEarly",
    inputs: [],
  },
  {
    type: "error",
    name: "WrongStatus",
    inputs: [],
  },
  {
    type: "error",
    name: "ZeroBatch",
    inputs: [],
  },
] as const;
