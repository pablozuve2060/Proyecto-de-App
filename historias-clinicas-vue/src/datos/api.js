import { sesion, cerrarSesion } from "../stores/sesion";
import {
  limpiar, validarNombrePaciente, validarCedula, validarFechaNacimiento, validarTipoSangre, validarTelefono,
  textoClinico, validarUsuarioNuevo, validarContrasenaNueva, validarRol
} from "../utils/validaciones";

//aquí está todo lo que guarda y lee los datos del sistema
//- los datos se guardan en el navegador (localStorage): pacientes, consultas y usuarios
//- las pantallas no tocan localStorage directamente: llaman a las funciones de este archivo
//- todas las funciones devuelven siempre lo mismo
//    { ok: true, datos: ... }    si salió bien
//    { ok: false, error: "..." } si algo falló (el mensaje ya viene listo para mostrarse)
//- también se consulta una api online (MedlinePlus) para la información del diagnóstico
//
//ojo: con localStorage no hay servidor, así que los permisos por rol se revisan aquí, en el navegador
//(cualquiera que sepa usar las herramientas del navegador podría saltárselos)

const CLAVE_DATOS = "historiasClinicas:datos";
//si algún día cambia la forma de los datos, se sube este número
const VERSION = 1;
const ZONA = "America/Guayaquil";

//datos de la consulta
const MAXIMO_TEXTO_CLINICO = 100;

//quita las tildes y las mayúsculas para comparar ("Pérez" queda igual que "perez")
function normalizar(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

//---------- contraseñas ----------
//las contraseñas nunca se guardan como texto: se guarda un hash (PBKDF2 con sal) con la librería de criptografía del navegador

function aBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function deBase64(texto) {
  return Uint8Array.from(atob(texto), function (c) {
    return c.charCodeAt(0);
  });
}

async function derivar(contrasena, sal) {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(contrasena), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", salt: sal, iterations: 120000, hash: "SHA-256" }, clave, 256);
}

//devuelve "sal:hash" en base64
async function hashear(contrasena) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return aBase64(sal) + ":" + aBase64(await derivar(contrasena, sal));
}

async function coincide(contrasena, guardado) {
  if (!guardado) return false;
  const partes = guardado.split(":");
  return aBase64(await derivar(contrasena, deBase64(partes[0]))) === partes[1];
}

//---------- guardado en el navegador ----------

//lee lo guardado, o null si no hay nada (o no se entiende)
function leer() {
  try {
    const texto = localStorage.getItem(CLAVE_DATOS);
    if (!texto) return null;
    const datos = JSON.parse(texto);
    return datos.version === VERSION ? datos : null;
  } catch (error) {
    return null;
  }
}

//guarda los datos; devuelve false si el navegador no deja guardar (por ejemplo, si el almacenamiento está lleno o bloqueado)
function guardar(datos) {
  try {
    localStorage.setItem(CLAVE_DATOS, JSON.stringify(datos));
    return true;
  } catch (error) {
    return false;
  }
}

const ERROR_GUARDAR = "No se pudo guardar en el navegador. Revisa que el almacenamiento no esté bloqueado o lleno.";

