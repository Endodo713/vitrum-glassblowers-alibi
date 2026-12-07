// puzzles.js — VITRUM: The Glassblower's Alibi
// 6-step story puzzle chain. Every step is gated on story knowledge or an
// item earned through dialogue — never brute-force, never guess-the-verb.
// Steps: inspect kiln -> Aldo's trust -> unlock cabinet -> lens reveal ->
// open crate -> alibi deduction (final confrontation).
import { addItem, hasItem, setFlag, getFlag, refreshAlibiReady } from './state.js';
import { recordPlayerAction, hasMemoryFlag, getNpcDialogue } from './npcMemory.js';

export const storyPuzzles = [
  { id: 'inspect_kiln',    title: 'The Cold Kiln',       hint: 'Look closely at the Annealing Kiln in the Furnace Hall.' },
  { id: 'aldo_key',        title: "Aldo's Trust",        hint: 'Tell Master Aldo what the kiln showed you, then talk to him.' },
  { id: 'unlock_cabinet',  title: 'The Locked Cabinet',  hint: 'The Kiln Key opens the glass cabinet in the Cooling Vault.' },
  { id: 'lens_reveal',     title: 'Light Through Glass', hint: 'Hold the Shattered Lens to the Prismatic Lens Table.' },
  { id: 'open_crate',      title: 'The Night Shipment',  hint: 'Pry the Shipping Crate open with the Brass Tongs.' },
  { id: 'alibi_deduction', title: 'The Alibi',           hint: 'Confront Aldo in the Furnace Hall with all four clues.' },
];

function stepDone(state, id) {
  switch (id) {
    case 'inspect_kiln': return getFlag(state, 'inspected_kiln');
    case 'aldo_key': return getFlag(state, 'got_key');
    case 'unlock_cabinet': return getFlag(state, 'cabinet_open');
    case 'lens_reveal': return getFlag(state, 'lens_revealed');
    case 'open_crate': return getFlag(state, 'crate_open');
    case 'alibi_deduction': return getFlag(state, 'victory');
    default: return false;
  }
}

export function currentStep(state) {
  for (const p of storyPuzzles) {
    if (!stepDone(state, p.id)) return p;
  }
  return null;
}

export function nextHint(state) {
  const step = currentStep(state);
  if (!step) return 'The case is closed. The glass remembers everything.';
  return step.hint;
}

function say(state, speaker, text, choices) {
  state.dialogue = { speaker, text, choices: choices || null };
  return state.dialogue;
}

// Resolve a hotspot click with a verb (look / talk / use / take).
// Returns the dialogue shown, or null when the click only moves the player.
export function resolveHotspotAction(state, hotspotId, verb) {
  state.actionsTaken += 1;
  const f = state.flags;
  switch (hotspotId) {
    case 'kiln': {
      if (!f.inspected_kiln) {
        setFlag(state, 'inspected_kiln');
        addItem(state, 'lens');
        recordPlayerAction(state, 'player', 'inspected_kiln', 'kiln stone-cold; found a shattered lens');
        refreshAlibiReady(state);
        return say(state, 'Detective', 'The kiln is stone-cold — no fire has burned here since dusk. And wedged in the ash... a Shattered Lens. (Picked up: Shattered Lens)');
      }
      return say(state, 'Detective', 'Cold ash, cold stone. Whoever fired glass tonight did not do it here.');
    }
    case 'aldo': {
      if (f.inspected_kiln && !f.got_key) {
        setFlag(state, 'got_key');
        addItem(state, 'key');
        addItem(state, 'tongs');
        recordPlayerAction(state, 'aldo', 'gave_key', 'trusted the detective after the kiln proof');
        return say(state, 'Master Aldo', 'Stone cold, yes. I banked the furnace at dusk and never relit it — ask the kiln, it keeps better time than men. Take my Kiln Key and my tongs. Prove it. (Received: Kiln Key, Brass Tongs)');
      }
      const d = getNpcDialogue(state, 'aldo');
      return say(state, d.speaker, d.text, d.choices);
    }
    case 'clara': {
      if (!hasMemoryFlag(state, 'clara', 'met')) {
        recordPlayerAction(state, 'clara', 'met', 'first meeting in the Cooling Vault');
      }
      const d = getNpcDialogue(state, 'clara');
      return say(state, d.speaker, d.text, d.choices);
    }
    case 'cabinet': {
      if (f.cabinet_open) return say(state, 'Detective', 'The cabinet stands open. The ledger is already in my coat.');
      if (verb === 'use' && state.selectedItem === 'key') return useItemOnHotspot(state, 'key', 'cabinet');
      return say(state, 'Detective', 'Locked. Brass lock, glass door — the ledger sleeps inside. It needs a key.');
    }
    case 'lens_table': {
      if (f.lens_revealed) return say(state, 'Detective', 'The inscription is already burned into my memory: “V. 11:40 PM”.');
      if (verb === 'use' && state.selectedItem === 'lens') return useItemOnHotspot(state, 'lens', 'lens_table');
      return say(state, 'Detective', 'A prismatic table for reading glass. Moonlight alone shows nothing — I need a lens to bend it.');
    }
    case 'crate': {
      if (f.crate_open) return say(state, 'Detective', 'The crate gapes open. The manifest is already in my notes.');
      if (verb === 'use' && state.selectedItem === 'tongs') return useItemOnHotspot(state, 'tongs', 'crate');
      return say(state, 'Detective', 'Nailed shut, stencilled “VETRI — NIGHT SHIPMENT”. My hands alone will not open it.');
    }
    case 'workbench': return say(state, 'Detective', 'Blowpipes rest in a row, their tips cold. No pipe was used tonight.');
    case 'rack': return say(state, 'Detective', 'Bottles of cullet and pigment. One shelf is wiped clean — someone handled the blue glass.');
    case 'furnace_door': return say(state, 'Detective', 'The great furnace door, chained from the outside. No one fired it after dusk.');
    case 'moon_window': return say(state, 'Detective', 'Moonlight pours through the round window and pools on the cold floor — silver, untouched.');
    case 'lantern': return say(state, 'Detective', 'An oil lantern, still warm. Someone stood here not long ago.');
    case 'dock': return say(state, 'Detective', 'The canal is black glass. A boat pushed off recently — the water has not settled.');
    case 'cart': return say(state, 'Detective', 'A delivery cart, one wheel caked with canal mud. The night run already left.');
    default: return say(state, 'Detective', 'Nothing more to see here.');
  }
}

