// Standalone browser fallback. The bundled script is hash-allowlisted, with no network dependency.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const project=new URL('../',import.meta.url)
const read=path=>readFile(new URL(path,project),'utf8')
const [html,css,js,license,notice]=await Promise.all(['dist/index.html','dist/river.css','dist/river.js',
  'node_modules/@babylonjs/core/license.md','node_modules/@babylonjs/core/NOTICE.md'].map(read))
const script=js.replace(/\r\n?/g,'\n')
if(/<\/script[\s>]/i.test(script)||/<\/style[\s>]/i.test(css))throw new Error('无法内嵌这些资源。')
const hash=createHash('sha256').update(script).digest('base64')
const output=html.replace("default-src 'self';","default-src 'none'; script-src 'sha256-"+hash+"';")
  .replace('<link rel="stylesheet" href="river.css">',()=>'<style>'+css+'</style>')
  .replace('<script src="./river.js"></script>',()=>'<script>'+script+'</script>')
  .replace('</body>',()=>'<template id="licenses">'+(license+'\n'+notice).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n</body>')
await mkdir(new URL('outputs/',project),{recursive:true})
await writeFile(new URL('outputs/河湾日记.html',project),output)
console.log('已生成离线浏览器版 outputs/河湾日记.html')
