<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { buscarInformacionSalud, obtenerPaciente } from "../datos/api";
import { exportarConsultaPdf, vistaPreviaConsultaPdf, liberarVistaPrevia } from "../utils/pdf";
import { sesion } from "../stores/sesion";

//la cédula y el número de consulta vienen en la dirección (/detalles/0123456789/2)
const props = defineProps({
  cedula: { type: String, required: true },
  consulta: { type: String, required: true }
});

const router = useRouter();

//el paciente de esa cédula, que viene de la api (null mientras llega la respuesta)
const paciente = ref(null);

//la consulta que se quiere ver (si no existe queda en null)
const detalle = computed(function () {
  if (!paciente.value) return null;
  return paciente.value.consultas.find(function (c) {
    return String(c.id) === props.consulta;
  }) || null;
});

//se pide el paciente a la api, y si el paciente o la consulta no existen, se vuelve a la búsqueda
//se usa watch porque si la dirección cambia de una consulta a otra, la pantalla se reutiliza
watch(
  function () {
    return props.cedula;
  },
  async function (cedula) {
    paciente.value = null;
    const resultado = await obtenerPaciente(cedula);
    if (cedula !== props.cedula) return;
    if (resultado.ok) paciente.value = resultado.datos;
    if (!resultado.ok || !detalle.value) router.replace({ name: "busqueda" });
  },
  { immediate: true }
);

//si algo sale mal al generar el pdf, aquí queda el aviso
const aviso = ref(null);
//mientras se genera el pdf, el botón queda desactivado (para que no se descargue dos veces)
const generando = ref(false);

//botón "Exportar PDF": descarga un pdf con los datos de la consulta
async function exportar() {
  generando.value = true;
  aviso.value = null;
  try {
    await exportarConsultaPdf(paciente.value, detalle.value, sesion.usuario.nombre);
  } catch (error) {
    aviso.value = { tipo: "error", mensaje: "No se pudo generar el PDF. Inténtalo de nuevo." };
  } finally {
    generando.value = false;
  }
}

//información de salud sobre el diagnóstico (viene de MedlinePlus, una api online)
//- informacion: null si todavía no se pidió, o { termino, fuente, resultados } cuando ya llegó
//- cargandoInfo: true mientras se espera la respuesta
//- errorInfo: el motivo si no se pudo conseguir
const informacion = ref(null);
const cargandoInfo = ref(false);
const errorInfo = ref("");

//el resumen sale con sus 2 primeros párrafos completos, y el botón "Ver más" muestra el resto
//desplegado: true cuando ya se está viendo todo el resumen
const desplegado = ref(false);
const MAX_PARRAFOS = 2;

//separa el resumen en párrafos (la API los manda separados por una línea en blanco)
function parrafosDe(tema) {
  return tema.resumen.split(/\n\n+/).filter(function (p) {
    return p.trim() !== "";
  });
}

//los párrafos que se muestran: todos si está desplegado, o solo los primeros
function parrafosVisibles(tema) {
  const parrafos = parrafosDe(tema);
  return desplegado.value ? parrafos : parrafos.slice(0, MAX_PARRAFOS);
}

//enlace al buscador de MedlinePlus con el diagnóstico ya escrito
//sirve cuando la API no encuentra un tema de salud con ese nombre (por ejemplo "Escalofríos" no es un tema de salud, sino un artículo
//de la enciclopedia médica de MedlinePlus), para que igual se pueda llegar a la información
function enlaceBusqueda(termino) {
  return (
    "https://vsearch.nlm.nih.gov/vivisimo/cgi-bin/query-meta?v%3Aproject=medlineplus-spanish" +
    "&v%3Asources=medlineplus-spanish-bundle&query=" +
    encodeURIComponent(termino)
  );
}

//botón "Ver información del diagnóstico": se pide solo cuando se hace clic (no al abrir la pantalla), para no hacer consultas de más
async function verInformacion() {
  cargandoInfo.value = true;
  errorInfo.value = "";
  desplegado.value = false;
  const resultado = await buscarInformacionSalud(detalle.value.diagnostico);
  cargandoInfo.value = false;

  if (resultado.ok) informacion.value = resultado.datos;
  else errorInfo.value = resultado.error;
}

//si se cambia a otra consulta, se borra la información de la anterior
watch(
  function () {
    return props.consulta;
  },
  function () {
    informacion.value = null;
    errorInfo.value = "";
    desplegado.value = false;
  }
);

//la vista previa del pdf: null si está cerrada, o { url, nombre } si está abierta
const vista = ref(null);

//botón "Vista previa": genera el pdf sin descargarlo y lo muestra en una ventana
async function abrirVistaPrevia() {
  generando.value = true;
  aviso.value = null;
  try {
    vista.value = await vistaPreviaConsultaPdf(paciente.value, detalle.value, sesion.usuario.nombre);
  } catch (error) {
    aviso.value = { tipo: "error", mensaje: "No se pudo generar la vista previa. Inténtalo de nuevo." };
  } finally {
    generando.value = false;
  }
}

//cierra la vista previa y libera el pdf temporal de la memoria
function cerrarVistaPrevia() {
  if (!vista.value) return;
  liberarVistaPrevia(vista.value.url);
  vista.value = null;
}

