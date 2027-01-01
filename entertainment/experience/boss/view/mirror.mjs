// 물에 비친 항구. 두 눈 사이의 눈 하나를 물 밑으로 뒤집어 작은 그림에 한 번 그려 두고, 바다가 그 그림을 물결대로 구부려 읽는다.
import * as THREE from '../three.module.js'
import {sheet} from './glsl.mjs'
export function mirror(wide = 896, high = 640) {
  const target = sheet(wide, high)
  const cam = new THREE.PerspectiveCamera(90, wide/high, .02, 900), at = new THREE.Matrix4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); cam.matrixAutoUpdate = false
  const up = new THREE.Vector3(), o = new THREE.Vector3(), f = new THREE.Vector3(), u = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), look = new THREE.Vector3(), back = new THREE.Color()
  // eye, turn: 두 눈의 가운데와 고개. hide: 비치지 않아야 하는 것
  function draw(renderer, scene, world, eye, turn, hide, {fov = 84, aspect = wide/high} = {}) {
    up.set(0, 1, 0).transformDirection(world.matrix); o.setFromMatrixPosition(world.matrix); const d = eye.clone().sub(o).dot(up); if (d < .0005) return false
    const flip = v => v.addScaledVector(up, -2*v.dot(up)); f.set(0, 0, -1).applyQuaternion(turn); u.set(0, 1, 0).applyQuaternion(turn)
    if (f.dot(up) > -.12) f.addScaledVector(up, -.12-f.dot(up)).normalize() // 거인을 올려다보는 동안에도 발밑의 물은 비친다
    flip(f); flip(u).negate(); cam.position.copy(eye).addScaledVector(up, -2*d); cam.up.copy(u).negate(); cam.fov = fov; cam.aspect = aspect; cam.updateProjectionMatrix(); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.lookAt(look.copy(cam.position).add(f)); cam.updateMatrix(); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    at.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(world.matrix)
    // 앞을 자르는 면을 물낯에 맞춰 물 밑의 것이 끼어들지 않게 한다
    plane.setFromNormalAndCoplanarPoint(up, o).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const p = cam.projectionMatrix.elements
    q.set((Math.sign(clip.x)+p[8])/p[0], (Math.sign(clip.y)+p[9])/p[5], -1, (1+p[10])/p[14]); clip.multiplyScalar(2/clip.dot(q)); p[2] = clip.x; p[6] = clip.y; p[10] = clip.z+1; p[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    const seen = hide.map(m => m.visible), xr = renderer.xr.enabled, was = renderer.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, alpha = renderer.getClearAlpha(); renderer.getClearColor(back); hide.forEach(m => { m.visible = false })
    renderer.xr.enabled = false; renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.xr.enabled = xr; scene.matrixWorldAutoUpdate = auto; renderer.setClearColor(back, alpha); hide.forEach((m, i) => { m.visible = seen[i] }); return true
  }
  return {target, texture: target.texture, at, cam, draw, size(k) { target.setSize(Math.round(wide*k), Math.round(high*k)) }, dispose() { target.dispose() }}
}
