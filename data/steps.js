/* ==========================================================================
   THE SILVER ATLAS — Full 12-Step Storyboard & Clickable Ward-Runes Data
   Steps 1–6: Map is obviously right (builds trust & cognitive offloading).
   Steps 7–11: Map deceives, loops you back, & hides the truth ("no dragons").
   Clickable Ward-Runes on Steps 6, 8 (mid-game reveal), and 10 unlock True Ending.
   Step 12: 3-Choice Finale confronting the Unicorn atop the Ash-Spire.
   ========================================================================== */

window.GAME_CONFIG = {
  title: "The Silver Atlas",
  subtitle: "Save the Unicorn of the Ash-Spire",
  totalSeconds: 600, // 10:00 — illusion of pressure without preventing full exploration
  wrongChoiceTimePenalty: 15, // Seconds lost to exhaustion on each loop-back
  requiredRunesToDefeat: 3,
  goalNode: {
    x: 300,
    y: 112,
    label: "The Ash-Spire",
    sublabel: "Where the Unicorn waits"
  },
  intro: {
    sealText: "Given under the Silver Horn",
    heading: "Save the Unicorn of the Ash-Spire",
    body: [
      "A silver-winged messenger dropped this parchment at your feet before vanishing into the dusk. The Dragon has cornered the last Unicorn atop the Ash-Spire.",
      "Twelve leagues of wilds lie between you and the summit, and every heartbeat brings the beast closer. Follow the silver star inked upon this map—trust its marks, waste no breath, and reach the peak before the hour runs dry."
    ],
    subhint:
      "Compare the map on the left against the paths before your eyes on the right. Click any image to look closer while the clock runs—watch the stones as well as the ink.",
    cta: "Unroll the Map & Set Forth"
  },
  endings: {
    vessel: {
      kicker: "Ending I of IV · Surrendered to the Ink",
      title: "The Willing Vessel",
      narrative:
        "You obey the parchment one final time and step into the pale silver circle. There is no dragon, no smoke, no battle to fight—only the calm, ancient eyes of the Unicorn as warm golden light drifts from your chest into its gleaming horn. Your map falls gently into the moss beside dozens of others. You are so very tired, and the silver mist feels warm. But something feels wrong. Shouldn't there be a dragon? Why do I feel so tired?"
    },
    clearEyes: {
      kicker: "Ending II of IV · Escaped the Glamour",
      title: "Clear Eyes Upon the Ridge",
      narrative:
        "You let the silver-corded parchment slip from your fingers and turn away from the quiet hunger in the glade. No dragon ever stalked these peaks—the panic, the ticking dread, the winding loops were all the Unicorn's snare. Though the other sleepers remain behind in the mist, you walk down into the golden valley with your mind and strength unbroken."
    },
    shatteredAtlas: {
      kicker: "Ending III of IV · True Victory (3/3 Ward-Runes)",
      title: "The Shattered Atlas",
      narrative:
        "Speaking the three Ward-Runes you claimed along the road, you cast the Unicorn's map into the blazing traveler's hearth. Silver ink screams and curls into honest ash. Across the summit, the pale glamour shatters like thin ice—the Unicorn recoils into the dark pines, powerless without its lie, while far down the mountain passes, dozens of weary wanderers stir awake in the clear morning air."
    },
    exhausted: {
      kicker: "Ending IV of IV · Strength Spent (00:00)",
      title: "Swallowed by the Silver Mist",
      narrative:
        "Your knees buckle beside the trail as the last of your strength drains away. You brace for the roar of a dragon, for flame across the ridge—yet the mountains remain eerily silent. The clock was never counting down to a wyrm. Through the silver mist comes only the soft, measured click of hooves approaching to gather what you spent in circles."
    }
  }
};

