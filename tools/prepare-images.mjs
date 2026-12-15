// Supply the five original PNGs in the order shown in the usage message.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const [hero, chef, singles, combos, backdrop] = process.argv.slice(2)
if (!backdrop) throw new Error('Usage: node tools/prepare-images.mjs hero chef singles combos backdrop')
const output = 'public/images'
await mkdir(output, { recursive: true })
const save = (image, name, quality = 87) =>
  image.webp({ quality, effort: 5 }).toFile(`${output}/${name}.webp`)

async function splitSheet(source, names) {
  for (const [i, name] of names.entries()) {
    const left = (i % 3) * 512 + 3
    const top = [2, 343, 684][Math.floor(i / 3)]
    await save(sharp(source).extract({ left, top, width: 506, height: 334 }), name)
  }
}

await Promise.all([
  save(sharp(hero), 'hero', 89),
  save(sharp(hero).resize(840), 'hero-small'),
  save(sharp(chef).resize(220), 'chef', 92),
  save(sharp(backdrop).resize(1640), 'embers', 80),
  splitSheet(singles, ['fcshawarma', 'burger', 'loaded', 'sandwich', 'popcorn', 'fries', 'lays', 'combo-2']),
  splitSheet(combos, [1, 3, 4, 5, 6, 7, 8, 9, 10].map(number => 'combo-' + number)),
])
