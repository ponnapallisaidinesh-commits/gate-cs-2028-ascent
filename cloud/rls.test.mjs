import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('PostgreSQL workspace, profile, file and scheduler policies',async()=>{
 const db=new PGlite()
 const a='10000000-0000-0000-0000-000000000001', b='20000000-0000-0000-0000-000000000002'
 await db.exec(`create role authenticated; create role anon; create schema auth; create schema storage;
 create table auth.users(id uuid primary key);insert into auth.users values('${a}'),('${b}');
 create function auth.uid() returns uuid language sql as $$ select current_setting('request.jwt.claim.sub',true)::uuid $$;
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
 grant usage on schema auth,storage to authenticated,anon;
 grant all on storage.objects to authenticated,anon;`)
 await db.exec(readFileSync('supabase/migrations/001_ascent.sql','utf8'))
 const role=id=>db.exec(`set role authenticated; set "request.jwt.claim.sub"='${id}'`)
 const rows=async sql=>(await db.query(sql)).rows
 await db.exec(`insert into ascent_private.scheduler values(sha256(convert_to(repeat('k',50),'UTF8')));set role anon;`)
 await assert.rejects(db.exec('select * from ascent_study'))
 await assert.rejects(db.exec("select ascent_publish('wrong','{}')"))
 await db.exec("select ascent_publish(repeat('k',50),'{}')")
 assert.equal((await rows("select ascent_previous('bad') as v"))[0].v,null)
 assert.deepEqual((await rows("select ascent_previous(repeat('k',50)) as v"))[0].v,{})
 await role(a)
 await db.exec(`insert into ascent_study default values;insert into ascent_profile(full_name) values('A');
 insert into storage.objects values('ascent-files','${a}/file-example.pdf')`)
 await role(b)
 for(const t of ['ascent_study','ascent_profile','storage.objects'])assert.deepEqual(await rows('select * from '+t),[])
 await assert.rejects(db.exec(`insert into ascent_study(user_id) values('${a}')`))
 await assert.rejects(db.exec(`insert into storage.objects values('ascent-files','${a}/file-other')`))
 await assert.rejects(db.exec('delete from ascent_monitor'))
 await db.exec("delete from storage.objects;update ascent_study set data='{}';insert into ascent_study default values;")
 await assert.rejects(db.exec(`update ascent_study set user_id='${a}'`))
 await role(a)
 assert.equal((await rows('select * from storage.objects')).length,1)
 assert.equal((await rows('update ascent_study set data=\'{}\' where version=1 returning version'))[0].version,2)
 assert.equal((await rows('update ascent_study set data=\'{}\' where version=1 returning version')).length,0)
 await db.close()
})
