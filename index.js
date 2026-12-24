let cartas = [], edicion = null, abierta = null, yo = {};
function buscar() {
  const q = limpiar($("buscar").value.trim());
  // Sin busqueda ni filtro no se muestra ninguna carta
  const lista = !q && edicion === null ? [] : cartas
    .filter(c => limpiar(c.nombre).includes(q) && (!edicion || c.edicion === edicion)).slice(0, q ? 30 : 10);
  $("titulo").textContent = q ? "Resultados" : edicion === null ? "" : "Últimas 10: " + (edicion || "todas las ediciones");
  $("resultados").replaceChildren(...lista.map(c => {
    const b = crear("button", "", "carta");
    if (c.imagen) {
      const img = crear("img");
      img.src = c.imagen;
      img.alt = c.nombre;
      b.append(img);
    } else b.append(crear("b", c.nombre), crear("span", c.tipo));
    b.onclick = () => ver(c);
    return b;
  }));
  if (q && !lista.length) $("resultados").textContent = "No encontramos esa carta.";
}
function filtros() {
  const total = {"Espada Sagrada": 0, "Helénica": 0, "Hijos de Daana": 0, "Dominios de Ra": 0, "Drácula e Inferno": 0};
  cartas.forEach(c => c.edicion in total && total[c.edicion]++);
  $("ediciones").replaceChildren(...[["", cartas.length], ...Object.entries(total)].map(([nombre, n]) => {
    const b = crear("button", (nombre || "Todas") + " (" + n + ")");
    b.setAttribute("aria-pressed", edicion === nombre);
    b.onclick = () => { edicion = edicion === nombre ? null : nombre; filtros(); buscar(); };
    return b;
  }));
}
function acciones(pagina, tabla, id, pregunta) {
  const caja = crear("div", "", "acciones");
  if (!yo.autorizado) return caja;
  const borrar = crear("button", "Eliminar");
  borrar.onclick = async () => {
    if (!confirm(pregunta)) return;
    const { data, error } = await db.from(tabla).delete().eq("id", id).select("id");
    if (error || !data.length) return aviso("No se pudo eliminar.");
    if (tabla === "cartas") $("ficha").close();
    await cargar();
    if (tabla !== "cartas") await ver(abierta);
    aviso("✔ Eliminado correctamente.");
  };
  caja.append(enlace("Editar", pagina + "?id=" + id), borrar);
  return caja;
}
const fecha = f => f ? f.split("-").reverse().join("/") : "";
async function ver(c) {
  abierta = c;
  $("imagenFicha").hidden = !c.imagen;
  $("imagenFicha").src = c.imagen;
  $("imagenFicha").alt = c.nombre;
  $("nombre").textContent = c.nombre;
  $("datos").textContent = c.tipo + " " + c.edicion;
  $("habilidad").textContent = c.habilidad;
  $("editarCarta").replaceChildren(acciones("agregar.html", "cartas", c.id, "¿Eliminar la carta y todas sus interacciones y notas?"));
  $("interacciones").textContent = $("notas").textContent = "Cargando…";
  if (!$("ficha").open) $("ficha").showModal();
  const [i, n] = await Promise.all([
    db.from("interacciones").select().or(`carta_a.eq.${c.id},carta_b.eq.${c.id}`),
    db.from("notas").select().eq("carta_id", c.id).order("creada", { ascending: false })
  ]);
  if (abierta !== c) return;
  if (i.error || n.error) return aviso("No se pudo cargar la información.");
  $("interacciones").replaceChildren(...i.data.map(x => {
    const otra = cartas.find(o => o.id === (x.carta_a === c.id ? x.carta_b : x.carta_a));
    const d = crear("details", "", "fallo");
    const texto = crear("p");
    texto.append(crear("strong", x.respuesta ? x.respuesta + ". " : ""), x.explicacion);
    d.append(crear("summary", "Con " + (otra?.nombre || "otra carta") + ": " + x.pregunta), texto,
      crear("small", "Resolución: " + fecha(x.fecha_resolucion) + (x.fuente ? " · " + x.fuente : "")));
    if (otra) {
      const ir = crear("button", "Ver " + otra.nombre);
      ir.onclick = () => ver(otra);
      d.append(crear("br"), ir);
    }
    d.append(acciones("interaccion.html", "interacciones", x.id, "¿Eliminar esta interacción?"));
    return d;
  }));
  $("notas").replaceChildren(...n.data.map(x => {
    const d = crear("div", "", "fallo");
    d.append(crear("p", x.texto), crear("small", [fecha(x.fecha), x.fuente].filter(Boolean).join(" · ")),
      acciones("nota.html", "notas", x.id, "¿Eliminar esta nota?"));
    return d;
  }));
  if (!i.data.length) $("interacciones").textContent = "Sin interacciones.";
  if (!n.data.length) $("notas").textContent = "Sin notas.";
}
async function cargar() {
  const { data, error } = await db.from("cartas").select().order("creada", { ascending: false });
  if (error) return aviso("No se pudieron cargar las cartas.");
  cartas = data;
  filtros();
  buscar();
}
$("buscar").oninput = buscar;
$("cerrar").onclick = () => $("ficha").close();
$("ficha").onclick = e => { if (e.target === $("ficha")) $("ficha").close(); };
sesion.then(s => { yo = s; cargar(); });
