-- AKB Shawarma Spot. Run once on a new Supabase project.
begin;
create schema if not exists akb_private;
revoke all on schema akb_private from public, anon, authenticated;

create table public.admin_profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'admin' check(role = 'admin'),
  active boolean not null default true
);
create table public.settings (
  id int primary key default 1 check(id=1),
  name text not null default 'AKB Shawarma Spot',
  tagline text not null default 'Taste The Real Combo!',
  address text not null default 'Hameempuram 3rd Street',
  phone text not null default '917530073703' check(phone ~ '^[1-9][0-9]{9,14}$'),
  whatsapp text not null default '917530073703' check(whatsapp ~ '^[1-9][0-9]{9,14}$'),
  secondary text, maps_url text, instagram text, facebook text,
  logo text not null default '/images/chef.webp',
  headline text not null default 'Big Flavours. Bigger Combos.',
  description text not null default 'Enjoy delicious shawarma, crispy chicken and irresistible combos delivered straight to your doorstep.',
  hero text not null default '/images/hero.webp',
  menu_poster text, combo_poster text,
  delivery_fee numeric(10,2) not null default 0 check(delivery_fee>=0),
  minimum numeric(10,2) not null default 0 check(minimum>=0),
  free_above numeric(10,2) check(free_above>0),
  delivery boolean not null default true,
  pickup boolean not null default true,
  currency text not null default 'INR' check(currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Kolkata' check(timezone='Asia/Kolkata'),
  footer text not null default 'AKB Shawarma Spot'
);
create table public.categories (
  id text primary key default gen_random_uuid()::text,
  name text not null unique check(length(trim(name)) between 1 and 50 and name not in ('All','Combos')),
  active boolean not null default true,
  position int not null default 0
);
create table public.products (
  id text primary key default gen_random_uuid()::text,
  category_id text not null references public.categories,
  name text not null check(length(trim(name)) between 1 and 100),
  description text not null default '',
  price numeric(10,2) not null check(price>0),
  sale_price numeric(10,2) check(sale_price>0 and sale_price<price),
  image text not null default '/images/chef.webp',
  sold_out boolean not null default false,
  active boolean not null default true,
  featured boolean not null default false,
  position int not null default 0
);
create index products_category on public.products(category_id);
create table public.combos (
  id text primary key default gen_random_uuid()::text,
  name text not null check(length(trim(name)) between 1 and 100),
  description text not null default '',
  price numeric(10,2) not null check(price>0),
  sale_price numeric(10,2) check(sale_price>0 and sale_price<price),
  image text not null default '/images/chef.webp',
  sold_out boolean not null default false,
  active boolean not null default true,
  featured boolean not null default false,
  position int not null default 0
);
create table public.combo_items (
  combo_id text references public.combos on delete cascade,
  product_id text references public.products,
  qty int not null check(qty between 1 and 99),
  primary key(combo_id, product_id)
);
create index combo_product on public.combo_items(product_id);

create table public.business_hours (
  id int primary key check(id between 0 and 6), -- Sunday = 0
  working boolean not null default true,
  opens time not null default '18:00',
  closes time not null default '03:00'
);
create table public.booking_settings (
  id int primary key default 1 check(id=1),
  mode text not null default 'schedule' check(mode in ('schedule','open','closed','paused')),
  start_date date, end_date date,
  check(start_date is null or end_date is null or end_date>=start_date),
  advance boolean not null default true,
  days_ahead int not null default 7 check(days_ahead between 0 and 60),
  interval_minutes int not null default 30 check(interval_minutes in (15,30,60)),
  delivery_dates date[] not null default '{}',
  pickup_dates date[] not null default '{}',
  slots time[] not null default '{}'
);
create table public.special_dates (
  id uuid primary key default gen_random_uuid(),
  day date not null unique, label text,
  working boolean not null default false,
  opens time not null default '18:00',
  closes time not null default '03:00'
);
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(trim(title)) between 1 and 120),
  description text not null default '', image text,
  kind text not null check(kind in ('percent','fixed','gift')),
  amount numeric(10,2) not null default 0,
  product_id text references public.products,
  minimum numeric(10,2) not null default 0 check(minimum>=0),
  starts timestamptz, ends timestamptz,
  active boolean not null default false,
  max_uses int check(max_uses>0),
  used int not null default 0 check(used>=0 and (max_uses is null or used<=max_uses)),
  check(not active or (starts is not null and ends is not null and ends>starts)),
  check((kind='gift' and product_id is not null) or (kind='fixed' and amount>0)
        or (kind='percent' and amount>0 and amount<=100))
);
create index promo_window on public.promotions(starts,ends) where active;

