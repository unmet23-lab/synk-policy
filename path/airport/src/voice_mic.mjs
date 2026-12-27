// Microphone and on-device speech recognition, shared by every workplace (path-vr-shared/voice_mic.mjs).
import { createVoiceMic as createSharedVoiceMic } from '../shared/voice_mic.mjs?v=cf1f31238c53';

export { defaultSpeechBase } from '../shared/voice_mic.mjs?v=cf1f31238c53';

// A stop or cancel that closed the audio context is not a model failure at the airport desk.
export const createVoiceMic = (options = {}) => createSharedVoiceMic({ attachFailure: 'model', ...options });
