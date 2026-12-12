function showNotices(){
 const m=a.monitor
 const dateText=t=>t?new Date(t).toLocaleString():'Not checked'
 return card(`<h2>2028 schedule unconfirmed</h2><p>Planning date · ${p.exam}</p>
 <p>Monitoring IIT Madras · 2027 only. Last attempt · ${dateText(m.checked)}</p>
 <button ${a.canCheck===false?"hidden":""} onclick="this.disabled=true;this.textContent='Checking…';post('/check').then(load)">Check official sources</button>
 ${(m.warnings||[]).map(w=>'<p>'+esc(w)+'</p>').join('')}`)+
 card(`<h2>Syllabus comparison</h2><p>Text differences require review. The planner stays on the saved syllabus.</p>
 ${['CS','GA'].map(k=>m[k]?`<p>${link(m[k].source,k)} · ${dateText(m[k].verified)}</p>
 ${Array.isArray(m[k].diff)?'<pre>'+esc(m[k].diff.join('\n'))+'</pre>':esc(m[k].diff||m[k].error)}`:'').join('')}
 ${(m.candidates||[]).map(u=>'<p>'+link(u,'Possible new syllabus')+'</p>').join('')}`)+
 card(`<h2>Official GATE 2027 notifications</h2><p>Last successful check · ${dateText(m.notices_checked)}</p>
 ${link('https://gate2027.iitm.ac.in/notifications','IIT Madras bulletin')}
 ${(m.notices||[]).map(n=>`<div class=task>${link(n.source,n.date)}<p>${esc(n.text)}</p></div>`).join('')}`)
}
