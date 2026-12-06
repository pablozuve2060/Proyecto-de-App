//cómo se escribe el nombre de un usuario en pantalla
//- los de recepción siempre salen como "Recepcion. Nombre" (aunque se hayan guardado como "Recep. Nombre" o solo con el nombre)
//- los demás salen tal como están guardados (por ejemplo "Dr. Juan Pérez")
export function nombreMostrado(usuario) {
  if (usuario.rol !== "recepcion") return usuario.nombre;

  //se quita el "Recep." o "Recepcion." del inicio si ya lo tiene, para no repetirlo
  const sinPrefijo = usuario.nombre.replace(/^recep(ci[oó]n)?\.?\s+/i, "");
  return "Recepcion. " + sinPrefijo;
}