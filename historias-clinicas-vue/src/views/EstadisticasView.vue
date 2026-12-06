<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { totalesDelSistema } from "../datos/api";

const router = useRouter();

//los totales vienen de la api
const totales = ref({ medicos: 0, pacientes: 0, historias: 0 });

//si la api falla, aquí queda el aviso
const aviso = ref(null);

//pide los totales a la api
async function cargar() {
  const resultado = await totalesDelSistema();
  if (resultado.ok) {
    totales.value = resultado.datos;
    aviso.value = null;
  } else {
    aviso.value = { tipo: "error", mensaje: resultado.error };
  }
}

//se piden al abrir la pantalla y después cada 5 segundos, para que se actualicen solos si otro usuario registra algo
let temporizador = null;
onMounted(function () {
  cargar();
  temporizador = setInterval(cargar, 5000);
});
onUnmounted(function () {
  clearInterval(temporizador);
});
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta tarjeta-media">
    <h1>Estadísticas del sistema</h1>

    <AvisoFormulario :aviso="aviso" />

    <!-- las tres tarjetas con los totales, en una fila -->
    <div class="totales">
      <div class="total">
        <span class="numero">{{ totales.medicos }}</span>
        <span class="texto">Médicos</span>
      </div>

      <div class="total">
        <span class="numero">{{ totales.pacientes }}</span>
        <span class="texto">Pacientes registrados</span>
      </div>

      <div class="total">
        <span class="numero">{{ totales.historias }}</span>
        <span class="texto">Historias médicas</span>
      </div>
    </div>

    <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'menu' })">Volver</button>
  </main>
</template>