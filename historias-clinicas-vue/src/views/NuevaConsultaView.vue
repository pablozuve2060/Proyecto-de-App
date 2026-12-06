<script setup>
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import CampoTexto from "../components/CampoTexto.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { useFormulario } from "../composables/useFormulario";
import { textoClinico } from "../utils/validaciones";
import { obtenerPaciente, registrarConsulta } from "../datos/api";

//la cédula viene en la dirección (/nueva-consulta/0123456789): es el paciente al que se le va a registrar la consulta
const props = defineProps({
  cedula: { type: String, required: true }
});

const router = useRouter();

//el paciente de esa cédula, que viene de la api (null mientras llega la respuesta)
const paciente = ref(null);

//se pide el paciente a la api, y si la cédula de la dirección no es de ningún paciente, se vuelve a la búsqueda
watch(
  function () {
    return props.cedula;
  },
  async function (cedula) {
    paciente.value = null;
    const resultado = await obtenerPaciente(cedula);
    if (cedula !== props.cedula) return;
    if (resultado.ok) paciente.value = resultado.datos;
    else router.replace({ name: "busqueda" });
  },
  { immediate: true }
);

//qué se valida en la nueva consulta
const { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso } = useFormulario(
  {
    motivo: textoClinico("el motivo de consulta", 5, true),
    diagnostico: textoClinico("el diagnóstico", 3, true),
    tratamiento: textoClinico("el tratamiento", 5, true),
    observaciones: textoClinico("las observaciones", 5, true) //false = opcional
  },
  { motivo: "", diagnostico: "", tratamiento: "", observaciones: "" }
);

//al presionar "Registrar Consulta"
async function registrar() {
  //si algún campo tiene error, no se avanza
  if (!validarTodo()) return;

  //la api guarda la consulta en el historial del paciente
  //el médico que la registra (y la fecha y la hora) los pone el servidor, según la sesión iniciada
  const resultado = await registrarConsulta(props.cedula, valores);
  if (!resultado.ok) {
    mostrarAviso("error", resultado.error);
    return;
  }

  //se vuelve al historial del paciente, donde ya aparece la consulta nueva
  router.push({ name: "historial", params: { cedula: props.cedula }, query: { guardada: "1" } });
}

//vuelve al historial del mismo paciente
function volver() {
  router.push({ name: "historial", params: { cedula: props.cedula } });
}
</script>

<template>
  <CabeceraSistema />

  <main v-if="paciente" class="tarjeta">
    <h1>Nueva entrada</h1>
    <!-- se muestra a quién se le está registrando la consulta, para no equivocarse de paciente -->
    <p class="subtitulo">Paciente: <strong>{{ paciente.nombre }}</strong> - {{ paciente.cedula }}</p>

    <form novalidate @submit.prevent="registrar">
      <CampoTexto
        id="motivo"
        v-model="valores.motivo"
        placeholder="Motivo de la consulta"
        maxlength="100"
        :error="errores.motivo"
        @blur="validarCampo('motivo')"
      />

      <CampoTexto
        id="diagnostico"
        v-model="valores.diagnostico"
        placeholder="Diagnóstico"
        maxlength="100"
        :error="errores.diagnostico"
        @blur="validarCampo('diagnostico')"
      />

      <CampoTexto
        id="tratamiento"
        v-model="valores.tratamiento"
        placeholder="Tratamiento"
        maxlength="100"
        :error="errores.tratamiento"
        @blur="validarCampo('tratamiento')"
      />

      <CampoTexto
        id="observaciones"
        v-model="valores.observaciones"
        placeholder="Observaciones"
        maxlength="100"
        :error="errores.observaciones"
        @blur="validarCampo('observaciones')"
      />

      <AvisoFormulario :aviso="aviso" />

      <button type="submit" class="boton boton-centrado">Registrar Consulta</button>
      <button type="button" class="boton boton-secundario boton-bloque" @click="volver">Volver</button>
    </form>
  </main>
</template>