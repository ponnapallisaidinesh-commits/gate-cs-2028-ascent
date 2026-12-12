// A line is a node. Leading pairs of spaces encode parent edges.
let folded=new Set()
function map(branches){
 folded.clear()
 let group=''
 const seed=[]
 for(const [id,t] of Object.entries(T)){
  if(t.subject!==T[i].subject)continue
  if(group!==t.topic){group=t.topic;seed.push(group)}
  seed.push('  '+id+' '+t.objective)
 }
 window.mapSeed=branches||seed.join('\n')
 const versions=a.data.history?.[key]||[]
 return card(`<h3>${T[i].subject}</h3><p>Prerequisites · ${T[i].requires.split(' ').filter(Boolean).map(k=>topic(k)+' → ').join('')}${i}</p>
 <p class=sub>Select a label to rename it. Use the circles to fold branches. Edit indentation in the form to reconnect nodes, then save.</p>
 <div id=diagram></div><div class=row><button onclick="editNode(-1)">Add root</button><button onclick="print()">Print / PDF</button><button onclick="exportTree()">SVG</button></div>
 ${versions.map((v,j)=>`<button onclick="restoreMap(${j})">Load v${j+1} · ${esc(v.saved)}</button>`).join(' ')}`)
}
function drawMap(){
 const field=document.querySelector('[name=Branches]')
 if(!field)return
 const rows=field.value.split('\n'), stack=[], nodes=[]
 let height=12
 rows.forEach((s,n)=>{
  const depth=Math.min(stack.length,Math.floor((s.length-s.trimStart().length)/2),8)
  stack.length=depth
  const parent=stack.at(-1)
  const hidden=parent&&(parent.hidden||folded.has(parent.n))
  const node={n,x:24+depth*34,y:height+19,hidden,parent,label:s.trim(),depth}
  if(parent)parent.children=true
  stack.push(node)
  if(!hidden){nodes.push(node);height+=48}
 })
 const edges=nodes.map(({x,y,parent:p})=>p?`<path d="M${p.x} ${p.y} V${y} H${x}" stroke="#568f88" fill="none"/>`:'').join('')
 const body=nodes.map(({x,y,n,label,children})=>`<g transform="translate(${x},${y})" style="cursor:pointer">
 <rect x="13" y="-18" width="${740-x}" height="36" rx="8" fill="#d8f2ea" onclick="editNode(${n})"/>
 <text x="22" y="5" font-size="14" onclick="editNode(${n})"><title>${esc(label)}</title>${esc(label.length>Math.floor((660-x)/8)?label.slice(0,Math.floor((660-x)/8))+'…':label)}</text>
 <g onclick="toggleBranch(${n})"><circle r="11" fill="#17685f"/><text fill="white" x="-5" y="5">${children?(folded.has(n)?'+':'−'):'·'}</text></g>
 <text x="${680-x}" y="6" onclick="editNode(${n},true)">+ child</text></g>`).join('')
 document.querySelector('#diagram').innerHTML=`<svg id="tree" xmlns="http://www.w3.org/2000/svg" width="775" height="${height}" viewBox="0 0 775 ${height}">${edges+body}</svg>`
}
function toggleBranch(n){
 if(folded.has(n))folded.delete(n);else folded.add(n)
 drawMap()
}
function editNode(n,child=false){
 const field=document.querySelector('[name=Branches]'),lines=field.value.split('\n')
 const old=lines[n]||'',indent=old.match(/^ */)[0]
 const value=prompt(child||n<0?'New concept':'Rename concept',child?'':old.trim())
 if(!value?.trim())return
 if(child)lines.splice(n+1,0,indent+'  '+value.trim())
 else if(n<0)lines.push(value.trim())
 else lines[n]=indent+value.trim()
 field.value=lines.join('\n')
 field.closest('details').open=true
 folded.clear();drawMap()
}
function restoreMap(j){
 const f=document.querySelector('form[data-kind=Map]')
 const v=a.data.history[key][j]
 for(const k of ['Title','Notes','Branches'])f.elements[k].value=v[k]||''
 f.closest('details').open=true
 folded.clear();drawMap()
}
function exportTree(){
 const clone=document.querySelector('#tree').cloneNode(true)
 clone.querySelectorAll('[onclick]').forEach(el=>{
  if(el.textContent==='+ child')el.remove()
  else el.removeAttribute('onclick')
 })
 const b=document.createElement('a')
 b.href=URL.createObjectURL(new Blob([clone.outerHTML],{type:'image/svg+xml'}))
 b.download='map.svg';b.click();setTimeout(()=>URL.revokeObjectURL(b.href),3000)
}
