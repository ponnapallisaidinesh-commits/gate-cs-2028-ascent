import {createHash} from 'node:crypto'
import {parse} from 'parse5'
import baseline from '../../sources/notices.json' with {type:'json'}

const base='https://gate2027.iitm.ac.in/'
async function get(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(14500)})
 if(!r.ok)throw Error('Source unavailable')
 return r
}
function* elements(node,tag){
 if(node.tagName===tag)yield node
 for(const child of node.childNodes||[])yield* elements(child,tag)
}
const text=node=>node.nodeName==='#text'?node.value:(node.childNodes||[]).map(text).join('')
const clean=node=>text(node).trim().replace(/\s+/g,' ')
export function parseNotices(html){
 const notices=[]
 let date=''
 for(const tr of elements(parse(html),'tr')){
  const cells=[...elements(tr,'td')]
  if(!cells.length)continue
  if(cells.length>1)date=clean(cells[0])
  const message=clean(cells.at(-1))
  if(message&&/20\d\d/.test(date))notices.push({date,text:message,source:base+'notifications'})
 }
 if(!notices.length)throw Error('No dated notices')
 return notices.slice(0,150)
}
export async function check(previous=baseline){
 const checked=new Date().toISOString()
 const report={...previous,checked,warnings:[]}
 const jobs={
  notices:async()=>{
   report.notices=parseNotices(await (await get(base+'notifications')).text())
   report.notices_checked=checked
  },
  index:async()=>{
   const doc=parse(await (await get(base+'exam_papers_and_syllabus')).text())
   const links=[...elements(doc,'a')].map(a=>new URL(a.attrs.find(v=>v.name==='href')?.value||'',base))
     .filter(u=>u.origin===new URL(base).origin&&/\/(?:CS|GA)[_.0-9-].*\.pdf$/i.test(u.pathname))
   if(!links.length)throw Error('No syllabus links found')
   report.candidates=[...new Set(links.map(u=>u.href))].filter(u=>![baseline.CS.source,baseline.GA.source].includes(u))
  }
 }
 for(const code of ['CS','GA'])jobs[code]=async()=>{
  const {source,sha256:original}=baseline[code]
  const bytes=Buffer.from(await (await get(source)).arrayBuffer())
  if(bytes.subarray(0,5).toString()!=='%PDF-'||bytes.length<1000)throw Error('Invalid PDF')
  const sha256=createHash('sha256').update(bytes).digest('hex')
  report[code]={source,sha256,verified:checked,diff:sha256===original?'Matches the reference PDF':['PDF changed. Review the official file before changing your plan.']}
 }
 await Promise.all(Object.entries(jobs).map(async([k,fn])=>{
  try{await fn()}catch{report.warnings.push(k+' unavailable. Showing last saved result.')}
 }))
 report.changes=!!report.candidates?.length||['CS','GA'].some(k=>Array.isArray(report[k]?.diff))
 return report
}
export default async function monitor(){
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:apikey,ASCENT_MONITOR_SECRET:secret}=process.env
 if(!secret||secret.length<40||!apikey?.startsWith('sb_publishable_')||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url))throw Error('Invalid monitor configuration')
 const rpc=async(name,body)=>{
  const res=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(4000),redirect:'error'})
  if(!res.ok)throw Error('Monitor database operation failed')
  return res
 }
 const previous=await (await rpc('ascent_previous',{secret})).json()
 const payload=await check(previous?.CS?previous:baseline)
 await rpc('ascent_publish',{secret,payload})
 console.log('Source check completed. Warning count',payload.warnings.length)
}