//los datos de prueba con los que empieza el sistema (la primera vez, o si se borró el almacenamiento del navegador)
//los 4 usuarios del wireframe no tienen contraseña (hash null): solo llenan la tabla y no pueden iniciar sesión
async function crearDatosIniciales() {
  function usuario(nombreUsuario, hash, rol, nombre, activo, predeterminado) {
    return { usuario: nombreUsuario, hash: hash, rol: rol, nombre: nombre, activo: activo, predeterminado: predeterminado };
  }

  function consulta(id, fecha, medico, motivo, diagnostico, tratamiento, observaciones) {
    return { id: id, fecha: fecha, hora: null, medico: medico, medicoUsuario: null, motivo: motivo, diagnostico: diagnostico, tratamiento: tratamiento, observaciones: observaciones };
  }

  const usuarios = [
    usuario("admin", await hashear("Admin123"), "administrador", "Admin. Alfredo Caicedo", true, true),
    usuario("medico", await hashear("Medico123"), "medico", "Dr. Juan Pérez", true, false),
    usuario("recepcion", await hashear("Recepcion123"), "recepcion", "Recep. Julio Rodríguez", true, false),
    usuario("María Solórzano", null, "medico", "María Solórzano", true, false),
    usuario("Paúl Gonzalez", null, "recepcion", "Paúl Gonzalez", true, false),
    usuario("Julián Valencia", null, "recepcion", "Julián Valencia", false, false),
    usuario("Carlos Luna", null, "medico", "Carlos Luna", true, false)
  ];

  const pacientes = [
    {
      nombre: "Juan Pérez", cedula: "0123456789", nacimiento: "15/03/1990", tipoSangre: "O+", telefono: "0991112233",
      consultas: [
        consulta(1, "01/10/2026", "Dr. Zuñiga", "Fiebre", "Gripe", "Reposo",
          "Fiebre de 38 °C desde el día anterior, sin otros síntomas. Se recomienda reposo e hidratación."),
        consulta(2, "29/09/2026", "Dra. Alvarez", "Dolor de cabeza", "Migraña", "Analgésicos",
          "El paciente refiere dolor de cabeza intenso desde hace dos días, sin fiebre. Control en una semana si los síntomas continúan."),
        consulta(3, "20/09/2026", "Dr. Caicedo", "Revisión preventiva", "Saludable", "Recomendaciones",
          "Examen general sin hallazgos. Se dan recomendaciones de alimentación y actividad física."),
        consulta(4, "17/09/2026", "Dra. Bravo", "Dolor de garganta", "Gripe", "Reposo y beber líquidos",
          "Molestia al tragar desde hace tres días. Sin dificultad para respirar.")
      ]
    },
    //este paciente no tiene consultas, sirve para probar el mensaje de historial vacío
    { nombre: "Juan Vélez", cedula: "1234567890", nacimiento: "02/11/1985", tipoSangre: "A+", telefono: "0984445566", consultas: [] },
    //mismo nombre que el primer paciente pero otra cédula, así se distinguen por la cédula
    { nombre: "Juan Pérez", cedula: "0987654321", nacimiento: "20/07/2001", tipoSangre: "B+", telefono: "0977778899", consultas: [] },
    {
      nombre: "Alexis Gómez", cedula: "1122334455", nacimiento: "09/01/1998", tipoSangre: "O-", telefono: "0961231234",
      consultas: [
        consulta(1, "12/10/2026", "Dr. Caicedo", "Dolor de espalda", "Contractura muscular", "Relajante muscular",
          "Dolor lumbar tras cargar peso. Se recomienda reposo relativo y calor local."),
        consulta(2, "03/10/2026", "Dra. Bravo", "Chequeo general", "Saludable", "Ninguno", "Sin hallazgos relevantes en el examen.")
      ]
    },
    {
      nombre: "María Cedeño", cedula: "1312345679", nacimiento: "30/05/1975", tipoSangre: "AB+", telefono: "052612345",
      consultas: [
        consulta(1, "05/10/2026", "Dra. Alvarez", "Control de presión", "Presión normal", "Ninguno",
          "Presión arterial dentro de los valores normales. Próximo control en seis meses.")
      ]
    }
  ];

  return { version: VERSION, usuarios: usuarios, pacientes: pacientes };
}

//abre los datos guardados (y si no había nada, los crea con los datos de prueba)
async function abrir() {
  let datos = leer();
  if (!datos) {
    datos = await crearDatosIniciales();
    guardar(datos);
  }
  return datos;
}

//copia del usuario sin el hash (esto es lo único que sale hacia las pantallas)
function publico(u) {
  return { usuario: u.usuario, nombre: u.nombre, rol: u.rol, activo: u.activo, predeterminado: u.predeterminado };
}

