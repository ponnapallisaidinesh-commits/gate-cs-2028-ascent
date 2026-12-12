// Client equivalent of planner.py. The parity test compares every assignment.
const plus=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const minutes=(d,p)=>Number(p.minutes||(d<'2027-03'?120:d<'2027-07'?180:d<'2027-12'?210:240))
const complete=v=>v?.state==='Completed'
export function completed({core,ga},data){
 const s=data.status||{}
 return [...core.filter(i=>[...'abcd'].every(k=>complete(s[i+'.'+k]))),...ga.filter(i=>Object.values(s).some(v=>v.topic===i&&complete(v)))]
}
export function plan({core,ga,start,states},data,today){
 const p=data.settings||{}, exam=p.exam||'2028-02-05', status=data.status||{}
 const days={},queue=[],reviews=[],routines=[],mocks=[]
 const slot=(day,[id,topic,label,minutes])=>(days[day]??=[]).push({id,topic,label,minutes,state:status[id]?.state||states[0]})
 let end=start
 for(const k of Object.keys(status).sort()){
  const v=status[k]
  if(!complete(v))continue
  slot(v.date,[k,v.topic,v.label,v.minutes])
  if(k.includes('.')&&v.date>end)end=v.date
 }
 for(const i of core)for(const [j,label] of ['Learn','Recall','Apply','Consolidate'].entries()){
  const k=i+'.'+'abcd'[j]
  if(!complete(status[k]))queue.push([k,i,label,j%2?30:60])
 }
 const due=(id,i,d,n)=>{if(!data.reviews?.[id])reviews.push([plus(d,n),id,i])}
 for(const [i,d] of Object.entries(data.finished||{}))
  for(const n of new Set((p.intervals||'1,7,21,45').split(',').map(Number)))due(i+'-'+n,i,d,n)
 for(const [k,r] of Object.entries(data.records||{}))if(r.kind==='Practice'&&r.Result!=='Correct')due(k,r.topic,r.date,1)
 reviews.sort()
 if(!/^20\d\d-\d\d-\d\d$/.test(exam)||exam<=start||exam>'2031-01-01')throw Error('Invalid exam date')
 for(let day=start,j=0;day<exam;day=plus(day,1),j++){
  const cap=minutes(day,p)
  let budget=Math.max(0,cap-(days[day]||[]).reduce((s,v)=>s+v.minutes,0))
  const anchor=data.anchors?.[day]||(day<today&&data.forecast?.[day])||{}
  const focus=anchor.focus||queue[0]?.[1]||core[j%core.length]
  for(const [label,i,n] of [['Practice · 3 PYQs',focus,20],['Aptitude',ga[j%ga.length],10]]){
   const k=day+label
   if(!complete(status[k]))routines.push([k,status[k]?.topic||i,label,n])
  }
  if((anchor.mock||(!queue.length&&day>end&&new Date(day).getUTCDay()===0&&cap>=180))&&!complete(status[day+'Full mock']))
   mocks.push([day+'Full mock',focus,'Full mock',180])
  if(day<today)continue
  const take=task=>{slot(day,task);budget-=task[3]}
  if(mocks.length&&budget>=180)take(mocks.shift())
  const reserve=queue[0]?.[3]<=budget?queue[0][3]:0
  while(reviews.length&&reviews[0][0]<=day&&budget-reserve>=10){
   const [,k,i]=reviews.shift()
   take(['review:'+k,i,'Spaced revision',10])
  }
  const reserved=Math.min(budget-reserve,routines.slice(0,2).reduce((s,t)=>s+t[3],0))
  while(queue.length&&queue[0][3]<=budget-reserved)take(queue.shift())
  while(routines.length&&routines[0][3]<=budget)take(routines.shift())
  if(budget&&!complete(status[day+'Timed review']))take([day+'Timed review',focus,'Timed review',budget])
 }
 return {days:Object.fromEntries(Object.keys(days).sort().map(k=>[k,days[k]])),left:queue.length+routines.length+reviews.length+mocks.length}
}
export function update(cat,data,today,fields,file){
 const next=structuredClone(data), {kind,key,date,state,version,upload,...f}=fields
 const records=next.records??={}, current=plan(cat,data,today).days
 const anchors=next.anchors??={}
 for(const [day,row] of Object.entries(data.forecast||{}))if(day<today)anchors[day]??=row
 for(const [day,rows] of Object.entries(current)){
  if(day>today)break
  anchors[day]??={focus:(rows.find(v=>v.id===day+'Practice · 3 PYQs')||rows[0]).topic,mock:rows.some(v=>v.id===day+'Full mock')}
 }
 if(kind==='settings'){
  if(f.minutes&&(!Number.isInteger(+f.minutes)||+f.minutes<90||+f.minutes>600)||!f.intervals.split(',').every(v=>/^\d+$/.test(v.trim())&&+v>0&&+v<=365))throw Error('Check study minutes and review intervals.')
  next.settings=f
 }else if(kind==='task'||kind==='revision'){
  const [id,d,s]=kind==='task'?[key,date,state]:['review:'+key,today,'Completed']
  const task=current[d]?.find(v=>v.id===id)
  if(!task||d>today||!cat.states.includes(s))throw Error('This task has moved. Refresh your plan.')
  ;(next.status??={})[id]={...task,date:d,state:s}
  if(id.startsWith('review:')){
   next.reviews??={}
   if(s==='Completed')next.reviews[id.slice(7)]=d
   else delete next.reviews[id.slice(7)]
  }
  const old=new Set(completed(cat,data))
  for(const i of completed(cat,next))if(!old.has(i))(next.finished??={})[i]=today
 }else if(kind==='remove')delete records[key]
 else{
  if(!['Map','Mock','Practice','Lecture','Notes'].includes(kind)||!Object.hasOwn(cat.topics,f.topic))throw Error('Invalid record')
  const id=key||crypto.randomUUID().replaceAll('-','').slice(0,20)
  if(!/^[a-f0-9]{20}$/.test(id))throw Error('Invalid entry ID')
  const prev=records[id]
  if(kind==='Map'&&prev)((next.history??={})[id]??=[]).push({...prev,saved:today})
  records[id]={...f,kind,date:prev?.date||today,file:file||prev?.file||''}
 }
 next.forecast={}
 for(const [day,rows] of Object.entries(plan(cat,next,today).days))if(day>today)
  for(const v of rows)if(['Practice · 3 PYQs','Full mock'].includes(v.label)){
   const snap=next.forecast[v.id.slice(0,10)]??={}
   snap.focus=v.topic
   if(v.label==='Full mock')snap.mock=true
  }
 return next
}
