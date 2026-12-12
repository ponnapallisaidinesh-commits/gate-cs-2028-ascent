import {createClient} from '@supabase/supabase-js'
import {workspace} from './workspace.mjs'
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{flowType:'pkce',detectSessionInUrl:false}})
const auth=db.auth, callback=location.origin+'/callback'
const box=document.querySelector('#screen'), status=document.querySelector('#status')
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const email='<label for="email">Email address</label><input id="email" type="email" autocomplete="email" required name="email">'
const name=v=>`<label for="name">Full name</label><input id="name" maxlength="100" required autocomplete="name" name="name" value="${safe(v)}">`
const pw=(fresh=false,confirm=false)=>{
 const id=confirm?'confirm':'password'
 return `<label for="${id}">${confirm?'Confirm password':'Password'}</label><div class="pw"><input required name="${id}" id="${id}" type="password" ${fresh?'minlength="12"':''} autocomplete="${fresh?'new':'current'}-password"><button class="text" type="button" data-show="${id}">Show</button></div>`
}
const pair=pw(true)+pw(true,true)+'<small>At least 12 characters</small>'
const form=(mode,body,label)=>`<form data-mode="${mode}">${body}<button class="primary">${label}</button></form>`
const back='<a href="/">Return to sign in</a>'
const terms='<details><summary>Terms &amp; privacy</summary><p class="small">Use only your own materials. Your account, study activity and uploads are stored in Supabase. Netlify serves the site. Google processes sign-in if selected. Keep local backups. No guarantee of rank, availability or retention. Contact the site operator for removal.</p></details>'
let user
function show(title,content){
 box.innerHTML='<h2>'+title+'</h2>'+content
 status.textContent=''
}
function signin(){
 show('Welcome back','<p>Sign in to your GATE CS workspace.</p><button id="google">Continue with Google</button><div class="or">or use email</div>'+
 form('login',email+pw()+'<a href="#forgot">Forgot password?</a>','Sign in')+
 '<p class="center">New to Ascent? <a href="#register">Create account</a></p>'+terms)
}
function route(){
 if(location.hash==='#register')show('Create account',form('register',name('')+email+pair+'<label><input class="tick" type="checkbox" required> I accept the terms and privacy policy</label>'+terms,'Send verification email')+back)
 else if(location.hash==='#forgot')show('Recover access','<p>Use your registered email. Google users can continue with Google.</p>'+form('forgot',email,'Request reset link')+back)
 else signin()
}
function check({data,error}){
 if(error)throw Error(error.status===429?'Too many attempts. Wait before retrying.':'Could not complete this request. Check your credentials or request a fresh link.')
 return data
}
async function profile(){
 const row=check(await db.from('ascent_profile').select('*').eq('user_id',user.id).maybeSingle())
 const google=user.identities?.some(v=>v.provider==='google')
 show('Profile & security',`<p><a href="/">← Dashboard</a></p><p>${safe(user.email)} · ${user.email_confirmed_at?'Verified':'Pending'}${google?' · Google':''}</p>`+
 form('profile',name(row?.full_name||user.user_metadata?.full_name)+`<label for="phone">Phone · optional, unverified</label><input type="tel" name="phone" id="phone" placeholder="+91…" value="${safe(row?.phone)}"><small>Contact detail only. No SMS or phone sign-in.</small>`,'Save profile')+
 '<p class="small">To change a password, sign out and use the email recovery link.</p>'+form('others','','Sign out other devices')+form('logout','','Sign out everywhere'))
}
async function submit(mode,f){
 const mail=f.get('email')?.trim(),password=f.get('password')
 if(f.has('confirm')&&f.get('confirm')!==password)throw Error('Passwords must match.')
 if(mode==='google'){
  check(await auth.signInWithOAuth({provider:'google',options:{redirectTo:callback}}));return
 }
 if(mode==='register'||mode==='forgot'){
  const result=mode==='register'?await auth.signUp({email:mail,password,options:{data:{full_name:f.get('name').trim()},emailRedirectTo:callback}}):
  await auth.resetPasswordForEmail(mail,{redirectTo:location.origin+'/recover'})
  if(result.error&&[429,422].includes(result.error.status))check(result)
  if(result.data?.session)await auth.signOut({scope:'local'})
  show('Check your inbox','<p>If eligible, you’ll receive a link. Open it in this browser. If it does not arrive, check your spam folder or contact the operator about email limits.</p>'+back);return
 }
 if(mode==='login')check(await auth.signInWithPassword({email:mail,password}))
 if(mode==='recover'){
  check(await auth.updateUser({password}))
  check(await auth.signOut({scope:'global'}))
 }
 if(mode==='profile'){
  const phone=f.get('phone').replace(/[ ()-]/g,'')
  if(phone&&!/^\+[1-9]\d{6,14}$/.test(phone))throw Error('Use a country code, e.g. +91, or leave blank.')
  check(await db.from('ascent_profile').upsert({user_id:user.id,full_name:f.get('name').trim(),phone:phone||null}))
  status.textContent='Profile saved.';return
 }
 if(mode==='others'){check(await auth.signOut({scope:'others'}));status.textContent='Other refresh sessions revoked.';return}
 if(mode==='logout')check(await auth.signOut({scope:'global'}))
 location.replace('/')
}
async function send(...args){
 box.inert=true;status.textContent='Please wait…'
 try{await submit(...args)}catch(e){status.textContent=e.message}finally{box.inert=false}
}
box.onclick=e=>{
 const id=e.target.dataset.show
 if(id){const input=document.getElementById(id);input.type=input.type==='password'?'text':'password';e.target.textContent=input.type==='text'?'Hide':'Show'}
 if(e.target.id==='google')send('google',new FormData())
}
box.onsubmit=e=>{e.preventDefault();send(e.target.dataset.mode,new FormData(e.target))}
async function start(){
 const path=location.pathname,params=new URLSearchParams(location.search)
 if(['/callback','/recover'].includes(path)){
  history.replaceState(null,'','/')
  if(!params.get('code'))throw Error('Sign-in canceled or link expired.')
  const flowId=params.get('sb_flow_id')
  const result=check(await auth.exchangeCodeForSession(params.get('code'),flowId?{flowId}:undefined))
  if(path==='/recover'&&result.redirectType==='recovery'){show('New password',form('recover',pair,'Update and sign out'));return}
  location.replace('/');return
 }
 const session=check(await auth.getSession()).session
 if(!session){route();window.onhashchange=route;return}
 user=check(await auth.getUser()).user
 if(!user.email_confirmed_at){await auth.signOut({scope:'local'});throw Error('Verify your email first.')}
 auth.onAuthStateChange((event,next)=>{
  if(event==='SIGNED_OUT'||next&&next.user.id!==user.id)location.replace('/')
 })
 if(path==='/account'){await profile();return}
 await workspace(db,user)
}
start().catch(e=>{if(box.isConnected)show('Unable to open Ascent',`<p>${safe(e.message)}</p>${back}`);else alert('Unable to load the workspace. Please refresh.')})
