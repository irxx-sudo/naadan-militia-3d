import * as T from 'three'
// The supplied sheet has unequal margins. Isolate each cell before mipmapping.
export const sprites: T.Texture[] = []
export async function loadAtlas() {
  await Promise.all([controlMasks(), dualAtlas()])
  const src = new Image()
  src.src = '/art/combat.webp'
  await src.decode()
  for (let i = 0; i < 16; i++) {
    const tile = document.createElement('canvas'),
      ctx = tile.getContext('2d')!
    tile.width = tile.height = 160
    ctx.drawImage(
      src,
      [190, 481, 774, 1075][i % 4] - 137,
      [189, 480, 773, 1079][i >> 2] - 137,
      274,
      274,
      0,
      0,
      160,
      160,
    )
    const pix = ctx.getImageData(0, 0, 160, 160)
    for (let j = 3; j < pix.data.length; j += 4) {
      const x = (j >> 2) % 160,
        y = ((j >> 2) / 160) | 0
      const edge = Math.min(x, y, 159 - x, 159 - y)
      pix.data[j] = Math.max(0, pix.data[j] - 5) * 1.02 * Math.min(1, edge / 12)
    }
    ctx.putImageData(pix, 0, 0)
    const tex = new T.CanvasTexture(tile)
    tex.colorSpace = T.SRGBColorSpace
    sprites.push(tex)
    document.documentElement.style.setProperty('--fx' + i, 'url(' + tile.toDataURL() + ')')
  }
}

// Decode the ivory and gold glyphs independently of the backing discs so each
// touch target can change colour and opacity without a second sprite sheet.
async function controlMasks() {
  const image = new Image()
  image.src = '/art/controls.webp'
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 12, 13, 14]) {
    const x = [181, 489, 806, 1121][n % 4],
      y = [164, 453, 744, 1036][n >> 2]
    ctx.clearRect(0, 0, 128, 128)
    ctx.drawImage(image, x - 108, y - 108, 216, 216, 0, 0, 128, 128)
    const mask = ctx.getImageData(0, 0, 128, 128)
    for (let i = 0; i < 128 * 128; i++)
      mask.data[i * 4 + 3] =
        Math.hypot((i % 128) - 64, (i >> 7) - 64) > 63 ? 0 : (mask.data[i * 4] - 128) * 2.6
    ctx.putImageData(mask, 0, 0)
    document.documentElement.style.setProperty('--pad' + n, 'url(' + canvas.toDataURL() + ')')
  }
}

async function dualAtlas() {
  const image = new Image()
  image.src = '/art/naadan-controls-atlas.webp'
  await image.decode()
  // Supplied 1536 x 1024 sheet has unequal cell margins.
  const x = [244, 591, 946, 1290],
    y = [143, 416, 683, 915]
  for (let i = 0; i < 16; i++) {
    const size = i === 1 || i === 3 ? 160 : i > 11 ? 166 : 240
    const tile = document.createElement('canvas')
    tile.width = tile.height = size
    const c = tile.getContext('2d')!
    c.drawImage(image, x[i % 4] - size / 2, y[i >> 2] - size / 2, size, size, 0, 0, size, size)
    const pixels = c.getImageData(0, 0, size, size)
    for (let j = 0; j < size * size; j++) {
      const at = j * 4,
        r = Math.hypot((j % size) - size / 2, ((j / size) | 0) - size / 2)
      if (i < 12 && ![1, 3, 5].includes(i)) pixels.data[at + 3] = r > 104 ? 0 : (pixels.data[at] - 100) * 2.4
    }
    c.putImageData(pixels, 0, 0)
    document.documentElement.style.setProperty('--dual' + i, 'url(' + tile.toDataURL() + ')')
  }
}
