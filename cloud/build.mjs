import {build} from 'esbuild'
import {copyFileSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const url=process.env.SUPABASE_URL||'',key=process.env.SUPABASE_PUBLISHABLE_KEY||''
if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
 throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Secret keys forbidden.')
mkdirSync('dist/static',{recursive:true})
for(const file of ['app.js','style.css','peak.svg','site.webmanifest','maps.js','notices.js','account.css'])copyFileSync('static/'+file,'dist/static/'+file)
const html=readFileSync('templates/account.html','utf8').replace(/<body .*?>/,'<body>').replace('/static/account.js','/static/cloud.js')
writeFileSync('dist/index.html',html)
await build({entryPoints:['cloud/client.mjs'],outfile:'dist/static/cloud.js',bundle:true,minify:true,target:'es2022',
 define:{SUPABASE_URL:JSON.stringify(url),SUPABASE_PUBLISHABLE_KEY:JSON.stringify(key)}})
