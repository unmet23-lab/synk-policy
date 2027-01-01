// 거인의 유리에 비친 나. 유리 앞에 눈 하나를 두고 작은 배와 그 위의 나는 자주, 그 뒤로 펼쳐진 항구는 드물게 그려 둔다. 유리는 그 두 그림을 제 굽은 만큼 휘어 비춘다.
import * as THREE from '../three.module.js'
import {shared, sheet} from './glsl.mjs'
export function visor() {
  const near = sheet(640, 640, 4), far = sheet(768, 512), cam = new THREE.PerspectiveCamera(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), back = new THREE.Color(), eye = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3()
  // uMe: 내가 선 자리와 비치는 만큼, uWay: 유리에서 나를 보는 쪽
  const uniforms = {tNear: {value: near.texture}, tFar: {value: far.texture}, uNearAt: {value: new THREE.Matrix4()}, uFarAt: {value: new THREE.Matrix4()}, uFarEye: {value: new THREE.Vector3()}, uMe: {value: new THREE.Vector4(0, 0, 0, 0)}, uWay: {value: new THREE.Vector3(0, 0, -1)}}
  // from, to: 유리와 나의 자리(항구 미터). show: 그릴 것
  function draw(renderer, world, from, to, show, wide) {
    const target = wide ? far : near, seen = world.children.map(o => o.visible), xr = renderer.xr.enabled, was = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.getClearColor(back); eye.copy(shared.uEye.value)
    world.children.forEach(o => { o.visible = show.includes(o) }); shared.uEye.value.copy(from)
    cam.fov = wide ? 74 : 60; cam.aspect = target.width/target.height; cam.near = wide ? 8 : 2; cam.far = 700; cam.up.copy(up.set(0, 1, 0).transformDirection(world.matrix)); cam.position.copy(c.copy(from).applyMatrix4(world.matrix)); if (wide) m.copy(to).sub(from).normalize().multiplyScalar(20).add(from).y -= 7; else m.copy(to); cam.lookAt(m.applyMatrix4(world.matrix)); // 항구는 내 등 뒤, 발아래에 펼쳐져 있다
    cam.updateProjectionMatrix(); cam.updateMatrixWorld()
    ;(wide ? uniforms.uFarAt : uniforms.uNearAt).value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(world.matrix)
    if (wide) uniforms.uFarEye.value.copy(from); else { uniforms.uWay.value.copy(to).sub(from).normalize(); uniforms.uMe.value.set(to.x, to.y, to.z, uniforms.uMe.value.w) }
    renderer.xr.enabled = false; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(world, cam)
    renderer.setRenderTarget(was); renderer.setClearColor(back, alpha); renderer.xr.enabled = xr; shared.uEye.value.copy(eye); world.children.forEach((o, i) => { o.visible = seen[i] })
  }
  return {uniforms, draw, near, far}
}
