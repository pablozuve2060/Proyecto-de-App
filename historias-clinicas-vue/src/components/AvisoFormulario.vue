<script setup>
//el cuadro de aviso del formulario: verde si salió bien, rojo si hubo un problema
//aviso es null (no se muestra nada) o { tipo: "exito" | "error", mensaje: "..." }
defineProps({
  aviso: { type: Object, default: null }
});
</script>

<template>
  <p v-if="aviso" class="aviso" :class="'aviso-' + aviso.tipo" role="status">{{ aviso.mensaje }}</p>
</template>
