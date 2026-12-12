import MarkdownIt from 'markdown-it'
import {zipSync,strToU8} from 'fflate'
import writeExcelFile from 'write-excel-file/universal'
import {plan,completed,update} from './planner.mjs'
const md=new MarkdownIt({html:false})
md.disable('image')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
function take(result){
 if(result.error)throw Error('Request failed. Check connection, project limits and permissions.')
 return result.data
}
function saveAs(blob,name){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob); link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function week(d){
 const t=new Date(d)
 t.setUTCDate(t.getUTCDate()+4-(t.getUTCDay()||7))
 const y=t.getUTCFullYear()
 return y+'-W'+String(Math.ceil(((t-Date.UTC(y,0,1))/86400000+1)/7)).padStart(2,'0')
}
async function sheetExport(a,xlsx){
 const tabs={Syllabus:Object.entries(a.topics).map(([id,t])=>({id,...t,complete:a.done.includes(id)})),
 Daily:Object.entries(a.days).flatMap(([day,l])=>l.map(v=>({day,...v}))),
 Revisions:Object.entries(a.data.reviews||{}).map(([task,date])=>({task,date}))}
 for(const name of ['Weekly','Monthly']){
  const sums={}
  for(const v of tabs.Daily){
   const period=name==='Weekly'?week(v.day):v.day.slice(0,7)
   const row=sums[period]??={period,planned:0,completed:0}
   row.planned+=v.minutes
   if(v.state==='Completed')row.completed+=v.minutes
  }
  tabs[name]=Object.values(sums)
 }
 for(const r of Object.values(a.data.records||{}))(tabs[r.kind]??=[]).push(r)
 const files={},sheets=[]
 for(const [sheet,rows] of Object.entries(tabs)){
  const fields=[...new Set(rows.flatMap(Object.keys))]
  if(!fields.length)fields.push('No entries')
  const data=[fields,...rows.map(row=>fields.map(k=>row[k]??''))]
  if(xlsx)sheets.push({sheet,data:data.map(row=>row.map(value=>({value})))})
  else files[sheet+'.csv']=strToU8(data.map(row=>row.map(v=>'"'+String(v).replace(/^(?=\s*[+=@-])/,"'").replaceAll('"','""')+'"').join(',')).join('\r\n'))
 }
 if(xlsx)saveAs(await writeExcelFile(sheets).toBlob(),'study.xlsx')
 else saveAs(new Blob([zipSync(files)]),'study.zip')
}
const checkName=name=>{
 if(!/^file-[a-zA-Z0-9_.-]+$/.test(name))throw Error('Invalid attachment')
 return name
}
async function newFile(upload){
 if(!upload?.size)return
 if(upload.size>10485760)throw Error('Maximum 10 MB per file.')
 const ext=upload.name.split('.').pop().toLowerCase()
 const bytes=new Uint8Array(await upload.slice(0,16).arrayBuffer())
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
 const signatures={pdf:'255044462d',png:'89504e470d0a1a0a',jpg:'ffd8ff',jpeg:'ffd8ff',webp:'52494646',docx:'504b0304',xmind:'504b0304'}
 if(['md','txt'].includes(ext))new TextDecoder('utf-8',{fatal:true}).decode(await upload.arrayBuffer())
 else if(!Object.hasOwn(signatures,ext)||!hex.startsWith(signatures[ext]))throw Error('Unsupported file type or header.')
 return 'file-'+crypto.randomUUID().replaceAll('-','').slice(0,24)+'-'+upload.name.replace(/[^a-zA-Z0-9_.-]/g,'_').slice(-130)
}
export async function workspace(db,user){
 const uid=user.id,storage=db.storage.from('ascent-files')
 const [cat,row,report]=await Promise.all([
  fetch('/catalog.json').then(r=>r.json()),
  db.from('ascent_study').select('version,data').eq('user_id',uid).maybeSingle().then(take),
  db.from('ascent_monitor').select('report').eq('id',1).maybeSingle()
 ])
 let ver=row?.version||0,data=row?.data||{},busy=false
 const monitor=report.data?.report||cat.baseline
 if(!report.data)monitor.warnings=['No scheduled report available. Showing the bundled reference snapshot.']
 const read=async()=>{
  const date=today()
  const notes=Object.fromEntries(Object.entries(data.records||{}).map(([k,v])=>[k,md.render(v.Notes||'')]))
  return {...cat,...plan(cat,data,date),done:completed(cat,data),ver,data,today:date,notes,monitor,canCheck:false,
    used:Object.values(data.records||{}).reduce((s,r)=>s+(r.bytes||0),0)}
 }
 const post=async(path,body)=>{
  if(path==='/logout'){take(await db.auth.signOut({scope:'local'}));return true}
  if(path!=='/save'||busy)return false
  busy=true
  try{
   const fields=Object.fromEntries(body)
   if(+fields.version!==ver)throw Error('Reload to see the latest changes.')
   const file=await newFile(fields.upload)
   if(file)fields.bytes=fields.upload.size
   const next=update(cat,data,today(),fields,file)
   if(file)take(await storage.upload(uid+'/'+file,fields.upload.slice(0,fields.upload.size,'application/octet-stream'),{contentType:'application/octet-stream',upsert:false}))
   const table=db.from('ascent_study')
   const q=ver?table.update({data:next}).eq('user_id',uid).eq('version',ver):table.insert({user_id:uid,data:next})
   const saved=await q.select('version').maybeSingle()
   if(saved.error||!saved.data)throw Error('Not saved. Check your connection or refresh for changes from another device.')
   ver=saved.data.version;data=next
   return true
  }catch(e){alert(e.message);return false}finally{busy=false}
 }
 document.addEventListener('click',async e=>{
  const path=e.target.closest('a')?.getAttribute('href')||''
  if(!/^\/(file\/|export\/|backup$)/.test(path))return
  e.preventDefault()
  const download=async name=>take(await storage.download(uid+'/'+checkName(name)))
  try{
   if(path.startsWith('/export/'))return await sheetExport(await read(),path.endsWith('xlsx'))
   if(path==='/backup'){
    const files={'study.json':strToU8(JSON.stringify(data))}
    const records=[...Object.values(data.records||{}),...Object.values(data.history||{}).flat()]
    for(const r of records)if(r.file&&!files[r.file])files[r.file]=new Uint8Array(await (await download(r.file)).arrayBuffer())
    return saveAs(new Blob([zipSync(files,{level:0})]),'ascent-personal.zip')
   }
   const name=data.records[path.slice(6)].file
   saveAs(await download(name),name.replace(/^file-(u\d+-)?[0-9a-f]{24}-/,''))
  }catch(err){alert(err.message)}
 })
 window.ascent={read,post}
 window.multi=window.signed=true
 document.querySelector('link[rel=stylesheet]').href='/static/style.css'
 document.body.innerHTML='<main id="root"></main>'
 for(const src of ['notices','maps','app']){
  await new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='/static/'+src+'.js';script.onload=resolve;script.onerror=reject;document.body.append(script)
  })
 }
}
