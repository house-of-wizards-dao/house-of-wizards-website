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
      text: "Enter one Warrior or your whole roster. There’s no entry fee, just network fees. You can withdraw until the 32nd Warrior arrives. Then the mountain seals the trail behind everyone: no one leaves, and anyone who follows is in for good. Latecomers get 24 hours before the gate closes.",
    },
    {
      name: "The Opening Bloodbath",
      text: `Everyone fights on opening night. Some fight twice. If the bracket doesn’t fill evenly, Chainlink’s oracle picks who fights in the play-ins and who gets a bye into the first full round. Play-in winners get at least ${PLAY_IN_BREAK_MINUTES} minutes to catch their breath before they’re back in the ring.`,
    },
    {
      name: "The ascent",
      text: "Every fight is a coin flip. The muscles are just for show. Win and climb one ledge higher. Lose once and you’re out. The mountain rolls for your Warrior’s fate. They could walk free, get dragged off to the Forgotten Prison, or burn forever.",
    },
    {
      name: "The summit",
      text: "The two finalists get twice the usual rest. We like our champions well rested. The last Warrior standing is crowned King of Muscle Mountain. A dwarf carves their likeness in the Hall of Champions. Even the first to fall has a place in the titan’s Chronicle.",
    },
  ],
  ledgesIntro:
    "Only the loser rolls for their fate. The higher the ledge, the meaner the mountain gets.",
  fates: {
    fell: "{name} burned. The titan bows his head.",
    jailed:
      "{name} was hauled off to the Forgotten Prison. Stank Death locks the gate.",
    freed: "{name} walked away with a bruised ego.",
    bye: "{name} drew a bye and climbed a ledge without breaking a sweat.",
  },
  fight: {
    moves: [
      "{a} strikes a double-biceps pose. {b} is visibly shaken.",
      "{a} throws a dumbbell. {b} catches it and does three curls out of spite.",
      "{a} attempts a suplex and mostly suplexes the floor.",
      "{b} dodges a haymaker from {a} with a flawless lunge. Great form.",
      "{a} drinks a protein shake mid-fight. {b} files a complaint.",
      "{a} unleashes a flying elbow. The crowd gasps. {b} gasps louder.",
      "{b} tries to reason with {a}. {a} counters with a headbutt.",
      "{a} flexes so hard a nearby torch goes out.",
      "{a} and {b} lock arms. Nobody blinks. Somebody’s shoulder pops.",
      "{a} counts reps out loud while punching {b}. Nine. Ten. Eleven.",
      "{b} hides behind the titan’s thumb. {a} finds them immediately.",
      "{a} bellows “GAINS!” The echo gets a bigger cheer.",
    ],
    finishers: [
      "{w} hoists {l} overhead for a clean press. Fight over.",
      "{w} lands the Titan Slam. {l} sees several stars, some of them new.",
      "{w} flexes. {l} simply gives up. Honestly, fair.",
      "{w} body-slams {l} into next week. The mountain approves.",
      "{w} hits {l} with a perfectly timed shoulder check. Down they go.",
      "{l} slips on a spilled protein shake. {w} takes the win and pretends it was skill.",
    ],
    rollIntro: "The mountain decides what to do with {l}…",
    tape: {
      battleCries: [
        "GAINS!",
        "Not the face!",
        "For the titan!",
        "Is this leg day?",
        "Spot me, mountain!",
        "Mom, I’m onchain!",
        "Hold my shake.",
        "One more rep!",
        "I came here to flex.",
        "No pain, no gold.",
      ],
      proteins: [
        "Raw eggs, shells and all",
        "Berry-flavored whey",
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
        "The titan made up these stats. Every fight is still a coin flip.",
      civilWar: "Same wallet. Opposite corners.",
    },
  },
  memorial: {
    fallenTitle: "The memorial ledge",
    fallenIntro:
      "Here on the titan’s elbow, the names of the fallen are carved in stone. Leave a protein shake in their honor.",
    prisonTitle: "The Forgotten Prison",
    prisonIntro:
      "Stank Death locked these Warriors behind the gates of the Forgotten Prison. Check the Prison’s records to see who made it out.",
    prisonLink: "Visit the Forgotten Prison",
  },
};

export const fateLine = (template: string, name: string) =>
  template.replace("{name}", name);

// Fill "{key}" placeholders, e.g. fillLine("{a} hits {b}", { a, b }).
export const fillLine = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
