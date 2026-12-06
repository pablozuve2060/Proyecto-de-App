<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { obtenerPaciente } from "../datos/api";
import { aFecha } from "../utils/fechas";

//la cédula viene en la dirección (/historial/0123456789)
const props = defineProps({
  cedula: { type: String, required: true }
});

const router = useRouter();
const route = useRoute();

//si se llegó aquí justo después de guardar una consulta, se muestra un aviso verde
const avisoGuardada = computed(function () {
  return route.query.guardada === "1"
    ? { tipo: "exito", mensaje: "Consulta registrada correctamente." }
    : null;
});

//el paciente de esa cédula (con sus consultas), que viene de la api
//mientras llega la respuesta es null y no se muestra nada
const paciente = ref(null);

//se pide el paciente a la api, y si la cédula de la dirección no es de ningún paciente, se vuelve a la búsqueda
//se usa watch (y no solo una revisión al cargar) porque si la dirección cambia de un historial a otro, la pantalla se reutiliza
watch(
  function () {
    return props.cedula;
  },
  async function (cedula) {
    paciente.value = null;
    const resultado = await obtenerPaciente(cedula);
    //si mientras tanto se cambió a otro historial, esta respuesta ya no sirve
    if (cedula !== props.cedula) return;
    if (resultado.ok) paciente.value = resultado.datos;
    else router.replace({ name: "busqueda" });
  },
  { immediate: true }
);

//al inicio está ordenado con la más reciente primero, cada clic en "Fecha" invierte el orden
const masRecientePrimero = ref(true);

//las consultas del paciente ya ordenadas por fecha
const consultas = computed(function () {
  if (!paciente.value) return [];

  const lista = [...paciente.value.consultas];
  lista.sort(function (a, b) {
    const diferencia = aFecha(a.fecha) - aFecha(b.fecha);
    return masRecientePrimero.value ? -diferencia : diferencia;
  });
  return lista;
});

//botón "Ver detalles": abre los detalles de esa consulta
function verDetalles(consulta) {
  router.push({ name: "detalles", params: { cedula: props.cedula, consulta: String(consulta.id) } });
}
</script>

<template>
  <CabeceraSistema />

  <main v-if="paciente" class="tarjeta tarjeta-ancha">
    <h1>Historial - {{ paciente.nombre }}</h1>

    <AvisoFormulario :aviso="avisoGuardada" />

    <!-- si el paciente no tiene consultas se muestra un aviso en vez de la tabla -->
    <p v-if="consultas.length === 0" class="vacio">Aún no se han registrado consultas para este paciente.</p>

    <div v-else class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col" :aria-sort="masRecientePrimero ? 'descending' : 'ascending'">
              <button type="button" class="orden" @click="masRecientePrimero = !masRecientePrimero">Fecha <span aria-hidden="true">↕</span></button>
            </th>
            <th scope="col">Médico</th>
            <th scope="col">Motivo</th>
            <th scope="col">Diagnóstico</th>
            <th scope="col">Tratamiento</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <!-- una fila por cada consulta -->
          <tr v-for="consulta in consultas" :key="consulta.id">
            <td>{{ consulta.fecha }}</td>
            <td>{{ consulta.medico }}</td>
            <td>{{ consulta.motivo }}</td>
            <td>{{ consulta.diagnostico }}</td>
            <td>{{ consulta.tratamiento }}</td>
            <td>
              <button type="button" class="boton boton-secundario boton-chico" @click="verDetalles(consulta)">Ver detalles</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <button type="button" class="boton boton-bloque" @click="router.push({ name: 'nueva-consulta', params: { cedula: cedula } })">Nueva Consulta</button>
    <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'busqueda' })">Volver</button>
  </main>
</template>