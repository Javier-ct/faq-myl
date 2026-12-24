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
  const { data } = await db.from("autorizados").select("superusuario").eq("user_id", session.user.id).maybeSingle();
  return { user: session.user, autorizado: !!data, superusuario: !!data?.superusuario };
})();
sesion.then(s => {
  const barra = crear("nav");
  barra.id = "barra";
  barra.append(enlace("Inicio", "index.html"));
  if (s.autorizado) barra.append(enlace("+ Carta", "agregar.html"), enlace("+ Interacción", "interaccion.html"), enlace("+ Nota", "nota.html"));
  if (s.superusuario) barra.append(enlace("Usuarios", "usuarios.html"));
  barra.append(enlace(s.user ? "👤 " + s.user.email : "Ingresar", "cuenta.html"));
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