create sequence akb_private.order_seq;
create function akb_private.order_number() returns text
language sql volatile set search_path='' as $$
  select 'AKB-'||lpad(n,greatest(length(n),4),'0')
  from (select nextval('akb_private.order_seq')::text n) s
$$;
create table public.orders (
  id text primary key default akb_private.order_number(),
  checkout_key uuid not null unique,
  request_hash text not null,
  source_hash text not null,
  name text not null check(length(trim(name)) between 1 and 80),
  phone text not null check(phone ~ '^91[6-9][0-9]{9}$'),
  method text not null check(method in ('delivery','pickup')),
  address text check(length(address)<=400),
  landmark text check(length(landmark)<=150),
  instructions text check(length(instructions)<=300),
  check(method='pickup' or nullif(trim(address),'') is not null),
  scheduled_at timestamptz,
  status text not null default 'Awaiting WhatsApp Confirmation' check(status in
    ('Awaiting WhatsApp Confirmation','Confirmed','Preparing','Ready for Pickup','Out for Delivery','Completed','Cancelled')),
  payment text not null default 'Unpaid' check(payment in ('Unpaid','Paid','Refunded')),
  subtotal numeric(14,2) not null check(subtotal>0),
  discount numeric(14,2) not null default 0 check(discount>=0 and discount<=subtotal),
  delivery_fee numeric(10,2) not null default 0 check(delivery_fee>=0),
  total numeric(14,2) generated always as (subtotal-discount+delivery_fee) stored,
  currency text not null,
  promotion_id uuid references public.promotions on delete set null,
  gift_id uuid references public.promotions on delete set null,
  gift_awarded boolean not null default false,
  archived boolean not null default false
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders on delete cascade,
  product_id text references public.products on delete set null,
  combo_id text references public.combos on delete set null,
  name text not null,
  contents jsonb,
  qty int not null check(qty between 1 and 99),
  unit_price numeric(10,2) not null check(unit_price>=0),
  list_price numeric(10,2) not null check(list_price>=unit_price),
  gift boolean not null default false,
  subtotal numeric(14,2) generated always as (qty*unit_price) stored
);
create index order_lines on public.order_items(order_id);
create index order_states on public.orders(status,payment);
create index order_schedule on public.orders(scheduled_at);

create function akb_private.touch() returns trigger language plpgsql set search_path='' as $$
begin
  new.created_at=old.created_at;
  new.updated_at=now();
  return new;