//con la tecla Escape también se cierra la vista previa
function alPresionarTecla(evento) {
  if (evento.key === "Escape") cerrarVistaPrevia();
}
onMounted(function () {
  window.addEventListener("keydown", alPresionarTecla);
});
onUnmounted(function () {
  window.removeEventListener("keydown", alPresionarTecla);
  cerrarVistaPrevia();
});

//vuelve al historial del mismo paciente
function volver() {
  router.push({ name: "historial", params: { cedula: props.cedula } });
}
</script>

<template>
  <CabeceraSistema />

  <main v-if="detalle" class="tarjeta tarjeta-media">
    <h1>Detalle de consulta</h1>

    <p class="paciente-datos">
      <span><strong>Paciente:</strong> {{ paciente.nombre }}</span>
      <span><strong>Cédula:</strong> {{ paciente.cedula }}</span>
      <span v-if="paciente.tipoSangre"><strong>Tipo de sangre:</strong> {{ paciente.tipoSangre }}</span>
    </p>

    <dl class="detalle">
      <dt>Fecha</dt>
      <!-- la hora solo la tienen las consultas registradas desde el sistema -->
      <dd>{{ detalle.fecha }}<span v-if="detalle.hora"> - {{ detalle.hora }}</span></dd>

      <dt>Médico</dt>
      <dd>{{ detalle.medico }}</dd>

      <dt>Motivo</dt>
      <dd>{{ detalle.motivo }}</dd>

      <dt>Diagnóstico</dt>
      <dd>{{ detalle.diagnostico }}</dd>

      <dt>Tratamiento</dt>
      <dd>{{ detalle.tratamiento }}</dd>

      <dt>Observaciones</dt>
      <dd>{{ detalle.observaciones }}</dd>
    </dl>

    <!-- información de salud sobre el diagnóstico, de la api online de MedlinePlus -->
    <section class="info-salud" aria-live="polite">
      <div class="info-salud-cabecera">
        <h2>Información sobre el diagnóstico</h2>
        <button type="button" class="boton boton-secundario" :disabled="cargandoInfo" @click="verInformacion">
          {{ cargandoInfo ? "Buscando..." : informacion ? "Actualizar" : "Ver información" }}
        </button>
      </div>

      <p v-if="errorInfo" class="info-salud-error" role="alert">{{ errorInfo }}</p>

      <template v-if="informacion">
        <p v-if="informacion.resultados.length === 0" class="info-salud-vacio">
          MedlinePlus no tiene un tema de salud que coincida con "{{ informacion.termino }}".
          <a :href="enlaceBusqueda(informacion.termino)" target="_blank" rel="noopener noreferrer">
            Buscar "{{ informacion.termino }}" en MedlinePlus
          </a>
        </p>

        <article v-for="tema in informacion.resultados" :key="tema.url" class="info-tema">
          <h3>
            <a :href="tema.url" target="_blank" rel="noopener noreferrer">{{ tema.titulo }}</a>
          </h3>
          <p v-for="(parrafo, i) in parrafosVisibles(tema)" :key="i">{{ parrafo }}</p>
          <button
            v-if="parrafosDe(tema).length > MAX_PARRAFOS"
            type="button"
            class="info-mas"
            :aria-expanded="desplegado"
            @click="desplegado = !desplegado"
          >
            {{ desplegado ? "Ver menos" : "Ver más" }}
          </button>
        </article>

        <p class="info-salud-fuente">
          Fuente: MedlinePlus.gov (Biblioteca Nacional de Medicina de EE. UU.). Es información general y no reemplaza el criterio del médico.
        </p>
      </template>
    </section>

    <AvisoFormulario :aviso="aviso" />

    <div class="botones-detalle">
      <button type="button" class="boton boton-secundario" @click="volver">Volver</button>
      <div class="acciones-pdf">
        <button type="button" class="boton boton-secundario" :disabled="generando" @click="abrirVistaPrevia">Vista previa</button>
        <button type="button" class="boton boton-secundario" :disabled="generando" @click="exportar">Exportar PDF</button>
      </div>
    </div>
  </main>

  <!-- vista previa del pdf: se cierra con el botón, con Escape o haciendo clic fuera de la ventana -->
  <div v-if="vista" class="modal-fondo" @click.self="cerrarVistaPrevia">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Vista previa del PDF">
      <div class="modal-cabecera">
        <h2>Vista previa</h2>
        <span class="modal-archivo">{{ vista.nombre }}</span>
      </div>

      <!-- el #navpanes=0 esconde el panel de miniaturas del visor y zoom=page-fit hace que se vea la hoja completa -->
      <iframe :src="vista.url + '#navpanes=0&zoom=page-fit'" class="modal-pdf" title="Vista previa del PDF"></iframe>

      <div class="modal-botones">
        <button type="button" class="boton boton-secundario" @click="cerrarVistaPrevia">Cerrar</button>
        <!-- el enlace descarga el mismo pdf que se está viendo -->
        <a :href="vista.url" :download="vista.nombre" class="boton">Descargar PDF</a>
      </div>
      <p class="modal-nota">Si no se ve la vista previa en tu navegador, usa "Descargar PDF".</p>
    </div>
  </div>
</template>