function error(mensaje) {
  return { ok: false, error: mensaje };
}

function exito(datos) {
  return { ok: true, datos: datos };
}

const SIN_PERMISO = "No tienes permiso para esta acción.";

//el usuario que tiene la sesión abierta, tal como está guardado ahora (null si no hay sesión o ya no existe)
function usuarioActual(datos) {
  if (!sesion.usuario) return null;
  return datos.usuarios.find(function (u) {
    return u.usuario === sesion.usuario.usuario;
  }) || null;
}

//---------- usuarios y sesión ----------

//revisa el usuario y la contraseña
//devuelve { ok: true, datos: { token, usuario } } o { ok: false, error }
export async function iniciarSesion(usuario, contrasena) {
  const datos = await abrir();
  const buscado = normalizar(usuario);

  //el usuario no distingue mayúsculas ni tildes, la contraseña sí
  let encontrado = null;
  for (const u of datos.usuarios) {
    if (normalizar(u.usuario) === buscado && (await coincide(contrasena, u.hash))) {
      encontrado = u;
      break;
    }
  }
  if (!encontrado) return error("Usuario o contraseña incorrectos.");
  if (!encontrado.activo) return error("Tu cuenta está suspendida. Contacta al administrador.");

  //el token solo marca que hay una sesión abierta en esta pestaña
  return exito({ token: crypto.randomUUID(), usuario: publico(encontrado) });
}

//revisa que la sesión siga válida (y trae el usuario tal como está ahora, con su rol de verdad)
//si la cuenta fue suspendida o ya no existe, cierra la sesión
export async function revisarSesion() {
  const datos = await abrir();
  const u = usuarioActual(datos);

  if (!u) {
    cerrarSesion("expirada");
    return error("Sesión no válida.");
  }
  if (!u.activo) {
    cerrarSesion("suspendida");
    return error("Tu cuenta fue suspendida. Contacta al administrador.");
  }
  return exito({ usuario: publico(u) });
}

export async function listarUsuarios() {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "administrador") return error(SIN_PERMISO);

  return exito(datos.usuarios.map(publico));
}

export async function crearUsuario(valores) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "administrador") return error(SIN_PERMISO);

  const usuario = limpiar(valores.usuario);
  const contrasena = valores.contrasena;
  const rol = valores.rol;

  //las mismas reglas de las pantallas (más el largo máximo)
  let fallo = validarUsuarioNuevo(usuario) || validarContrasenaNueva(contrasena) || validarRol(rol);
  if (!fallo && usuario.length > 50) fallo = "El usuario no puede tener más de 50 caracteres.";
  if (!fallo && contrasena.length > 50) fallo = "La contraseña no puede tener más de 50 caracteres.";
  if (!fallo && rol !== "medico" && rol !== "recepcion") fallo = "Selecciona un rol válido.";
  if (fallo) return error(fallo);

  //no puede haber dos usuarios con el mismo nombre
  const buscado = normalizar(usuario);
  const repetido = datos.usuarios.some(function (u) {
    return normalizar(u.usuario) === buscado || normalizar(u.nombre) === buscado;
  });
  if (repetido) return error("Ya existe un usuario con ese nombre.");

  datos.usuarios.push({
    usuario: usuario, hash: await hashear(contrasena), rol: rol, nombre: usuario, activo: true, predeterminado: false
  });
  return guardar(datos) ? exito({ ok: true }) : error(ERROR_GUARDAR);
}

//suspende al usuario si está activo, o lo habilita si está suspendido
export async function cambiarEstadoUsuario(nombreUsuario) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "administrador") return error(SIN_PERMISO);

  const u = datos.usuarios.find(function (x) {
    return x.usuario === nombreUsuario;
  });
  if (!u) return error("No se encontró al usuario.");
  if (u.predeterminado) return error("La cuenta de administrador predeterminada no se puede suspender.");

  u.activo = !u.activo;
  return guardar(datos) ? exito({ ok: true }) : error(ERROR_GUARDAR);
}

