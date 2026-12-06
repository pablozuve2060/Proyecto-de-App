<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import BuscadorPaciente from "../components/BuscadorPaciente.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { useFormulario } from "../composables/useFormulario";
import { validarBusqueda } from "../utils/validaciones";
import { buscarPacientes } from "../datos/api";

const router = useRouter();

//qué se valida en la búsqueda
const { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso } = useFormulario(
  { busqueda: validarBusqueda },
  { busqueda: "" }
);

//si se eligió una sugerencia de la lista, aquí queda la cédula de ese paciente
const cedulaElegida = ref(null);

//va al historial del paciente
function irAlHistorial(cedula) {
  router.push({ name: "historial", params: { cedula: cedula } });
}

//al presionar "Buscar"
async function buscar() {
  //si lo escrito tiene algún error, no se avanza
  if (!validarTodo()) return;

  //si eligió una sugerencia de la lista, ya sabemos qué paciente es
  if (cedulaElegida.value) {
    irAlHistorial(cedulaElegida.value);
    return;
  }

  //si no eligió ninguna, se busca por lo que escribió
  const respuesta = await buscarPacientes(valores.busqueda);

  //si la api falló (por ejemplo, está apagada), se muestra el motivo
  if (!respuesta.ok) {
    mostrarAviso("error", respuesta.error);
    return;
  }

  const resultados = respuesta.datos;
  if (resultados.length === 0) {
    //no hay nadie con ese nombre o cédula
    mostrarAviso("error", "No se encontró ningún paciente con ese nombre o cédula.");
  } else if (resultados.length > 1) {
    //hay varios parecidos (por ejemplo dos con el mismo nombre), que elija uno
    mostrarAviso("error", "Hay varios pacientes parecidos. Elige uno de la lista.");
  } else {
    //hay uno solo, se va directo a su historial
    irAlHistorial(resultados[0].cedula);
  }
}
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta">
    <h1>Búsqueda de Pacientes</h1>
    <h2 class="subtitulo">Ingrese el nombre o la cédula del paciente</h2>

    <form novalidate @submit.prevent="buscar">
      <BuscadorPaciente
        v-model="valores.busqueda"
        :error="errores.busqueda"
        @elegido="cedulaElegida = $event.cedula"
        @escribiendo="cedulaElegida = null"
        @blur="validarCampo('busqueda')"
      />

      <AvisoFormulario :aviso="aviso" />

      <button type="submit" class="boton boton-centrado">Buscar</button>
      <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'menu' })">Volver</button>
    </form>
  </main>
</template>