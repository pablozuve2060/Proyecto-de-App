//convierte un texto "dd/mm/aaaa" en una fecha, para poder compararla con otras
export function aFecha(texto) {
  const partes = texto.trim().split("/").map(Number);
  return new Date(partes[2], partes[1] - 1, partes[0]);
}

//la fecha de hoy escrita como "dd/mm/aaaa"
export function hoyTexto() {
  const hoy = new Date();
  const dia = String(hoy.getDate()).padStart(2, "0");
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  return dia + "/" + mes + "/" + hoy.getFullYear();
}
