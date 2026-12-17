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

export type Lore = {
  tagline: string;
  legendTitle: string;
  legend: readonly string[];
  waypoints: readonly [Waypoint, Waypoint, Waypoint, Waypoint];
  ledgesIntro: string;
  fates: FateLines;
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
      text: "Sign-ups are open and free! Bring one Warrior or your entire roster; the mountain does not judge (yet). Cold feet? Pull out any time before the gate closes. Fewer than 32 brave souls and the whole thing is called off and everyone goes home for protein shakes.",
    },
    {
      name: "The draw",
      text: "Chainlink's oracle shuffles the bracket, so nobody can rig it. Not the DAO, not your cousin, not even us. Uneven numbers mean a few lucky Warriors skip the first fight entirely. Rude, but legal.",
    },
    {
      name: "The ascent",
      text: "A new round every couple of days, so no need to stay up refreshing. Every fight is a pure coin flip; the muscles are just for show. Winners strut upward. Losers spin the wheel: burned, locked in the Forgotten Prison, or sent home with a participation flex.",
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
};

export const fateLine = (template: string, name: string) =>
  template.replace("{name}", name);
