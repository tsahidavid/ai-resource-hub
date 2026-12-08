-- Open access without login, for a single-owner deployment.
--
-- The owner chose to drop the sign-in screen. From here on the browser talks to
-- Supabase as the anon role, and anyone who has the app URL (and so the public
-- anon key) can read and change the owner's library. Rows of any other account
-- stay closed to anon, and signed-in sessions keep their existing policies.
--
-- "The owner" is the earliest-created account in auth.users. There is no
-- hard-coded id: public.owner_id() looks it up, and the app asks for it through
-- the same function when there is no session.

create or replace function public.owner_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from auth.users order by created_at asc, id asc limit 1 $$;

revoke all on function public.owner_id() from public;
grant execute on function public.owner_id() to anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'categories','resources','resource_categories','collections','collection_items',
    'workflows','workflow_steps','workflow_step_resources','content_sources','source_resources',
    'activity','api_tokens'
  ] loop
    execute format($p$create policy "owner rows, no login: select" on public.%I for select to anon using (user_id = (select public.owner_id()))$p$, t);
    execute format($p$create policy "owner rows, no login: insert" on public.%I for insert to anon with check (user_id = (select public.owner_id()))$p$, t);
    execute format($p$create policy "owner rows, no login: update" on public.%I for update to anon using (user_id = (select public.owner_id())) with check (user_id = (select public.owner_id()))$p$, t);
    execute format($p$create policy "owner rows, no login: delete" on public.%I for delete to anon using (user_id = (select public.owner_id()))$p$, t);
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    -- auth.uid() is null for anon, so new rows fall back to the owner.
    execute format('alter table public.%I alter column user_id set default coalesce(auth.uid(), public.owner_id())', t);
  end loop;
end $$;

-- Screenshots live under "<user_id>/…": anon gets the owner's folder only.
create policy "screenshots: owner folder, no login: read" on storage.objects for select to anon
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select public.owner_id())::text);
create policy "screenshots: owner folder, no login: upload" on storage.objects for insert to anon
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select public.owner_id())::text);
create policy "screenshots: owner folder, no login: delete" on storage.objects for delete to anon
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select public.owner_id())::text);
