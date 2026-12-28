import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { manifest } from '../shared/config'
import { styleOf } from '../shared/style'
const height = [1.71, 1.57, 1.78, 1.81]
export function dress(root: T.Object3D, skin: number, styles: number[], models: Record<string, GLTF>) {
  const choices = styleOf(styles)
  const cleanup: Array<() => void> = []
  if (!choices.length) return cleanup
  const [face, tone, hair, dye, beard, moustache, top, bottom, shoes, glasses, extra, pack, finish] = choices
  const scale = height[skin] / 1100
  const get = (id: number) => models[manifest.characters[id]].scene
  const head = root.getObjectByName('Head')!
  const body: T.SkinnedMesh[] = []
  root.traverse((o) => {
    if (o instanceof T.SkinnedMesh) body.push(o)
  })
  const torso = top ? [skin, 2, 3, 0][top] : skin
  const sources = [face ? face - 1 : skin, torso, bottom ? [skin, 2, 3, 2][bottom] : skin]
  // Each rig has the same bone order. Keep connected cloth triangles with their garment.
  const dark = [8, 8, 9, 11][dye]
  for (const id of new Set(sources)) {
    const donors: T.SkinnedMesh[] = []
    get(id).traverse((o) => {
      if (o instanceof T.SkinnedMesh) donors.push(o)
    })
    donors.forEach((m, k) => {
      const g = m.geometry.clone(),
        { position: p, uv, skinIndex: b } = g.attributes
      const index = g.index!,
        keep: number[] = [],
        h = height[id] / 1100
      const tile = (i: number) => Math.floor(uv.getX(i) * 8) + Math.floor(uv.getY(i) * 8) * 8
      const paint = (i: number, c: number) => uv.setXY(i, ((c % 8) + 0.5) / 8, (Math.floor(c / 8) + 0.5) / 8)
      for (let j = 0; j < index.count; j += 3) {
        const i = index.getX(j),
          bone = m.skeleton.bones[b.getX(i)].name
        const c = tile(i),
          y = p.getY(i) / h,
          x = Math.abs(p.getX(i) / h)
        const region =
          bone === 'Head'
            ? 0
            : /Leg|Foot/.test(bone) || (!/Arm|Hand/.test(bone) && y < 553 && x < 173)
              ? 2
              : 1
        if (sources[region] !== id) continue
        if (!region && moustache && y < 970 && p.getZ(i) > h * 48 && (c === 8 || c === 9)) continue
        if (region === 2 && bottom === 3 && y > 90 && c > 2) continue
        keep.push(i, index.getX(j + 1), index.getX(j + 2))
      }
      if (!keep.length) {
        g.dispose()
        return
      }
      for (let i = 0; i < p.count; i++) {
        const c = tile(i),
          y = p.getY(i) / h
        if (c < 3 && tone) paint(i, [0, 1, 0, 2][tone])
        if (dye && y > 900 && [8, 9, 10, 11, 12].includes(c)) paint(i, dark)
        if (id === sources[2] && y < 577 && y > 93) {
          if (bottom === 1 && [34, 35, 36].includes(c)) paint(i, y < 354 ? 21 : 14)
          if (bottom === 3 && c <= 2) paint(i, 31)
        }
      }
      g.setIndex(keep)
      g.scale(height[skin] / height[id], height[skin] / height[id], height[skin] / height[id])
      const mesh = new T.SkinnedMesh(g, m.material)
      mesh.bind(body[0].skeleton, body[0].bindMatrix)
      mesh.frustumCulled = false
      body[0].parent!.add(mesh)
      cleanup.push(() => g.dispose())
    })
  }
  body.forEach((m) => (m.visible = false))
  const packNode = root.getObjectByName('JetpackSocket')!
  if (pack) {
    const src = get(pack - 1).getObjectByName('JetpackSocket')!
    packNode.clear()
    for (const child of src.children) packNode.add(child.clone())
    packNode.scale.setScalar(height[skin] / height[pack - 1])
  }
  if (finish)
    packNode.traverse((o) => {
      if (o instanceof T.Mesh) {
        const mat = (o.material = o.material.clone())
        mat.color.set([0xffffff, 0x69caff, 0xff8d53, 0x51dfac][finish])
        cleanup.push(() => mat.dispose())
      }
    })
  function oval(
    node: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const geo = new T.SphereGeometry(1, 14, 9),
      mat = new T.MeshStandardMaterial({ color })
    const o = new T.Mesh(geo, mat)
    node.add(o)
    o.position.set(x * scale, y * scale, z * scale)
    o.scale.set(w * scale, h * scale, d * scale)
    cleanup.push(() => {
      geo.dispose()
      mat.dispose()
    })
    return o
  }
  const col = [0x312422, 0x1e1715, 0x69402d, 0xdad5c7][dye]
  if (hair === 1) oval(head, 0, 163, -42, 45, 41, 46, col)
  if (hair === 2) for (let i = -2; i <= 2; i++) oval(head, 25 * i, 137 - i * i * 6, 26, 29, 36, 47, col)
  if (hair === 3) oval(head, 0, 140, 23, 71, 37, 58, col).rotation.z = 0.23
  if (beard) oval(head, 0, -4, 40, 52, beard === 2 ? 40 : 25, 28, col)
  if (extra === 2) oval(head, 0, 107, 0, 78, 15, 85, 0xebb02a)
  if (bottom === 3) oval(root.getObjectByName('Hips')!, 0, -15, 0, 130, 77, 95, 0x224568)
  for (const s of [-1, 1]) {
    if (moustache === 2) oval(head, s * 19, 29, 81, 23, 7, 7, col).rotation.z = -s * 0.18
    if (glasses) oval(head, s * 31, 70, 83, 29, 22, 8, 0x1b2632)
    if (extra === 1) oval(head, s * 73, 32, 12, 7, 8, 7, 0xffbf30)
    const side = s === 1 ? 'L' : 'R'
    if (shoes) oval(root.getObjectByName('Foot_' + side)!, s * 6, -34, 35, 47, 32, 85, 0x442b20)
    if (bottom === 3) {
      oval(root.getObjectByName('UpperLeg_' + side)!, s * 9, -117, 6, 69, 165, 74, 0x224568)
      oval(root.getObjectByName('LowerLeg_' + side)!, s * 4, -100, 0, 55, 144, 58, 0x224568)
    }
  }
  return cleanup
}
