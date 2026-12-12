import assert from 'node:assert/strict'
import test from 'node:test'
import {parseNotices,check} from '../netlify/functions/monitor.mjs'
test('notices, changed PDFs and failed fetch fallback',async t=>{
 const html='<table><tr><td>12 Dec 2026</td><td>First</td></tr><tr><td>Next</td></tr></table>'
 assert.equal(parseNotices(html)[1].date,'12 Dec 2026')
 t.mock.method(globalThis,'fetch',async u=>new Response(u.endsWith('.pdf')?'%PDF-'+'x'.repeat(1200):u.endsWith('notifications')?html:'<a href="/CS_new.pdf">CS</a>'))
 const good=await check()
 assert.equal(good.changes,true);assert.equal(good.warnings.length,0)
 globalThis.fetch=async()=>new Response('',{status:503})
 const offline=await check(good)
 assert.equal(offline.warnings.length,4);assert.deepEqual(offline.notices,good.notices)
})
