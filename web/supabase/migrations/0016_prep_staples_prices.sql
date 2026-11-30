-- 1. Recipes: what has to be done the day before (e.g. "Kichererbsen über Nacht einweichen"),
--    shown as a reminder on the start page. null = not checked yet, '' = nothing to prepare ahead.
-- 2. Shopping list: pantry staples ("Vorrat", e.g. Kartoffeln) and when they were last bought,
--    and the estimated price at Aldi Suisse.
-- Run once in the SQL Editor.

alter table public.recipes
  add column if not exists prep_ahead text check (char_length(prep_ahead) <= 500);

alter table public.shopping_items
  -- Normalized name of a pantry staple ("Kartoffeln"), null for everything else.
  add column if not exists staple text check (char_length(staple) <= 60),
  add column if not exists price_chf numeric(8, 2) check (price_chf >= 0),
  add column if not exists price_status text check (price_status in ('found', 'not_at_aldi', 'unknown')),
  -- The product found, e.g. "Kartoffeln festkochend, 2,5 kg".
  add column if not exists price_note text check (char_length(price_note) <= 200),
  add column if not exists priced_at timestamptz;

-- When staples were bought: one row each time a staple is ticked off.
create table if not exists public.shopping_purchases (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.meal_plans (id) on delete cascade,
  staple text not null check (char_length(staple) between 1 and 60),
  text text not null check (char_length(text) between 1 and 300),
  -- The shopping item ticked off (no foreign key: items are cleared, the history stays).
  item_id uuid,
  bought_by uuid references public.profiles (id) on delete set null default auth.uid(),
  bought_at timestamptz not null default now()
);
create index if not exists shopping_purchases_plan_staple_idx
  on public.shopping_purchases (plan_id, staple, bought_at desc);

alter table public.shopping_purchases enable row level security;

drop policy if exists purchases_select on public.shopping_purchases;
create policy purchases_select on public.shopping_purchases for select to authenticated
  using (public.plan_role_of(plan_id) is not null);
-- Everyone who may tick items off (viewers too) records the purchase.
drop policy if exists purchases_insert on public.shopping_purchases;
create policy purchases_insert on public.shopping_purchases for insert to authenticated
  with check (public.plan_role_of(plan_id) is not null and bought_by = auth.uid());
-- Unticking removes one's own record; editors may remove any.
drop policy if exists purchases_delete on public.shopping_purchases;
create policy purchases_delete on public.shopping_purchases for delete to authenticated
  using (bought_by = auth.uid() or public.plan_role_of(plan_id) in ('owner', 'editor'));

grant select, insert, delete on public.shopping_purchases to authenticated;
