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
