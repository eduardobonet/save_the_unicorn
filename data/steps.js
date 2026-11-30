/* ==========================================================================
   THE SILVER ATLAS — 3-Step UI Prototype Data
   Structured so expanding to the full 12-step arc only adds entries here.
   ========================================================================== */

window.GAME_CONFIG = {
  title: "The Silver Atlas",
  subtitle: "A Tale of Trust, Mist, and the Road to the Spire",
  totalSeconds: 120, // 2:00 for the 3-step vertical slice
  wrongChoiceTimePenalty: 12, // Extra seconds lost to exhaustion/detour on a loop-back
  goalNode: {
    x: 300,
    y: 126,
    label: "The Ash-Spire",
    sublabel: "Where the Unicorn waits"
  },
  intro: {
    sealText: "Given under the Silver Horn",
    heading: "Save the Unicorn of the Ash-Spire",
    body: [
      "A silver-winged messenger dropped this parchment at your feet before vanishing into the twilight. The Dragon has cornered the last Unicorn atop the Ash-Spire.",
      "The road through the wilds is treacherous, and every heartbeat brings the beast closer. Follow the silver star inked upon this map—trust its marks, waste no time, and reach the summit before the hour runs dry."
    ],
    cta: "Unroll the Map & Set Forth"
  }
};

window.GAME_STEPS = [
  {
    id: 1,
    region: "The Old Forest",
    title: "The Whispering Fork",
    prompt:
      "Golden light fades beneath the ancient oaks as the king's road splits in two. The silver star on your map gleams beside the western trail.",
    revisitPrompt:
      "You scramble back out of the thorns to the same oak fork, sleeves torn and breath short. Look again before choosing.",
    archetype: "trust", // Map is obviously right
    mapNode: { x: 248, y: 625, name: "Oak Fork" },
    mapNote:
      "“Take the West Road beneath the oaks. Swift, clear, and well-trod—do not linger.”",
    mapUrgency: "calm",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step1_west.jpg",
        imageAlt: "A clear sunlit cobblestone road winding through ancient golden-green oaks",
        mapLabel: "Old Cobble Road",
        mapSublabel: "Clear & Swift",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 148, y: 535 },
        outcome: "advance",
        nextStepId: 2,
        advanceToast: "The cobbles carry you swiftly beneath the canopy. The map spoke true."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step1_east.jpg",
        imageAlt: "A dark woodland trail choked by dense thorny briars and fallen logs",
        mapLabel: "Thornbrake",
        mapSublabel: "Overgrown",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 385, y: 540 },
        outcome: "loop",
        loopToStepId: 1,
        loopHeadline: "Tangled in the Briars",
        loopMessage:
          "Dense blackthorns tear at your cloak and swallow the trail completely. Exhausted, you wrestle your way back to the Oak Fork."
      }
    ]
  },
  {
    id: 2,
    region: "Greenbrook Vale",
    title: "The Crossing of Waters",
    prompt:
      "Cool woodland air rises from a clear brook. Ahead, two trails climb toward the hills—though the map's silver ink urges haste to the west.",
    revisitPrompt:
      "Wait… you have crossed this mossy clearing before. Your legs feel heavier than they did moments ago.",
    archetype: "no_wrong_way", // Both paths advance cleanly; East hides a subtle foreshadowing clue
    mapNode: { x: 295, y: 472, name: "Greenbrook" },
    mapNote:
      "“Keep strictly to the Silver Bridge on the west! Do not stray onto the eastern slope—the Dragon grows restless.”",
    mapUrgency: "hurried",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step2_west.jpg",
        imageAlt: "A mossy stone footbridge over a woodland brook marked with a fluttering silver ribbon",
        mapLabel: "Silver Bridge",
        mapSublabel: "Fastest Way",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 162, y: 382 },
        outcome: "advance",
        nextStepId: 3,
        advanceToast: "A silver ribbon flutters in the breeze as you cross the brook without trouble."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step2_east.jpg",
        imageAlt: "A peaceful sunlit trail through golden ferns with a dropped silver-corded parchment map resting on a mossy boulder",
        mapLabel: "Fern Slope",
        mapSublabel: "Wasted Time",
        mapRecommended: false,
        mapWarning: false,
        mapBranchPoint: { x: 432, y: 382 },
        outcome: "advance",
        nextStepId: 3,
        clueDiscovered:
          "On a mossy stone beside the sunny trail lies another rolled parchment map—bound with the exact same silver cord as yours.",
        advanceToast:
          "The sunlit slope climbs cleanly—and on a boulder, you spot a forgotten map tied with a silver cord just like yours."
      }
    ]
  },
  {
    id: 3,
    region: "The Misty Gorge",
    title: "The Chasm Below the Spire",
    prompt:
      "High mist curls down from the mountain peak. The parchment insists the old stone bridge is your only swift crossing—and warns of dragon-fire to the east.",
    revisitPrompt:
      "The gorge mist clears and you stand before the chasm once more. Something is deeply wrong with the ink on your parchment.",
    archetype: "deception", // Map actively lies; West is visibly collapsed & loops back to Step 2; East is lush & unburned
    mapNode: { x: 300, y: 332, name: "Misty Gorge" },
    mapNote:
      "“THE DRAGON ROARS! Cross the sturdy Stone Bridge to the west—NEVER enter the Scorched Hollow to the east!”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step3_west.jpg",
        imageAlt: "An ancient stone bridge over a deep misty ravine whose central arch has clearly collapsed into the chasm",
        mapLabel: "Sturdy Stone Bridge",
        mapSublabel: "Swift & Safe",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 152, y: 248 },
        outcome: "loop",
        loopToStepId: 2,
        loopHeadline: "A Bridge to Nowhere",
        loopMessage:
          "The central arch is nothing but shattered stone above a yawning drop. Forced along a winding goat-track through thick silver mist, you stumble downhill—straight back to Greenbrook Vale."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step3_east.jpg",
        imageAlt: "An intact mossy stone stairway rising through lush green ferns and bright wildflowers with zero fire damage",
        mapLabel: "Dragon's Scorch",
        mapSublabel: "Turn Back!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 448, y: 248 },
        outcome: "complete",
        clueDiscovered:
          "There is no ash, no flame, no dragon scorch—only cool wildflowers and silver mist drifting peacefully from the peak.",
        advanceToast:
          "Not a single leaf is burned. As you climb the mossy stairs, you wonder: if there is no fire here… what is waiting at the spire?"
      }
    ]
  }
];
