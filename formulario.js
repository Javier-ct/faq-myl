// Crear y editar cartas, interacciones y notas (?id= para editar)
(async () => {
  const f = document.querySelector("form");
  const tabla = f.dataset.tabla, nombre = f.dataset.nombre;
  const id = Number(new URLSearchParams(location.search).get("id"));
  if (!(await sesion).puede?.(tabla + (id ? ":editar" : ":agregar"))) return $("estado").textContent = "Tu cuenta no tiene permiso para esta acción.";
  const { data: cartas, error } = await db.from("cartas").select("id, nombre, edicion").order("nombre");
  if (error) return aviso("No se pudieron cargar las cartas.");
  const buscadores = {};
  f.querySelectorAll("[data-campo]").forEach(c => buscadores[c.dataset.campo] = buscador(c, cartas, c.dataset.rotulo));
  if (id) {
    const { data } = await db.from(tabla).select().eq("id", id).single();
    if (!data) return $("estado").textContent = "No se encontró lo que quieres editar.";
    for (const [campo, valor] of Object.entries(data)) {
      if (buscadores[campo]) buscadores[campo].poner(valor);
      else if (f.elements[campo]) f.elements[campo].value = valor ?? "";
    }
    document.querySelector("h1").textContent = "Editar " + nombre;
  }
  f.hidden = false;
  f.onsubmit = async e => {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(f));
    if (Object.keys(buscadores).some(k => !datos[k])) return aviso("Elige la carta desde la lista del buscador.");
    if (tabla === "interacciones" && datos.carta_a === datos.carta_b) return aviso("Elige dos cartas distintas.");
    if (datos.fecha === "") datos.fecha = null;
    const boton = e.submitter;
    boton.disabled = true;
    try {
      const archivo = $("foto")?.files[0];
      if (archivo) {
        const ruta = crypto.randomUUID() + "." + archivo.type.split("/")[1];
        const subida = await db.storage.from("cartas").upload(ruta, archivo);
        if (subida.error) throw subida.error;
        datos.imagen = db.storage.from("cartas").getPublicUrl(ruta).data.publicUrl;
      }
      const r = await (id ? db.from(tabla).update(datos).eq("id", id) : db.from(tabla).insert(datos)).select("id");
      if (r.error) throw r.error;
      if (!r.data.length) throw new Error("No tienes permiso.");
      const listo = "✔ Se guardó la " + nombre + " correctamente.";
      if (id) { sessionStorage.setItem("aviso", listo); location.href = "index.html"; return; }
      f.reset();
      Object.values(buscadores).forEach(b => b.limpiar());
      aviso(listo);
    } catch (error) {
      aviso("No se guardó: " + error.message);
    } finally {
      boton.disabled = false;
    }
  };
})();
