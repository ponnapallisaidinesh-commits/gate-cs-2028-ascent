begin;
create table public.ascent_study (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  version bigint not null default 1 check (version>0),
  data jsonb not null default '{}' check (jsonb_typeof(data)='object'),
  updated_at timestamptz not null default now()
);
create table public.ascent_profile (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  full_name text not null check(length(full_name) between 1 and 100),
  phone text check(phone ~ '^\+[1-9][0-9]{6,14}$')
);
create table public.ascent_monitor (
  id integer primary key check(id=1), report jsonb not null
);
alter table public.ascent_study enable row level security;
alter table public.ascent_profile enable row level security;
alter table public.ascent_monitor enable row level security;
revoke all on public.ascent_study,public.ascent_profile,public.ascent_monitor from public,anon,authenticated;
grant select,insert,update on public.ascent_study,public.ascent_profile to authenticated;
grant select on public.ascent_monitor to authenticated;
create policy study_owner on public.ascent_study for all to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy profile_owner on public.ascent_profile for all to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy shared_read on public.ascent_monitor for select to authenticated using (true);
create function public.ascent_next_version() returns trigger language plpgsql set search_path='' as $$
begin
 new.version:=old.version+1;
 new.updated_at:=now();
 return new;
end $$;
create trigger advance_version before update on public.ascent_study for each row execute function public.ascent_next_version();

-- Private, immutable paths. Only the JWT subject's first directory is writable.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('ascent-files','ascent-files',false,10485760,array['application/octet-stream']);
create policy ascent_read on storage.objects for select to authenticated
 using(bucket_id='ascent-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy ascent_create on storage.objects for insert to authenticated
 with check(bucket_id='ascent-files' and (storage.foldername(name))[1]=(select auth.uid())::text
 and name ~ '^[^/]+/file-[a-zA-Z0-9_.-]+$');
create policy ascent_remove on storage.objects for delete to authenticated
 using(bucket_id='ascent-files' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Scheduler may update this one report. No service role or auth admin credentials.
create schema if not exists ascent_private;
revoke all on schema ascent_private from public,anon,authenticated;
create table ascent_private.scheduler (hash bytea primary key);
create function public.ascent_publish(secret text, payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 if length(secret)<40 or not exists (select 1 from ascent_private.scheduler
   where hash=sha256(convert_to(secret,'UTF8'))) then
    raise exception 'Access denied' using errcode='42501';
 end if;
 if jsonb_typeof(payload)<>'object' or octet_length(payload::text)>300000 then raise exception 'Invalid report'; end if;
 insert into public.ascent_monitor values(1,payload)
 on conflict(id) do update set report=excluded.report;
end $$;
revoke all on function public.ascent_publish(text,jsonb) from public,authenticated;
grant execute on function public.ascent_publish(text,jsonb) to anon;
create function public.ascent_previous(secret text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select report from public.ascent_monitor where id=1), '{}'::jsonb)
 where exists(select 1 from ascent_private.scheduler where hash=sha256(convert_to(secret,'UTF8')));
$$;
revoke all on function public.ascent_previous(text) from public,authenticated;
grant execute on function public.ascent_previous(text) to anon;
commit;
