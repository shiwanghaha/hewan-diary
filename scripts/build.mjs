import {build} from 'esbuild'
import {mkdir,copyFile} from 'node:fs/promises'
await mkdir('dist/desktop',{recursive:true})
await Promise.all([
  build({entryPoints:['desktop/main.ts','desktop/preload.ts'],outdir:'dist/desktop',outExtension:{'.js':'.cjs'},bundle:true,platform:'node',format:'cjs',target:'node22',external:['electron']}),
  build({entryPoints:['src/main.ts'],outfile:'dist/river.js',bundle:true,minify:true,format:'iife',target:'chrome130',legalComments:'eof',loader:{'.woff2':'file'}}),
  copyFile('src/index.html','dist/index.html')
])
