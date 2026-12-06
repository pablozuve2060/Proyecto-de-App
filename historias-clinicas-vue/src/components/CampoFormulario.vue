<script setup>
//la caja de un campo: pone el ícono a la izquierda (si tiene) y el mensaje de error debajo
//lo que va dentro (un input, un select) se pasa como slot
defineProps({
  id: { type: String, required: true },
  error: { type: String, default: "" },
  icono: { type: String, default: "" }
});
</script>

<template>
  <div class="campo">
    <div class="campo-caja" :class="{ 'con-icono': icono }">
      <span v-if="icono" class="icono" aria-hidden="true">{{ icono }}</span>
      <slot />
    </div>

    <!-- el mensaje de error solo aparece si hay uno -->
    <p v-if="error" :id="id + '-error'" class="error" role="alert">{{ error }}</p>
  </div>
</template>
