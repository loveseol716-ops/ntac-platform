import sharp from 'sharp'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))

const svg = readFileSync('../public/favicon.svg','utf8')
const bg = '#061712'
const render = (size, padding=0) => sharp(Buffer.from(svg), {density: 720})
  .resize(size-2*padding).extend({top:padding,bottom:padding,left:padding,right:padding,background:bg})
  .flatten({background:bg})

if (existsSync('ios/App')) {
  await render(1024).png().toFile('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
}

const res = 'android/app/src/main/res'
if (existsSync(res)) {
  writeFileSync(res+'/values/ic_launcher_background.xml',
    '<resources><color name="ic_launcher_background">'+bg+'</color></resources>\n')
  for (const [density, scale] of Object.entries({mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4})) {
    const path = res+'/mipmap-'+density+'/ic_launcher'
    const size = 48*scale
    await render(size).png().toFile(path+'.png')
    const circle = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size/2}" cy="${size/2}" r="${size/2}"/></svg>`)
    await render(size,Math.ceil(size*.08)).ensureAlpha().composite([{input:circle,blend:'dest-in'}]).png().toFile(path+'_round.png')
    // Keep all three lanes inside the central safe circle of adaptive icons.
    const edge = 108*scale
    await render(edge,Math.round(25*scale)).png().toFile(path+'_foreground.png')
  }
}
