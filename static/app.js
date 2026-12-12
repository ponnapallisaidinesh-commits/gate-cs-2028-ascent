const $=s=>document.querySelector(s),esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const pages=['Today','Planner','Syllabus','Library','Notes','Maps','Practice','Revision','Mocks','Progress','Notices','Settings']
let a,d,T,R,D,p,i,page,key,day,records,reviews,practice,mocks
const form=(kind,body,label='Save')=>`<form data-kind="${kind}">${body}<button>${label}</button></form>`
async function post(path,body){
 if(window.ascent)return window.ascent.post(path,body)
 let res=await fetch(path,{method:'POST',headers:{'X-Token':token},body})
 if(!res.ok){alert(({401:'Sign in again',403:'Check password and setup code',409:'Another tab saved changes. Refresh and retry.',413:'Storage or file limit exceeded',429:'Retry in a minute'})[res.status]||'Check your inputs and file format');return false}
 return true
}
async function save(obj){
 let body=obj instanceof FormData?obj:new URLSearchParams(obj)
 body.set('version',a.ver)
 if(await post('/save',body)){if(key)location.hash=page+'/'+i;await load()}
}
document.onsubmit=async e=>{
 e.preventDefault()
 let f=e.target,b=new FormData(f)
 if(!signed){if(await post('/login',b))location.reload();return}
 b.set('kind',f.dataset.kind)
 await save(b)
}
const plus=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
const sum=l=>l.reduce((n,x)=>n+Number(x),0)
const card=x=>`<section class=card>${x}</section>`
const grid=x=>`<div class=grid>${x}</div>`
const opt=(l,v)=>l.map(x=>`<option ${x==v?'selected':''}>${esc(x)}</option>`).join('')
const link=(url,title)=>/^https:\/\//.test(url)?`<a target=_blank rel=noopener href="${esc(url)}">${esc(title)} ↗</a>`:''
const pill=x=>`<span class=pill>${esc(x)}</span>`
const meter=(n,total)=>`<progress value="${n}" max="${total||1}"></progress>`
const stat=(x,y)=>card(`<small>${x}</small><div class=big>${y}</div>`)
const topic=(id,route='Syllabus')=>`<a href="#${route}/${id}">${id} · ${T[id].objective}</a>`
const complete=v=>v.state=='Completed'
const count=l=>l.filter(complete).length
const accuracy=l=>l.length?Math.round(100*l.filter(x=>x.Result=='Correct').length/l.length)+'%':'—'
function tasks(dt){
 let l=a.days[dt]||[]
 return l.map(v=>{
 let action=`{kind:'task',date:'${dt}',key:'${v.id}',state:`
 return `<div class="row task"><button aria-label="Toggle ${v.label}" ${dt>D?'disabled':''} class="${complete(v)?'on':''}" onclick="save(${action}'${complete(v)?'Not started':'Completed'}'})">${complete(v)?'✓':''}</button><div><small>${v.label}${/^20/.test(v.id)&&v.id.slice(0,10)<dt?' · from '+v.id.slice(0,10):''} · ${v.minutes} min</small><br>${topic(v.topic)}</div><select aria-label="Status" ${dt>D?'disabled':''} onchange="save(${action}this.value})">${opt(a.states,v.state)}</select></div>`
 }).join('')
}
function revisions(){
 return reviews.map(([due,id,k])=>`<div class="task">${pill(d.reviews?.[k]?'Reviewed':due<D?'Overdue':due==D?'Today':'Upcoming')} ${due}<p>${topic(id)}</p><details><summary>Quick revision</summary>${lesson(id)}</details>${d.reviews?.[k]||due>D?'':!(a.days[D]||[]).some(v=>v.id=='review:'+k)?'Queued for available time':`<button onclick="save({kind:'revision',key:'${k}'})">Mark reviewed</button>`}</div>`).join('')||'Finish a topic or log a mistake to schedule a review.'
}
function dashboard(){
 let l=a.days[D]||[],focus=l.find(v=>!complete(v))||l[0],n=focus?.topic||i
 let hours=dt=>sum((a.days[dt]||[]).filter(complete).map(x=>x.minutes))/60
 let streak=0
 while(hours(plus(D,(hours(D)?0:-1)-streak)))streak++
 return `<div class="hero"><div><small>TODAY’S GATE MISSION</small><h1>${focus?T[n].subject:'No planned sessions'}</h1><p>${focus?T[n].topic+' · '+T[n].objective:'Check your plan dates'}</p><a class=btn href="#Syllabus/${n}">Open study guide →</a></div></div>
 <div class="grid stats">${stat('Syllabus',Math.round(a.done.length*100/Object.keys(T).length)+'%'+meter(a.done.length,Object.keys(T).length))}${stat('Study streak',streak+' days')}${stat('Hours · last 7 days',sum(Array.from({length:7},(_,j)=>hours(plus(D,-j)))).toFixed(1))}${stat('Exam countdown',Math.ceil((Date.parse(p.exam)-Date.parse(D))/86400000)+' days')}</div>
 <div class=split><div>${card(`<h2>Daily checklist ${pill(count(l)+' / '+l.length)}</h2><p class=sub>${Math.round(hours(D)*60)} of ${sum(l.map(x=>x.minutes))} minutes completed</p>${tasks(D)}`)}</div><div>${card('<h2>Revision queue</h2>'+revisions().split('<div class="task">').slice(0,4).join('<div class="task">')+'<p><a href="#Revision">All revisions →</a></p>')}${card(`<h2>Practice</h2>${practice.length} questions · ${accuracy(practice)} accuracy<p>Latest mock · ${esc(mocks.at(-1)?.Marks||'—')} / 100</p><a href="#Practice/${n}">Log a question →</a>`)}</div></div>`
}
function planner(){
 let groups={}
 for(let dt in a.days)(groups[dt.slice(0,7)]??=[]).push(dt)
 return card(`<input type=date value="${day}" onchange="day=this.value;render()"> ${tasks(day)||'No tasks scheduled'}`)+Object.entries(groups).map(([m,dates])=>{
 let rows=dates.flatMap(dt=>a.days[dt])
 return `<details><summary>${m} · ${count(rows)}/${rows.length} tasks</summary>`+dates.map((dt,j)=>{
 let week=dates.slice(j,j+7).flatMap(t=>a.days[t])
 return (j%7?'':`<h3>Week ${1+j/7} · ${count(week)}/${week.length} · ${week.filter(x=>x.label=='Full mock').length} mocks</h3>`)+`<div class=task><a href="#Planner/${dt}">${dt}</a> · ${a.days[dt].map(v=>v.label+' '+v.topic).join(' · ')}</div>`
 }).join('')+'</details>'
 }).join('')
}
function lesson(k){
 const t=T[k]
 return `<p>${esc(t.concept)}</p><details><summary>Recall an example, then check</summary>${esc(t.example)}</details>`
}
function pick(){
 return `<label>Topic<select onchange="location.hash=page+'/'+this.value">${Object.keys(T).map(k=>`<option value="${k}" ${k==i?'selected':''}>${k} · ${T[k].objective}</option>`).join('')}</select></label>`
}
function reference(t){
 return `<div class=task>${pill(t.medium)} ${link(t.resource,t.reference)}<br><small>${new URL(t.resource).hostname} · English · Public access checked ${t.checked}. Related material may cover only part of the objective.</small></div>`
}
function syllabus(){
 let t=T[i]
 return pick()+card(`${pill(t.level)} ${pill(t.minutes+' min')} ${pill(a.done.includes(i)?'Completed':'Open')}<h2>${t.topic}</h2><h3>${t.objective}</h3>${lesson(i)}Prerequisites · ${t.requires.split(' ').filter(Boolean).map(k=>topic(k)).join(' + ')||'None'}<p>${link(t.source,'2027 section '+t.section)} · ${link(t.course,'Course / papers')}</p><p>${['C','DS'].includes(t.code)?link('https://youtu.be/'+(t.code=='C'?'89cbCbWrM4U':'aV8LlSmd1E8'),'CS50 · '+(t.code=='C'?'≈154 min':'≈124 min')+' full lecture'):''}</p>${reference(t)}<p>Attempt three relevant questions from the official papers. Compare with the key and log each error. Review after ${p.intervals} days.</p>${['Library','Notes','Maps','Practice'].map(x=>`<a class=pill href="#${x}/${i}">${x} →</a>`).join('')}`)+subjects((ids)=>ids.map(k=>`<p>${a.done.includes(k)?'✓':'○'} ${topic(k)} · ${T[k].topic}</p>`).join(''))
}
function subjects(fn){
 return [...new Set(Object.values(T).map(t=>t.subject))].map(name=>{
 let ids=Object.keys(T).filter(k=>T[k].subject==name),track=T[ids[0]].track
 return `<details><summary>${track?'Track '+track:'Daily'} · ${name} ${pill(ids.filter(k=>a.done.includes(k)).length+'/'+ids.length)}</summary>${fn(ids)}</details>`
 }).join('')
}
const fields={
Lecture:['Title','URL','Watched %','Rating /5','Bookmark','Timestamps','Concepts','Doubts','Notes'],
Notes:['Title','Tags','Notes','Definitions','Formulas','Examples','Patterns','Mistakes','Summary','Doubts'],
Practice:['Question','Year','Type','Difficulty','Weight','Result','Seconds','Notes'],
Mock:['Title','Marks','Accuracy','Minutes','Breakdown','Notes'],
Map:['Title','Branches','Notes']}
const choices={Bookmark:['No','Yes'],Type:['MCQ','MSQ','NAT'],Difficulty:['Easy','Medium','Hard'],Weight:[1,2],Result:['Correct','Incorrect','Unanswered']}
function editor(kind){
 let x=R[key]||{},t=T[i]
 let video={C:'89cbCbWrM4U',DS:'aV8LlSmd1E8'}[t.code]
 let top=kind=='Notes'?card('<h3>'+t.objective+'</h3>'+lesson(i)):kind=='Lecture'?card(`<h3>${t.subject}</h3>${reference(t)}${link(t.course,new URL(t.course).hostname)} · ${link('https://www.youtube.com/results?search_query='+encodeURIComponent('Gate Smashers '+t.objective),'Find lectures')}<p class=sub>${video?link("https://youtu.be/"+video,'Harvard CS50 · '+(t.code=='C'?'≈154 min':'≈124 min')):""} Subject reference checked Dec 12, 2026 · English. Search results and individual runtimes unverified. Log viewing manually.</p>`):kind=='Practice'?`<details><summary>Official papers & answer keys</summary>${a.papers.map(u=>'<p>'+link(u,u.split('download/')[1])+'</p>').join('')}</details>`:kind=='Mock'?card('<h3>Score history</h3>'+mocks.map(v=>esc(v.date+' · '+v.Marks+'/100')+meter(+v.Marks,100)).join('')):kind=='Map'?map(x.Branches):''
 let inputs=fields[kind].map(k=>{
 let val=esc(k=='Branches'?window.mapSeed:x[k]??(k=='URL'?(video?'https://youtu.be/'+video:t.resource):'')),max={'Watched %':100,Rating:5,'Rating /5':5,Seconds:86400,Minutes:600,Marks:100,Accuracy:100,Year:2028}[k]
 return `<label>${k} ${k=='Notes'?'· Markdown':k=='Branches'?'· two spaces per level':k=='Breakdown'?'· subject and question type marks':''}${choices[k]?`<select name="${k}">${opt(choices[k],x[k])}</select>`:max?`<input name="${k}" type=number min=0 max=${max} step=any value="${val}" ${kind=='Mock'?'required':''}>`:['Notes','Branches'].includes(k)?`<textarea name="${k}">${val}</textarea>`:`<input name="${k}" ${k=='URL'?'type=url pattern="https://.*"':''} value="${val}" ${k==fields[kind][0]?'required':''}>`}</label>`
 }).join('')
 return (kind=='Mock'?'':pick())+top+`<details ${key?'open':''}><summary>${key?'Edit':'+ Add'} ${kind}</summary>${form(kind,`<input type=hidden name=key value="${esc(key)}"><input type=hidden name=topic value="${i}">${inputs}<label>Attachment · PDF, image, DOCX, XMind, MD, TXT · 10 MB<input type=file name=upload></label>`)}</details><p><input placeholder="Search all entries" oninput="document.querySelectorAll('.entry').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(this.value.toLowerCase()))"></p>`+Object.entries(R).reverse().filter(([k,v])=>v.kind==kind).map(([k,v])=>{
 let vid=v.URL?.match(/^https:\/\/(?:www\.youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)
 return `<div class="card entry">${pill(v.date)} ${topic(v.topic)}<h3>${esc(v.Title||v.Question)}</h3>${Object.entries(v).filter(([f,b])=>b&&!['Title','Question','kind','date','topic','file','URL','Notes'].includes(f)).map(([f,b])=>`<div><b>${esc(f)}</b> ${esc(b)}</div>`).join('')}${a.notes[k]}${link(v.URL,'Open')} ${vid?`<iframe loading=lazy src="https://www.youtube-nocookie.com/embed/${vid[1]}" allowfullscreen></iframe>`:''} ${v.file?`<a href="/file/${k}">Download file</a>`:''}<p><a href="#${page}/${v.topic}/${k}">Edit →</a> · <button onclick="if(confirm('Remove entry?'))save({kind:'remove',key:'${k}'})">Remove</button></p></div>`
 }).join('')
}
function progress(){
 let weak=Object.keys(T).filter(k=>practice.some(x=>x.topic==k&&x.Result!='Correct'));let vids=records.filter(x=>x.kind=='Lecture')
 return grid(stat('Correct',practice.filter(x=>x.Result=='Correct').length)+stat('Accuracy',accuracy(practice))+stat('Lectures watched',vids.filter(x=>+x['Watched %']==100).length+'/'+vids.length))+card('<h3>Topics with missed questions</h3>'+weak.map(k=>topic(k)).join('<br>'))+card([1,2,3,4].map(n=>'Track '+n+meter(a.done.filter(k=>T[k].track==n).length,Object.values(T).filter(t=>t.track==n).length)).join(''))+subjects(ids=>ids.map(k=>topic(k)+' · '+accuracy(practice.filter(x=>x.topic==k))+'<br>').join(''))
}
function settings(){
 return (typeof multi!='undefined'&&multi?card('<a href="/account">Profile &amp; security →</a>'):'')+card(form('settings',`<label>Provisional examination<input required type=date name=exam value="${esc(p.exam)}"></label><label>Daily minutes · blank uses seasonal plan (120 → 180 → 210 → 240)<input type=number min=90 max=600 name=minutes value="${esc(p.minutes)}"></label><label>Review days<input required name=intervals value="${esc(p.intervals)}"></label>`))+card(`<h3>Private data · ${(a.used/1048576).toFixed(2)} MB tracked on active records</h3><a href=/export/xlsx>Excel workbook</a> · <a href=/export/csv>CSV bundle</a> · <a href=/backup>Private backup</a> · <a href=/source.zip>Source code</a>`)
}
function render(){
 let [route,id,k]=location.hash.slice(1).split('/')
 page=pages.includes(route)?route:'Today'
 key=/^[a-f0-9]{20}$/.test(k)?k:''
 i=Object.hasOwn(T,id)?id:a.days[D]?.find(v=>!complete(v))?.topic||'C-1'
 if(a.days[id])day=id
 let views={Today:dashboard,Planner:planner,Syllabus:syllabus,Revision:()=>card(revisions()),Progress:progress,Settings:settings,Notices:showNotices}
 $('#root').innerHTML=`<aside><header><b>▲</b> Ascent<small>GATE CS · 2028</small></header><nav>${pages.map((n,j)=>`<a href="#${n}" class="${page==n?'active':''}"><span>${'◫▦☷▷▤◇✎↻◷▥♧⚙'[j]}</span>${n}</a>`).join('')}${typeof multi!='undefined'&&multi?'<a href="/account">Profile &amp; security</a>':''}<a href="#" onclick="post('/logout').then(()=>location.reload());return false">Sign out</a></nav></aside><article><div class="row spread"><h1>${page}</h1><small>${new Date(D+'T12:00').toLocaleDateString('en-IN',{dateStyle:'full'})} · AIR goal &lt; 20</small></div>${a.monitor.changes?'<a href="#Notices">Syllabus comparison needs review →</a>':''}${a.left?card(a.left+' tasks exceed the remaining budget. Adjust Settings.'):''}${views[page]?views[page]():editor(({Library:'Lecture',Maps:'Map',Mocks:'Mock'})[page]||page)}</article>`
 if(page=='Maps'){
  $('[name=Branches]').oninput=()=>{folded.clear();drawMap()}
  drawMap()
 }
}
async function load(){
 if(window.ascent)a=await window.ascent.read()
 else {const res=await fetch('/api');if(res.status===401){location.reload();return}a=await res.json()}
 d=a.data;T=a.topics;R=d.records||{};D=a.today;day??=D
 p=d.settings||{exam:'2028-02-05',intervals:'1,7,21,45'}
 records=Object.values(R);practice=records.filter(x=>x.kind=='Practice');mocks=records.filter(x=>x.kind=='Mock')
 reviews=Object.entries(d.finished||{}).flatMap(([id,dt])=>p.intervals.split(',').map(n=>[plus(dt,+n),id,id+'-'+n.trim()]))
 for(let [k,v] of Object.entries(R))if(v.kind=='Practice'&&v.Result!='Correct')reviews.push([plus(v.date,1),v.topic,k])
 reviews.sort((x,y)=>Number(!!d.reviews?.[x[2]])-Number(!!d.reviews?.[y[2]])||x[0].localeCompare(y[0]))
 render()
}
if(signed){load();window.onhashchange=()=>{render();scrollTo(0,0)}}
else $('#root').innerHTML=`<div class=login><div class=hero><small>GATE CS · 2028</small><h1>Ascent</h1></div>${card('<h2>'+(exists?'Welcome back':'Create your private workspace')+'</h2>'+form('login',(exists||owner?'':'<label>Setup code from server terminal<input required type=password name=setup></label>')+'<label>Password · 12+ characters<input minlength=12 required type=password name=password></label>',exists?'Sign in':'Start preparing'))}<a href=/source.zip>Download source code</a></div>`

