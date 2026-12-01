-- Client on a campaign (docs/client-campaigns.md; plan approved 1 December 2026).
-- A campaign belongs to the workspace itself (client_relationship_id null, as every campaign so far) or to one of its
-- clients. A lead belongs to the business it came to and stays there: the same phone can be the workspace's own lead
-- and a client's lead as two separate leads, each with its own conversation and its own opt-out. A 10DLC registration
-- is assigned to the business it was registered for, which is what decides whose numbers a campaign may text from.
-- Additive: new nullable columns, one unique index replaced one for one, four functions replaced with the same
-- signatures. Existing rows are untouched (null = the workspace's own), and nothing is sent.
-- campaign_leads.relationship_id (since 20261121220000) keeps its meaning: the client a sold lead became.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

alter table public.campaigns add column client_relationship_id uuid references public.relationships(id);
alter table public.campaigns add column stage_set text not null default 'sales' check(stage_set in('sales','home','clinic'));
create index campaigns_client on public.campaigns(client_relationship_id) where client_relationship_id is not null;

alter table public.campaign_leads add column client_relationship_id uuid references public.relationships(id);
create index campaign_leads_client on public.campaign_leads(client_relationship_id) where client_relationship_id is not null;
-- One lead per phone per business. Phone stays second, so a lookup by workspace and phone uses this index as before.
create unique index campaign_leads_owner_phone on public.campaign_leads(workspace_id,phone_e164,(coalesce(client_relationship_id,'00000000-0000-0000-0000-000000000000'::uuid)));
alter table public.campaign_leads drop constraint campaign_leads_workspace_id_phone_e164_key;

-- The business a registration was made for (null = the workspace itself), and SignalHouse's brand id for it.
alter table public.signalhouse_registrations add column client_relationship_id uuid references public.relationships(id);
alter table public.signalhouse_registrations add column brand_external_id text check(brand_external_id is null or length(brand_external_id)<=100);

-- A campaign's client is a client of the same workspace, and cannot change once the campaign has leads.
create or replace function public.campaign_owner_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.client_relationship_id is not null and (tg_op='INSERT' or new.client_relationship_id is distinct from old.client_relationship_id)
  and not exists(select 1 from public.relationships r where r.id=new.client_relationship_id and r.workspace_id=new.workspace_id) then
  raise exception 'Client not found.';
 end if;
 if tg_op='UPDATE' and new.client_relationship_id is distinct from old.client_relationship_id
  and exists(select 1 from public.campaign_leads l where l.latest_campaign_id=old.id or l.first_campaign_id=old.id) then
  raise exception 'This campaign already has leads, so who it is for cannot change.';
 end if;
 return new;
end $$;
revoke all on function public.campaign_owner_guard() from public,anon,authenticated;
create trigger campaign_owner_guard before insert or update of client_relationship_id on public.campaigns
for each row execute function public.campaign_owner_guard();

-- A lead takes its campaign's business when it is made, keeps it, and only moves between that business's campaigns.
create or replace function public.campaign_lead_owner() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_owner uuid;
begin
 select c.client_relationship_id into v_owner from public.campaigns c where c.id=new.latest_campaign_id;
 if tg_op='INSERT' then
  new.client_relationship_id:=v_owner;
  return new;
 end if;
 if new.client_relationship_id is distinct from old.client_relationship_id then raise exception 'A lead stays with the business it came to.'; end if;
 if new.latest_campaign_id is distinct from old.latest_campaign_id and v_owner is distinct from old.client_relationship_id then
  raise exception 'A lead cannot move to another business''s campaign.';
 end if;
 return new;
end $$;
revoke all on function public.campaign_lead_owner() from public,anon,authenticated;
create trigger campaign_lead_owner before insert or update of client_relationship_id,latest_campaign_id on public.campaign_leads
for each row execute function public.campaign_lead_owner();

-- Owner/admin commands: a campaign is created for the workspace or a client and may carry its stage names; its owner
-- changes only before it has leads; a source moves only between one business's campaigns; no payment on a client's.
create or replace function public.campaign_admin(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 v_workspace uuid; v_actor uuid; v_name text; v_origins text[]; v_key text; v_row public.campaigns; s public.campaign_sources;
 v_lead public.campaign_leads; b public.campaign_bookings; v_slug text; v_stage text; v jsonb; v_id uuid;
 v_client uuid; v_set text;
begin
 if jsonb_typeof(p_input) is distinct from 'object' then raise exception 'Invalid input.'; end if;
 v_workspace:=(p_input->>'workspace_id')::uuid; v_actor:=(p_input->>'actor_id')::uuid;
 if not public.campaign_can_manage(v_workspace,v_actor) then raise exception 'Owner or admin required.'; end if;

 if p_action='create' then
  v_name:=btrim(p_input->>'name');
  if v_name is null or length(v_name) not between 1 and 120 then raise exception 'Name must be 1 to 120 characters.'; end if;
  v_origins:=public.campaign_origins(p_input->'allowed_origins');
  v_key:=public.campaign_new_key();
  -- Who the campaign is for: a client of this workspace, or (null) the workspace itself.
  begin v_client:=nullif(p_input->>'client_relationship_id','')::uuid; exception when invalid_text_representation then raise exception 'Client not found.'; end;
  if v_client is not null and not exists(select 1 from public.relationships r where r.id=v_client and r.workspace_id=v_workspace and r.status<>'archived') then raise exception 'Client not found.'; end if;
  v_set:=coalesce(nullif(p_input->>'stage_set',''),'sales');
  if v_set not in('sales','home','clinic') then raise exception 'Unknown stage names.'; end if;
  insert into public.campaigns(workspace_id,name,status,intake_key,allowed_origins,created_by,client_relationship_id,stage_set)
  values(v_workspace,v_name,'draft',v_key,v_origins,v_actor,v_client,v_set) returning * into v_row;
  if coalesce((p_input->>'with_source')::boolean,true) then
   insert into public.campaign_sources(workspace_id,campaign_id,name,tag,allowed_origins,intake_key,created_by)
   values(v_workspace,v_row.id,v_name,left(v_name,40),v_origins,v_key,v_actor);
  end if;
  return jsonb_build_object('id',v_row.id,'intake_key',v_row.intake_key,'status',v_row.status,'allowed_origins',to_jsonb(v_row.allowed_origins),'client_relationship_id',v_row.client_relationship_id,'stage_set',v_row.stage_set);
 end if;

 if p_action='update_campaign' then
  select * into v_row from public.campaigns where id=(p_input->>'campaign_id')::uuid and workspace_id=v_workspace for update;
  if not found then raise exception 'Campaign not found.'; end if;
  v_name:=coalesce(btrim(p_input->>'name'),v_row.name);
  if length(v_name) not between 1 and 120 then raise exception 'Name must be 1 to 120 characters.'; end if;
  if coalesce(p_input->>'status',v_row.status) not in('draft','live','paused','archived') then raise exception 'Unknown status.'; end if;
  v_set:=coalesce(nullif(p_input->>'stage_set',''),v_row.stage_set);
  if v_set not in('sales','home','clinic') then raise exception 'Unknown stage names.'; end if;
  v_client:=v_row.client_relationship_id;
  if p_input ? 'client_relationship_id' then
   begin v_client:=nullif(p_input->>'client_relationship_id','')::uuid; exception when invalid_text_representation then raise exception 'Client not found.'; end;
  end if;
  if v_client is distinct from v_row.client_relationship_id then
   -- Consent, conversations and opt-outs belong to the business that texted, so the owner changes only before any lead.
   if exists(select 1 from public.campaign_leads l where l.latest_campaign_id=v_row.id or l.first_campaign_id=v_row.id) then raise exception 'This campaign already has leads, so who it is for cannot change.'; end if;
   if v_client is not null and not exists(select 1 from public.relationships r where r.id=v_client and r.workspace_id=v_workspace and r.status<>'archived') then raise exception 'Client not found.'; end if;
   if v_client is not null and exists(select 1 from public.campaign_sources x where x.campaign_id=v_row.id and x.pay_amount_cents is not null) then raise exception 'Remove payment from its sources first: a client''s campaign cannot take payment yet.'; end if;
   -- Numbers belong to a business too: the new owner picks its own.
   update public.campaign_sources set sms_number_id=null,updated_at=now() where campaign_id=v_row.id and sms_number_id is not null;
  end if;
  update public.campaigns set name=v_name,status=coalesce(p_input->>'status',v_row.status),stage_set=v_set,client_relationship_id=v_client,
   sms_number_id=case when v_client is distinct from v_row.client_relationship_id then null else sms_number_id end,updated_at=now() where id=v_row.id;
  return jsonb_build_object('id',v_row.id,'client_relationship_id',v_client,'stage_set',v_set);
 end if;

 if p_action='create_source' then
  select * into v_row from public.campaigns where id=(p_input->>'campaign_id')::uuid and workspace_id=v_workspace and status<>'archived';
  if not found then raise exception 'Campaign not found.'; end if;
  insert into public.campaign_sources(workspace_id,campaign_id,name,tag,tag_tone,intake_key,created_by)
  values(v_workspace,v_row.id,'New source','New source',coalesce(nullif(p_input->>'tag_tone',''),'sky'),public.campaign_new_key(),v_actor) returning * into s;
  return jsonb_build_object('id',s.id,'intake_key',s.intake_key);
 end if;

 if p_action in('update_source','move_source') then
  select * into s from public.campaign_sources where id=(p_input->>'source_id')::uuid and workspace_id=v_workspace for update;
  if not found then raise exception 'Source not found.'; end if;
  if p_action='move_source' then
   if not exists(select 1 from public.campaigns where id=(p_input->>'campaign_id')::uuid and workspace_id=v_workspace and status<>'archived') then raise exception 'Campaign not found.'; end if;
   if (select c.client_relationship_id from public.campaigns c where c.id=s.campaign_id) is distinct from (select c.client_relationship_id from public.campaigns c where c.id=(p_input->>'campaign_id')::uuid) then raise exception 'That campaign belongs to another business.'; end if;
   update public.campaign_sources set campaign_id=(p_input->>'campaign_id')::uuid,updated_at=now() where id=s.id;
   update public.campaign_leads set latest_campaign_id=(p_input->>'campaign_id')::uuid,updated_at=now() where latest_source_id=s.id;
   return jsonb_build_object('id',s.id);
  end if;
  v:=coalesce(p_input->'fields','{}'::jsonb);
  if jsonb_typeof(v)<>'object' then raise exception 'Invalid fields.'; end if;
  v_slug:=case when v ? 'booking_slug' then nullif(lower(btrim(v->>'booking_slug')),'') else s.booking_slug end;
  if v_slug is not null and v_slug !~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$' then raise exception 'The booking address may use a-z, 0-9 and dashes, 3 to 60 characters.'; end if;
  if v_slug is not null and exists(select 1 from public.campaign_sources where booking_slug=v_slug and id<>s.id) then raise exception 'Another source already uses that booking address.'; end if;
  -- Booking payments are taken on the workspace's own Stripe account, so not for a client's customers.
  if v ? 'pay_amount_cents' and v->>'pay_amount_cents' is not null and exists(select 1 from public.campaigns c where c.id=s.campaign_id and c.client_relationship_id is not null) then raise exception 'A client''s campaign cannot take payment yet.'; end if;
  begin
   update public.campaign_sources set
    name=case when v ? 'name' then btrim(v->>'name') else name end,
    tag=case when v ? 'tag' then btrim(v->>'tag') else tag end,
    tag_tone=case when v ? 'tag_tone' then v->>'tag_tone' else tag_tone end,
    page_url=case when v ? 'page_url' then nullif(btrim(v->>'page_url'),'') else page_url end,
    allowed_origins=case when v ? 'allowed_origins' then public.campaign_origins(v->'allowed_origins') else allowed_origins end,
    status=case when v ? 'status' then v->>'status' else status end,
    books=case when v ? 'books' then (v->>'books')::boolean else books end,
    booking_slug=v_slug,
    meeting_title=case when v ? 'meeting_title' then btrim(v->>'meeting_title') else meeting_title end,
    meeting_minutes=case when v ? 'meeting_minutes' then (v->>'meeting_minutes')::integer else meeting_minutes end,
    meeting_place=case when v ? 'meeting_place' then v->>'meeting_place' else meeting_place end,
    meeting_link=case when v ? 'meeting_link' then nullif(btrim(v->>'meeting_link'),'') else meeting_link end,
    time_zone=case when v ? 'time_zone' then v->>'time_zone' else time_zone end,
    booking_days=case when v ? 'booking_days' then array(select (x)::integer from jsonb_array_elements_text(v->'booking_days') x order by 1) else booking_days end,
    day_start_minute=case when v ? 'day_start_minute' then (v->>'day_start_minute')::integer else day_start_minute end,
    day_end_minute=case when v ? 'day_end_minute' then (v->>'day_end_minute')::integer else day_end_minute end,
    notice_hours=case when v ? 'notice_hours' then (v->>'notice_hours')::integer else notice_hours end,
    horizon_days=case when v ? 'horizon_days' then (v->>'horizon_days')::integer else horizon_days end,
    pay_amount_cents=case when v ? 'pay_amount_cents' then (v->>'pay_amount_cents')::integer else pay_amount_cents end,
    hold_minutes=case when v ? 'hold_minutes' then (v->>'hold_minutes')::integer else hold_minutes end,
    refund_rule=case when v ? 'refund_rule' then nullif(btrim(v->>'refund_rule'),'') else refund_rule end,
    updated_at=now()
   where id=s.id returning * into s;
  exception when check_violation or invalid_text_representation or not_null_violation then
   raise exception 'One of the settings is not valid.';
  end;
  return jsonb_build_object('id',s.id,'status',s.status,'books',s.books,'booking_slug',s.booking_slug,'allowed_origins',to_jsonb(s.allowed_origins));
 end if;

 if p_action='set_stage' then
  v_stage:=p_input->>'stage';
  if v_stage not in('not_booked','paid_not_booked','booked','showed','no_show','sold','lost') then raise exception 'Unknown stage.'; end if;
  select * into v_lead from public.campaign_leads where id=(p_input->>'lead_id')::uuid and workspace_id=v_workspace for update;
  if not found then raise exception 'Lead not found.'; end if;
  if v_stage='paid_not_booked' and not exists(select 1 from public.campaign_bookings where lead_id=v_lead.id and paid_at is not null) then raise exception 'Only a Stripe payment moves a lead to Paid, not booked.'; end if;
  if v_stage='booked' and not exists(select 1 from public.campaign_bookings where lead_id=v_lead.id and status='booked') then raise exception 'Book a time for them to move them to Booked.'; end if;
  -- Moving out of Booked by hand cancels the open booking so its time is offered again.
  if v_lead.stage='booked' and v_stage in('not_booked','paid_not_booked','lost') then
   update public.campaign_bookings set status='cancelled',updated_at=now(),actor_id=v_actor where lead_id=v_lead.id and status='booked';
  end if;
  perform public.campaign_lead_note(v_lead.id,'stage_set',jsonb_build_object('by',v_actor),v_stage);
  return jsonb_build_object('id',v_lead.id,'stage',v_stage);
 end if;

 if p_action='booking_status' then
  select * into b from public.campaign_bookings where id=(p_input->>'booking_id')::uuid and workspace_id=v_workspace for update;
  if not found then raise exception 'Booking not found.'; end if;
  v_stage:=p_input->>'status';
  if v_stage not in('cancelled','showed','no_show') or b.status not in('booked','showed','no_show') then raise exception 'That change is not possible for this booking.'; end if;
  update public.campaign_bookings set status=v_stage,actor_id=v_actor,updated_at=now() where id=b.id;
  perform public.campaign_lead_note(b.lead_id,case v_stage when 'cancelled' then 'booking_cancelled' when 'showed' then 'showed' else 'no_show' end,
   jsonb_build_object('booking_id',b.id,'starts_at',b.starts_at,'by',v_actor),
   case v_stage when 'showed' then 'showed' when 'no_show' then 'no_show' else case when b.paid_at is not null then 'paid_not_booked' else 'not_booked' end end);
  return jsonb_build_object('id',b.id,'status',v_stage);
 end if;

 raise exception 'Unknown action.';
end $$;
revoke all on function public.campaign_admin(text,jsonb) from public,anon,authenticated;
grant execute on function public.campaign_admin(text,jsonb) to service_role;

-- Intake: the lead belongs to the campaign's business, so a repeat form updates that business's lead only.
create or replace function public.campaign_intake(p_key text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 s public.campaign_sources; v_campaign public.campaigns; v_lead_id uuid; v_reference text; v_existing public.campaign_lead_submissions;
 v_submission uuid; v_phone text; v_now timestamptz:=now(); v_created boolean; v_test boolean;
 v_answers jsonb; v_contact jsonb; v_attr jsonb;
begin
 if jsonb_typeof(p_input) is distinct from 'object' then return jsonb_build_object('failure','invalid'); end if;
 select x.* into s from public.campaign_sources x join public.workspaces w on w.id=x.workspace_id and w.status='active'
  where x.intake_key=p_key and x.status<>'off' for share of x;
 if not found then return jsonb_build_object('failure','campaign'); end if;
 select * into v_campaign from public.campaigns where id=s.campaign_id and status<>'archived' for share;
 if not found then return jsonb_build_object('failure','campaign'); end if;
 v_test:=s.status='testing';

 begin v_submission:=(p_input->>'submission_id')::uuid; exception when others then return jsonb_build_object('failure','invalid'); end;
 v_phone:=p_input->>'phone_e164';
 v_answers:=coalesce(p_input->'answers','[]'::jsonb); v_attr:=coalesce(p_input->'attribution','{}'::jsonb);
 v_contact:=jsonb_strip_nulls(jsonb_build_object('first_name',p_input->>'first_name','last_name',p_input->>'last_name','company',p_input->>'company','phone',v_phone,'email',p_input->>'email'));
 if v_submission is null or v_phone is null or v_phone !~ '^\+1[2-9][0-9]{9}$' or nullif(p_input->>'first_name','') is null
  or jsonb_typeof(v_answers)<>'array' or jsonb_array_length(v_answers) not between 1 and 20 or jsonb_typeof(v_attr)<>'object'
  or coalesce(p_input->>'ip_hmac','') !~ '^[a-f0-9]{64}$' or coalesce(p_input->>'consent_sha256','') !~ '^[a-f0-9]{64}$' then
  return jsonb_build_object('failure','invalid');
 end if;

 select * into v_existing from public.campaign_lead_submissions where campaign_id=s.campaign_id and submission_id=v_submission;
 if found then
  return jsonb_build_object('accepted',true,'duplicate',true,'reference',(select l.reference from public.campaign_leads l where l.id=v_existing.lead_id));
 end if;

 if (select count(*) from public.campaign_lead_submissions x where x.campaign_id=s.campaign_id and x.ip_hmac=p_input->>'ip_hmac' and x.received_at>v_now-interval '10 minutes')>=8
  or (select count(*) from public.campaign_lead_submissions x join public.campaign_leads l on l.id=x.lead_id
      where l.workspace_id=s.workspace_id and l.phone_e164=v_phone and l.client_relationship_id is not distinct from v_campaign.client_relationship_id and x.received_at>v_now-interval '10 minutes')>=3 then
  return jsonb_build_object('failure','rate_limited');
 end if;

 begin
 insert into public.campaign_leads as l(workspace_id,client_relationship_id,first_campaign_id,latest_campaign_id,first_source_id,latest_source_id,is_test,reference,first_name,last_name,company,phone_e164,email,
   answers,first_attribution,sms_consent,sms_consent_at,sms_consent_submission_id,first_submitted_at,last_submitted_at)
 values(s.workspace_id,v_campaign.client_relationship_id,s.campaign_id,s.campaign_id,s.id,s.id,v_test,encode(extensions.gen_random_bytes(32),'hex'),p_input->>'first_name',nullif(p_input->>'last_name',''),nullif(p_input->>'company',''),
   v_phone,nullif(p_input->>'email',''),v_answers,v_attr,'opted_in',v_now,v_submission,v_now,v_now)
 on conflict(workspace_id,phone_e164,(coalesce(client_relationship_id,'00000000-0000-0000-0000-000000000000'::uuid))) do update set
   latest_campaign_id=excluded.latest_campaign_id,
   latest_source_id=excluded.latest_source_id,
   is_test=l.is_test and excluded.is_test,
   first_name=excluded.first_name,
   last_name=coalesce(excluded.last_name,l.last_name),
   company=coalesce(excluded.company,l.company),
   email=coalesce(excluded.email,l.email),
   answers=excluded.answers,
   sms_consent='opted_in', sms_consent_at=excluded.sms_consent_at, sms_consent_submission_id=excluded.sms_consent_submission_id,
   submission_count=l.submission_count+1,
   last_submitted_at=excluded.last_submitted_at,
   updated_at=excluded.last_submitted_at
 returning l.id,l.reference,(xmax=0) into v_lead_id,v_reference,v_created;

 insert into public.campaign_lead_submissions(workspace_id,campaign_id,source_id,lead_id,submission_id,offer,answers,contact,consent_text,consent_sha256,attribution,ip_hmac,user_agent,received_at)
 values(s.workspace_id,s.campaign_id,s.id,v_lead_id,v_submission,p_input->>'offer',v_answers,v_contact,p_input->>'consent_text',p_input->>'consent_sha256',v_attr,p_input->>'ip_hmac',left(nullif(p_input->>'user_agent',''),300),v_now);

 insert into public.campaign_lead_events(workspace_id,lead_id,kind,detail,created_at)
 values(s.workspace_id,v_lead_id,'submitted',jsonb_build_object('campaign_id',s.campaign_id,'source_id',s.id,'submission_id',v_submission,'new_lead',v_created,'test',v_test),v_now);
 exception when unique_violation then
  select l.reference into v_reference from public.campaign_lead_submissions x join public.campaign_leads l on l.id=x.lead_id
   where x.campaign_id=s.campaign_id and x.submission_id=v_submission;
  if v_reference is null then raise; end if;
  return jsonb_build_object('accepted',true,'duplicate',true,'reference',v_reference);
 end;

 return jsonb_build_object('accepted',true,'duplicate',false,'created',v_created,'reference',v_reference);
end $$;
revoke all on function public.campaign_intake(text,jsonb) from public,anon,authenticated;
grant execute on function public.campaign_intake(text,jsonb) to service_role;

-- A lead reference opens only a booking page of the business the lead belongs to.
create or replace function public.campaign_booking_lead(p_source public.campaign_sources,p_submission text,p_reference text)
returns public.campaign_leads language plpgsql stable security definer set search_path='' as $$
declare l public.campaign_leads; v_sub uuid;
begin
 if p_submission ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
  v_sub:=p_submission::uuid;
  select x.* into l from public.campaign_leads x join public.campaign_lead_submissions sub on sub.lead_id=x.id
   where sub.campaign_id=p_source.campaign_id and sub.submission_id=v_sub and x.workspace_id=p_source.workspace_id;
  if found then return l; end if;
 end if;
 if p_reference ~ '^[a-f0-9]{64}$' then
  select x.* into l from public.campaign_leads x where x.reference=p_reference and x.workspace_id=p_source.workspace_id
   and x.client_relationship_id is not distinct from (select c.client_relationship_id from public.campaigns c where c.id=p_source.campaign_id);
  if found then return l; end if;
 end if;
 return null;
end $$;
revoke all on function public.campaign_booking_lead(public.campaign_sources,text,text) from public,anon,authenticated;
grant execute on function public.campaign_booking_lead(public.campaign_sources,text,text) to service_role;

-- The booking page also says who the appointment is with: the client's name on a client's campaign.
create or replace function public.campaign_booking_page(p_slug text,p_submission text,p_reference text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s public.campaign_sources; l public.campaign_leads; v_ws text; v_client text; v_owned boolean:=false; v_open public.campaign_bookings; v_credit boolean:=false;
begin
 select x.* into s from public.campaign_sources x join public.campaigns c on c.id=x.campaign_id and c.status<>'archived'
  join public.workspaces w on w.id=x.workspace_id and w.status='active'
  where x.booking_slug=p_slug and x.books and x.status<>'off';
 if not found then return null; end if;
 select name into v_ws from public.workspaces where id=s.workspace_id;
 select true,coalesce(nullif(btrim(r.business_name),''),r.primary_person_name) into v_owned,v_client
  from public.campaigns c join public.relationships r on r.id=c.client_relationship_id where c.id=s.campaign_id;
 l:=public.campaign_booking_lead(s,p_submission,p_reference);
 if l.id is not null then
  select * into v_open from public.campaign_bookings where lead_id=l.id and source_id=s.id
   and (status='booked' or (status='held' and held_until>now())) and starts_at>now()-interval '2 hours' order by created_at desc limit 1;
  v_credit:=l.stage='paid_not_booked';
 end if;
 return jsonb_build_object(
  'workspace_name',v_ws,'sender_name',coalesce(v_client,v_ws),'client_owned',coalesce(v_owned,false),'source_id',s.id,'meeting_title',s.meeting_title,'meeting_minutes',s.meeting_minutes,'meeting_place',s.meeting_place,
  'time_zone',s.time_zone,'booking_days',to_jsonb(s.booking_days),'day_start_minute',s.day_start_minute,'day_end_minute',s.day_end_minute,
  'notice_hours',s.notice_hours,'horizon_days',s.horizon_days,'pay_amount_cents',s.pay_amount_cents,'hold_minutes',s.hold_minutes,'refund_rule',s.refund_rule,
  'lead',case when l.id is null then null else jsonb_build_object('first_name',l.first_name,'paid_credit',v_credit) end,
  'open',case when v_open.id is null then null else jsonb_build_object('id',v_open.id,'status',v_open.status,'starts_at',v_open.starts_at,'held_until',v_open.held_until,'checkout_url',v_open.stripe_checkout_url) end,
  'taken',coalesce((select jsonb_agg(b.starts_at order by b.starts_at) from public.campaign_bookings b where b.source_id=s.id
   and (b.status='booked' or (b.status='held' and b.held_until>now())) and b.starts_at between now() and now()+make_interval(days=>s.horizon_days+1)
   and (v_open.id is null or b.id<>v_open.id)),'[]'::jsonb));
end $$;
revoke all on function public.campaign_booking_page(text,text,text) from public,anon,authenticated;
grant execute on function public.campaign_booking_page(text,text,text) to service_role;

notify pgrst,'reload schema';
commit;
