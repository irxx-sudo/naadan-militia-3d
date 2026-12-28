import * as T from 'three'

const v = (...p: number[]) => new T.Vector3(...p),
  pos = (o: T.Object3D) => o.getWorldPosition(v()),
  q = (o: T.Object3D) => o.getWorldQuaternion(new T.Quaternion())
function point(bone: T.Object3D, end: T.Object3D, goal: T.Vector3) {
  const u = pos(bone),
    a = pos(end).sub(u).normalize(),
    b = goal.clone().sub(u).normalize()
  const delta = new T.Quaternion().setFromUnitVectors(a, b)
  bone.quaternion.copy(q(bone.parent!).invert().multiply(delta).multiply(q(bone)))
  bone.updateWorldMatrix(true, true)
}
export function reach(root: T.Object3D, side: string, target: T.Vector3) {
  const get = (n: string) => root.getObjectByName(n + '_' + side)!
  const upper = get('UpperArm'),
    lower = get('LowerArm'),
    socket = get('WeaponSocket')
  const pole = v(side === 'R' ? -0.63 : 0.63, -1, 0).applyQuaternion(q(root))
  solve(upper, lower, socket, target, pole)
  return target.distanceTo(pos(socket))
}
function solve(upper: T.Object3D, lower: T.Object3D, socket: T.Object3D, target: T.Vector3, pole: T.Vector3) {
  const a = pos(upper),
    b = pos(lower),
    c = pos(socket),
    u = a.distanceTo(b),
    w = b.distanceTo(c)
  const axis = target.clone().sub(a),
    len = Math.max(0.0001, Math.min(axis.length(), u + w - 0.0001))
  axis.normalize()
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const along = (len * len + u * u - w * w) / (2 * len)
  const elbow = a
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, u * u - along * along)))
  point(upper, lower, elbow)
  point(lower, socket, target)
}

// Offset the pelvis but keep the existing clip's foot plants and sole angles.
export function bendKnees(root: T.Object3D, drop: number, restore: Map<T.Object3D, T.Quaternion>) {
  root.position.y -= drop
  for (const side of ['L', 'R']) {
    const [hip, knee, foot] = ['UpperLeg', 'LowerLeg', 'Foot'].map((k) =>
      root.getObjectByName(k + '_' + side)!,
    )
    for (const bone of [hip, knee, foot]) restore.set(bone, bone.quaternion.clone())
    const target = pos(foot),
      angle = q(foot)
    target.y += drop
    solve(hip, knee, foot, target, v(side === 'L' ? 0.16 : -0.16, 0, 1).applyQuaternion(q(root)))
    foot.quaternion.copy(q(knee).invert().multiply(angle))
  }
}
