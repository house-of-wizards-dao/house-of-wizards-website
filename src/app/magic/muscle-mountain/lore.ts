import { PLAY_IN_BREAK_MINUTES } from "@/lib/muscle-mountain/bracket";
// The page's voice. Every rule stated here must match the contract; only the
// telling is playful.

export type Waypoint = { name: string; text: string };

// "{name}" is replaced with the Warrior's name in fight reports.
export type FateLines = {
  fell: string;
  jailed: string;
  freed: string;
  bye: string;
};

// Fight Night commentary. "{a}" attacks "{b}" in a move; "{w}" beats "{l}" in
// a finisher. The lines are picked from each match's on-chain seed, so every
// viewer sees the same fight. They are flavour only: every fight is a coin flip.
export type FightLines = {
  moves: readonly string[];
  finishers: readonly string[];
  rollIntro: string;
  tape: TapeLines;
};

// "Tale of the Tape" stats for upcoming fights, picked from each Warrior's
// token number. Pure decoration: every fight is still a coin flip.
export type TapeLines = {
  battleCries: readonly string[];
  proteins: readonly string[];
  disclaimer: string;
  civilWar: string;
};

// The memorial ledge for burned Warriors and the cell for imprisoned ones.
export type MemorialLines = {
  fallenTitle: string;
  fallenIntro: string;
  prisonTitle: string;
  prisonIntro: string;
  prisonLink: string;
};

export type Lore = {
  tagline: string;
  legendTitle: string;
  legend: readonly string[];
  waypoints: readonly [Waypoint, Waypoint, Waypoint, Waypoint];
  ledgesIntro: string;
  fates: FateLines;
  fight: FightLines;
  memorial: MemorialLines;
};

export const LORE: Lore = {
  tagline:
    "Climb the mountain. Flex on the mountain. Try not to get flexed on by the mountain.",
  legendTitle: "The Titan Who Forgot His Name",
  legend: [
    "Long ago, a titan of unimaginable gains flexed so hard he turned to stone. Nobody remembers his name. He forgot it himself, somewhere around rep ten thousand. He has held that double-biceps pose ever since and, frankly, it still looks incredible.",
    "Someone built an arena on his shoulders, because of course they did. The house rules haven't changed since: two Warriors step in, one climbs higher, and the loser gets whatever mood the mountain is in that day.",
    "The mountain is opening its gym exactly once. No memberships, no rematches, no skipping leg day. One Warrior gets to stand on the summit and be completely insufferable about it forever.",
  ],
  waypoints: [
    {
      name: "Base camp",
      text: "There’s no entry fee. You pay network fees. Bring one Warrior or your entire roster; the mountain does not judge (yet). Cold feet? Pull out any time before the gate closes. The gate shuts 24 hours after 32 Warriors enter. Drop below 32 and the countdown resets.",
    },
    {
      name: "The Opening Bloodbath",
      text: `Chainlink’s oracle shuffles the Warriors. Everyone fights on opening night. If 33 enter, two fight for the last spot and 31 get byes. The winner has ${PLAY_IN_BREAK_MINUTES} minutes to catch their breath before the round of 32 can start. With a full bracket, everyone goes straight into battle.`,
    },
    {
      name: "The ascent",
      text: "After the first full round, the climb settles into its regular rhythm. Every fight is a coin flip. The muscles are just for show. Winners strut upward. Losers spin the wheel and face the fire, the Forgotten Prison, or a trip home with a participation flex.",
    },
    {
      name: "The summit",
      text: "The last Warrior standing becomes Champion of Muscle Mountain, with a permanent spot in the Hall of Champions. Everyone who walked away goes home sore. The imprisoned get auctioned in the Forgotten Prison. The fallen? Extremely burned. Permanently.",
    },
  ],
  ledgesIntro:
    "Only losers spin the wheel, so the champion always survives. The higher you climb, the meaner the mountain gets.",
  fates: {
    fell: "{name} got absolutely cooked. Gone forever.",
    jailed: "{name} was hauled off to the Forgotten Prison. Bring snacks.",
    freed: "{name} walked away with a bruised ego.",
    bye: "{name} skipped the fight on a bye. Lucky.",
  },
  fight: {
    moves: [
      "{a} opens with a double-biceps pose. {b} is visibly shaken.",
      "{a} throws a dumbbell. {b} catches it and does three curls out of spite.",
      "{a} attempts a suplex and mostly suplexes the floor.",
      "{b} dodges a haymaker from {a} with a flawless lunge. Great form.",
      "{a} drinks a protein shake mid-fight. {b} files a complaint.",
      "{a} unleashes a flying elbow. The crowd gasps. {b} gasps louder.",
      "{b} tries to reason with {a}. {a} does not do reasoning.",
      "{a} flexes so hard a nearby torch goes out.",
      "{a} and {b} lock arms. Nobody blinks. Somebody's shoulder pops.",
      "{a} counts reps out loud while punching {b}. Nine. Ten. Eleven.",
      "{b} hides behind the titan's thumb. {a} finds them immediately.",
      "{a} shouts a battle cry that was mostly just the word 'gains'.",
    ],
    finishers: [
      "{w} hoists {l} overhead for a clean press. Fight over.",
      "{w} lands the Titan Slam. {l} sees several stars, some of them new.",
      "{w} flexes. {l} simply gives up. Honestly, fair.",
      "{w} bodyslams {l} into next week. The mountain approves.",
      "{w} hits {l} with a perfectly timed shoulder check. Down they go.",
      "{l} slips on spilled protein. {w} takes the win and pretends it was skill.",
    ],
    rollIntro: "The mountain decides what to do with {l}…",
    tape: {
      battleCries: [
        "GAINS!",
        "Not the face!",
        "For the titan!",
        "Is this leg day?",
        "Spot me, mountain!",
        "Mom, I'm on chain!",
        "Hold my shake.",
        "One more rep!",
        "I came here to flex.",
        "No pain, no gold.",
      ],
      proteins: [
        "Raw eggs, shell on",
        "Whey, berry flavour",
        "Mammoth jerky",
        "Seven chickens",
        "Rune-infused oats",
        "Suspicious mushrooms",
        "Pure spite",
        "Dragon steak",
        "A single almond",
        "Whatever the frogs are having",
      ],
      disclaimer:
        "Stats are made up from token numbers and change nothing. Every fight is a coin flip.",
      civilWar: "Civil war: both Warriors answer to the same wallet.",
    },
  },
  memorial: {
    fallenTitle: "The memorial ledge",
    fallenIntro:
      "Carved into the titan's elbow, where the brave are remembered and the protein shakes are left as offerings.",
    prisonTitle: "The Forgotten Prison",
    prisonIntro:
      "Dragged off the mountain and into a cell. They joined the shared auction pool. The Prison keeps its own record of who got out.",
    prisonLink: "Visit the prisoners",
  },
};

export const fateLine = (template: string, name: string) =>
  template.replace("{name}", name);

// Fill "{key}" placeholders, e.g. fillLine("{a} hits {b}", { a, b }).
export const fillLine = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
