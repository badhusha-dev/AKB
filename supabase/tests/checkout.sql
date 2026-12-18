-- Execute on a local migrated project as postgres. All data changes roll back.
begin;
set local plpgsql.check_asserts=on;
update public.booking_settings set mode='open';
update public.settings set delivery_fee=25, free_above=500;
update public.promotions set active=true, starts=now()-interval '1 hour',ends=now()+interval '1 hour',max_uses=1;
insert into public.promotions(title,kind,amount,minimum,starts,ends,active)
  values ('Expired','fixed',45,0,now()-interval '3 days',now()-interval '1 day',true),
         ('Test','percent',10,100,now()-interval '1 hour',now()+interval '1 hour',true);
set local role anon;
do $$
declare
  data jsonb:=jsonb_build_object('key',gen_random_uuid(),'name','Integration test','phone','919999999991',
    'currency','INR','method','delivery','address','Test street','total',212.20,
    'lines','[{"id":"fries","kind":"product","qty":1,"price":49},{"id":"combo-10","kind":"combo","qty":1,"price":159}]'::jsonb);
  receipt jsonb; response jsonb; schedule jsonb;
begin
  assert (select count(*) from public.products)=7;
  assert (select count(*) from public.combos)=10;
  assert (select count(*) from public.promotions)=2;
  assert not has_table_privilege(current_user,'public.orders','select');
  assert not has_table_privilege(current_user,'public.order_items','select');
  assert not has_table_privilege(current_user,'public.products','update');
  assert not has_table_privilege(current_user,'public.orders','insert');
  schedule:=public.availability();
  assert jsonb_array_length(schedule->'delivery'->'slots')>0;
  begin
    perform public.place_order(data||'{"total":1}');
    raise exception 'accepted manipulated total';
  exception when raise_exception then assert sqlerrm like 'Order amount%'; end;
  begin
    perform public.place_order(jsonb_set(data,'{lines,0,price}','1'));
    raise exception 'accepted manipulated price';
  exception when raise_exception then assert sqlerrm like 'Price changed%'; end;
  begin
    perform public.place_order(data||'{"slot":"2020-01-01T05:00"}');
    raise exception 'accepted invalid date';
  exception when raise_exception then assert sqlerrm like 'Booking time%'; end;
  receipt:=public.place_order(data);
  assert (receipt->>'total')::numeric=212.20;
  assert (receipt->>'discount')::numeric=20.80;
  assert jsonb_array_length(receipt->'lines')=2;
  assert receipt->>'id'=public.place_order(data)->>'id';
  assert not (receipt ? 'phone');
  begin
    perform public.place_order(data||'{"name":"different"}');
    raise exception 'accepted reused key';
  exception when raise_exception then assert sqlerrm like 'Checkout key%'; end;
  response:=public.place_order(data||jsonb_build_object('key',gen_random_uuid(),'slot',schedule->'delivery'->'slots'->>0));
  assert response->>'id'<>receipt->>'id';
end $$;
reset role;
do $$
begin
  assert (select count(*) from public.orders where phone='919999999991')=2;
  assert (select used from public.promotions where kind='gift' limit 1)=0;
  update public.orders set status='Confirmed' where phone='919999999991';
  assert (select count(*) from public.orders where phone='919999999991' and gift_awarded)=1;
  assert (select count(*) from public.order_items where gift)=1;
  update public.products set price=90 where id='fries';
  assert exists(select from public.order_items where name='French Fries' and unit_price=49);
  assert exists(select from akb_private.windows(current_date,current_date)
    where start_at=current_date+time '18:00' and end_at=current_date+1+time '03:00');
  insert into public.special_dates(day) values(current_date+1);
  assert not exists(select from akb_private.windows(current_date,current_date+1)
    where end_at>(current_date+1)::timestamp);
  update public.booking_settings set mode='paused';
  assert (public.availability()->'delivery'->>'now')::boolean=false;
  assert jsonb_array_length(public.availability()->'delivery'->'slots')=0;
end $$;
set local role authenticated;
do $$
begin
  assert not public.is_admin();
  assert not exists(select from public.orders);
  assert not exists(select from public.order_items);
  update public.products set price=1;
  assert not found;
end $$;
rollback;
