import {build} from 'esbuild'
import {readdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
const files=(await readdir('tests')).filter(f=>f.endsWith('.test.ts')).map(f=>'tests/'+f)
if(!files.length) throw Error('No tests found')
await build({entryPoints:files,outdir:'work/test-build',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},target:'node22'})
const run=spawnSync(process.execPath,['--test',...files.map(f=>f.replace('tests/','work/test-build/').replace('.ts','.mjs'))],{stdio:'inherit'})
process.exitCode=run.status??1
