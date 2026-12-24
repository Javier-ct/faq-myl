create table notas (
  id bigint generated always as identity primary key,
  carta_id bigint not null references cartas on delete cascade,
  texto text not null,
  fecha date,
  fuente text not null default '',
  creada timestamptz not null default now()
);
alter table notas enable row level security;
grant select on notas to anon, authenticated;
grant insert, update, delete on notas to authenticated;
create policy "leer" on notas for select using (true);
create policy "autorizados" on notas for all to authenticated
  using (exists (select 1 from autorizados where user_id = auth.uid()))
  with check (exists (select 1 from autorizados where user_id = auth.uid()));
