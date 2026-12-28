// Wire format is a bounded list of palette and mesh selections.
export const wardrobe = [
  ['Face', 'Preset', 'Kunjumon', 'Ammini Amma', 'Driver Babu', 'Shibu'],
  ['Skin tone', 'Preset', 'Sandalwood', 'Copper', 'Cocoa'],
  ['Hair', 'Preset', 'Top knot', 'Curls', 'High sweep'],
  ['Hair colour', 'Preset', 'Black', 'Chestnut', 'Silver'],
  ['Beard', 'None', 'Short', 'Full'],
  ['Moustache', 'Preset', 'Clean', 'Handlebar'],
  ['Top', 'Preset', 'Shirt', 'T-shirt', 'Vest'],
  ['Bottom', 'Preset', 'Kerala mundu', 'Checked lungi', 'Trousers'],
  ['Footwear', 'Sandals', 'Shoes'],
  ['Eyewear', 'Preset', 'Sunglasses'],
  ['Accessory', 'None', 'Gold studs', 'Headband'],
  ['Jetpack', 'Preset', 'Kettle', 'Coconut', 'Exhaust', 'Aero'],
  ['Pack finish', 'Original', 'Ocean', 'Copper', 'Emerald'],
]
export function styleOf(input: unknown) {
  if (!Array.isArray(input)) return []
  const values = wardrobe.map((row, i) =>
    Number.isInteger(input[i]) && input[i] > 0 && input[i] < row.length - 1 ? input[i] : 0,
  )
  return values.some(Boolean) ? values : []
}
