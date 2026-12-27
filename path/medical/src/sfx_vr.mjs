// Sounds of a quiet clinic lounge (no external files, no device voice). The engine lives in path-vr-shared/sfx_engine.mjs.
import { createSfxEngine, cardChime } from '../shared/sfx_engine.mjs?v=2c8503c45fa7';

export const createVrSfx = () => createSfxEngine({
  ambience: { gain: 0.016, cutoff: 360, notes: [110.0, 164.81, 220.0], partGain: 0.2 },
  extras: (tools) => ({ playCard: cardChime(tools) })
});
