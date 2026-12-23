-- Primero crea tu usuario en Authentication > Users. Cambia el correo y ejecuta.
insert into autorizados (user_id, superusuario)
select id, true from auth.users where email = 'TU-CORREO@ejemplo.com'
on conflict (user_id) do update set superusuario = true;
