import { sesion, cerrarSesion } from "../stores/sesion";

//aquí está todo lo que habla con la api en java
//las pantallas no usan fetch directamente: llaman a llamar() y siempre reciben lo mismo
//  { ok: true, datos: ... }   si salió bien
//  { ok: false, error: "..." } si algo falló (el mensaje ya viene listo para mostrarse)

//hace una petición a la api
//- metodo: "GET" o "POST"
//- ruta: por ejemplo "/api/usuarios"
//- cuerpo: lo que se envía (se manda como json), o nada
export async function llamar(metodo, ruta, cuerpo) {
  const cabeceras = { "Content-Type": "application/json" };
  //si hay sesión, se manda el token para que la api sepa quién es
  if (sesion.token) cabeceras.Authorization = "Bearer " + sesion.token;

  let respuesta;
  try {
    respuesta = await fetch(ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    });
  } catch (error) {
    //no hubo respuesta: el servidor está apagado o no se alcanza
    return { ok: false, error: "No se pudo conectar con el servidor. Revisa que la API esté encendida." };
  }

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch (error) {
    //la respuesta no traía json
  }

  //si había sesión y la api dice que ya no sirve (401), o que la cuenta fue suspendida (403 en /api/sesion), se cierra aquí también
  //(el login también puede dar 401 o 403 pero ahí todavía no hay sesión, y esos errores se muestran normal)
  if (sesion.token && (respuesta.status === 401 || (respuesta.status === 403 && datos && /suspendida/.test(datos.error || "")))) {
    cerrarSesion(respuesta.status === 401 ? "expirada" : "suspendida");
  }

  //502, 503 y 504 los manda el servicio de internet cuando la API todavía no responde (por ejemplo, si estaba apagada por no usarse y está despertando)
  if (!respuesta.ok && [502, 503, 504].includes(respuesta.status) && !(datos && datos.error)) {
    return { ok: false, error: "El servidor está iniciando. Espera un minuto e inténtalo de nuevo." };
  }

  if (!respuesta.ok) {
    return { ok: false, error: (datos && datos.error) || "Ocurrió un error en el servidor." };
  }
  return { ok: true, datos: datos };
}

//despierta la API si estaba apagada (los servicios gratis de internet apagan lo que no se usa y tardan en volver a encenderlo)
//se llama al abrir el login, para que cuando la persona termine de escribir su usuario la API ya esté lista; no importa la respuesta
export function despertarServidor() {
  fetch("/api/estado").catch(function () {});
}

//usuarios y sesión

//revisa el usuario y la contraseña
//devuelve { ok: true, datos: { token, usuario } } o { ok: false, error }
export function iniciarSesion(usuario, contrasena) {
  return llamar("POST", "/api/login", { usuario: usuario, contrasena: contrasena });
}

//le pregunta a la api si la sesión sigue valida (y trae el usuario tal como está ahora, con su rol de verdad)
export function revisarSesion() {
  return llamar("GET", "/api/sesion");
}

export function listarUsuarios() {
  return llamar("GET", "/api/usuarios");
}

export function crearUsuario(datos) {
  return llamar("POST", "/api/usuarios", { usuario: datos.usuario, contrasena: datos.contrasena, rol: datos.rol });
}

//suspende al usuario si está activo, o lo habilita si está suspendido
export function cambiarEstadoUsuario(usuario) {
  return llamar("POST", "/api/usuarios/estado", { usuario: usuario });
}

//pacientes

//los pacientes que coinciden con lo que se escribió (solo nombre y cédula, para las sugerencias)
export function buscarPacientes(texto) {
  return llamar("GET", "/api/pacientes?q=" + encodeURIComponent(texto));
}

//un paciente con todas sus consultas
export function obtenerPaciente(cedula) {
  return llamar("GET", "/api/pacientes/" + encodeURIComponent(cedula));
}

//guarda un paciente nuevo
export function registrarPaciente(datos) {
  return llamar("POST", "/api/pacientes", {
    nombre: datos.nombre,
    cedula: datos.cedula,
    nacimiento: datos.nacimiento,
    tipoSangre: datos.tipoSangre,
    telefono: datos.telefono
  });
}

//guarda una consulta en el historial del paciente
//el médico, la fecha y la hora no se mandan: los pone el servidor con la sesión
export function registrarConsulta(cedula, datos) {
  return llamar("POST", "/api/pacientes/" + encodeURIComponent(cedula) + "/consultas", {
    motivo: datos.motivo,
    diagnostico: datos.diagnostico,
    tratamiento: datos.tratamiento,
    observaciones: datos.observaciones
  });
}

//estadísticas

//los totales de médicos, pacientes e historias para el administrador
export function totalesDelSistema() {
  return llamar("GET", "/api/estadisticas");
}

//información de salud (api online de MedlinePlus, que consulta nuestra API en Java)

//busca temas de salud en español sobre un texto (por ejemplo, el diagnóstico de la consulta)
//devuelve { ok: true, datos: { termino, fuente, resultados: [ { titulo, resumen, url } ] } }
export function buscarInformacionSalud(termino) {
  return llamar("GET", "/api/salud?q=" + encodeURIComponent(termino));
}