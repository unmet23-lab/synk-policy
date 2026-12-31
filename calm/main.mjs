import { mountCalm } from './calm.mjs';

// 첫 줄과 처음 권하는 길이를 정하기 전에 다른 기기에서 고른 값을 받는다.
await globalThis.SynkMe?.start('calm')?.ready?.();
mountCalm(document.getElementById('app'));
