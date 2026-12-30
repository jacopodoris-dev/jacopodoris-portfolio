-- JD Creative Studio v0.3.1. Run ONLY in the portfolio Supabase project.
-- Existing tables and buckets are untouched. First create/invite the owner
-- in Authentication > Users, then run this script in SQL Editor.
begin;
create table if not exists public.jd_creative_admin (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.jd_creative_admin enable row level security;
revoke all on public.jd_creative_admin from anon, authenticated;
insert into public.jd_creative_admin(user_id)
select id from auth.users where lower(email)='jacopodoris@gmail.com' on conflict do nothing;
create or replace function public.jd_creative_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.jd_creative_admin where user_id=auth.uid())
$$;
revoke all on function public.jd_creative_is_admin() from public;
grant execute on function public.jd_creative_is_admin() to anon,authenticated;
create table if not exists public.jd_creative_draft(id integer primary key check(id=1),content jsonb not null,updated_at timestamptz not null default now());
create table if not exists public.jd_creative_public(id integer primary key check(id=1),content jsonb not null,updated_at timestamptz not null default now());
create table if not exists public.jd_creative_history(id bigint generated always as identity primary key,content jsonb not null,created_at timestamptz default now());
alter table public.jd_creative_draft enable row level security;
alter table public.jd_creative_public enable row level security;
alter table public.jd_creative_history enable row level security;
revoke all on public.jd_creative_draft,public.jd_creative_public,public.jd_creative_history from anon,authenticated;
grant select,insert,update on public.jd_creative_draft to authenticated;
grant select on public.jd_creative_public to anon,authenticated;
grant insert,update on public.jd_creative_public to authenticated;
grant select,insert on public.jd_creative_history to authenticated;
grant usage on sequence public.jd_creative_history_id_seq to authenticated;
drop policy if exists jd_creative_draft_admin on public.jd_creative_draft;
create policy jd_creative_draft_admin on public.jd_creative_draft for all to authenticated using(public.jd_creative_is_admin()) with check(public.jd_creative_is_admin());
drop policy if exists jd_creative_public_read on public.jd_creative_public;
create policy jd_creative_public_read on public.jd_creative_public for select to anon,authenticated using(true);
drop policy if exists jd_creative_public_insert on public.jd_creative_public;
create policy jd_creative_public_insert on public.jd_creative_public for insert to authenticated with check(public.jd_creative_is_admin());
drop policy if exists jd_creative_public_update on public.jd_creative_public;
create policy jd_creative_public_update on public.jd_creative_public for update to authenticated using(public.jd_creative_is_admin()) with check(public.jd_creative_is_admin());
drop policy if exists jd_creative_history_admin on public.jd_creative_history;
create policy jd_creative_history_admin on public.jd_creative_history for all to authenticated using(public.jd_creative_is_admin()) with check(public.jd_creative_is_admin());
create or replace function public.jd_creative_publish(new_content jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.jd_creative_is_admin() then raise exception 'Not authorized'; end if;
 if jsonb_typeof(new_content->'projects') is distinct from 'array' then raise exception 'Invalid portfolio'; end if;
 insert into public.jd_creative_history(content) values(new_content);
 insert into public.jd_creative_public(id,content,updated_at) values(1,new_content,now()) on conflict(id) do update set content=excluded.content,updated_at=excluded.updated_at;
end $$;
revoke all on function public.jd_creative_publish(jsonb) from public;
grant execute on function public.jd_creative_publish(jsonb) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('jd-creative-drafts','jd-creative-drafts',false,41943040,array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm']),
 ('jd-creative-published','jd-creative-published',true,41943040,array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm'])
on conflict(id) do nothing;
-- Upgrade existing Creative Studio buckets without altering their privacy or other limits.
update storage.buckets set allowed_mime_types=array_append(allowed_mime_types,'image/avif')
where id in ('jd-creative-drafts','jd-creative-published') and allowed_mime_types is not null and not ('image/avif'=any(allowed_mime_types));
drop policy if exists jd_creative_storage_admin on storage.objects;
create policy jd_creative_storage_admin on storage.objects for all to authenticated using(bucket_id in ('jd-creative-drafts','jd-creative-published') and public.jd_creative_is_admin()) with check(bucket_id in ('jd-creative-drafts','jd-creative-published') and public.jd_creative_is_admin());
-- Restrictive guard: old permissive storage policies cannot expose these new buckets.
drop policy if exists jd_creative_storage_guard on storage.objects;
create policy jd_creative_storage_guard on storage.objects as restrictive for all to anon,authenticated
using(case when bucket_id in ('jd-creative-drafts','jd-creative-published') then public.jd_creative_is_admin() else true end)
with check(case when bucket_id in ('jd-creative-drafts','jd-creative-published') then public.jd_creative_is_admin() else true end);
commit;
-- Verify exactly one intended user is returned (no password or tokens).
select u.email from public.jd_creative_admin a join auth.users u on u.id=a.user_id;
