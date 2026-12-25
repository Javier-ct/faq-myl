alter table cartas add column miniatura text not null default '';
-- para poder borrar imagenes que ya no se usan
create policy "ver imagenes" on storage.objects for select to authenticated
  using (bucket_id = 'cartas' and (public.puede('cartas:editar') or public.puede('cartas:eliminar')));
create policy "borrar imagenes" on storage.objects for delete to authenticated
  using (bucket_id = 'cartas' and (public.puede('cartas:editar') or public.puede('cartas:eliminar')));
