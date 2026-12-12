import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {plan,update} from './planner.mjs'
execFileSync('python3',['cloud/catalog.py'])
const cat=JSON.parse(readFileSync('dist/catalog.json'))
test('420 days and 152 lessons',()=>{
 assert.equal(Object.keys(plan(cat,{},cat.start).days).length,420)
 assert.equal(Object.values(cat.topics).filter(t=>t.example&&t.concept).length,152)
})
test('planner parity with SQLite edition',()=>{
 const d=update(cat,{},cat.start,{kind:'task',key:'C-1.a',date:cat.start,state:'Completed'})
 for(const [data,today] of [[{},cat.start],[d,'2026-12-18'],[{...d,finished:{'DS-1':cat.start},settings:{minutes:'90'}},'2027-01-01']]){
  const p=plan(cat,data,today)
  const expected=JSON.parse(execFileSync('python3',['-c','from planner import *;import json,sys;d,t=json.load(sys.stdin);print(json.dumps(plan(d,date.fromisoformat(t))))'],{input:JSON.stringify([data,today]),maxBuffer:3000000}))
  assert.deepEqual([p.days,p.left],expected)
 }
})