//---------- pacientes ----------

//busca los pacientes que coinciden con lo que se escribió (devuelve solo nombre y cédula)
//- si son puros números, busca las cédulas que empiecen con esos números
//- si son letras, busca los nombres que tengan ese texto en cualquier parte
//- si no se escribió nada, no hay resultados
export async function buscarPacientes(texto) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "medico") return error(SIN_PERMISO);

  const consulta = normalizar(texto);
  if (consulta === "") return exito([]);

  const porCedula = /^\d+$/.test(consulta);
  const encontrados = datos.pacientes.filter(function (p) {
    return porCedula ? p.cedula.indexOf(consulta) === 0 : normalizar(p.nombre).indexOf(consulta) !== -1;
  });
  return exito(
    encontrados.map(function (p) {
      return { nombre: p.nombre, cedula: p.cedula };
    })
  );
}

//un paciente con todas sus consultas
export async function obtenerPaciente(cedula) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "medico") return error(SIN_PERMISO);

  const paciente = datos.pacientes.find(function (p) {
    return p.cedula === cedula;
  });
  return paciente ? exito(structuredClone(paciente)) : error("No se encontró al paciente.");
}

//guarda un paciente nuevo
export async function registrarPaciente(valores) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "recepcion") return error(SIN_PERMISO);

  const nombre = limpiar(valores.nombre);
  const cedula = valores.cedula.trim();
  const nacimiento = valores.nacimiento.trim();
  const tipoSangre = valores.tipoSangre;
  //el teléfono se guarda sin espacios ni guiones
  const telefono = valores.telefono.replace(/[\s-]/g, "");

  //las mismas reglas de las pantallas
  const fallo =
    validarNombrePaciente(nombre) || validarCedula(cedula) || validarFechaNacimiento(nacimiento) ||
    validarTipoSangre(tipoSangre) || validarTelefono(telefono);
  if (fallo) return error(fallo);

  //no puede haber dos pacientes con la misma cédula
  const repetida = datos.pacientes.some(function (p) {
    return p.cedula === cedula;
  });
  if (repetida) return error("Ya existe un paciente registrado con esa cédula.");

  datos.pacientes.push({ nombre: nombre, cedula: cedula, nacimiento: nacimiento, tipoSangre: tipoSangre, telefono: telefono, consultas: [] });
  return guardar(datos) ? exito({ ok: true }) : error(ERROR_GUARDAR);
}

//la fecha y la hora de ahora, en hora de Ecuador: { fecha: "dd/mm/aaaa", hora: "hh:mm" }
function ahoraEcuador() {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false
  }).formatToParts(new Date());

  const p = {};
  partes.forEach(function (parte) {
    p[parte.type] = parte.value;
  });
  //a medianoche algunos navegadores escriben "24" en vez de "00"
  const hora = p.hour === "24" ? "00" : p.hour;
  return { fecha: p.day + "/" + p.month + "/" + p.year, hora: hora + ":" + p.minute };
}

