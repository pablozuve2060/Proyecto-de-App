<script setup>
import { useRouter } from "vue-router";
import { cerrarSesion } from "../stores/sesion";

//conSalir: si es true, aparece "Cerrar sesión" (solo se usa en los menús principales)
defineProps({
  conSalir: { type: Boolean, default: false }
});

const router = useRouter();

//cierra la sesión y vuelve al login
function salir() {
  cerrarSesion();
  router.push({ name: "login" });
}
</script>

<template>
  <!-- la barra azul de arriba con el nombre del sistema -->
  <header class="cabecera">
    <div class="sistema">
      <span class="sistema-nombre">Historias Clínicas</span>
      <span class="sistema-sub">Policlínico ULEAM</span>
    </div>

    <button v-if="conSalir" type="button" class="cerrar" @click="salir">Cerrar sesión</button>
  </header>
</template>
