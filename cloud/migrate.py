"""Local, interactive copy only. Never run at build or in Netlify."""
import argparse, getpass, json, re, sqlite3, sys
from pathlib import Path
from urllib.parse import quote
import requests
from werkzeug.security import check_password_hash

def read_source(folder, uid, password):
    with sqlite3.connect((folder/'study.db').resolve().as_uri()+'?mode=ro',uri=True) as c:
        if c.execute('pragma integrity_check').fetchall()!=[('ok',)]:
            raise ValueError('Database integrity check failed')
        row=c.execute('SELECT password,version,data FROM student WHERE id=?',(uid,)).fetchone()
        if not row or not row[0] or not check_password_hash(row[0],password):
            raise ValueError('Original local account password required')
    data=json.loads(row[2])
    files={}
    pattern='file-*' if uid==1 else f'file-u{uid}-*'
    for f in folder.glob(pattern):
        if uid==1 and re.match('file-u[0-9]+-',f.name):continue
        if not re.fullmatch('file-[a-zA-Z0-9_.-]+',f.name) or not f.is_file() or f.is_symlink() or f.stat().st_size>10485760:
            raise ValueError('Unexpected file. Inspect local storage first.')
        files[f.name]=f
    records=[*data.get('records',{}).values(),*(r for group in data.get('history',{}).values() for r in group)]
    if any(v.get('file') and v['file'] not in files for v in records):
        raise ValueError('Referenced file missing. No migration performed.')
    return {'data':data,'version':max(row[1],1)},files

def migrate(folder,uid,project,key,session):
    if not re.fullmatch('https://[a-z0-9]+[.]supabase[.]co',project) or not key.startswith('sb_publishable_'):
        raise ValueError('Use a hosted Supabase URL and publishable key')
    doc,files=read_source(folder,uid,getpass.getpass('Original Ascent password (checked offline): '))
    print('Validated source. Files:',len(files),'Bytes:',sum(f.stat().st_size for f in files.values()))
    email=input('Existing verified Supabase account email: ').strip()
    headers={'apikey':key}
    def api(path,method='GET',**kw):
        r=session.request(method,project+path,headers={**headers,**kw.pop('headers',{})},timeout=60,allow_redirects=False,**kw)
        if not 200<=r.status_code<300:raise RuntimeError('Request failed, HTTP '+str(r.status_code))
        return r
    api('/auth/v1/otp','POST',json={'email':email,'create_user':False})
    jwt=api('/auth/v1/verify','POST',json={'type':'email','email':email,'token':getpass.getpass('Email code: ').strip()}).json()['access_token']
    headers['Authorization']='Bearer '+jwt
    user=api('/auth/v1/user').json()
    if not user.get('email_confirmed_at') or user['email'].lower()!=email.lower():raise ValueError('Unverified destination')
    dest=user['id']
    endpoint='/rest/v1/ascent_study'
    query=endpoint+'?user_id=eq.'+dest
    if api(query).json():raise ValueError('Refusing to replace existing cloud progress.')
    if input('Type the verified destination email again to authorize copy: ').strip()!=user['email']:
        raise ValueError('Canceled')
    for name,path in files.items():
        url='/storage/v1/object/ascent-files/'+dest+'/'+quote(name)
        content=path.read_bytes()
        r=session.request('POST',project+url,headers={**headers,'Content-Type':'application/octet-stream','x-upsert':'false'},data=content,timeout=60,allow_redirects=False)
        if not 200<=r.status_code<300 and r.status_code not in (400,409):raise RuntimeError('Upload failed')
        if api(url.replace('/object/','/object/authenticated/')).content!=content:raise ValueError('Upload verification failed')
    api(endpoint,'POST',json=dict(doc,user_id=dest))
    result=api(query).json()
    if len(result)!=1 or result[0]['data']!=doc['data']:raise RuntimeError('Read-back check failed. Do not retry blindly.')
    print('Cloud copy verified. Original data retained.')
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('folder',type=Path)
    args.add_argument('--uid',type=int,default=1)
    args.add_argument('--project',required=True)
    args.add_argument('--key',required=True)
    a=args.parse_args()
    try:migrate(a.folder,a.uid,a.project.rstrip('/'),a.key,requests.Session())
    except requests.RequestException:sys.exit('Network error. Check the destination before resuming.')
