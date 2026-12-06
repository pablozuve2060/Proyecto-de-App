import { hoyTexto } from "./fechas";

//genera el pdf con el detalle de una consulta (para la vista previa y para la descarga)
//la librería jspdf se carga solo cuando se necesita, así no hace más pesado el inicio del sistema
//el pdf imita la pantalla de detalle: barra azul arriba, título, franja con los datos del paciente y la consulta como una ficha

//los mismos colores de estilos.css, en formato [rojo, verde, azul] que es el que entiende jspdf
const AZUL = [77, 182, 172];
const AZUL_CLARO = [224, 242, 240];
const AZUL_SUAVE = [240, 249, 248];
const BORDE = [188, 214, 210];
const LINEA = [214, 231, 228];
const TEXTO = [27, 35, 51];
const TEXTO_SUAVE = [90, 100, 120];

//jspdf solo sabe escribir letras latinas (con tildes y ñ), así que los otros símbolos se cambian por algo parecido
function limpiarTexto(texto) {
  return String(texto)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    //lo que no se pueda escribir (emojis, otros alfabetos) queda como "?"
    .replace(/[^\u0000-\u00FF]/gu, "?");
}

//el nombre del archivo: Consulta_Juan_Perez_29-09-2026.pdf
function nombreArchivo(paciente, consulta) {
  const nombre = paciente.nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return "Consulta_" + nombre + "_" + consulta.fecha.replace(/\//g, "-") + ".pdf";
}

//arma el documento
//- paciente y consulta: los datos que van en el documento
//- generadoPor: el nombre de quien lo exporta, sale al pie de la página
async function crearDocumento(paciente, consulta, generadoPor) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const anchoPagina = doc.internal.pageSize.getWidth();
  const altoPagina = doc.internal.pageSize.getHeight();
  const margen = 20;
  const anchoTabla = anchoPagina - margen * 2;

  //la barra azul de arriba con el nombre del sistema
  doc.setFillColor(...AZUL);
  doc.rect(0, 0, anchoPagina, 24, "F");
  doc.setTextColor(...TEXTO);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Historias Clínicas", margen, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Policlínico ULEAM", margen, 17);

  //el título centrado, con una línea azul debajo
  let y = 42;
  const titulo = "Detalle de consulta";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(titulo, anchoPagina / 2, y, { align: "center" });
  const anchoTitulo = doc.getTextWidth(titulo);
  doc.setDrawColor(...AZUL);
  doc.setLineWidth(0.8);
  doc.line((anchoPagina - anchoTitulo) / 2, y + 2.5, (anchoPagina + anchoTitulo) / 2, y + 2.5);

  //la franja azul clara con los datos del paciente (el tipo de sangre solo sale si el paciente lo tiene registrado)
  y = 52;
  doc.setFillColor(...AZUL_CLARO);
  doc.roundedRect(margen, y, anchoTabla, 11, 2, 2, "F");

  const datos = [
    ["Paciente:", paciente.nombre],
    ["Cédula:", paciente.cedula]
  ];
  if (paciente.tipoSangre) datos.push(["Tipo de sangre:", paciente.tipoSangre]);

  doc.setFontSize(10.5);
  let x = margen + 5;
  datos.forEach(function (dato) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...TEXTO);
    doc.text(dato[0], x, y + 7);
    x += doc.getTextWidth(dato[0]) + 2;
    doc.setFont("helvetica", "normal");
    const valor = limpiarTexto(dato[1]);
    doc.text(valor, x, y + 7);
    x += doc.getTextWidth(valor) + 10;
  });

  //la consulta como una ficha: el nombre del dato a la izquierda (sobre fondo azul suave) y el dato a la derecha
  //la fecha lleva la hora si la consulta la tiene (las registradas desde el sistema)
  const campos = [
    ["Fecha", consulta.fecha + (consulta.hora ? " - " + consulta.hora : "")],
    ["Médico", consulta.medico],
    ["Motivo", consulta.motivo],
    ["Diagnóstico", consulta.diagnostico],
    ["Tratamiento", consulta.tratamiento],
    ["Observaciones", consulta.observaciones]
  ];

  const anchoEtiqueta = 38;
  const anchoValor = anchoTabla - anchoEtiqueta - 10;
  const altoLinea = 5.6;
  y = 71;

  campos.forEach(function (campo) {
    //si el texto es largo se divide en varias líneas para que quepa en la celda
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    const lineas = doc.splitTextToSize(limpiarTexto(campo[1]), anchoValor);
    const alto = Math.max(12, lineas.length * altoLinea + 6.4);

    //si no cabe en lo que queda de la hoja, se pasa a una hoja nueva
    if (y + alto > altoPagina - 25) {
      doc.addPage();
      y = 25;
    }

    //celda del nombre del dato
    doc.setFillColor(...AZUL_SUAVE);
    doc.rect(margen, y, anchoEtiqueta, alto, "F");

    //borde de la fila
    doc.setDrawColor(...BORDE);
    doc.setLineWidth(0.2);
    doc.rect(margen, y, anchoTabla, alto);
    doc.setDrawColor(...LINEA);
    doc.line(margen + anchoEtiqueta, y, margen + anchoEtiqueta, y + alto);

    //nombre del dato
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...TEXTO_SUAVE);
    doc.text(campo[0], margen + 5, y + 7.5);

    //dato
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...TEXTO);
    doc.text(lineas, margen + anchoEtiqueta + 5, y + 7.5);

    y += alto;
  });

  //al pie de cada hoja: quién y cuándo lo generó, y el número de hoja
  const totalHojas = doc.getNumberOfPages();
  for (let i = 1; i <= totalHojas; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDE);
    doc.setLineWidth(0.3);
    doc.line(margen, altoPagina - 18, anchoPagina - margen, altoPagina - 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...TEXTO_SUAVE);
    doc.text("Generado el " + hoyTexto() + " por " + limpiarTexto(generadoPor), margen, altoPagina - 12);
    doc.text("Página " + i + " de " + totalHojas, anchoPagina - margen, altoPagina - 12, { align: "right" });
  }

  return doc;
}

//genera el pdf y lo descarga
export async function exportarConsultaPdf(paciente, consulta, generadoPor) {
  const doc = await crearDocumento(paciente, consulta, generadoPor);
  doc.save(nombreArchivo(paciente, consulta));
}

//genera el pdf sin descargarlo, para mostrarlo en la vista previa
//devuelve { url, nombre }: la dirección temporal desde donde se puede ver, y el nombre que tendría el archivo
//cuando ya no se necesite hay que llamar a liberarVistaPrevia(url), para que el navegador libere la memoria
export async function vistaPreviaConsultaPdf(paciente, consulta, generadoPor) {
  const doc = await crearDocumento(paciente, consulta, generadoPor);
  const url = URL.createObjectURL(doc.output("blob"));
  return { url: url, nombre: nombreArchivo(paciente, consulta) };
}

export function liberarVistaPrevia(url) {
  URL.revokeObjectURL(url);
}