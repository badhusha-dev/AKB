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
