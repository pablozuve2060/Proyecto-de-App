import { createRouter, createWebHashHistory } from "vue-router";
import { sesion, cerrarSesion } from "../stores/sesion";
import { revisarSesion } from "../datos/api";

import LoginView from "../views/LoginView.vue";
import MenuView from "../views/MenuView.vue";
import RegistroPacienteView from "../views/RegistroPacienteView.vue";
import BusquedaView from "../views/BusquedaView.vue";
import HistorialView from "../views/HistorialView.vue";
import DetalleView from "../views/DetalleView.vue";
import NuevaConsultaView from "../views/NuevaConsultaView.vue";
import GestionUsuariosView from "../views/GestionUsuariosView.vue";
import CrearUsuarioView from "../views/CrearUsuarioView.vue";
import EstadisticasView from "../views/EstadisticasView.vue";

//todas las pantallas del sistema
//- roles: quiénes pueden entrar a esa pantalla (si no tiene roles, es pública)
//- props: true hace que los datos de la dirección (como la cédula) lleguen a la pantalla como props
const rutas = [
  { path: "/", name: "login", component: LoginView, meta: { titulo: "Login" } },

  {
    path: "/menu", name: "menu", component: MenuView,
    meta: { titulo: "Menú Principal", roles: ["medico", "recepcion", "administrador"] }
  },

  //recepción
  {
    path: "/registro-paciente", name: "registro-paciente", component: RegistroPacienteView,
    meta: { titulo: "Registro de Pacientes", roles: ["recepcion"] }
  },

  //médico
  {
    path: "/busqueda", name: "busqueda", component: BusquedaView,
    meta: { titulo: "Búsqueda de Pacientes", roles: ["medico"] }
  },
  {
    path: "/historial/:cedula", name: "historial", component: HistorialView, props: true,
    meta: { titulo: "Historial", roles: ["medico"] }
  },
  {
    path: "/detalles/:cedula/:consulta", name: "detalles", component: DetalleView, props: true,
    meta: { titulo: "Detalles de Consulta", roles: ["medico"] }
  },
  {
    path: "/nueva-consulta/:cedula", name: "nueva-consulta", component: NuevaConsultaView, props: true,
    meta: { titulo: "Nueva Consulta", roles: ["medico"] }
  },

  //administrador
  {
    path: "/usuarios", name: "usuarios", component: GestionUsuariosView,
    meta: { titulo: "Gestión de Usuarios", roles: ["administrador"] }
  },
  {
    path: "/usuarios/nuevo", name: "usuarios-nuevo", component: CrearUsuarioView,
    meta: { titulo: "Nuevo Usuario", roles: ["administrador"] }
  },
  {
    path: "/estadisticas", name: "estadisticas", component: EstadisticasView,
    meta: { titulo: "Estadísticas del Sistema", roles: ["administrador"] }
  },

  //cualquier otra dirección manda al login
  { path: "/:pathMatch(.*)*", redirect: "/" }
];

//se usa el modo "hash" (las direcciones llevan un #) para que funcione sin configurar el servidor
const router = createRouter({
  history: createWebHashHistory(),
  routes: rutas
});

//antes de entrar a cada pantalla se revisa quién es el usuario
//(es async porque se le pregunta a la api si la sesión sigue valida)
router.beforeEach(async function (destino) {
  const rolesPermitidos = destino.meta.roles;

  //si la pantalla es pública (login), se deja entrar
  if (!rolesPermitidos) return true;

  //si nadie ha iniciado sesión, se manda al login
  if (!sesion.usuario) return { name: "login" };

  //se le pregunta a la api si la sesión sigue valida y quién es de verdad
  const resultado = await revisarSesion();

  //si la api no respondió (apagada), no se puede saber: se manda al login con el motivo
  if (!resultado.ok && /conectar/.test(resultado.error)) {
    cerrarSesion();
    return { name: "login", query: { motivo: "sinservidor" } };
  }

  //si la sesión ya no sirve (suspendida o vencida), api.js ya la cerró: se manda al login con el motivo
  if (!resultado.ok) {
    return { name: "login", query: { motivo: sesion.perdida || "expirada" } };
  }

  //el usuario y el rol se toman de lo que dice la api, no de lo guardado en el navegador
  sesion.usuario = resultado.datos.usuario;

  //si inició sesión pero esa pantalla no es de su rol, se manda a su menú
  if (!rolesPermitidos.includes(sesion.usuario.rol)) return { name: "menu" };

  return true;
});

//después de entrar, el título de la pestaña cambia según la pantalla
router.afterEach(function (destino) {
  document.title = (destino.meta.titulo || "Historias Clínicas") + " - Policlínico ULEAM";
});

export default router;
