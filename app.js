const $ = id => document.getElementById(id);
const limpiar = t => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function crear(etiqueta, texto = "", clase = "") {
  const e = document.createElement(etiqueta);
  e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}
function enlace(texto, href) {
  const a = crear("a", texto, "boton");
  a.href = href;
  return a;
}
function aviso(texto) {
  $("toast")?.remove();
  const t = crear("div", texto);
  t.id = "toast";
  t.setAttribute("role", "status");
  (document.querySelector("dialog[open]") || document.body).append(t);
  setTimeout(() => t.remove(), 4000);
}
// Quien esta conectado y que puede hacer (la base vuelve a comprobarlo)
const sesion = (async () => {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return {};
  const { data } = await db.from("autorizados").select("superusuario, permisos").eq("user_id", session.user.id).maybeSingle();
  const superusuario = !!data?.superusuario;
  return { user: session.user, superusuario, puede: p => superusuario || !!data?.permisos.includes(p) };
})();
sesion.then(s => {
  const barra = crear("nav");
  barra.id = "barra";
  barra.append(enlace("Inicio", "index.html"), enlace("Documentos", "documentos.html"));
  for (const [tabla, texto, href] of [["cartas", "+ Carta", "agregar.html"], ["interacciones", "+ Interacción", "interaccion.html"], ["notas", "+ Nota", "nota.html"]])
    if (s.puede?.(tabla + ":agregar")) barra.append(enlace(texto, href));
  if (s.superusuario) barra.append(enlace("Usuarios", "usuarios.html"));
  barra.append(enlace(s.user ? "👤 " + s.user.email : "Ingresar", "cuenta.html"));
  if (s.user) {
    const salir = crear("button", "Cerrar sesión");
    salir.onclick = async () => { await db.auth.signOut(); location.href = "index.html"; };
    barra.append(salir);
  }
  document.body.prepend(barra);
  const pendiente = sessionStorage.getItem("aviso");
  if (pendiente) { sessionStorage.removeItem("aviso"); aviso(pendiente); }
});
// Buscador de cartas para formularios: guarda el id elegido en un campo oculto
function buscador(caja, cartas, rotulo) {
  const nombre = caja.dataset.campo;
  const texto = crear("input");
  texto.type = "search";
  texto.placeholder = rotulo;
  texto.autocomplete = "off";
  const oculto = crear("input");
  oculto.type = "hidden";
  oculto.name = nombre;
  const opciones = crear("div", "", "opciones");
  const etiqueta = c => c.nombre + (c.edicion ? " (" + c.edicion + ")" : "");
  const elegir = c => { oculto.value = c.id; texto.value = etiqueta(c); opciones.replaceChildren(); };
  texto.oninput = () => {
    oculto.value = "";
    const q = limpiar(texto.value.trim());
    opciones.replaceChildren(...(q ? cartas.filter(c => limpiar(c.nombre).includes(q)).slice(0, 8) : []).map(c => {
      const b = crear("button", etiqueta(c));
      b.type = "button";
      b.onclick = () => elegir(c);
      return b;
    }));
  };
  caja.replaceChildren(texto, oculto, opciones);
  return { poner: id => { const c = cartas.find(x => x.id === id); if (c) elegir(c); }, limpiar: () => { texto.value = oculto.value = ""; } };
}
// Reduce y comprime una imagen antes de subirla (WebP, o JPEG si el navegador no puede)
async function comprimir(archivo, ancho) {
  const mapa = await createImageBitmap(archivo);
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.min(ancho, mapa.width);
  lienzo.height = Math.round(mapa.height * lienzo.width / mapa.width);
  lienzo.getContext("2d").drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  const a = tipo => new Promise(ok => lienzo.toBlob(ok, tipo, 0.8));
  const webp = await a("image/webp");
  return webp.type === "image/webp" ? webp : a("image/jpeg");
}
async function subirImagen(archivo, ancho) {
  const blob = await comprimir(archivo, ancho);
  const ruta = crypto.randomUUID() + "." + blob.type.split("/")[1];
  const { error } = await db.storage.from("cartas").upload(ruta, blob, { cacheControl: "31536000", contentType: blob.type });
  if (error) throw error;
  return db.storage.from("cartas").getPublicUrl(ruta).data.publicUrl;
}
async function borrarImagenes(...urls) {
  const rutas = urls.filter(Boolean).map(u => u.split("/cartas/").pop());
  if (rutas.length) await db.storage.from("cartas").remove(rutas);
}
