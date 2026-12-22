begin;
create table akb_private.analytics_attribution (
  order_id text primary key references public.orders(id) on delete cascade,
  client_id text not null,
  session_id bigint,
  consent_key uuid not null
);
create table akb_private.analytics_delivery (
  order_id text references public.orders(id) on delete cascade,
  event text check(event in ('order_confirmed','order_cancelled','purchase','refund')),
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  leased_until timestamptz not null default now(),
  sent_at timestamptz,
  primary key(order_id,event)
);
revoke all on akb_private.analytics_attribution, akb_private.analytics_delivery from public, anon, authenticated;
create function public.attach_order_analytics(order_key uuid, client text, session_number bigint, permission_key uuid)
returns void language sql security definer set search_path = '' as $$
  insert into akb_private.analytics_attribution(order_id,client_id,session_id,consent_key)
  select id,client,session_number,permission_key from public.orders
    where checkout_key=order_key and status='Awaiting WhatsApp Confirmation'
      and client ~ '^[0-9]{1,20}\.[0-9]{1,20}$'
  on conflict do nothing;
$$;
create function public.withdraw_order_analytics(permission_key uuid)
returns void language sql security definer set search_path = '' as $$
  delete from akb_private.analytics_attribution where consent_key=permission_key;
$$;
revoke all on function public.attach_order_analytics(uuid,text,bigint,uuid),public.withdraw_order_analytics(uuid) from public;
grant execute on function public.attach_order_analytics(uuid,text,bigint,uuid),public.withdraw_order_analytics(uuid) to anon,authenticated;
create function akb_private.queue_analytics()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from akb_private.analytics_attribution a where a.order_id=new.id) then return new; end if;
  insert into akb_private.analytics_delivery(order_id,event)
  select new.id,event from (values
    ('order_confirmed', old.status='Awaiting WhatsApp Confirmation' and new.status='Confirmed'),
    ('order_cancelled', old.status<>'Cancelled' and new.status='Cancelled'),
    ('purchase', new.status='Completed' and new.payment='Paid'),
    ('refund', new.payment='Refunded' and old.payment<>'Refunded' and
      exists(select 1 from akb_private.analytics_delivery d where d.order_id=new.id and d.event='purchase'))
  ) as events(event,eligible) where eligible
  on conflict do nothing;
  return new;
end;
$$;
create trigger queue_ga4 after update of status,payment on public.orders
  for each row execute function akb_private.queue_analytics();
create function public.lease_order_analytics()
returns setof jsonb language sql security definer set search_path = '' as $$
  with picked as (
    select d.order_id,d.event from akb_private.analytics_delivery d
    join akb_private.analytics_attribution a on a.order_id=d.order_id
    where d.sent_at is null and d.attempts<6 and d.leased_until<now()
      and d.created_at>now()-interval '48 hours'
      and (d.event<>'refund' or exists(select 1 from akb_private.analytics_delivery purchase
        where purchase.order_id=d.order_id and purchase.event='purchase' and purchase.sent_at is not null))
    order by d.created_at limit 25 for update of d skip locked
  ), claimed as (
    update akb_private.analytics_delivery d
    set attempts=d.attempts+1,leased_until=now()+interval '5 minutes' * (d.attempts+1)
    from picked p where d.order_id=p.order_id and d.event=p.event returning d.*
  )
  select jsonb_build_object(
    'client_id',a.client_id,'session_id',a.session_id,'order_id',o.id,'event',d.event,
    'timestamp_micros', (extract(epoch from d.created_at)*1000000)::bigint,
    'currency',o.currency,'value',o.total-o.delivery_fee,'shipping',o.delivery_fee,
    'items',(select coalesce(jsonb_agg(jsonb_build_object('item_id',coalesce(i.product_id,i.combo_id),
      'item_name',i.name,'quantity',i.qty,'price',i.unit_price)), '[]'::jsonb)
      from public.order_items i where i.order_id=o.id and not i.gift))
  from claimed d join akb_private.analytics_attribution a on a.order_id=d.order_id
  join public.orders o on o.id=d.order_id;
$$;
create function public.mark_order_analytics(target_order text,target_event text)
returns void language sql security definer set search_path = '' as $$
  update akb_private.analytics_delivery d set sent_at=now()
  where d.order_id=target_order and d.event=target_event and d.sent_at is null;
$$;
revoke all on function public.lease_order_analytics(),public.mark_order_analytics(text,text) from public,anon,authenticated;
grant execute on function public.lease_order_analytics(),public.mark_order_analytics(text,text) to service_role;
commit;
