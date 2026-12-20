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
