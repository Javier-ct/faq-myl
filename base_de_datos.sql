-- Para un proyecto NUEVO de Supabase. Ejecutar completo, una vez.
create table cartas (
  id bigint generated always as identity primary key,
  nombre text not null,
  tipo text not null,
  edicion text not null default '',
  habilidad text not null default '',
  imagen text not null default '',
  creada timestamptz not null default now()
);
create table interacciones (
  id bigint generated always as identity primary key,
  carta_a bigint not null references cartas on delete cascade,
  carta_b bigint not null references cartas on delete cascade,
  pregunta text not null,
  respuesta text not null default '' check (respuesta in ('', 'Sí', 'No', 'Depende')),
  explicacion text not null,
  fecha_resolucion date not null,
  fuente text not null default '',
  check (carta_a <> carta_b)
);
create table autorizados (
  user_id uuid primary key references auth.users on delete cascade,
  superusuario boolean not null default false
);

alter table cartas enable row level security;
alter table interacciones enable row level security;
alter table autorizados enable row level security;

grant select on cartas, interacciones to anon, authenticated;
grant insert, update, delete on cartas, interacciones to authenticated;
grant select on autorizados to authenticated;
grant select, insert, update, delete on autorizados to service_role;

create policy "leer" on cartas for select using (true);
create policy "leer" on interacciones for select using (true);
create policy "ver mi permiso" on autorizados for select to authenticated using (user_id = auth.uid());
create policy "autorizados" on cartas for all to authenticated
  using (exists (select 1 from autorizados where user_id = auth.uid()))
  with check (exists (select 1 from autorizados where user_id = auth.uid()));
create policy "autorizados" on interacciones for all to authenticated
  using (exists (select 1 from autorizados where user_id = auth.uid()))
  with check (exists (select 1 from autorizados where user_id = auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cartas', 'cartas', true, 2097152, array['image/jpeg','image/png','image/webp']);
create policy "subir imagenes autorizados" on storage.objects for insert to authenticated
  with check (bucket_id = 'cartas' and exists (select 1 from public.autorizados where user_id = auth.uid()));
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
alter table autorizados add column permisos text[] not null default '{}';
-- quienes ya estaban autorizados conservan todo
update autorizados set permisos = array['cartas:agregar','cartas:editar','cartas:eliminar','interacciones:agregar','interacciones:editar','interacciones:eliminar','notas:agregar','notas:editar','notas:eliminar'];
create function puede(p text) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.autorizados where user_id = auth.uid() and (superusuario or p = any(permisos)))
$$;
drop policy "autorizados" on cartas;
create policy "agregar" on cartas for insert to authenticated with check (puede('cartas:agregar'));
create policy "editar" on cartas for update to authenticated using (puede('cartas:editar')) with check (puede('cartas:editar'));
create policy "eliminar" on cartas for delete to authenticated using (puede('cartas:eliminar'));
drop policy "autorizados" on interacciones;
create policy "agregar" on interacciones for insert to authenticated with check (puede('interacciones:agregar'));
create policy "editar" on interacciones for update to authenticated using (puede('interacciones:editar')) with check (puede('interacciones:editar'));
create policy "eliminar" on interacciones for delete to authenticated using (puede('interacciones:eliminar'));
drop policy "autorizados" on notas;
create policy "agregar" on notas for insert to authenticated with check (puede('notas:agregar'));
create policy "editar" on notas for update to authenticated using (puede('notas:editar')) with check (puede('notas:editar'));
create policy "eliminar" on notas for delete to authenticated using (puede('notas:eliminar'));
drop policy "subir imagenes autorizados" on storage.objects;
create policy "subir imagenes autorizados" on storage.objects for insert to authenticated
  with check (bucket_id = 'cartas' and (public.puede('cartas:agregar') or public.puede('cartas:editar')));
alter table cartas add column miniatura text not null default '';
-- para poder borrar imagenes que ya no se usan
create policy "ver imagenes" on storage.objects for select to authenticated
  using (bucket_id = 'cartas' and (public.puede('cartas:editar') or public.puede('cartas:eliminar')));
create policy "borrar imagenes" on storage.objects for delete to authenticated
  using (bucket_id = 'cartas' and (public.puede('cartas:editar') or public.puede('cartas:eliminar')));
