\set ON_ERROR_STOP on
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111','a@x');
insert into auth.users (id, email) values ('22222222-2222-2222-2222-222222222222','b@x');
-- user A writes
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into categories (id, slug, name) values ('aaaaaaaa-0000-0000-0000-000000000001','design','Design');
insert into resources (id, name, url, url_normalized, compat, links) values ('aaaaaaaa-0000-0000-0000-0000000000a1','Beui','https://beui.dev','beui.dev','{react}','[{"label":"docs","url":"https://beui.dev/docs"}]');
insert into resource_categories (resource_id, category_id) values ('aaaaaaaa-0000-0000-0000-0000000000a1','aaaaaaaa-0000-0000-0000-000000000001');
insert into api_tokens (name, token_hash, token_prefix) values ('t', encode(sha256(convert_to('aih_testtoken_0123456789abcdef','UTF8')),'hex'), 'aih_test');
select count(*) as a_sees_resources from resources;
-- duplicate url guard
do $$ begin
  insert into resources (name, url, url_normalized) values ('dup','https://beui.dev/','beui.dev');
  raise exception 'duplicate was accepted';
exception when unique_violation then raise notice 'ok: duplicate rejected'; end $$;
-- bad enum rejected
do $$ begin
  insert into resources (name, url, url_normalized, pricing) values ('x','https://x.dev','x.dev','cheap');
  raise exception 'bad enum accepted';
exception when check_violation then raise notice 'ok: bad pricing rejected'; end $$;
-- javascript: url rejected
do $$ begin
  insert into resources (name, url, url_normalized) values ('x','javascript:alert(1)','x');
  raise exception 'js url accepted';
exception when check_violation then raise notice 'ok: javascript url rejected'; end $$;

-- user B cannot see or touch A's rows
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) as b_sees_resources from resources;
update resources set name = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-0000000000a1';
delete from resources where id = 'aaaaaaaa-0000-0000-0000-0000000000a1';
do $$ begin
  insert into resources (user_id, name, url, url_normalized) values ('11111111-1111-1111-1111-111111111111','spoof','https://s.dev','s.dev');
  raise exception 'spoofed insert accepted';
exception when insufficient_privilege then raise notice 'ok: spoofed user_id rejected by RLS'; end $$;
-- B links own category to A's resource → trigger rejects
insert into categories (id, slug, name) values ('bbbbbbbb-0000-0000-0000-000000000001','mine','Mine');
do $$ begin
  insert into resource_categories (resource_id, category_id) values ('aaaaaaaa-0000-0000-0000-0000000000a1','bbbbbbbb-0000-0000-0000-000000000001');
  raise exception 'cross-user link accepted';
exception when insufficient_privilege then raise notice 'ok: cross-user link rejected'; end $$;
select count(*) as b_sees_tokens from api_tokens;

-- anon (no login): the owner (earliest account, A) only
reset request.jwt.claim.sub; set role anon;
do $$ begin
  if (select count(*) from resources) <> 1 then raise exception 'anon should see only the owner''s resource'; end if;
  if (select count(*) from categories) <> 1 then raise exception 'anon should not see B''s category'; end if;
  raise notice 'ok: anon sees the owner''s rows only';
end $$;
insert into collections (id, name) values ('aaaaaaaa-0000-0000-0000-0000000000c1','anon list');
do $$ begin
  if (select user_id from collections where id = 'aaaaaaaa-0000-0000-0000-0000000000c1') <> '11111111-1111-1111-1111-111111111111' then
    raise exception 'anon insert did not default to the owner';
  end if;
  raise notice 'ok: anon insert belongs to the owner';
end $$;
do $$ begin
  insert into resources (user_id, name, url, url_normalized) values ('22222222-2222-2222-2222-222222222222','spoof','https://s2.dev','s2.dev');
  raise exception 'anon wrote into another account';
exception when insufficient_privilege then raise notice 'ok: anon cannot write another account''s rows'; end $$;
update categories set name = 'hacked' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
reset role;
do $$ begin
  if (select name from categories where id = 'bbbbbbbb-0000-0000-0000-000000000001') <> 'Mine' then raise exception 'anon changed B''s row'; end if;
  raise notice 'ok: anon cannot change another account''s rows';
end $$;
set role anon;
select capture_with_token('aih_testtoken_0123456789abcdef', 'https://www.instagram.com/reel/abc/', 'caption with https://beui.dev', '', 'instagram_reel') is not null as captured;
do $$ begin
  perform capture_with_token('aih_wrongtoken_0123456789abcdef', 'https://x.dev', '', '', 'other');
  raise exception 'bad token accepted';
exception when sqlstate '28000' then raise notice 'ok: bad token rejected'; end $$;
do $$ begin
  perform capture_with_token('aih_testtoken_0123456789abcdef', 'javascript:alert(1)', '', '', 'other');
  raise exception 'bad url accepted';
exception when sqlstate '22023' then raise notice 'ok: bad capture url rejected'; end $$;
select capture_with_token('aih_testtoken_0123456789abcdef', null, 'just a note', '', 'weird') is not null as captured_text;

-- back to A: sees the captured items, resource intact, cascade works
reset role; set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select kind, captured_via, title from content_sources order by created_at;
select name from resources;
select last_used_at is not null as token_used from api_tokens;
delete from resources where id = 'aaaaaaaa-0000-0000-0000-0000000000a1';
select count(*) as links_after_cascade from resource_categories;
-- storage: own folder only
insert into storage.objects (bucket_id, name) values ('screenshots','11111111-1111-1111-1111-111111111111/a.png');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('screenshots','22222222-2222-2222-2222-222222222222/b.png');
  raise exception 'foreign folder upload accepted';
exception when insufficient_privilege then raise notice 'ok: foreign storage folder rejected'; end $$;
