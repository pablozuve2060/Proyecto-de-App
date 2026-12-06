<script setup>
import { computed } from "vue";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import { sesion } from "../stores/sesion";
import { nombreMostrado } from "../utils/nombres";
import logoU from "../assets/logoU.png";

//las opciones del menú cambian según el rol de quien inició sesión
//- ruta: el nombre de la ruta a la que lleva cada botón
const OPCIONES_POR_ROL = {
  medico: [
    { texto: "Buscar Paciente", ruta: "busqueda" }
  ],
  recepcion: [
    { texto: "Registrar Paciente", ruta: "registro-paciente" }
  ],
  administrador: [
    { texto: "Gestionar Usuarios", ruta: "usuarios" },
    { texto: "Estadísticas", ruta: "estadisticas" }
  ]
};

//las opciones del usuario que inició sesión
const opciones = computed(function () {
  return OPCIONES_POR_ROL[sesion.usuario.rol] || [];
});
</script>

<template>
  <!-- en el menú sí aparece "Cerrar sesión" -->
  <CabeceraSistema con-salir />

  <main class="tarjeta tarjeta-menu">
    <!-- arriba a la izquierda el nombre de quien inició sesión, y a la derecha el logo -->
    <h4 class="usuario">{{ nombreMostrado(sesion.usuario) }}</h4>
    <img :src="logoU" alt="Logo" class="logo-menu">

    <h1>Menú Principal</h1>

    <nav class="menu-opciones">
      <RouterLink
        v-for="opcion in opciones"
        :key="opcion.ruta"
        :to="{ name: opcion.ruta }"
        class="boton boton-menu"
      >{{ opcion.texto }}</RouterLink>
    </nav>
  </main>
</template>