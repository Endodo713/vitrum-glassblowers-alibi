// npcMemory.js — VITRUM: The Glassblower's Alibi
// NPCs remember what the player did, inspected, and said. Dialogue branches
// on that memory — Aldo and Clara never repeat a first meeting.

export const NPCS = {
  aldo:  { id: 'aldo',  name: 'Master Aldo', color: '#e8a34c', scene: 'furnace_hall' },
  clara: { id: 'clara', name: 'Clara',       color: '#9fc6ff', scene: 'cooling_vault' },
};

// Record a player action. `npc` is the NPC who witnesses / is told about it
// (use 'player' for private observations). Deterministic sequence numbers.
export function recordPlayerAction(state, npc, action, detail) {
  state.memSeq += 1;
  state.memory.push({ seq: state.memSeq, npc, action, detail: detail || '' });
  state.flags['mem:' + npc + ':' + action] = true;
  return state.memory[state.memory.length - 1];
}

// True if this NPC has a memory of `key` (an action they witnessed or were told).
export function hasMemoryFlag(state, npc, key) {
  return state.flags['mem:' + npc + ':' + key] === true;
}

// Branching dialogue for an NPC, based on flags + memory. Returns
// { speaker, text, choices? } or null when the NPC has nothing new.
export function getNpcDialogue(state, npcId) {
  const f = state.flags;
  if (npcId === 'aldo') {
    if (f.victory) {
      return { speaker: 'Master Aldo', text: 'Then it is over. The glass remembers everything — and tonight, so did you.' };
    }
    if (f.alibi_ready && !f.confronted) {
      return {
        speaker: 'Master Aldo',
        text: 'You have that look. The look of a man holding four truths at once. Say it, detective — who stole the Prism Heart?',
        choices: [
          { id: 'accuse_courier', label: '“The night courier. He swapped the lens at 11:40 PM.”' },
          { id: 'accuse_aldo',    label: '“You did. The kiln was cold — your alibi is a lie.”' },
          { id: 'accuse_clara',   label: '“Clara. She signed the ledger in your name.”' },
        ],
      };
    }
    if (f.lens_revealed) {
      return { speaker: 'Master Aldo', text: 'An etching on the lens — “V. 11:40 PM”. That is the courier’s mark. I never touch my glass after the kiln cools.' };
    }
    if (f.got_key && !f.cabinet_open) {
      return { speaker: 'Master Aldo', text: 'The cabinet in the Cooling Vault holds the ledger. If my name is forged there, the truth is in the ink, not in me.' };
    }
    if (f.inspected_kiln && !f.got_key) {
      return { speaker: 'Master Aldo', text: 'Stone cold, yes. I banked the furnace at dusk and never relit it — ask the kiln, it keeps better time than men. Take my Kiln Key and my tongs. Prove it.' };
    }
    return { speaker: 'Master Aldo', text: 'The furnace never lies, detective. But I have glass to blow. Look around first — then we talk.' };
  }
  if (npcId === 'clara') {
    if (f.lens_revealed) {
      return { speaker: 'Clara', text: 'That etching matches the mount of the stolen Prism Heart. Whoever held this lens held the Heart at 11:40 PM.' };
    }
    if (hasMemoryFlag(state, 'clara', 'took_ledger')) {
      return { speaker: 'Clara', text: 'You saw the signature too. That hand is not Aldo’s — the letters lean the wrong way. Someone practiced his name.' };
    }
    if (f.got_ledger) {
      return { speaker: 'Clara', text: 'The ledger... I keep the vault cold so the glass does not weep. Whoever opened that cabinet knew exactly what to take.' };
    }
    if (hasMemoryFlag(state, 'clara', 'met')) {
      return { speaker: 'Clara', text: 'The moon is high over the canal. Anything that left tonight went by water — check the courtyard.' };
    }
    return { speaker: 'Clara', text: 'I am Clara, keeper of the Cooling Vault. The glass here sleeps at ten degrees. Nothing warm has touched it tonight.' };
  }
  return null;
}

// ---- Case Ledger summary (appended) ----
// Short evidence lines for the Case Ledger UI (top-right button, Phase 2B).
export function memorySummary(state) {
  const lines = [];
  if (state.flags.inspected_kiln) lines.push('Kiln stone-cold at midnight — Aldo could not have fired glass.');
  if (state.flags.got_ledger) lines.push('Ledger signature forged — the hand leans the wrong way.');
  if (state.flags.lens_revealed) lines.push('Lens etched "V. 11:40 PM" — the courier’s mark.');
  if (state.flags.manifest_found) lines.push('Manifest: a night shipment left by canal at 11 PM.');
  return lines;
}

// What an NPC remembers, as one line (used by the journal/hint system).
export function npcMemoryLine(state, npcId) {
  const seen = state.memory.filter((m) => m.npc === npcId).map((m) => m.action);
  if (seen.length === 0) return NPCS[npcId].name + ' has not met you yet.';
  return NPCS[npcId].name + ' remembers: ' + seen.join(', ') + '.';
}

// One-line hint from an NPC about the current step (no spoilers first).
export function npcHint(state, npcId) {
  if (npcId === 'aldo') {
    if (!state.flags.inspected_kiln) return 'Aldo nods toward the kiln. "The furnace keeps better time than men."';
    if (!state.flags.got_key) return 'Aldo waits. Tell him what the cold kiln told you.';
    return 'Aldo trusts you now. The vault ledger will settle the rest.';
  }
  if (!state.flags.got_ledger) return 'Clara keeps the vault cold. Something in the cabinet is worth a key.';
  if (!state.flags.lens_revealed) return 'Clara glances at the lens table. "Moonlight alone shows nothing."';
  return 'Clara has said all she knows. The courtyard is where the night went.';
}
