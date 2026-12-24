// Edge Function "usuarios": corre en Supabase, la clave de servicio nunca llega al navegador
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*", // cambialo por https://TU-USUARIO.github.io
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const responder = (datos: unknown, status = 200) =>
  Response.json(datos, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Solo sigue si quien llama es superusuario
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return responder({ error: "Inicia sesion" }, 401);
  const yo = await admin.from("autorizados").select("superusuario").eq("user_id", user.id).maybeSingle();
  if (!yo.data?.superusuario) return responder({ error: "No tienes permiso" }, 403);

  const { accion, email, password, id, permisos: nuevos } = await req.json();
  let error = null;
  if (accion === "crear") {
    if (!password || password.length < 12) return responder({ error: "Minimo 12 caracteres" }, 400);
    ({ error } = await admin.auth.admin.createUser({ email, password, email_confirm: true }));
  } else if (accion === "permisos") {
    const validos = ["cartas", "interacciones", "notas"].flatMap((t) => ["agregar", "editar", "eliminar"].map((a) => `${t}:${a}`));
    const elegidos = validos.filter((p) => Array.isArray(nuevos) && nuevos.includes(p));
    const destino = await admin.from("autorizados").select("superusuario").eq("user_id", id).maybeSingle();
    if (destino.error || destino.data?.superusuario) return responder({ error: "No se puede cambiar" }, 400);
    ({ error } = await admin.from("autorizados").upsert({ user_id: id, permisos: elegidos }));
  } else if (accion === "eliminar") {
    const destino = await admin.from("autorizados").select("superusuario").eq("user_id", id).maybeSingle();
    if (destino.error || id === user.id || destino.data?.superusuario) return responder({ error: "No se puede eliminar" }, 400);
    ({ error } = await admin.auth.admin.deleteUser(id));
  }
  if (error) return responder({ error: error.message }, 400);

  const lista = await admin.auth.admin.listUsers({ perPage: 200 });
  const permisos = await admin.from("autorizados").select("user_id, superusuario, permisos");
  if (lista.error || permisos.error) return responder({ error: "No se pudo leer la lista" }, 500);
  return responder({
    usuarios: lista.data.users.map((u) => {
      const p = permisos.data.find((x) => x.user_id === u.id);
      return { id: u.id, email: u.email, permisos: p?.permisos ?? [], superusuario: !!p?.superusuario };
    }),
  });
});