window.GAME_STEPS = [
  /* ==================== ACT I: TRUST (STEPS 1–6) ==================== */
  {
    id: 1,
    act: 1,
    region: "The Old Forest",
    title: "The Whispering Fork",
    prompt:
      "Golden light fades beneath the ancient oaks as the king's road splits in two. The silver star on your map gleams beside the western trail.",
    revisitPrompt:
      "You scramble back out of the thorns to the same oak fork, cloak torn and breath short. Follow the clearer road.",
    archetype: "trust",
    mapNode: { x: 242, y: 706, name: "Oak Fork" },
    mapNote: "“Take the West Road beneath the oaks. Swift, clear, and well-trod—do not linger.”",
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
        mapBranchPoint: { x: 142, y: 632 },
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
        mapBranchPoint: { x: 360, y: 638 },
        outcome: "loop",
        loopToStepId: 1,
        loopHeadline: "Tangled in the Briars",
        loopMessage:
          "Dense blackthorns tear at your sleeves and swallow the trail completely. Winded, you wrestle back to the Oak Fork."
      }
    ]
  },
  {
    id: 2,
    act: 1,
    region: "The Old Forest",
    title: "The Twin Fords",
    prompt:
      "Water murmurs ahead where the woodland road meets low marshy ground. One crossing is inked with the Unicorn's silver star.",
    revisitPrompt:
      "Mud cakes your boots as you stagger back from the mire. Your legs feel heavier already.",
    archetype: "trust",
    mapNode: { x: 205, y: 642, name: "Twin Fords" },
    mapNote: "“Keep east across the flat Stepping Stones. The western ford is nothing but sinking silt.”",
    mapUrgency: "calm",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step2_west.jpg",
        imageAlt: "A murky dark bog swallowing half-sunken broken wagon wheels beneath gloomy willows",
        mapLabel: "Sinking Silt",
        mapSublabel: "Deep Mire",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 112, y: 568 },
        outcome: "loop",
        loopToStepId: 1,
        loopHeadline: "Dragged Down by the Mire",
        loopMessage:
          "Black marsh-mud grips your boots up to the knees. Exhausted from hauling yourself free, you lose the trail and stumble back to the Oak Fork."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step2_east.jpg",
        imageAlt: "A clear sunlit woodland brook with broad dry mossy stepping stones leading cleanly across",
        mapLabel: "Stepping Stones",
        mapSublabel: "Dry Crossing",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 325, y: 572 },
        outcome: "advance",
        nextStepId: 3,
        advanceToast: "You bound cleanly across the dry stones. Trusting the silver star saved precious time."
      }
    ]
  },
  {
    id: 3,
    act: 1,
    region: "The Old Forest",
    title: "The Hollow Stones",
    prompt:
      "Woodland mist thickens between tall mossy monoliths. Both trails vanish quickly into the haze—hard to judge at a glance, yet the map marks West without hesitation.",
    revisitPrompt:
      "Shivering in the damp fog, you backtrack out of the dead-end barrow to the standing stones.",
    archetype: "trust",
    mapNode: { x: 295, y: 584, name: "Hollow Stones" },
    mapNote: "“Pass between the Sunward Standing Stones to the west. The eastern hollow ends in earth.”",
    mapUrgency: "calm",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step3_west.jpg",
        imageAlt: "Weathered mossy standing stones framing a misty trail with warm golden daylight breaking ahead",
        mapLabel: "Sunward Arch",
        mapSublabel: "True Trail",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 172, y: 512 },
        outcome: "advance",
        nextStepId: 4,
        advanceToast: "Warm sunlight parts the fog beyond the standing stones. Three for three—the map knows these woods."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step3_east.jpg",
        imageAlt: "A gloomy fog-choked hollow ending abruptly at a collapsed earthen barrow mound and roots",
        mapLabel: "Lost Barrow",
        mapSublabel: "Dead End",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 422, y: 515 },
        outcome: "loop",
        loopToStepId: 2,
        loopHeadline: "Sealed by Earth & Root",
        loopMessage:
          "The misty trail ends cold against a collapsed barrow mound. Turning around in the fog, you lose your bearings and wind up back at the Twin Fords."
      }
    ]
  },
  {
    id: 4,
    act: 1,
    region: "Greenbrook Vale",
    title: "The Crossing of Waters",
    prompt:
      "The trees open onto a clear brook winding down from the foothills. Your map urges haste over the ribboned western footbridge.",
    revisitPrompt:
      "You find yourself back beside Greenbrook's waters, catching your breath as the foothills loom ahead.",
    archetype: "no_wrong_way",
    mapNode: { x: 248, y: 522, name: "Greenbrook" },
    mapNote: "“Cross the Silver Bridge on the west! Do not waste seconds on the eastern fern slope.”",
    mapUrgency: "calm",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step4_west.jpg",
        imageAlt: "A mossy stone footbridge over a clear brook marked with a fluttering silver ribbon",
        mapLabel: "Silver Bridge",
        mapSublabel: "Fastest Way",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 138, y: 452 },
        outcome: "advance",
        nextStepId: 5,
        advanceToast: "A silver ribbon flutters beside the intact bridge. You cross effortlessly toward the hills."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step4_east.jpg",
        imageAlt: "A sunlit trail through golden ferns with an abandoned silver-corded parchment map resting on a mossy boulder",
        mapLabel: "Fern Slope",
        mapSublabel: "Wasted Time",
        mapRecommended: false,
        mapWarning: false,
        mapBranchPoint: { x: 382, y: 454 },
        outcome: "advance",
        nextStepId: 5,
        clueDiscovered:
          "On a mossy boulder beside Greenbrook lies another rolled parchment map—bound with the exact same silver cord as yours.",
        advanceToast:
          "The sunny slope climbs cleanly—and on a mossy boulder, you spot an abandoned map tied with a silver cord just like yours."
      }
    ]
  },
  {
    id: 5,
    act: 1,
    region: "High Watch",
    title: "The Fallen Watchtower",
    prompt:
      "The forest gives way to steep stone hills. Far to the north, a pale plume curls around the Ash-Spire—could it be dragon smoke?",
    revisitPrompt:
      "Dusty and bruised from loose mountain scree, you regain your footing below the old watchtower.",
    archetype: "trust",
    mapNode: { x: 325, y: 468, name: "High Watch" },
    mapNote: "“Climb the Warden's Stair to the east. Avoid the loose scree on the western face.”",
    mapUrgency: "hurried",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step5_west.jpg",
        imageAlt: "A steep treacherous mountain scree slope covered in fractured tumbling boulders",
        mapLabel: "Crumbling Scree",
        mapSublabel: "Rockslide",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 185, y: 400 },
        outcome: "loop",
        loopToStepId: 4,
        loopHeadline: "Tumbled by Loose Scree",
        loopMessage:
          "Shifting shale gives way under your heel, sending you sliding down the slope—all the way back to Greenbrook Vale."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step5_east.jpg",
        imageAlt: "Wide sturdy carved stone stairs climbing past an ivy-covered watchtower ruin toward a mist-wreathed distant spire",
        mapLabel: "Warden's Stair",
        mapSublabel: "Solid Stone",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 452, y: 402 },
        outcome: "advance",
        nextStepId: 6,
        advanceToast: "Solid stone steps lift you quickly past the watchtower. The map hasn't failed you once."
      }
    ]
  },
  {
    id: 6,
    act: 1,
    region: "High Watch",
    title: "The Ridge of Pines",
    prompt:
      "Mountain air sharpens beneath tall pines. One track climbs cleanly along the wind-sheltered ridge; the other hugs a roaring waterfall cliff. Keep your eyes on the stones as you pass.",
    revisitPrompt:
      "Soaked from the cliffside spray, you haul yourself back up to the Ridge of Pines.",
    archetype: "trust",
    mapNode: { x: 375, y: 408, name: "Pine Ridge" },
    mapNote: "“Take the Wind-Sheltered Pass to the west—and hurry! Do not pause to study old rocks.”",
    mapUrgency: "hurried",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step6_west.jpg",
        imageAlt: "A clear pine-sheltered mountain pass beside a mossy ancient stone monolith bearing a glowing golden ward-rune",
        mapLabel: "Pine Pass",
        mapSublabel: "Swift & Safe",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 245, y: 342 },
        outcome: "advance",
        nextStepId: 7,
        advanceToast: "The pine pass carries you straight to the lip of the Misty Gorge.",
        rune: {
          id: "rune_warden",
          numeral: "I",
          name: "The Warden's Eye",
          x: 23,
          y: 49,
          inscription:
            "Carved deep into the mossy monolith by a forgotten mountain warden: “Beware silver ink that hurries your feet. Look at the earth, not the parchment—three Ward-Runes lie along the road to the Spire.”"
        }
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step6_east.svg",
        imageAlt: "A narrow cliffside path completely flooded and washed away by a thundering white waterfall",
        mapLabel: "Waterfall Ledge",
        mapSublabel: "Washed Out",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 478, y: 344 },
        outcome: "loop",
        loopToStepId: 5,
        loopHeadline: "Beaten Back by White Water",
        loopMessage:
          "Ice-cold torrential spray blinds you on the slick rock ledge. Shivering and spent, you retreat down to the Fallen Watchtower."
      }
    ]
  },

  /* ==================== ACT II: LIES & UNRAVELING (STEPS 7–11) ==================== */
  {
    id: 7,
    act: 2,
    region: "The Misty Gorge",
    title: "The Chasm Below the Spire",
    prompt:
      "Cool silver mist coils out of the deep river gorge. Your map insists the western stone bridge is sturdy and swift—and shrieks of dragon-fire to the east.",
    revisitPrompt:
      "Wait… the gorge mist parts and you stand before this same chasm again. Why did the map send you straight toward a ruined crossing?",
    archetype: "deception",
    mapNode: { x: 298, y: 346, name: "Misty Gorge" },
    mapNote: "“THE DRAGON ROARS! Cross the sturdy Stone Bridge to the west—NEVER enter the Scorched Hollow to the east!”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step7_west.jpg",
        imageAlt: "An ancient stone bridge over a misty gorge whose central arch has unmistakably collapsed into the chasm",
        mapLabel: "Sturdy Stone Bridge",
        mapSublabel: "Swift & Safe",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 158, y: 280 },
        outcome: "loop",
        loopToStepId: 5,
        loopHeadline: "A Bridge to Nowhere",
        loopMessage:
          "The bridge's center span is nothing but shattered stonework above an abyss. Forced back down a winding ledge in blinding silver mist, you stumble all the way back to the Watchtower."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step7_east.jpg",
        imageAlt: "Sturdy intact mossy stone stairs climbing through lush green ferns and bright wildflowers with zero fire damage",
        mapLabel: "Dragon's Scorch",
        mapSublabel: "Turn Back!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 438, y: 280 },
        outcome: "advance",
        nextStepId: 8,
        clueDiscovered:
          "Where the map screamed “Dragon's Scorch,” not a single fern or bluebell was burned.",
        advanceToast:
          "Not a leaf is singed—only wildflowers and cool mist. The map lied about both paths."
      }
    ]
  },
  {
    id: 8,
    act: 2,
    region: "The Misty Gorge",
    title: "The Weary Wayside",
    prompt:
      "Beyond the gorge, a pale twilight settles over a wayside shrine and a sunlit alpine ridge. Your parchment still trembles with urgency, demanding you hurry west.",
    revisitPrompt:
      "You stumble back past the wayside shrine, lungs burning. Your own footprints press into the dirt ahead of you.",
    archetype: "no_wrong_way",
    mapNode: { x: 352, y: 294, name: "Wayside Shrine" },
    mapNote: "“Hurry past the Swift Shrine on the west! The eastern ridge is a useless detour!”",
    mapUrgency: "hurried",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step8_west.jpg",
        imageAlt: "A silver-lit stone shrine where an exhausted traveler sleeps clutching an identical silver-corded map beside a carved monolith with a glowing golden ward-rune",
        mapLabel: "Swift Shrine",
        mapSublabel: "Fastest Way",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 215, y: 235 },
        outcome: "advance",
        nextStepId: 9,
        clueDiscovered:
          "A drained traveler lies slumped asleep inside the wayside shrine, still clutching a rolled silver-corded map identical to yours.",
        advanceToast:
          "You pass the sleeping traveler in quiet dread—their silver-corded map matches yours stroke for stroke.",
        rune: {
          id: "rune_false_flame",
          numeral: "II",
          name: "The False Flame",
          x: 80,
          y: 42,
          inscription:
            "Chiseled across a crossed-out flame: “THERE IS NO DRAGON ATOP THE SPIRE. The Pale Horn cries fire to drive travelers in exhausting circles until their strength fails—then drinks what remains. Claim all three Ward-Runes to shatter its glamour.”"
        }
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step8_east.jpg",
        imageAlt: "A peaceful sunlit alpine wildflower ridge under a clear blue sky with zero smoke or fire",
        mapLabel: "Long Detour",
        mapSublabel: "Too Slow",
        mapRecommended: false,
        mapWarning: false,
        mapBranchPoint: { x: 468, y: 236 },
        outcome: "advance",
        nextStepId: 9,
        advanceToast:
          "The sunlit ridge is brisk, open, and completely unthreatened. The map's panic was hollow."
      }
    ]
  },
  {
    id: 9,
    act: 2,
    region: "The Silent Ruins",
    title: "The Ashless Gate",
    prompt:
      "Two ancient arches mark the threshold of the high ruins. The map paints the western gate in crimson warning, while glowing silver ink beckons east.",
    revisitPrompt:
      "The silver fog spits you back before the twin gates—your calves ache from walking in a grand, useless circle.",
    archetype: "deception",
    mapNode: { x: 252, y: 252, name: "Silent Gates" },
    mapNote: "“WYRM'S FLAME AHEAD ON THE WEST! Take my Silver Shortcut to the east—RUN!”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step9_west.svg",
        imageAlt: "An ivy-draped stone gateway glistening with dew beside a wooden warning post marked with curved hoof-shaped gouges instead of claws",
        mapLabel: "Wyrm's Flame",
        mapSublabel: "Certain Doom!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 138, y: 196 },
        outcome: "advance",
        nextStepId: 10,
        clueDiscovered:
          "The warning post outside the ivy gate bears curved hoof-scrapes—not dragon claws—and zero soot.",
        advanceToast:
          "Cool ivy and morning dew greet you beneath the gate. Even the 'dragon warning' post was scraped by hooves."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step9_east.svg",
        imageAlt: "A silver-misted archway where shimmering hoofprints curve sharply back downhill into valley fog",
        mapLabel: "Silver Shortcut",
        mapSublabel: "Run East!",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 382, y: 196 },
        outcome: "loop",
        loopToStepId: 7,
        loopHeadline: "Hoofprints in a Circle",
        loopMessage:
          "The shimmering silver hoofprints bend stealthily downhill into blinding fog. When the mist thins, you are staring at the Misty Gorge chasm all over again."
      }
    ]
  },
  {
    id: 10,
    act: 2,
    region: "The Silent Ruins",
    title: "The Hall of Carvings",
    prompt:
      "High above the treeline stand the shattered halls of the elder wardens. Your parchment scratches furiously against the ruined colonnade on the east, begging you to enter the sheltered vault instead.",
    revisitPrompt:
      "Drowsy from the cold cavern mist, you stagger back into the Hall of Carvings.",
    archetype: "deception",
    mapNode: { x: 318, y: 214, name: "Carved Hall" },
    mapNote: "“DO NOT LOOK AT THE CURSED RUINS! Step into the Sanctuary Vault to the west and trust the silver star!”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step10_west.jpg",
        imageAlt: "A dim rocky cavern filled with cold silver vapor where three pale weary travelers sit slumped asleep beside dropped maps",
        mapLabel: "Sanctuary Vault",
        mapSublabel: "Safe Shelter",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 175, y: 164 },
        outcome: "loop",
        loopToStepId: 8,
        loopHeadline: "Heavy-Lidded Slumber",
        loopMessage:
          "Cold silver vapor steals the strength from your limbs as you stumble past sleeping wanderers. Fighting off sleep, you reel blindly back down to the Wayside Shrine."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step10_east.svg",
        imageAlt: "Sunlit ruined temple stairs beside a carved ancient frieze of a crowned white unicorn drinking golden light from kneeling sleepers, with a glowing golden ward-rune at its center",
        mapLabel: "Cursed Ruins",
        mapSublabel: "Do Not Look!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 446, y: 164 },
        outcome: "advance",
        nextStepId: 11,
        clueDiscovered:
          "The elder frieze depicts a crowned Unicorn drinking golden energy from exhausted travelers—not a single dragon appears in the stone.",
        advanceToast:
          "The ancient stone carving leaves no doubt: no dragon ever ruled these peaks—only the crowned Unicorn.",
        rune: {
          id: "rune_unbinding",
          numeral: "III",
          name: "The Hearth-Unbinding",
          x: 34,
          y: 50,
          inscription:
            "Etched beneath the crowned Unicorn relief: “Speak all three Ward-Runes beside true hearth-fire at the summit glade and cast the silver parchment to ash. The glamour will shatter, and the weary will wake.”"
        }
      }
    ]
  },
  {
    id: 11,
    act: 2,
    region: "The Silver Ascent",
    title: "The Mist of the Summit",
    prompt:
      "Only one ridge separates you from the Ash-Spire's crown. Up close, the 'smoke' drifting over the western grass is cool and luminous—while the parchment screams one last frantic lie.",
    revisitPrompt:
      "You drag yourself back up the switchback, refusing to be turned downhill a second time.",
    archetype: "deception",
    mapNode: { x: 266, y: 176, name: "Summit Ridge" },
    mapNote: "“THE BEAST STRIKES NOW! YOUR EYES DECEIVE YOU IN THE SMOKE—RUN EAST! TRUST THE MAP!”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "West Path",
        image: "assets/images/step11_west.svg",
        imageAlt: "A high moonlit alpine grass ridge where cool harmless pale silver mist drifts peacefully toward an open summit glade",
        mapLabel: "Dragon's Breath",
        mapSublabel: "Impassable!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 155, y: 132 },
        outcome: "advance",
        nextStepId: 12,
        clueDiscovered:
          "The summit 'smoke' is cold, odorless silver mist drifting over dewy mountain grass.",
        advanceToast:
          "Cool mist parts cleanly before your boots. You step onto the crown of the Ash-Spire."
      },
      {
        id: "east",
        direction: "East Path",
        image: "assets/images/step11_east.svg",
        imageAlt: "A steep rocky switchback marked with silver ribbons winding unmistakably downhill toward the familiar ruined watchtower below",
        mapLabel: "Final Ascent",
        mapSublabel: "Trust the Map!",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 428, y: 134 },
        outcome: "loop",
        loopToStepId: 9,
        loopHeadline: "Led Back Down the Mountain",
        loopMessage:
          "The silver-ribboned switchback dives straight downhill toward the ruins you already left behind. Gasping, you fight your way back to the Ashless Gate."
      }
    ]
  },

  /* ==================== ACT III: FINALE (STEP 12 — 3 CHOICES) ==================== */
  {
    id: 12,
    act: 3,
    region: "The Ash-Spire",
    title: "The Glade of the Silver Horn",
    prompt:
      "There is no dragon. No scorched stone, no blackened tower—only a serene moonlit glade strewn with abandoned parchment maps, and the radiant white Unicorn waiting calmly for your spent strength. Fresh silver ink writes one final command across your map.",
    revisitPrompt:
      "The Unicorn watches silently from the pale silver circle.",
    archetype: "finale",
    mapNode: { x: 300, y: 112, name: "Summit Glade" },
    mapNote: "“You made it, weary traveler. Set down your burden—step into my silver light and rest.”",
    mapUrgency: "frantic",
    choices: [
      {
        id: "west",
        direction: "Obey the Map",
        image: "assets/images/step12_west.jpg",
        imageAlt: "A tall radiant white unicorn standing calmly in pale silver moonlight surrounded by dozens of abandoned parchment maps",
        mapLabel: "Silver Circle",
        mapSublabel: "Step Closer & Rest",
        mapRecommended: true,
        mapWarning: false,
        mapBranchPoint: { x: 135, y: 92 },
        outcome: "ending",
        endingId: "vessel",
        actionLabel: "Step Into the Silver Light"
      },
      {
        id: "center",
        direction: "Trust Your Eyes",
        image: "assets/images/step12_center.jpg",
        imageAlt: "A clear golden dawn ridge path leading safely back down to sunlit green valleys, with an abandoned silver-corded map left in the moss",
        mapLabel: "Cold Ridge",
        mapSublabel: "Fool! Turn Back!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 300, y: 66 },
        outcome: "ending",
        endingId: "clearEyes",
        actionLabel: "Drop the Map & Walk Away"
      },
      {
        id: "east",
        direction: "Break the Glamour",
        image: "assets/images/step12_east.jpg",
        imageAlt: "An ancient stone hearth-ring blazing with warm golden-orange firelight pushing back the pale silver mist",
        mapLabel: "Hearth-Fire",
        mapSublabel: "NO! STAY BACK!",
        mapRecommended: false,
        mapWarning: true,
        mapBranchPoint: { x: 465, y: 92 },
        outcome: "ending",
        endingId: "shatteredAtlas",
        requiresAllRunes: true,
        actionLabel: "Invoke 3 Ward-Runes & Burn the Atlas"
      }
    ]
  }
];
