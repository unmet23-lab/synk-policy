// 헤드셋이 장을 놓치기 시작하면 한 단계씩 덜어 낸다. 어지러움은 흐린 그림이 아니라 놓친 장에서 온다. 눈에 덜 띄는 것부터: 가장자리의 또렷함(fovea)과 물거울(glass), 겹쳐 그리는 물보라와 먼지의 몫(haze), 그다음 그림 크기(scale). flat은 헤드셋이 아닌 화면의 그림 크기다. 가장자리를 흐릴 수 없으니 처음부터 크기를 줄인다
export const LEAN = [{fovea: .7, glass: 1, haze: 60, scale: 1, flat: 1}, {fovea: 1, glass: .7, haze: 42, scale: 1, flat: .8}, {fovea: 1, glass: .7, haze: 34, scale: .86, flat: .62}, {fovea: 1, glass: .5, haze: 26, scale: .74, flat: .5}]
export class Pace {
  constructor() { this.step = 0; this.rest = 36; this.seen = this.late = this.sum = this.slow = 0; this.kept = false }
  // gone: 앞 장에서 지난 초, rate: 헤드셋이 한 초에 바라는 장 수, used: 앞 장의 셈에 쓴 초. 셈이 길어서 늦은 장은 그림을 줄여도 빨라지지 않으니 세지 않는다. 일흔두 장에 여덟 장 넘게 놓치면 한 단계 내려가고 참을 돌려준다. 한 번 내려가면 그 세션에서는 올리지 않는다. 오르내리면 그것이 더 눈에 띈다.
  // most: 봐주는 장 수. 여러 일을 함께 하는 PC와 휴대폰은 그림이 가벼워도 가끔 늦으므로, 줄곧 늦을 때만 덜어 내게 넉넉히 준다
  // 배터리를 아끼는 휴대폰은 무엇을 그리든 초당 서른 장으로 묶는다. 화면에서 두 단계를 덜어 내도 조금도 빨라지지 않으면 그림 탓이 아니니, 처음의 또렷한 그림으로 되돌리고 그대로 둔다
  beat(gone, rate = 72, used = 0, most = 8) {
    if (gone > .25 || this.rest-- > 0 || this.step >= LEAN.length-1 || this.kept) return false // 멈췄다 돌아온 장과, 바꾼 직후의 몇 장은 세지 않는다
    this.seen++; this.sum += gone; if (gone*rate > 1.45 && used*rate < .7) this.late++; if (this.seen < 72) return false
    const heavy = this.late > most, mean = this.sum/this.seen; this.seen = this.late = this.sum = 0; if (!heavy) return false
    if (this.step === 2 && most > 8 && mean > this.slow*.92) { this.step = 0; this.kept = true; return true }
    if (!this.step) this.slow = mean; this.step++; this.rest = 24; return true
  }
}
