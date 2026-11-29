begin;
create extension if not exists pgcrypto with schema extensions;
create schema wedding_private;
revoke all on schema wedding_private from public,anon,authenticated;
create table wedding_private.admins(user_id uuid primary key references auth.users(id) on delete cascade);
create table wedding_private.secrets(id boolean primary key default true check(id), secret bytea not null);
insert into wedding_private.secrets(secret) values(extensions.gen_random_bytes(32));
create table wedding_private.invitations(
 id uuid primary key default gen_random_uuid(), guest_name text not null check(length(trim(guest_name)) between 1 and 160),
 allocated integer not null check(allocated between 1 and 100), status text not null default 'pending',
 attending integer not null default 0, opened_at timestamptz, responded_at timestamptz, revoked boolean not null default false,
 created_at timestamptz not null default now(), token_hash bytea unique not null,
 check((status='pending' and attending=0 and responded_at is null) or (status='accepted' and attending between 1 and allocated and responded_at is not null) or (status='declined' and attending=0 and responded_at is not null))
);
create table wedding_private.family_links(id uuid primary key default gen_random_uuid(), token_hash bytea unique not null, revoked boolean not null default false, created_at timestamptz default now());
create table wedding_private.audit(id bigint generated always as identity primary key, invitation_id uuid, actor uuid, action text not null, happened_at timestamptz default now(), before_data jsonb, after_data jsonb);
alter table wedding_private.admins enable row level security;
alter table wedding_private.secrets enable row level security;
alter table wedding_private.invitations enable row level security;
alter table wedding_private.family_links enable row level security;
alter table wedding_private.audit enable row level security;
revoke all on all tables in schema wedding_private from public,anon,authenticated;
create function wedding_private.token(p_id uuid,p_kind text) returns text language sql stable security definer set search_path='' as $$
 select encode(extensions.hmac(convert_to(p_kind||':'||p_id::text,'UTF8'),secret,'sha256'),'hex') from wedding_private.secrets where id
$$;
create function wedding_private.audit_invitation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into wedding_private.audit(invitation_id,actor,action,before_data,after_data)
 values(new.id,auth.uid(),tg_op,case when tg_op='UPDATE' then to_jsonb(old)-'token_hash' end,to_jsonb(new)-'token_hash');
 return new;
end $$;
create trigger invitation_audit after insert or update on wedding_private.invitations for each row execute function wedding_private.audit_invitation();
create function public.wedding_guest(p_token text,p_open boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare r wedding_private.invitations;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid invitation'; end if;
 if p_open then update wedding_private.invitations set opened_at=now() where token_hash=extensions.digest(p_token,'sha256') and not revoked and opened_at is null; end if;
 select * into r from wedding_private.invitations where token_hash=extensions.digest(p_token,'sha256') and not revoked;
 if not found then raise exception 'Invalid invitation'; end if;
 return jsonb_build_object('guest_name',r.guest_name,'allocated',r.allocated,'status',r.status,'attending',r.attending,'responded_at',r.responded_at,'closed',now() >= timestamptz '2027-01-14 00:00:00+05:30');
end $$;
create function public.wedding_rsvp(p_token text,p_status text,p_attending integer) returns jsonb language plpgsql security definer set search_path='' as $$
declare r wedding_private.invitations;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid invitation'; end if;
 if p_status is null or p_status not in ('accepted','declined') or p_attending is null then raise exception 'Invalid response'; end if;
 if now() >= timestamptz '2027-01-14 00:00:00+05:30' then raise exception 'RSVP is closed'; end if;
 update wedding_private.invitations set status=p_status, attending=p_attending, responded_at=now(), opened_at=coalesce(opened_at,now())
 where token_hash=extensions.digest(p_token,'sha256') and not revoked and status='pending'
 and ((p_status='accepted' and p_attending between 1 and allocated) or (p_status='declined' and p_attending=0)) returning * into r;
 if not found then raise exception 'Invitation unavailable, already answered, or invalid guest count'; end if;
 return public.wedding_guest(p_token,false);
end $$;
create function public.wedding_family(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or not exists(select 1 from wedding_private.family_links where token_hash=extensions.digest(p_token,'sha256') and not revoked) then raise exception 'Invalid dashboard link'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('guest_name',guest_name,'allocated',allocated,'attending',attending,'status',status,'opened_at',opened_at,'responded_at',responded_at) order by guest_name) from wedding_private.invitations where not revoked),'[]'::jsonb);
end $$;
create function public.wedding_admin(p_action text,p_data jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_token text; v_status text; v_count integer;
begin
 if auth.uid() is null or not exists(select 1 from wedding_private.admins where user_id=auth.uid()) then raise exception 'Unauthorized'; end if;
 if p_action='list' then
 return jsonb_build_object('invitations',coalesce((select jsonb_agg((to_jsonb(i)-'token_hash')||jsonb_build_object('token',case when not revoked then wedding_private.token(id,'invite') end) order by created_at desc) from wedding_private.invitations i),'[]'::jsonb),
 'family_links',coalesce((select jsonb_agg(jsonb_build_object('id',id,'token',case when not revoked then wedding_private.token(id,'family') end,'revoked',revoked,'created_at',created_at)) from wedding_private.family_links),'[]'::jsonb));
 elsif p_action='create' then
 v_id=gen_random_uuid(); v_token=wedding_private.token(v_id,'invite');
 insert into wedding_private.invitations(id,guest_name,allocated,token_hash) values(v_id,trim(p_data->>'guest_name'),(p_data->>'allocated')::integer,extensions.digest(v_token,'sha256'));
 return jsonb_build_object('id',v_id,'token',v_token);
 elsif p_action='edit' then
 update wedding_private.invitations set guest_name=trim(p_data->>'guest_name'),allocated=(p_data->>'allocated')::integer where id=(p_data->>'id')::uuid and not revoked;
 elsif p_action='response' then
 v_status=p_data->>'status'; v_count=(p_data->>'attending')::integer;
 update wedding_private.invitations set status=v_status,attending=v_count,responded_at=case when v_status='pending' then null else now() end where id=(p_data->>'id')::uuid and not revoked;
 elsif p_action='revoke' then
 update wedding_private.invitations set revoked=true where id=(p_data->>'id')::uuid and not revoked;
 elsif p_action='family_create' then
 v_id=gen_random_uuid();v_token=wedding_private.token(v_id,'family');
 insert into wedding_private.family_links(id,token_hash) values(v_id,extensions.digest(v_token,'sha256'));
 insert into wedding_private.audit(actor,action,after_data) values(auth.uid(),'family_create',jsonb_build_object('id',v_id));
 return jsonb_build_object('id',v_id,'token',v_token);
 elsif p_action='family_revoke' then
 update wedding_private.family_links set revoked=true where id=(p_data->>'id')::uuid and not revoked;
 if found then insert into wedding_private.audit(actor,action,after_data) values(auth.uid(),'family_revoke',jsonb_build_object('id',p_data->>'id')); end if;
 else raise exception 'Unknown action'; end if;
 if not found then raise exception 'Record unavailable'; end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on all functions in schema wedding_private from public,anon,authenticated;
revoke all on function public.wedding_guest(text,boolean),public.wedding_rsvp(text,text,integer),public.wedding_family(text),public.wedding_admin(text,jsonb) from public,anon,authenticated;
grant execute on function public.wedding_guest(text,boolean),public.wedding_rsvp(text,text,integer),public.wedding_family(text) to anon,authenticated;
grant execute on function public.wedding_admin(text,jsonb) to authenticated;
commit;