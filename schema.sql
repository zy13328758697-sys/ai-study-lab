-- 在 ai-study-lab 的 Supabase SQL Editor 运行。可以重复执行，保留原有进度。
begin;
create table if not exists public.study_progress (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object' and document @> '{"version":1}'),
  updated_at timestamptz not null default now()
);
alter table public.study_progress enable row level security;
revoke all on public.study_progress from public, anon, authenticated;
grant select, insert, update on public.study_progress to authenticated;
drop policy if exists study_owner on public.study_progress;
create policy study_owner on public.study_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 空 payload 只查询。版本过期时返回现有快照，交给客户端合并后重试。
create or replace function public.sync_study(expected bigint, payload jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  snapshot public.study_progress;
  saved boolean := false;
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if payload is not null then
    if expected = 0 then
      insert into public.study_progress (document) values (payload)
        on conflict (user_id) do nothing returning * into snapshot;
    else
      update public.study_progress set document = payload, revision = revision + 1, updated_at = now()
        where user_id = auth.uid() and revision = expected returning * into snapshot;
    end if;
    saved := found;
  end if;
  if not saved then
    select * into snapshot from public.study_progress where user_id = auth.uid();
  end if;
  return jsonb_build_object('saved',saved,'revision',coalesce(snapshot.revision,0),
                            'document',snapshot.document);
end;
$$;
revoke all on function public.sync_study(bigint,jsonb) from public, anon;
grant execute on function public.sync_study(bigint,jsonb) to authenticated;
commit;