//guarda una consulta nueva en el historial del paciente
//el médico, la fecha y la hora no se piden: salen de la sesión y del reloj
export async function registrarConsulta(cedula, valores) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "medico") return error(SIN_PERMISO);

  const paciente = datos.pacientes.find(function (p) {
    return p.cedula === cedula;
  });
  if (!paciente) return error("No se encontró al paciente.");

  const motivo = limpiar(valores.motivo);
  const diagnostico = limpiar(valores.diagnostico);
  const tratamiento = limpiar(valores.tratamiento);
  const observaciones = limpiar(valores.observaciones);

  //las mismas reglas de las pantallas (más el largo máximo)
  let fallo =
    textoClinico("el motivo de consulta", 5, true)(motivo) || textoClinico("el diagnóstico", 3, true)(diagnostico) ||
    textoClinico("el tratamiento", 5, true)(tratamiento) || textoClinico("las observaciones", 5, true)(observaciones);
  if (!fallo && [motivo, diagnostico, tratamiento, observaciones].some((t) => t.length > MAXIMO_TEXTO_CLINICO)) {
    fallo = "Ningún campo puede tener más de " + MAXIMO_TEXTO_CLINICO + " caracteres.";
  }
  if (fallo) return error(fallo);

  //el número de la consulta es el siguiente al más alto que ya tiene el paciente
  let id = 1;
  paciente.consultas.forEach(function (c) {
    id = Math.max(id, c.id + 1);
  });

  const ahora = ahoraEcuador();
  const consulta = {
    id: id, fecha: ahora.fecha, hora: ahora.hora, medico: yo.nombre, medicoUsuario: yo.usuario,
    motivo: motivo, diagnostico: diagnostico, tratamiento: tratamiento, observaciones: observaciones
  };
  paciente.consultas.push(consulta);
  return guardar(datos) ? exito(structuredClone(consulta)) : error(ERROR_GUARDAR);
}

//---------- estadísticas ----------

//los totales para la pantalla de estadísticas del administrador
//- medicos: cuántos usuarios son médicos
//- pacientes: cuántos pacientes están registrados
//- historias: cuántas consultas hay registradas entre todos los pacientes
export async function totalesDelSistema() {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "administrador") return error(SIN_PERMISO);

  return exito({
    medicos: datos.usuarios.filter((u) => u.rol === "medico").length,
    pacientes: datos.pacientes.length,
    historias: datos.pacientes.reduce((total, p) => total + p.consultas.length, 0)
  });
}

//---------- información de salud (api online de MedlinePlus) ----------
//MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.) es gratis y no pide clave
//documentación: https://medlineplus.gov/about/developers/webservices/
//
//reglas de uso que pide MedlinePlus, y cómo se cumplen aquí:
//- guardar los resultados de 12 a 24 horas -> se guardan 12 horas en el navegador
//- mandar el parámetro tool -> se manda
//- decir que la información es de MedlinePlus.gov -> la respuesta lleva la fuente y la pantalla la muestra
//
//la petición va a /ws/query de esta misma página, y ahí (en vercel.json, o en vite.config.js mientras se programa)
//se reenvía a wsearch.nlm.nih.gov. Así el navegador no tiene problemas de CORS

const URL_SALUD = "/ws/query";
const HORAS_EN_MEMORIA = 12;
const MAXIMO_TEMAS = 5;
const LARGO_RESUMEN = 3000;
const PREFIJO_SALUD = "historiasClinicas:salud:";

//palabras que no dicen nada del tema (para comparar solo las palabras importantes)
const PALABRAS_VACIAS = ["de", "del", "la", "el", "los", "las", "y", "e", "o", "u", "en", "con", "por", "para", "a", "al", "un", "una", "sin", "sobre"];

//las palabras importantes de un texto, sin tildes ni mayúsculas (por ejemplo "Dolor de cabeza" -> dolor, cabeza)
function palabrasClave(texto) {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter(function (p) {
      return p !== "" && !PALABRAS_VACIAS.includes(p);
    });
}

//dos palabras son "la misma" si son iguales o una empieza con la otra (así "migraña" coincide con "migrañas")
//las palabras cortas (como "tos") solo cuentan si son idénticas, para no juntar cosas distintas
function mismaPalabra(a, b) {
  if (a.length < 4 || b.length < 4) return a === b;
  return a.startsWith(b) || b.startsWith(a);
}

//cuántas palabras del diagnóstico aparecen en un nombre del tema
function coincidencias(diagnostico, nombre) {
  const palabrasNombre = palabrasClave(nombre);
  return diagnostico.filter(function (palabra) {
    return palabrasNombre.some(function (otra) {
      return mismaPalabra(palabra, otra);
    });
  }).length;
}