end $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.admin_profiles where id=auth.uid() and active and role='admin')
$$;
revoke all on function public.is_admin() from public,anon;
grant execute on function public.is_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['admin_profiles','settings','categories','products','combos','combo_items',
      'business_hours','booking_settings','special_dates','promotions','orders','order_items'] loop
    execute format('alter table public.%I add column created_at timestamptz not null default now(),
        add column updated_at timestamptz not null default now(), enable row level security',t);
    execute format('create trigger touch before update on public.%I for each row execute function akb_private.touch()',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant select on public.%I to authenticated',t);
    execute format('create policy admin_access on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))',t);
    if t not in ('admin_profiles','orders','order_items') then
      execute format('grant select on public.%I to anon',t);
      execute format('grant insert, update, delete on public.%I to authenticated',t);
    end if;
    if t in ('settings','business_hours','booking_settings','special_dates') then
      execute format('create policy public_read on public.%I for select to anon,authenticated using (true)',t);
    end if;
    if exists(select 1 from pg_publication where pubname='supabase_realtime')
       and t not in ('admin_profiles','order_items') then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
grant update(status,payment,scheduled_at,archived) on public.orders to authenticated;
create policy categories_visible on public.categories for select to anon,authenticated using(active);
create policy products_visible on public.products for select to anon,authenticated using
  (active and exists(select 1 from public.categories c where c.id=category_id and c.active));
create policy combos_visible on public.combos for select to anon,authenticated using(active);
create policy contents_visible on public.combo_items for select to anon,authenticated using
  (exists(select 1 from public.combos c where c.id=combo_id and c.active));
create policy offers_visible on public.promotions for select to anon,authenticated using
  (active and starts<=now() and now()<ends and (max_uses is null or used<max_uses));
create index orders_placed on public.orders(created_at desc);
create index limit_phone on public.orders(phone,created_at);
create index limit_source on public.orders(source_hash,created_at);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('menu-images','menu-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']);
create policy akb_images_admin on storage.objects for all to authenticated
  using(bucket_id='menu-images' and (select public.is_admin()))
  with check(bucket_id='menu-images' and (select public.is_admin()));

-- A working day may end the following morning. A special date overrides
-- incoming hours too, so a holiday never inherits yesterday's late shift.
create function akb_private.windows(first_day date,last_day date)
returns table(start_at timestamp,end_at timestamp)
language sql stable set search_path=public,pg_temp as $$
  with days as (
    select first_day+n d from generate_series(-1,last_day-first_day) n
  ), shifts as (
    select d,coalesce(s.working,b.working) working,coalesce(s.opens,b.opens) opens,
      coalesce(s.closes,b.closes) closes
    from days join business_hours b on b.id=extract(dow from d)
    left join special_dates s on s.day=d
  )
  select d+opens,least(d+closes+case when closes<=opens then interval '1 day' else interval '0' end,
    case when exists(select 1 from special_dates where day=d+1) then (d+1)::timestamp else 'infinity'::timestamp end)
  from shifts where working
$$;

create function public.availability() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  b booking_settings; s settings; t timestamp:=now() at time zone 'Asia/Kolkata';
  d date:=t::date; open_now boolean; next_open timestamp; result jsonb:='{}';
  method text; dates date[]; enabled boolean; times jsonb;
begin
  select * into strict b from booking_settings where id=1;
  select * into strict s from settings where id=1;
  select b.mode='open' or (b.mode='schedule' and bool_or(t>=start_at and t<end_at)),
    min(start_at) filter (where start_at>t) into open_now,next_open
  from akb_private.windows(d,d+greatest(14,b.days_ahead));
  foreach method in array array['delivery','pickup'] loop
    enabled:= (case when method='delivery' then s.delivery else s.pickup end) and b.mode not in ('paused','closed');
    dates:=case when method='delivery' then b.delivery_dates else b.pickup_dates end;
    times:='[]';
    if enabled and b.advance then
      with days as (
        select d+n as day from generate_series(0,b.days_ahead) n
      ), candidates as (
        select distinct stamp from akb_private.windows(d,d+b.days_ahead) w
          cross join lateral generate_series(w.start_at,w.end_at-interval '1 second',
            make_interval(mins=>b.interval_minutes)) stamp where cardinality(b.slots)=0
        union
        select day+slot from days cross join unnest(b.slots) slot
        where exists(select from akb_private.windows(d,d+b.days_ahead) w where day+slot>=start_at and day+slot<end_at)
      )
      select coalesce(jsonb_agg(distinct to_char(stamp,'YYYY-MM-DD"T"HH24:MI')),'[]') into times
      from candidates where stamp>t and stamp::date<=d+b.days_ahead
        and (b.start_date is null or stamp::date>=b.start_date)
        and (b.end_date is null or stamp::date<=b.end_date)
        and (cardinality(dates)=0 or stamp::date=any(dates));
    end if;
    result:=result||jsonb_build_object(method,jsonb_build_object(
      'now',enabled and coalesce(open_now,false) and (cardinality(dates)=0 or d=any(dates)),
      'slots',times));
  end loop;
  return result||jsonb_build_object('next',case when b.mode='schedule' then next_open end,
    'paused',b.mode='paused' or not (s.delivery or s.pickup));
end $$;

-- Edit the combo and its recipe as one transaction. RLS applies to every write.
create function public.save_combo(item jsonb, parts jsonb) returns text
language plpgsql security invoker set search_path=public,pg_temp as $$
declare k text:=coalesce(item->>'id',gen_random_uuid()::text);
begin
  if not public.is_admin() then raise exception 'Administrator required'; end if;
  if jsonb_typeof(parts) is distinct from 'array' or jsonb_array_length(parts)=0 then
    raise exception 'Select at least one product'; end if;
  insert into combos(id,name,description,price,sale_price,image,position,active,featured,sold_out)
  values(k,item->>'name',coalesce(item->>'description',''),(item->>'price')::numeric,(item->>'sale_price')::numeric,
    item->>'image',(item->>'position')::int,(item->>'active')::boolean,(item->>'featured')::boolean,(item->>'sold_out')::boolean)
  on conflict(id) do update set name=excluded.name,description=excluded.description,price=excluded.price,
    sale_price=excluded.sale_price,image=excluded.image,position=excluded.position,active=excluded.active,
    featured=excluded.featured,sold_out=excluded.sold_out;
  delete from combo_items where combo_id=k;
  insert into combo_items(combo_id,product_id,qty)
    select k,product_id,qty from jsonb_to_recordset(parts) as p(product_id text,qty int);
  return k;
end $$;
revoke all on function public.save_combo(jsonb,jsonb) from public,anon;
grant execute on function public.save_combo(jsonb,jsonb) to authenticated;

create function akb_private.check_line(line jsonb) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
  k text:=line->>'id'; n int; title text; price_now numeric; list numeric; parts jsonb;
begin
  if jsonb_typeof(line->'qty') is distinct from 'number' or (line->>'qty') !~ '^[1-9][0-9]?$' then
    raise exception 'Invalid item quantity'; end if;
  n:=(line->>'qty')::int;
  if line->>'kind'='product' then
    select p.name,coalesce(p.sale_price,p.price),p.price into title,price_now,list
    from products p join categories c on c.id=p.category_id
    where p.id=k and c.active and p.active and not p.sold_out for share of p,c;
  elsif line->>'kind'='combo' then
    select name,coalesce(sale_price,price),price into title,price_now,list
    from combos where id=k and active and not sold_out for share;
    perform 1 from combo_items ci join products p on p.id=ci.product_id join categories c on c.id=p.category_id
      where ci.combo_id=k for share of ci,p,c;
    select case when bool_and(p.active and c.active and not p.sold_out) then
      jsonb_agg(jsonb_build_object('name',p.name,'qty',ci.qty) order by p.id) end into parts
      from combo_items ci join products p on p.id=ci.product_id join categories c on c.id=p.category_id
      where ci.combo_id=k;
    if parts is null then raise exception 'Combo unavailable. Review your cart.'; end if;
  end if;
  if title is null then raise exception 'Item unavailable. Review your cart.'; end if;
  if price_now is distinct from (line->>'price')::numeric then raise exception 'Price changed. Review your cart.'; end if;
  return jsonb_build_object('product_id',case when parts is null then k end,'combo_id',case when parts is not null then k end,
    'name',title,'qty',n,'unit_price',price_now,'list_price',list,'contents',parts);
end $$;

create function akb_private.checkout_receipt(o public.orders) returns jsonb
language sql stable set search_path=public,pg_temp as $$
  select jsonb_build_object('id',o.id,'subtotal',o.subtotal,'delivery_fee',o.delivery_fee,'discount',o.discount,
    'total',o.total,'currency',o.currency,'whatsapp',s.whatsapp,'restaurant',s.name,'gift_pending',o.gift_id is not null,
    'lines',(select jsonb_agg(jsonb_build_object('name',i.name,'qty',i.qty,'price',i.unit_price,'subtotal',i.subtotal,
       'contents',i.contents) order by i.name) from order_items i where i.order_id=o.id and not i.gift))
  from settings s where id=1
$$;

create function public.place_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  k uuid:=(payload->>'key')::uuid;
  digest text:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');
  hdr jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}');
  source text:=md5(coalesce(hdr->>'cf-connecting-ip',hdr->>'x-real-ip',
    trim(split_part(hdr->>'x-forwarded-for',',',-1)),inet_client_addr()::text,'local'));
  customer_phone text:=payload->>'phone'; method text:=payload->>'method'; slot text:=nullif(payload->>'slot','');
  schedule jsonb; s settings; o orders; lines jsonb:='[]'; l jsonb; checked jsonb;
  subtotal numeric:=0; net numeric:=0; reduction numeric:=0; charge numeric:=0;
  promo promotions; gift uuid; applied uuid;
