import * as T from 'three'

const SUN_DIR = new T.Vector3(-42, 76, 32).normalize()

export interface EnvHandle {
  sky: T.Mesh
  mountains: T.Mesh
  waterMat: T.ShaderMaterial
  palmUniforms: { uTime: { value: number }; uStrength: { value: number } }
  grass: T.InstancedMesh | null
  grassUniforms: { uTime: { value: number } }
  envMap: T.Texture
  contactTex: T.Texture
  setQuality: (q: number) => void
  update: (t: number, quality: number, camPos: T.Vector3) => void
  dispose: () => void
}

export function createContactShadowTexture(): T.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
  g.addColorStop(0, 'rgba(18,14,10,0.62)')
  g.addColorStop(0.45, 'rgba(18,14,10,0.34)')
  g.addColorStop(0.78, 'rgba(18,14,10,0.09)')
  g.addColorStop(1, 'rgba(18,14,10,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new T.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

export function createDetailBumpTexture(): T.CanvasTexture {
  const size = 128
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  // Tileable subtle organic grain (zero external asset)
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const grid = 16
  const lattice = new Float32Array(grid * grid)
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand()
  const sample = (u: number, v: number, g: number) => {
    const x = u * g
    const y = v * g
    const x0 = Math.floor(x) % g
    const y0 = Math.floor(y) % g
    const x1 = (x0 + 1) % g
    const y1 = (y0 + 1) % g
    const fx = x - Math.floor(x)
    const fy = y - Math.floor(y)
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = lattice[(y0 % grid) * grid + (x0 % grid)]
    const b = lattice[(y0 % grid) * grid + (x1 % grid)]
    const d = lattice[(y1 % grid) * grid + (x0 % grid)]
    const e = lattice[(y1 % grid) * grid + (x1 % grid)]
    return (a + (b - a) * sx) * (1 - sy) + (d + (e - d) * sx) * sy
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const n =
        sample(u, v, 8) * 0.5 +
        sample(u + 0.37, v + 0.19, 16) * 0.32 +
        rand() * 0.18
      const val = Math.max(0, Math.min(255, Math.round(n * 255)))
      const idx = (y * size + x) * 4
      img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = val
      img.data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

function createEnvironmentMap(renderer: T.WebGLRenderer): T.Texture {
  const pmrem = new T.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  const envScene = new T.Scene()
  const geo = new T.SphereGeometry(12, 16, 12)
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { uSun: { value: SUN_DIR } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 zenith = vec3(0.24, 0.54, 0.84);
        vec3 horizon = vec3(0.95, 0.88, 0.74);
        vec3 ground = vec3(0.36, 0.32, 0.24);
        vec3 col = h > 0.0
          ? mix(horizon, zenith, pow(h, 0.58))
          : mix(horizon * 0.82, ground, clamp(-h * 3.0, 0.0, 1.0));
        float sun = pow(max(dot(normalize(vDir), uSun), 0.0), 40.0);
        col += vec3(1.4, 1.15, 0.8) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  const sphere = new T.Mesh(geo, mat)
  envScene.add(sphere)
  const rt = pmrem.fromScene(envScene, 0.04)
  geo.dispose()
  mat.dispose()
  pmrem.dispose()
  return rt.texture
}

function createSkyDome(): T.Mesh {
  const geo = new T.SphereGeometry(50, 20, 14)
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthFunc: T.LessEqualDepth,
    fog: false,
    uniforms: {
      uSun: { value: SUN_DIR },
      uTime: { value: 0 },
      uQuality: { value: 1 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        // Standard infinite skybox trick: always sits at far plane, never clips!
        vec4 mv = mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        vec4 clip = projectionMatrix * mv;
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      uniform float uTime;
      uniform float uQuality;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.25, 1.0);

        // Kerala tropical golden-afternoon sky
        vec3 zenith = vec3(0.16, 0.48, 0.78);
        vec3 mid = vec3(0.45, 0.73, 0.90);
        vec3 horizon = vec3(0.95, 0.89, 0.77);
        vec3 low = vec3(0.72, 0.80, 0.72);

        vec3 col = h >= 0.0
          ? mix(mix(horizon, mid, smoothstep(0.0, 0.28, h)), zenith, smoothstep(0.18, 0.86, h))
          : mix(horizon, low, smoothstep(0.0, -0.18, h));

        // Sun halo & soft disk
        float sd = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.82, 0.56) * pow(sd, 8.0) * 0.22;
        col += vec3(1.0, 0.94, 0.76) * pow(sd, 96.0) * 0.75;

        // Lightweight wispy monsoon clouds (1 lookup on Balanced, 2 on High)
        if (uQuality > 0.5 && d.y > 0.04) {
          vec2 uv = d.xz / (d.y + 0.24) * 1.35 + vec2(uTime * 0.01, uTime * 0.004);
          float n = uQuality > 1.5
            ? vnoise(uv) * 0.62 + vnoise(uv * 2.1 + 3.7) * 0.38
            : vnoise(uv);
          float cloud = smoothstep(0.56, 0.82, n) * smoothstep(0.04, 0.2, d.y) * smoothstep(0.96, 0.5, d.y);
          vec3 cCol = mix(vec3(0.84, 0.87, 0.88), vec3(1.0, 0.97, 0.91), smoothstep(0.4, 0.9, n));
          col = mix(col, cCol, cloud * 0.55);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return mesh
}

function createDistantMountains(): T.Mesh {
  // Single merged double-ridge ring depicting misty Western Ghats around the village
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const addRidge = (
    radius: number,
    baseY: number,
    amp: number,
    segs: number,
    seed: number,
    lowCol: [number, number, number],
    highCol: [number, number, number],
  ) => {
    const start = positions.length / 3
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const h =
        Math.pow(0.5 + 0.5 * Math.sin(a * 5 + seed), 1.35) * amp * 0.58 +
        Math.pow(0.5 + 0.5 * Math.sin(a * 11 + seed * 2.1), 1.7) * amp * 0.28 +
        (0.5 + 0.5 * Math.cos(a * 19 + seed * 0.7)) * amp * 0.14
      const topY = baseY + 12 + h
      const rVar = radius + Math.sin(a * 7 + seed) * 14
      const cx = Math.cos(a) * rVar
      const cz = Math.sin(a) * rVar

      positions.push(cx, baseY - 14, cz)
      colors.push(lowCol[0], lowCol[1], lowCol[2])

      positions.push(cx * 1.04, topY, cz * 1.04)
      const f = Math.min(1, h / Math.max(1, amp))
      colors.push(
        lowCol[0] + (highCol[0] - lowCol[0]) * f,
        lowCol[1] + (highCol[1] - lowCol[1]) * f,
        lowCol[2] + (highCol[2] - lowCol[2]) * f,
      )
    }
    for (let i = 0; i < segs; i++) {
      const v = start + i * 2
      indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    }
  }

  // Far misty blue-green Western Ghats range (comfortably inside cam.far)
  addRidge(225, -5, 52, 72, 1.1, [0.58, 0.72, 0.74], [0.42, 0.60, 0.68])
  // Closer lush foothills
  addRidge(188, -4, 30, 64, 3.8, [0.36, 0.51, 0.44], [0.29, 0.45, 0.41])

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.BackSide,
    fog: true,
    depthWrite: true,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

function createKeralaWater(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    transparent: false,
    fog: true,
    uniforms: {
      ...T.UniformsLib.fog,
      uTime: { value: 0 },
      uSun: { value: SUN_DIR },
      uQuality: { value: 1 },
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSun;
      uniform float uQuality;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 1.35 + p.y * 0.55 + t * 1.25) * 0.45;
        w += sin(p.x * -0.9 + p.y * 1.45 + t * 1.55) * 0.35;
        w += sin(p.x * 2.4 + p.y * -1.8 + t * 2.05) * 0.20;
        return w;
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Canal spans x = -45.5 .. -34.5 (center -40.0, half width 5.5)
        float bankDist = abs(vWorldPos.x + 40.0) / 5.5; // 0 center, 1 bank edge
        float shallow = smoothstep(0.56, 1.0, bankDist);

        // Analytic capillary ripples (zero texture fetch)
        vec3 N = vec3(0.0, 1.0, 0.0);
        if (uQuality > 0.5) {
          vec2 p = vWorldPos.xz;
          float e = 0.14;
          float h0 = wave(p, uTime);
          float hx = wave(p + vec2(e, 0.0), uTime);
          float hz = wave(p + vec2(0.0, e), uTime);
          float amp = uQuality > 1.5 ? 0.11 : 0.08;
          N = normalize(vec3((h0 - hx) * amp / e, 1.0, (h0 - hz) * amp / e));
        }

        // Authentic Kerala backwater emerald-teal-slate tones (rich river depth, no neon turquoise)
        vec3 deepCol = vec3(0.03, 0.16, 0.17);
        vec3 midCol = vec3(0.05, 0.25, 0.22);
        vec3 bankCol = vec3(0.11, 0.24, 0.14);
        vec3 base = mix(deepCol, midCol, smoothstep(0.0, 0.7, bankDist));
        base = mix(base, bankCol, shallow * 0.65);

        // Controlled sky Fresnel reflection so water reads rich emerald-teal, not flat grey
        float fresnel = pow(1.0 - max(dot(N, viewDir), 0.0), 3.6);
        vec3 reflDir = reflect(-viewDir, N);
        vec3 skyRefl = mix(vec3(0.32, 0.50, 0.50), vec3(0.18, 0.44, 0.62), clamp(reflDir.y * 1.4, 0.0, 1.0));
        // Subtle green palm-canopy darkening in low reflections
        vec3 canopyTint = vec3(0.09, 0.22, 0.14);
        skyRefl = mix(skyRefl, canopyTint, smoothstep(0.32, 0.92, bankDist) * 0.5);

        vec3 col = mix(base, skyRefl, 0.12 + fresnel * 0.36);

        // Subtle warm ripple sparkle & sun specular
        if (uQuality > 0.5) {
          vec3 H = normalize(uSun + viewDir);
          float spec = pow(max(dot(N, H), 0.0), uQuality > 1.5 ? 96.0 : 56.0);
          col += vec3(1.0, 0.92, 0.72) * spec * 0.85;

          // Gentle drifting shoreline foam edge
          float edgeWave = sin(vWorldPos.z * 0.9 + uTime * 1.1) * 0.03 + sin(vWorldPos.z * 2.1 - uTime * 1.4) * 0.015;
          float foam = smoothstep(0.87 + edgeWave, 0.97 + edgeWave, bankDist);
          col = mix(col, vec3(0.68, 0.78, 0.74), foam * 0.38);

          // Visible gentle flow ripple bands
          float rippleLine = smoothstep(0.48, 0.92, sin(vWorldPos.x * 1.9 + vWorldPos.z * 0.25 + uTime * 1.0) * sin(vWorldPos.z * 0.62 - uTime * 0.75));
          col += vec3(0.08, 0.16, 0.15) * rippleLine * (1.0 - shallow) * 0.45;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  })
}

function createGrassTufts(world: T.Object3D): { mesh: T.InstancedMesh | null; uniforms: { uTime: { value: number } } } {
  const uniforms = { uTime: { value: 0 } }
  const samples: Array<[number, number, number, number, number]> = [] // x, y, z, scale, colorTint
  let seed = 4242
  const rand = () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }

  // Sample directly from green flat triangles in Garden_Beds / Paddy / Village_Ground
  // so grass always sits naturally on soil/grass surfaces and never on roads or roofs!
  world.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const name = o.name
    if (!/Paddy|Village_Ground|Verge/.test(name)) return
    const posAttr = o.geometry.getAttribute('position')
    const colAttr = o.geometry.getAttribute('color')
    const normAttr = o.geometry.getAttribute('normal')
    if (!posAttr || !colAttr || !normAttr) return
    const idx = o.geometry.index
    const triCount = idx ? idx.count / 3 : posAttr.count / 3
    const limit = name === 'Paddy' ? 220 : 120
    let added = 0
    for (let t = 0; t < triCount && added < limit; t++) {
      if (rand() > (name === 'Paddy' ? 0.35 : 0.45)) continue
      const i0 = idx ? idx.getX(t * 3) : t * 3
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2
      const ny = (normAttr.getY(i0) + normAttr.getY(i1) + normAttr.getY(i2)) / 3
      if (ny < 0.85) continue
      const r = (colAttr.getX(i0) + colAttr.getX(i1) + colAttr.getX(i2)) / 3
      const g = (colAttr.getY(i0) + colAttr.getY(i1) + colAttr.getY(i2)) / 3
      const b = (colAttr.getZ(i0) + colAttr.getZ(i1) + colAttr.getZ(i2)) / 3
      // Must clearly be green grass/paddy vertex color
      if (!(g > r * 1.12 && g > b * 1.18 && g > 0.16)) continue
      const u = rand() * 0.8 + 0.1
      const v = rand() * (1 - u)
      const w = 1 - u - v
      const x = posAttr.getX(i0) * u + posAttr.getX(i1) * v + posAttr.getX(i2) * w
      const y = posAttr.getY(i0) * u + posAttr.getY(i1) * v + posAttr.getY(i2) * w
      const z = posAttr.getZ(i0) * u + posAttr.getZ(i1) * v + posAttr.getZ(i2) * w
      if (Math.abs(x) > 58 || Math.abs(z) > 58 || y > 0.4 || y < -0.5) continue
      // Skip right on canal water
      if (x > -46 && x < -34) continue
      samples.push([x, y, z, 0.72 + rand() * 0.65, 0.8 + rand() * 0.4])
      added++
    }
  })

  if (!samples.length) return { mesh: null, uniforms }

  // Crossed 2-blade tuft geometry (very cheap: 4 tris per tuft)
  const positions: number[] = []
  const uvs: number[] = []
  const idxArr: number[] = []
  const addBlade = (angle: number, tilt: number) => {
    const base = positions.length / 3
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    const hw = 0.13
    const h = 0.42
    positions.push(-hw * ca, 0, -hw * sa)
    positions.push(hw * ca, 0, hw * sa)
    positions.push(tilt * -sa, h, tilt * ca)
    uvs.push(0, 0, 1, 0, 0.5, 1)
    idxArr.push(base, base + 1, base + 2)
  }
  addBlade(0, 0.08)
  addBlade(Math.PI / 3, -0.07)
  addBlade((Math.PI * 2) / 3, 0.06)

  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setIndex(idxArr)
  geo.computeVertexNormals()

  const mat = new T.MeshLambertMaterial({
    color: 0xffffff,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying float vTip;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTip = position.y;
        if (position.y > 0.05) {
          vec4 iw = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.9 + iw.x * 0.45 + iw.z * 0.35) * 0.065;
          transformed.x += sway * (position.y * 2.2);
          transformed.z += sway * 0.55 * (position.y * 2.2);
        }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vTip;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Subtle darker root AO -> warmer sunlit blade tip
        float ao = mix(0.58, 1.18, clamp(vTip * 2.3, 0.0, 1.0));
        diffuseColor.rgb *= ao;`,
      )
  }

  const mesh = new T.InstancedMesh(geo, mat, samples.length)
  const dummy = new T.Object3D()
  const c = new T.Color()
  samples.forEach(([x, y, z, s, tint], i) => {
    dummy.position.set(x, y - 0.02, z)
    dummy.rotation.set(0, rand() * Math.PI * 2, 0)
    dummy.scale.set(s * 1.1, s, s * 1.1)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    c.setRGB(0.24 * tint, 0.46 * tint, 0.16 * tint)
    mesh.setColorAt(i, c)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.matrixAutoUpdate = false
  mesh.updateMatrix()
  return { mesh, uniforms }
}

export function enhanceActorMaterials(root: T.Object3D, envMap: T.Texture, quality: number) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    o.castShadow = quality > 0
    o.receiveShadow = quality > 0
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue
      m.envMap = envMap
      if (m.name === 'Foundry') {
        m.metalness = 0.72
        m.roughness = 0.28
        m.envMapIntensity = 1.25
      } else if (m.name === 'Handloom') {
        m.roughness = 0.84
        m.envMapIntensity = 0.38
      } else {
        m.envMapIntensity = 0.55
      }
      if (m.map) m.map.anisotropy = quality === 2 ? 8 : quality === 1 ? 4 : 1
    }
  })
}

export function enhanceWeaponMaterials(root: T.Object3D, envMap: T.Texture, quality: number) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue
      m.envMap = envMap
      if (m.name === 'Burnished_metal') {
        m.metalness = 0.78
        m.roughness = 0.27
        m.envMapIntensity = 1.35
      } else if (m.name === 'Enamel') {
        m.metalness = 0.14
        m.roughness = 0.42
        m.envMapIntensity = 0.85
      } else if (m.name === 'Accent_Glow') {
        m.emissiveIntensity = 1.25
        m.envMapIntensity = 0.9
      } else {
        m.envMapIntensity = 0.7
      }
      if (m.map) m.map.anisotropy = quality === 2 ? 8 : quality === 1 ? 4 : 1
    }
  })
}

export function buildEnvironment(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  world: T.Object3D,
  water: T.Object3D | undefined,
  palms: T.Object3D | undefined,
  initialQuality: number,
): EnvHandle {
  const envMap = createEnvironmentMap(renderer)
  const contactTex = createContactShadowTexture()
  const detailBump = createDetailBumpTexture()

  const sky = createSkyDome()
  scene.add(sky)

  const mountains = createDistantMountains()
  scene.add(mountains)

  const waterMat = createKeralaWater()
  if (water instanceof T.Mesh) {
    water.material = waterMat
    water.receiveShadow = false
    water.castShadow = false
  }

  const palmUniforms = { uTime: { value: 0 }, uStrength: { value: initialQuality > 0 ? 1 : 0 } }
  const worldMats = new Set<T.MeshStandardMaterial>()

  world.traverse((o) => {
    if (!(o instanceof T.Mesh) || o === water) return
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const m of mats) {
      if (!(m instanceof T.MeshStandardMaterial)) continue
      worldMats.add(m)
      m.envMap = envMap
      if (m.name === 'Mangalore_Tiles') {
        m.roughness = 0.72
        m.metalness = 0.04
        m.envMapIntensity = 0.42
        if (initialQuality === 2) {
          m.bumpMap = detailBump
          m.bumpScale = 0.028
        }
      } else if (m.name === 'Laterite') {
        m.roughness = 0.88
        m.metalness = 0.0
        m.envMapIntensity = 0.25
        if (initialQuality === 2) {
          m.bumpMap = detailBump
          m.bumpScale = 0.04
        }
      } else if (m.name === 'Shopfronts') {
        m.roughness = 0.58
        m.metalness = 0.08
        m.envMapIntensity = 0.65
      } else if (m.name === 'Village') {
        m.roughness = 0.82
        m.metalness = 0.02
        m.envMapIntensity = 0.34
      }
      if (m.map) {
        m.map.anisotropy = initialQuality === 2 ? 8 : initialQuality === 1 ? 4 : 1
        m.map.needsUpdate = true
      }
    }
  })

  // Give coconut palms a dedicated cloned material with grounded canopy sway
  // (keeps trunks firmly planted instead of rotating the entire grove mesh!)
  if (palms instanceof T.Mesh && palms.material instanceof T.MeshStandardMaterial) {
    const pm = palms.material.clone()
    pm.roughness = 0.78
    pm.envMap = envMap
    pm.envMapIntensity = 0.4
    pm.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = palmUniforms.uTime
      shader.uniforms.uStrength = palmUniforms.uStrength
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uStrength;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float crown = smoothstep(3.8, 11.0, position.y) * uStrength;
          if (crown > 0.001) {
            float ph = position.x * 0.14 + position.z * 0.12;
            float sway = sin(uTime * 1.15 + ph) * 0.17 + sin(uTime * 2.1 + ph * 1.7) * 0.045;
            transformed.x += sway * crown;
            transformed.z += sway * 0.55 * crown;
          }`,
        )
    }
    palms.material = pm
    worldMats.add(pm)
  }

  const { mesh: grass, uniforms: grassUniforms } = createGrassTufts(world)
  if (grass) {
    grass.visible = initialQuality > 0
    scene.add(grass)
  }

  const setQuality = (q: number) => {
    ;(sky.material as T.ShaderMaterial).uniforms.uQuality.value = q
    waterMat.uniforms.uQuality.value = q
    palmUniforms.uStrength.value = q > 0 ? (q === 2 ? 1 : 0.75) : 0
    if (grass) grass.visible = q > 0
    const aniso = q === 2 ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : q === 1 ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1
    for (const m of worldMats) {
      // Only enable bumpMap derivatives on High tier to keep mobile GPUs cool and fast
      const wantBump = q === 2 && (m.name === 'Laterite' || m.name === 'Mangalore_Tiles')
      const nextBump = wantBump ? detailBump : null
      if (m.bumpMap !== nextBump) {
        m.bumpMap = nextBump
        m.needsUpdate = true
      }
      m.bumpScale = m.name === 'Laterite' ? 0.04 : 0.028
      if (m.map) m.map.anisotropy = aniso
    }
  }

  const update = (t: number, q: number, _camPos: T.Vector3) => {
    ;(sky.material as T.ShaderMaterial).uniforms.uTime.value = t
    waterMat.uniforms.uTime.value = t
    palmUniforms.uTime.value = t
    if (q > 0 && grass) grassUniforms.uTime.value = t
  }

  const dispose = () => {
    envMap.dispose()
    contactTex.dispose()
    detailBump.dispose()
    sky.geometry.dispose()
    ;(sky.material as T.Material).dispose()
    mountains.geometry.dispose()
    ;(mountains.material as T.Material).dispose()
    waterMat.dispose()
    if (grass) {
      grass.geometry.dispose()
      ;(grass.material as T.Material).dispose()
    }
  }

  return {
    sky,
    mountains,
    waterMat,
    palmUniforms,
    grass,
    grassUniforms,
    envMap,
    contactTex,
    setQuality,
    update,
    dispose,
  }
}