//saca solo el texto de un elemento xml (sin las etiquetas), dejando un salto de línea entre párrafos y listas
function textoDe(nodo) {
  let texto = "";
  nodo.childNodes.forEach(function (hijo) {
    if (hijo.nodeType === 3 || hijo.nodeType === 4) {
      texto += hijo.nodeValue;
    } else if (hijo.nodeType === 1) {
      const bloque = ["p", "br", "li", "ul", "ol", "div"].includes(hijo.nodeName.toLowerCase());
      texto += (bloque ? "\n" : "") + textoDe(hijo) + (bloque ? "\n" : "");
    }
  });
  return texto;
}

//limpia un texto de MedlinePlus: quita las etiquetas html que hayan quedado y arregla los espacios
//- las etiquetas de bloque (<p>, <br>, <li>...) cuentan como salto de párrafo
//- las demás (como <span> de las palabras resaltadas) se quitan sin dejar nada, porque van en medio de una frase
//- conParrafos: si es true, los párrafos quedan separados por una línea en blanco; si es false, todo va en una sola línea
function limpiarTexto(texto, conParrafos) {
  const limpio = texto
    .replace(/<\/?(p|br|li|ul|ol|div)(\s[^>]*)?\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/[ \t\v\f\r]+/g, " ");

  if (!conParrafos) return limpio.replace(/\s+/g, " ").trim();
  return limpio.replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n").replace(/\n/g, "\n\n").trim();
}

//corta el resumen en una palabra completa y le pone "..." si era más largo
function acortar(texto) {
  if (texto.length <= LARGO_RESUMEN) return texto;
  const corte = texto.lastIndexOf(" ", LARGO_RESUMEN);
  return texto.substring(0, corte > 0 ? corte : LARGO_RESUMEN) + "...";
}

//lee el xml de MedlinePlus y se queda con los temas: título, resumen y enlace (null si el xml no se entiende)
function leerTemas(xml) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) return null;

  const temas = [];
  const documentos = doc.getElementsByTagName("document");
  for (let i = 0; i < documentos.length && temas.length < MAXIMO_TEMAS; i++) {
    const documento = documentos[i];

    //solo se aceptan enlaces a medlineplus.gov (así no se puede colar un enlace raro en la pantalla)
    const url = documento.getAttribute("url") || "";
    if (!url.startsWith("https://medlineplus.gov/")) continue;

    let titulo = "";
    let resumen = "";
    let fragmento = "";
    //otros nombres con los que MedlinePlus conoce el tema (solo sirven para comparar, no se muestran)
    const alternos = [];
    const contenidos = documento.getElementsByTagName("content");
    for (let j = 0; j < contenidos.length; j++) {
      const nombre = contenidos[j].getAttribute("name") || "";
      const texto = textoDe(contenidos[j]);
      if (nombre === "title" && titulo === "") titulo = limpiarTexto(texto, false);
      else if (nombre.toLowerCase() === "fullsummary" && resumen === "") resumen = limpiarTexto(texto, true);
      else if (nombre === "snippet" && fragmento === "") fragmento = limpiarTexto(texto, true);
      else if (nombre.toLowerCase() === "alttitle") alternos.push(limpiarTexto(texto, false));
    }
    if (titulo === "") continue;
    //si el tema no trae resumen, se usa el fragmento que arma el buscador
    if (resumen === "") resumen = fragmento;

    temas.push({ titulo: titulo, resumen: acortar(resumen), url: url, alternos: alternos });
  }
  return temas;
}