begin
  if k is null or length(payload::text)>20000 or customer_phone is null or customer_phone !~ '^91[6-9][0-9]{9}$'
    or nullif(trim(payload->>'name'),'') is null or method is null or method not in ('delivery','pickup')
    or (method='delivery' and nullif(trim(payload->>'address'),'') is null)
    or jsonb_typeof(payload->'lines') is distinct from 'array' or jsonb_array_length(payload->'lines') not between 1 and 50
    then raise exception 'Invalid order details'; end if;
  perform pg_advisory_xact_lock(hashtextextended(k::text,1));
  select * into o from orders where checkout_key=k;
  if found then
    if o.request_hash<>digest then raise exception 'Checkout key already used for another order'; end if;
    return akb_private.checkout_receipt(o);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(customer_phone,2));
  perform pg_advisory_xact_lock(hashtextextended(source,3));
  if (select count(*) from orders where phone=customer_phone and created_at>now()-interval '10 minutes')>=5
    or (select count(*) from orders where source_hash=source and created_at>now()-interval '10 minutes')>=30
    then raise exception 'Too many orders. Try again in ten minutes.'; end if;

  select * into strict s from settings where id=1 for share;
  schedule:=public.availability()->method;
  if (slot is null and not (schedule->>'now')::boolean) or
     (slot is not null and not ((schedule->'slots') ? slot)) then
    raise exception 'Booking time is unavailable. Choose another time.'; end if;
  if exists(select from jsonb_array_elements(payload->'lines') x group by x->>'kind',x->>'id' having count(*)>1)
    then raise exception 'Duplicate cart line'; end if;
  for l in select value from jsonb_array_elements(payload->'lines') loop
    checked:=akb_private.check_line(l);
    lines:=lines||jsonb_build_array(checked);
    subtotal:=subtotal+(checked->>'qty')::int*(checked->>'list_price')::numeric;
    net:=net+(checked->>'qty')::int*(checked->>'unit_price')::numeric;
  end loop;
  if net<s.minimum then raise exception 'Minimum order amount not reached'; end if;

  -- Reserve one best monetary offer per submission. Lock eligible rows in
  -- a stable order. Gifts are allocated separately on admin confirmation.
  for promo in select * from promotions where active and starts<=now() and ends>now()
    and minimum<=net and (max_uses is null or used<max_uses) order by id for update loop
    if promo.kind='gift' then
      if gift is null and exists(select from products p join categories c on c.id=p.category_id
        where p.id=promo.product_id and p.active and c.active and not p.sold_out) then gift:=promo.id; end if;
    else
      if least(net,case when promo.kind='fixed' then promo.amount else round(net*promo.amount/100,2) end)>reduction then
        reduction:=least(net,case when promo.kind='fixed' then promo.amount else round(net*promo.amount/100,2) end);
        applied:=promo.id;
      end if;
    end if;
  end loop;
  if method='delivery' and (s.free_above is null or net-reduction<s.free_above) then charge:=s.delivery_fee; end if;
  if net-reduction+charge is distinct from (payload->>'total')::numeric or
     s.currency is distinct from payload->>'currency' then raise exception 'Order amount changed. Review your cart.'; end if;
  if applied is not null then
    update promotions set used=used+1 where id=applied;
  end if;
  insert into orders(checkout_key,request_hash,source_hash,name,phone,method,address,landmark,instructions,
      scheduled_at,subtotal,discount,delivery_fee,currency,promotion_id,gift_id)
    values(k,digest,source,trim(payload->>'name'),customer_phone,method,
      case when method='delivery' then trim(payload->>'address') end,
      case when method='delivery' then trim(payload->>'landmark') end,trim(payload->>'instructions'),
      slot::timestamp at time zone 'Asia/Kolkata',subtotal,subtotal-net+reduction,charge,s.currency,applied,gift)
    returning * into o;
  insert into order_items(order_id,product_id,combo_id,name,contents,qty,unit_price,list_price)
    select o.id,x.* from jsonb_to_recordset(lines) as x(product_id text,combo_id text,name text,contents jsonb,
      qty int,unit_price numeric,list_price numeric);
  return akb_private.checkout_receipt(o);
