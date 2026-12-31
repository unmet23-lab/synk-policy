// 얕은 물. 칸마다 바닥 높이와 물 깊이를 두고 이웃 칸으로 흐르는 양을 셈한다(가상 관 방식).
// 부두도 바닥이 높은 칸일 뿐이라 큰 파도는 저절로 넘어 들어가고 다시 빠진다.
import {SEA} from './numbers.mjs'
export class Water {
  constructor(floor, sea = SEA) {
    this.sea = sea; const {nx, nz} = sea, n = nx*nz
    this.cx = (sea.x1-sea.x0)/nx; this.cz = (sea.z1-sea.z0)/nz
    this.bed = new Float32Array(n); this.d = new Float32Array(n)
    this.l = new Float32Array(n); this.r = new Float32Array(n); this.u = new Float32Array(n); this.o = new Float32Array(n)
    this.vx = new Float32Array(n); this.vz = new Float32Array(n); this.foam = new Float32Array(n)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.bed[j*nx+i] = floor(sea.x0+(i+.5)*this.cx, sea.z0+(j+.5)*this.cz)
    this.calm()
  }
  calm() {
    for (let i = 0; i < this.d.length; i++) this.d[i] = Math.max(0, -this.bed[i])
    for (const a of [this.l, this.r, this.u, this.o, this.vx, this.vz, this.foam]) a.fill(0)
    this.left = 0
  }
  cell(x, z) {
    const {sea} = this, i = Math.floor((x-sea.x0)/this.cx), j = Math.floor((z-sea.z0)/this.cz)
    return i < 0 || j < 0 || i >= sea.nx || j >= sea.nz ? -1 : j*sea.nx+i
  }
  level(x, z) { const k = this.cell(x, z); return k < 0 ? 0 : this.d[k] > .02 ? this.bed[k]+this.d[k] : this.bed[k] }
  deep(x, z) { const k = this.cell(x, z); return k < 0 ? 0 : this.d[k] }
  flow(x, z) { const k = this.cell(x, z); return k < 0 ? 0 : Math.hypot(this.vx[k], this.vz[k])*Math.min(1, this.d[k]/2) }
  #each(x, z, r, visit) {
    const {sea, cx, cz} = this
    const i0 = Math.max(1, Math.floor((x-r-sea.x0)/cx)), i1 = Math.min(sea.nx-2, Math.floor((x+r-sea.x0)/cx))
    const j0 = Math.max(1, Math.floor((z-r-sea.z0)/cz)), j1 = Math.min(sea.nz-2, Math.floor((z+r-sea.z0)/cz))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = sea.x0+(i+.5)*cx-x, dz = sea.z0+(j+.5)*cz-z, d = Math.hypot(dx, dz)
      if (d < r) visit(j*sea.nx+i, d, dx, dz)
    }
  }
  // 손바닥이 물을 때린다: 가운데가 꺼지고 그만큼 둘레가 솟는다. 세게 치면 손바닥 밑은 바닥까지 비어, 방에서는 진짜 마루가 드러난다
  slam(x, z, r, force) {
    let taken = 0, ring = 0
    this.#each(x, z, r, (k, d) => { const t = Math.min(this.d[k], force*1.25*(1-(d/r)**2)); this.d[k] -= t; taken += t; this.foam[k] = Math.min(1, this.foam[k]+force*.1) })
    this.#each(x, z, r*1.75, (k, d) => { if (d >= r && this.bed[k] < 0) ring++ })
    if (ring) this.#each(x, z, r*1.75, (k, d, dx, dz) => {
      if (d < r || this.bed[k] >= 0) return
      this.d[k] += taken/ring; this.foam[k] = 1
      const s = force*this.cx*this.cz*3.6
      if (dx > 0) this.r[k] += s*dx/d; else this.l[k] -= s*dx/d
      if (dz > 0) this.o[k] += s*dz/d; else this.u[k] -= s*dz/d
    })
  }
  // 물속을 휘젓는 손과 물살을 끌고 가는 물건
  drag(x, z, r, vx, vz) {
    const a = this.cx*this.cz
    this.#each(x, z, r, (k, d) => {
      if (this.d[k] < .3) return
      const f = (1-d/r)*a*.06
      if (vx > 0) this.r[k] += vx*f; else this.l[k] -= vx*f
      if (vz > 0) this.o[k] += vz*f; else this.u[k] -= vz*f
      this.foam[k] = Math.min(1, this.foam[k]+Math.hypot(vx, vz)*.004*(1-d/r))
    })
  }
  step(time) {
    this.left = Math.min(this.left+time, .24)
    while (this.left >= .06) { this.left -= .06; this.#tick(.06) }
  }
  #tick(dt) {
    const {d, bed, l, r, u, o, sea: {nx, nz}, cx, cz, foam} = this, area = cx*cz, damp = .9965
    const gx = dt*9.8*cz*5, gz = dt*9.8*cx*5 // 관 단면 5m가 너울의 빠르기를 정한다
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j*nx+i, h = bed[k]+d[k]
      l[k] = i ? Math.max(0, l[k]*damp+gx/cx*(h-bed[k-1]-d[k-1])) : 0
      r[k] = i < nx-1 ? Math.max(0, r[k]*damp+gx/cx*(h-bed[k+1]-d[k+1])) : 0
      u[k] = j ? Math.max(0, u[k]*damp+gz/cz*(h-bed[k-nx]-d[k-nx])) : 0
      o[k] = j < nz-1 ? Math.max(0, o[k]*damp+gz/cz*(h-bed[k+nx]-d[k+nx])) : 0
      const out = (l[k]+r[k]+u[k]+o[k])*dt
      if (out > d[k]*area) { const s = out > 0 ? d[k]*area/out : 0; l[k] *= s; r[k] *= s; u[k] *= s; o[k] *= s }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j*nx+i
      const il = i ? r[k-1] : 0, ir = i < nx-1 ? l[k+1] : 0, iu = j ? o[k-nx] : 0, io = j < nz-1 ? u[k+nx] : 0
      const before = d[k]
      d[k] = Math.max(0, before+dt*(il+ir+iu+io-l[k]-r[k]-u[k]-o[k])/area)
      const mean = Math.max(.4, (before+d[k])/2)
      this.vx[k] = (il-l[k]+r[k]-ir)/2/(cz*mean); this.vz[k] = (iu-u[k]+o[k]-io)/2/(cx*mean)
      const jump = Math.abs(d[k]-before); foam[k] = Math.max(0, Math.min(1, foam[k]*.955+(jump > .22 ? Math.min(.12, (jump-.22)*.36) : 0)-.002))
      // 바깥 끝으로 나간 물결은 되돌아오지 않는다
      const edge = Math.min(i, j, nx-1-i, nz-1-j)
      if (edge < 7) { const rest = Math.max(0, -bed[k]); d[k] += (rest-d[k])*.03*(7-edge) }
      if (bed[k] >= 0 && d[k] < .03) d[k] *= .97
    }
  }
  // 부두에 넘친 물이 물건을 미는 힘을 보려고 고른 칸
  push(x, z) { const k = this.cell(x, z); return k < 0 || this.bed[k] < 0 ? 0 : this.d[k]*Math.hypot(this.vx[k], this.vz[k]) }
}
