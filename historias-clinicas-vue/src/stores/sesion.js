import { reactive } from "vue";

//guarda quién inició sesión (y un token que marca que la sesión está abierta)
//se usa sessionStorage para que la sesión no se pierda al recargar la página (dura mientras la pestaña esté abierta)
const CLAVE = "sesionHistoriasClinicas";

//lee la sesión guardada, si hay una
function leerGuardada() {
  try {
    const texto = sessionStorage.getItem(CLAVE);
    return texto ? JSON.parse(texto) : null;
  } catch (error) {
    return null;
  }
}

const guardada = leerGuardada();

//estado de la sesión
//- usuario: null si nadie ha iniciado sesión
//- token: el que dio el servidor al iniciar sesión
//- perdida: si la api cerró la sesión por su cuenta, aquí queda el motivo ("suspendida" o "expirada") para avisarlo en el login
//es reactive, así que cualquier pantalla que lo use se actualiza sola cuando cambia
export const sesion = reactive({
  usuario: guardada ? guardada.usuario : null,
  token: guardada ? guardada.token : null,
  perdida: null
});

//guarda al usuario que acaba de iniciar sesión
export function guardarSesion(usuario, token) {
  sesion.usuario = usuario;
  sesion.token = token;
  sesion.perdida = null;
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify({ usuario: usuario, token: token }));
  } catch (error) {
    //si el navegador no deja guardar, la sesión igual funciona hasta que se recargue la página
  }
}

//cierra la sesión
//- motivo: solo se pone cuando la sesión la cerró el sistema y no la persona
export function cerrarSesion(motivo) {
  sesion.usuario = null;
  sesion.token = null;
  sesion.perdida = motivo || null;
  try {
    sessionStorage.removeItem(CLAVE);
  } catch (error) {
    //no hay nada que borrar
  }
}