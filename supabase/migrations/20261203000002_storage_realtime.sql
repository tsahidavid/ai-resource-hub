-- Private bucket for Inbox screenshots. Objects live under "<user_id>/…" and
-- each user can only touch their own folder. Files are served via short-lived
-- signed URLs, never publicly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenshots', 'screenshots', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif','image/heic'])
on conflict (id) do nothing;

create policy "screenshots: read own" on storage.objects for select to authenticated
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "screenshots: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "screenshots: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Live updates between devices (the app reloads when another device writes).
alter publication supabase_realtime add table
  public.resources, public.categories, public.collections, public.workflows, public.content_sources;