end $$;

create function akb_private.order_transition() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare gift_product text; p products; slot text;
begin
  if new.scheduled_at is distinct from old.scheduled_at and new.scheduled_at is not null then
    slot:=to_char(new.scheduled_at at time zone 'Asia/Kolkata','YYYY-MM-DD"T"HH24:MI');
    if not ((public.availability()->new.method->'slots') ? slot) then raise exception 'Choose an available time slot'; end if;
  end if;
  if new.status=old.status then return new; end if;
  if old.status='Cancelled' then raise exception 'Cancelled orders cannot be reopened'; end if;
  if old.status='Awaiting WhatsApp Confirmation' and new.status not in ('Confirmed','Cancelled') then
    raise exception 'Confirm the WhatsApp message first'; end if;
  if new.status='Awaiting WhatsApp Confirmation' then raise exception 'Cannot undo confirmation'; end if;
  if new.status='Cancelled' and old.promotion_id is not null then
    update promotions set used=greatest(0,used-1) where id=old.promotion_id;
  end if;
  if old.status='Awaiting WhatsApp Confirmation' and new.status='Confirmed' and old.gift_id is not null then
    update promotions set used=used+1 where id=old.gift_id and kind='gift' and active and starts<=now() and ends>now()
      and minimum<=old.subtotal-old.discount and (max_uses is null or used<max_uses)
      and exists(select from products pr join categories c on c.id=pr.category_id
        where pr.id=promotions.product_id and pr.active and c.active and not pr.sold_out)
      returning product_id into gift_product;
    if found then
      select * into strict p from products where id=gift_product;
      insert into order_items(order_id,product_id,name,qty,unit_price,list_price,gift)
        values(old.id,p.id,p.name,1,0,0,true);
      new.gift_awarded:=true;
    end if;
  end if;
  return new;
