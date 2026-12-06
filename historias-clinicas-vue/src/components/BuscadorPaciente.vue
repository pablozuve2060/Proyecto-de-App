<script setup>
import { computed, ref, watch } from "vue";
import CampoFormulario from "./CampoFormulario.vue";
import { buscarPacientes } from "../datos/api";

//el campo de búsqueda con la lista de sugerencias "nombre - cédula"
//- v-model: el texto que se escribe
//- @elegido: se avisa cuando se elige una sugerencia de la lista (manda el paciente)
//- @escribiendo: se avisa cuando el usuario escribe a mano (para olvidar la sugerencia elegida antes)
const props = defineProps({
  modelValue: { type: String, default: "" },
  error: { type: String, default: "" }
});

const emit = defineEmits(["update:modelValue", "elegido", "escribiendo", "blur"]);

//abierto: si la lista se está mostrando. activo: cuál sugerencia está marcada con el teclado (-1 es ninguna)
const abierto = ref(false);
const activo = ref(-1);

//los pacientes que la api encontró para lo que se escribió (nombre y cédula)
const encontrados = ref([]);

//cada búsqueda lleva un número: si llega la respuesta de una búsqueda vieja (porque se siguió escribiendo), se ignora
let ultimaBusqueda = 0;

//cada vez que cambia el texto (o se abre la lista) se le piden las sugerencias a la api
watch(
  function () {
    return [props.modelValue, abierto.value];
  },
  async function () {
    const texto = props.modelValue.trim();
    const numero = ++ultimaBusqueda;

    //si la lista está cerrada o no se escribió nada, no hay sugerencias
    if (!abierto.value || texto === "") {
      encontrados.value = [];
      return;
    }

    const resultado = await buscarPacientes(texto);
    if (numero !== ultimaBusqueda) return;
    encontrados.value = resultado.ok ? resultado.datos : [];
  }
);

//las sugerencias que se muestran: si la lista está cerrada no hay ninguna
const sugerencias = computed(function () {
  return abierto.value ? encontrados.value : [];
});

//cuando se escribe algo en el campo
function alEscribir(evento) {
  emit("update:modelValue", evento.target.value);
  emit("escribiendo");
  abierto.value = true;
  activo.value = -1;
}

//cierra la lista
function cerrar() {
  abierto.value = false;
  activo.value = -1;
}

//cuando se elige una sugerencia se llena el campo con el nombre y se avisa quién fue
function elegir(paciente) {
  emit("update:modelValue", paciente.nombre);
  emit("elegido", paciente);
  cerrar();
}

//manejo del teclado cuando la lista está abierta
function alPresionarTecla(evento) {
  //si no hay sugerencias no se hace nada
  if (sugerencias.value.length === 0) return;

  if (evento.key === "ArrowDown") {
    //flecha abajo: baja a la siguiente sugerencia (y si está en la última, vuelve a la primera)
    evento.preventDefault();
    activo.value = (activo.value + 1) % sugerencias.value.length;
  } else if (evento.key === "ArrowUp") {
    //flecha arriba: sube a la sugerencia anterior
    evento.preventDefault();
    activo.value = (activo.value - 1 + sugerencias.value.length) % sugerencias.value.length;
  } else if (evento.key === "Enter" && activo.value >= 0) {
    //enter: elige la sugerencia marcada
    evento.preventDefault();
    elegir(sugerencias.value[activo.value]);
  } else if (evento.key === "Escape") {
    //escape: cierra la lista
    cerrar();
  }
}

//si el campo pierde el foco se cierra la lista y se avisa al formulario
function alSalir() {
  cerrar();
  emit("blur");
}
</script>

<template>
  <CampoFormulario id="busqueda" :error="error" icono="🔍">
    <!-- esta caja es para poder poner la lista justo debajo del campo -->
    <div class="busqueda-control">
      <input
        id="busqueda"
        name="busqueda"
        type="text"
        :value="modelValue"
        maxlength="50"
        placeholder="Ingrese un nombre o una cédula"
        autocomplete="off"
        role="combobox"
        aria-label="Ingrese un nombre o una cédula"
        aria-autocomplete="list"
        aria-controls="sugerencias"
        :aria-expanded="sugerencias.length > 0 ? 'true' : 'false'"
        :aria-activedescendant="activo >= 0 ? 'sugerencia-' + activo : undefined"
        :aria-invalid="error ? 'true' : 'false'"
        :aria-describedby="error ? 'busqueda-error' : undefined"
        :class="{ invalido: error }"
        @input="alEscribir"
        @keydown="alPresionarTecla"
        @blur="alSalir"
      >

      <!-- la lista de sugerencias, solo aparece si hay coincidencias -->
      <ul v-if="sugerencias.length > 0" id="sugerencias" class="sugerencias" role="listbox" aria-label="Pacientes sugeridos">
        <!-- se usa mousedown y no click, para que se elija antes de que el campo pierda el foco -->
        <li
          v-for="(paciente, i) in sugerencias"
          :id="'sugerencia-' + i"
          :key="paciente.cedula"
          role="option"
          :aria-selected="i === activo ? 'true' : 'false'"
          @mousedown.prevent="elegir(paciente)"
        >{{ paciente.nombre }} - {{ paciente.cedula }}</li>
      </ul>
    </div>
  </CampoFormulario>
</template>