// ---- item use + final deduction (appended) ----

// Use an inventory item on a hotspot. Returns the dialogue shown.
export function useItemOnHotspot(state, itemId, hotspotId) {
  state.actionsTaken += 1;
  const f = state.flags;
  if (itemId === 'key' && hotspotId === 'cabinet') {
    if (f.cabinet_open) return say(state, 'Detective', 'Already open.');
    setFlag(state, 'cabinet_open');
    setFlag(state, 'got_ledger');
    addItem(state, 'ledger');
    recordPlayerAction(state, 'clara', 'took_ledger', 'opened the cabinet and took the ledger in front of Clara');
    refreshAlibiReady(state);
    return say(state, 'Detective', 'The key turns. Inside: the vault ledger — and one signature is wrong. The letters lean the wrong way. (Picked up: Signed Ledger)');
  }
  if (itemId === 'lens' && hotspotId === 'lens_table') {
    if (f.lens_revealed) return say(state, 'Detective', 'Already revealed.');
    setFlag(state, 'lens_revealed');
    recordPlayerAction(state, 'player', 'lens_revealed', 'etched mark V. 11:40 PM on the lens');
    refreshAlibiReady(state);
    return say(state, 'Detective', 'Moonlight through the shattered lens — and there it is, etched into the glass: “V. 11:40 PM”. The courier’s mark.');
  }
  if (itemId === 'tongs' && hotspotId === 'crate') {
    if (f.crate_open) return say(state, 'Detective', 'Already open.');
    setFlag(state, 'crate_open');
    setFlag(state, 'manifest_found');
    recordPlayerAction(state, 'player', 'crate_open', 'found the night shipment manifest');
    refreshAlibiReady(state);
    return say(state, 'Detective', 'The tongs bite, the nails scream — and the crate gives up its manifest: a night shipment left by canal at 11 PM. Four clues. The alibi is ready.');
  }
  // No matching combination — the item simply does not fit here.
  return say(state, 'Detective', 'That does not work here.');
}

// Resolve a dialogue choice (final confrontation). Correct deduction wins.
export function resolveChoice(state, choiceId) {
  if (choiceId === 'accuse_courier') {
    setFlag(state, 'confronted');
    setFlag(state, 'victory');
    state.victory = true;
    state.screen = 'victory';
    state.dialogue = null;
    return true;
  }
  state.hintsUsed += 1;
  if (choiceId === 'accuse_aldo') {
    state.dialogue = { speaker: 'Master Aldo', text: 'Then ask the kiln again, detective. Cold stone does not lie — but a tired mind can. Look at all four clues, not just your suspicion.' };
  } else if (choiceId === 'accuse_clara') {
    state.dialogue = { speaker: 'Clara', text: 'I keep glass cold, not secrets. The signature is forged — but forgery is the courier’s trade, not mine. Count the clues again.' };
  } else {
    state.dialogue = { speaker: 'Detective', text: 'Not that. The four clues point somewhere else. Think.' };
  }
  return false;
}
