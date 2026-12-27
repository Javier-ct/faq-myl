function abrir(doc, boton) {
  $("visor").hidden = false;
  $("marco").src = doc.archivo;
  $("marco").title = doc.titulo;
  $("nueva").href = doc.archivo;
  [...$("lista").children].forEach(b => b.setAttribute("aria-pressed", b === boton));
}
$("lista").replaceChildren(...DOCUMENTOS.map(doc => {
  const b = crear("button", doc.titulo);
  b.onclick = () => abrir(doc, b);
  return b;
}));
if (!DOCUMENTOS.length) $("lista").textContent = "Todavía no hay documentos.";
