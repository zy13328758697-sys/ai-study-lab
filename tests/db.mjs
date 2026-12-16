import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.id',true)::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');`)
const ddl=fs.readFileSync('schema.sql','utf8')
await db.exec(ddl)
await db.exec(ddl)
const setUser = i=>db.exec("set role authenticated; set test.id='00000000-0000-4000-8000-00000000000"+i+"'")
const sync=async(expected,payload)=>(await db.query('select public.sync_study($1,$2) as value',[expected,payload===null?null:JSON.stringify(payload)])).rows[0].value
await db.exec('set role anon')
await assert.rejects(sync(0,null),/permission denied/)
await assert.rejects(db.query('select * from public.study_progress'),/permission denied/)
await setUser(1)
assert.equal((await sync(0,null)).revision,0)
assert.equal((await sync(0,{version:1})).revision,1)
assert.equal((await sync(0,{version:1})).saved,false)
assert.equal((await sync(1,{version:1,current:3})).revision,2)
assert.equal((await sync(1,{version:1,current:2})).document.current,3)
await setUser(2)
assert.equal((await sync(0,null)).document,null)
assert.equal((await db.query("select * from public.study_progress")).rows.length,0)
await assert.rejects(db.query(`insert into public.study_progress(user_id,document) values ('00000000-0000-4000-8000-000000000001','{"version":1}')`),/row-level security/)
assert.equal((await sync(0,{version:1,current:10})).revision,1)
await setUser(1)
assert.equal((await sync(0,null)).document.current,3)
console.log("PASS: migration twice, anon denied, owner isolation, CAS conflicts")
await db.close()
