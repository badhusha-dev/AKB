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