end $$;
create trigger process_order before update of status,scheduled_at on public.orders
  for each row execute function akb_private.order_transition();
revoke all on function public.place_order(jsonb),public.availability() from public;
grant execute on function public.place_order(jsonb),public.availability() to anon,authenticated;
revoke all on all functions in schema akb_private from public,anon,authenticated;

-- Visibility changes (such as archiving a product) can make the changed
-- row unreadable under RLS. Broadcast a version change with no private data.
create table public.catalog_version(id int primary key check(id=1), revision bigint not null default 0);
insert into public.catalog_version(id) values (1);
alter table public.catalog_version enable row level security;
revoke all on public.catalog_version from public,anon,authenticated;
grant select on public.catalog_version to anon,authenticated;
create policy read_revision on public.catalog_version for select to anon,authenticated using(true);
create function akb_private.changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.catalog_version set revision=revision+1 where id=1;
  return null;
end $$;
revoke all on function akb_private.changed() from public,anon,authenticated;
do $$
declare t text;
begin
  foreach t in array array['settings','categories','products','combos','combo_items','business_hours',
    'booking_settings','special_dates','promotions'] loop
    execute format('create trigger invalidate after insert or update or delete on public.%I
      for each statement execute function akb_private.changed()',t);
  end loop;
  if exists(select from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.catalog_version;
  end if;
end $$;

insert into settings default values;
insert into booking_settings default values;
-- Editable example hours, not confirmed restaurant hours.
insert into business_hours(id) select generate_series(0,6);
insert into categories(id,name,position) values
  ('shawarma','Shawarma',0),
  ('burgers','Burgers',1),
  ('sandwiches','Sandwiches',2),
  ('fries','Fries',3),
  ('chicken','Chicken',4);
insert into products(id,category_id,name,description,price,image,position) values
  ('fcshawarma','shawarma','Fried Chicken Shawarma','Crispy fried chicken and fresh crunch in a toasted wrap.',60,'/images/fcshawarma.webp',0),
  ('burger','burgers','Fried Chicken Burger','Golden fried chicken, crisp lettuce and sauce in a soft bun.',90,'/images/burger.webp',1),
  ('loaded','fries','Loaded Fries','Golden fries piled with chicken bites and a generous drizzle of sauce.',150,'/images/loaded.webp',2),
  ('sandwich','sandwiches','Fried Chicken Sandwich','Fried chicken between slices of golden, grill-toasted bread.',80,'/images/sandwich.webp',3),
  ('lays','shawarma','Lay''s Shawarma','A chicken wrap with the extra crunch of Lay’s potato chips.',60,'/images/lays.webp',4),
  ('fries','fries','French Fries','Crisp golden fries with a light sprinkle of salt.',49,'/images/fries.webp',5),
  ('popcorn','chicken','Fried Chicken Popcorn','Bite-sized pieces of chicken with a crisp golden coating.',100,'/images/popcorn.webp',6);
insert into combos(id,name,price,image,position) values
  ('combo-1','Combo 1',249,'/images/combo-1.webp',0),
  ('combo-2','Combo 2',259,'/images/combo-2.webp',1),
  ('combo-3','Combo 3',199,'/images/combo-3.webp',2),
  ('combo-4','Combo 4',309,'/images/combo-4.webp',3),
  ('combo-5','Combo 5',169,'/images/combo-5.webp',4),
  ('combo-6','Combo 6',269,'/images/combo-6.webp',5),
  ('combo-7','Combo 7',349,'/images/combo-7.webp',6),
  ('combo-8','Combo 8',289,'/images/combo-8.webp',7),
  ('combo-9','Combo 9',249,'/images/combo-9.webp',8),
  ('combo-10','Combo 10',159,'/images/combo-10.webp',9);
insert into combo_items(combo_id,product_id,qty) values
  ('combo-1','fcshawarma',1),
  ('combo-1','burger',1),
  ('combo-1','lays',1),
  ('combo-1','sandwich',1),
  ('combo-2','burger',1),
  ('combo-2','fcshawarma',1),
  ('combo-2','loaded',1),
  ('combo-3','fcshawarma',3),
  ('combo-3','lays',1),
  ('combo-4','burger',1),
  ('combo-4','sandwich',1),
  ('combo-4','fcshawarma',1),
  ('combo-4','popcorn',1),
  ('combo-5','fries',1),
  ('combo-5','sandwich',1),
  ('combo-5','fcshawarma',1),
  ('combo-6','burger',2),
  ('combo-6','fcshawarma',2),
  ('combo-7','loaded',1),
  ('combo-7','sandwich',2),
  ('combo-7','fcshawarma',1),
  ('combo-8','fcshawarma',1),
  ('combo-8','popcorn',1),
  ('combo-8','loaded',1),
  ('combo-9','fcshawarma',2),
  ('combo-9','popcorn',1),
  ('combo-9','lays',1),
  ('combo-10','fcshawarma',2),
  ('combo-10','lays',1);
insert into promotions(title,kind,product_id,max_uses,active)
values ('Free French Fries for the First 10 Eligible Confirmed Orders','gift','fries',10,false);
commit;
begin;
alter table public.orders add column scheduled_until timestamptz
  check (scheduled_until is null or scheduled_until > scheduled_at);

create or replace function public.availability() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  b booking_settings; s settings; t timestamp:=now() at time zone 'Asia/Kolkata';
  d date:=t::date; open_now boolean; next_open timestamp; result jsonb:='{}';
  method text; dates date[]; enabled boolean; times jsonb; ends jsonb;
begin
  select * into strict b from booking_settings where id=1;
  select * into strict s from settings where id=1;
  select b.mode='open' or (b.mode='schedule' and bool_or(t>=start_at and t<end_at)),
    min(start_at) filter (where start_at>t) into open_now,next_open
  from akb_private.windows(d,d+greatest(14,b.days_ahead));
  foreach method in array array['delivery','pickup'] loop
    enabled:= (case when method='delivery' then s.delivery else s.pickup end) and b.mode not in ('paused','closed');
    dates:=case when method='delivery' then b.delivery_dates else b.pickup_dates end;
    times:='[]'; ends:='{}';
    if enabled and b.advance then
      with days as (
        select d+n as day from generate_series(0,b.days_ahead) n
      ), candidates as (
        select stamp,w.end_at from akb_private.windows(d,d+b.days_ahead) w
          cross join lateral generate_series(w.start_at,w.end_at-interval '1 second',
            make_interval(mins=>b.interval_minutes)) stamp where cardinality(b.slots)=0
        union
        select day+slot,w.end_at from days cross join unnest(b.slots) slot
          join akb_private.windows(d,d+b.days_ahead) w on day+slot>=start_at and day+slot<end_at
      ), ranges as (
        select stamp,least(max(end_at),stamp+make_interval(mins=>b.interval_minutes)) as finish
        from candidates where stamp>t and stamp::date<=d+b.days_ahead
          and (b.start_date is null or stamp::date>=b.start_date)
          and (b.end_date is null or stamp::date<=b.end_date)
          and (cardinality(dates)=0 or stamp::date=any(dates))
        group by stamp
      )
      select coalesce(jsonb_agg(to_char(stamp,'YYYY-MM-DD"T"HH24:MI') order by stamp),'[]'),
        coalesce(jsonb_object_agg(to_char(stamp,'YYYY-MM-DD"T"HH24:MI'),
          to_char(finish,'YYYY-MM-DD"T"HH24:MI')),'{}')
      into times,ends from ranges;
    end if;
    result:=result||jsonb_build_object(method,jsonb_build_object(
      'now',enabled and coalesce(open_now,false) and (cardinality(dates)=0 or d=any(dates)),
      'slots',times,'ends',ends));
  end loop;
  return result||jsonb_build_object('next',case when b.mode='schedule' then next_open end,
    'paused',b.mode='paused' or not (s.delivery or s.pickup));
end $$;

-- Preserve the promised window even when the restaurant later changes its hours.
create function akb_private.save_window() returns trigger
language plpgsql security definer set search_path='' as $$
declare stamp text; finish text;
begin
  if tg_op='UPDATE' and new.scheduled_at is not distinct from old.scheduled_at then return new; end if;
  new.scheduled_until:=null;
  if new.scheduled_at is not null then
    stamp:=to_char(new.scheduled_at at time zone 'Asia/Kolkata','YYYY-MM-DD"T"HH24:MI');
    finish:=public.availability()->new.method->'ends'->>stamp;
    if finish is null then raise exception 'Please choose an available time range'; end if;
    new.scheduled_until:=finish::timestamp at time zone 'Asia/Kolkata';
  end if;
  return new;
end $$;
revoke all on function akb_private.save_window() from public,anon,authenticated;
create trigger save_order_window before insert or update of scheduled_at on public.orders
  for each row execute function akb_private.save_window();
do $$ begin perform public.availability(); end $$;
commit;
update public.products set description = 'Golden fried chicken and sauce in a soft bun.'
where id = 'burger' and description = 'Golden fried chicken, crisp lettuce and sauce in a soft bun.'
returning name, description, price;
begin;
create table public.delivery_people (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  phone text not null unique check (phone ~ '^[1-9][0-9]{9,14}$'),
  active boolean not null default true
);
alter table public.delivery_people enable row level security;
revoke all on public.delivery_people from public, anon, authenticated;
grant select, insert, update on public.delivery_people to authenticated;
create policy admin_delivery_people on public.delivery_people for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
alter table public.orders add column delivery_person_id uuid references public.delivery_people(id),
  add constraint delivery_only check (method = 'delivery' or delivery_person_id is null);
grant update(delivery_person_id) on public.orders to authenticated;
create function akb_private.check_delivery_person() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.delivery_person_id is distinct from old.delivery_person_id and new.delivery_person_id is not null
    and not exists (select 1 from public.delivery_people where id = new.delivery_person_id and active)
  then raise exception 'Choose an active delivery person'; end if;
  return new;
end $$;
create trigger check_delivery_person before update of delivery_person_id on public.orders
  for each row execute function akb_private.check_delivery_person();
commit;
begin;
alter table public.products add column name_ta text, add column description_ta text;
alter table public.combos add column name_ta text, add column description_ta text,
  add column recommended boolean not null default false;
alter table public.categories add column name_ta text;
alter table public.promotions add column title_ta text, add column description_ta text;
alter table public.settings add column welcome_en text, add column welcome_ta text,
  add column headline_ta text, add column description_ta text,
  add column personalized boolean not null default true,
  add column show_bestsellers boolean not null default true,
  add column smart_recommendations boolean not null default true,
  add column ranking_days integer not null default 30 check (ranking_days between 1 and 365),
  add column homepage_order text not null default 'best,recommended,menu,combos,recent,gallery,contact';
create index completed_order_date on public.orders(created_at) where status = 'Completed';
create function public.best_sellers()
returns table (product_id text, quantity bigint)
language sql stable security definer set search_path = '' as $$
  select p.id, sum(i.qty)
  from public.order_items i
  join public.orders o on o.id = i.order_id and o.status = 'Completed'
  join public.products p on p.id = i.product_id and p.active and not p.sold_out
  join public.categories c on c.id = p.category_id and c.active
  cross join public.settings s
  where not i.gift and o.created_at >= now() - make_interval(days => s.ranking_days)
  group by p.id
  order by sum(i.qty) desc, p.id
  limit 30
$$;
revoke all on function public.best_sellers() from public;
grant execute on function public.best_sellers() to anon, authenticated;
commit;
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