//de todos los temas que devolvió MedlinePlus, se queda con uno solo: el que de verdad se refiere al diagnóstico
//(el buscador de MedlinePlus también devuelve temas donde el diagnóstico solo se menciona de pasada, por ejemplo
//"Escalofríos" trae infecciones por estafilococo; mostrar eso sería engañar, así que en ese caso no se muestra nada)
//- se compara el diagnóstico con el título del tema y con sus otros nombres
//- 1 o 2 palabras importantes: tienen que aparecer todas; 3 o más: puede faltar una
//- si hay un tema con el título exactamente igual (sin importar tildes ni mayúsculas), ese gana
//- entre los demás, gana el que coincide con más palabras; si empatan, el primero (MedlinePlus los ordena por relevancia)
//devuelve una lista con ese tema, o vacía si ninguno se refiere al diagnóstico
function elegirMejor(temas, termino) {
  const diagnostico = palabrasClave(termino);
  if (temas.length === 0 || diagnostico.length === 0) return [];

  const minimo = diagnostico.length <= 2 ? diagnostico.length : diagnostico.length - 1;
  const buscado = normalizar(termino);

  let mejor = null;
  let mejorPuntaje = 0;
  for (const tema of temas) {
    //un título igual al diagnóstico es lo mejor que puede pasar
    if (normalizar(tema.titulo) === buscado) {
      mejor = tema;
      break;
    }

    //se mira el título y los otros nombres, y se toma el que más coincide
    let puntaje = coincidencias(diagnostico, tema.titulo);
    tema.alternos.forEach(function (alterno) {
      puntaje = Math.max(puntaje, coincidencias(diagnostico, alterno));
    });
    if (puntaje >= minimo && puntaje > mejorPuntaje) {
      mejor = tema;
      mejorPuntaje = puntaje;
    }
  }

  //la lista de otros nombres era solo para comparar, no sale hacia la pantalla
  return mejor ? [{ titulo: mejor.titulo, resumen: mejor.resumen, url: mejor.url }] : [];
}

//busca el texto en MedlinePlus (en español) y devuelve { termino, fuente, resultados: [ { titulo, resumen, url } ] }
//resultados trae un solo tema (el que mejor coincide con lo buscado), o ninguno si MedlinePlus no encontró nada
export async function buscarInformacionSalud(texto) {
  const datos = await abrir();
  const yo = usuarioActual(datos);
  if (!yo || yo.rol !== "medico") return error(SIN_PERMISO);

  const termino = limpiar(texto);
  if (termino === "") return error("Escribe qué quieres buscar.");
  if (termino.length > 100) return error("La búsqueda no puede tener más de 100 caracteres.");

  //si ya se pidió hace poco, se responde desde lo guardado
  const clave = PREFIJO_SALUD + normalizar(termino);
  try {
    const guardado = JSON.parse(localStorage.getItem(clave));
    if (guardado && guardado.vence > Date.now()) {
      return exito({ termino: termino, fuente: "MedlinePlus.gov", resultados: guardado.temas });
    }
  } catch (e) {
    //lo guardado no se entiende: se pide de nuevo
  }

  const noDisponible = "No se pudo consultar MedlinePlus en este momento. Inténtalo de nuevo más tarde.";
  let xml;
  try {
    const direccion =
      URL_SALUD + "?db=healthTopicsSpanish&term=" + encodeURIComponent(termino) +
      "&retmax=" + MAXIMO_TEMAS + "&rettype=brief&tool=historias-clinicas-uleam";
    const respuesta = await fetch(direccion);
    if (!respuesta.ok) return error(noDisponible);
    xml = await respuesta.text();
  } catch (e) {
    return error(noDisponible);
  }

  const todos = leerTemas(xml);
  if (todos === null) return error("MedlinePlus respondió algo que no se pudo leer. Inténtalo de nuevo más tarde.");

  const temas = elegirMejor(todos, termino);
  try {
    localStorage.setItem(clave, JSON.stringify({ vence: Date.now() + HORAS_EN_MEMORIA * 3600000, temas: temas }));
  } catch (e) {
    //si no se puede guardar, igual se muestra el resultado
  }
  return exito({ termino: termino, fuente: "MedlinePlus.gov", resultados: temas });
}