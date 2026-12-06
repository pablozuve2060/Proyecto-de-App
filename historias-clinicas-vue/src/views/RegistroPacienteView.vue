<script setup>
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import CampoTexto from "../components/CampoTexto.vue";
import CampoFormulario from "../components/CampoFormulario.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { useFormulario } from "../composables/useFormulario";
import {
  validarNombrePaciente, validarCedula, validarFechaNacimiento, validarTipoSangre, validarTelefono,
  formatearFecha, TIPOS_SANGRE
} from "../utils/validaciones";
import { registrarPaciente } from "../datos/api";

const router = useRouter();

//qué se valida al registrar un paciente
const { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso, marcarError, reiniciar } = useFormulario(
  {
    nombre: validarNombrePaciente,
    cedula: validarCedula,
    nacimiento: validarFechaNacimiento,
    tipoSangre: validarTipoSangre,
    telefono: validarTelefono
  },
  { nombre: "", cedula: "", nacimiento: "", tipoSangre: "", telefono: "" }
);

//al presionar "Registrar"
async function registrar() {
  //si algún campo tiene error, no se avanza
  if (!validarTodo()) return;

  //la api guarda el paciente
  const resultado = await registrarPaciente(valores);

  //si la cédula ya existe, se marca el error en la cédula
  if (!resultado.ok && /Ya existe/.test(resultado.error)) {
    marcarError("cedula", resultado.error);
    mostrarAviso("error", "Revisa los campos marcados en rojo.");
    document.getElementById("cedula").focus();
    return;
  }

  //si falló por otra cosa (servidor apagado, datos rechazados), se muestra el motivo
  if (!resultado.ok) {
    mostrarAviso("error", resultado.error);
    return;
  }

  //si se guardó, se avisa y se deja el formulario vacío para registrar a otro paciente
  const nombre = valores.nombre;
  reiniciar();
  mostrarAviso("exito", "Paciente registrado correctamente: " + nombre + ".");
}
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta">
    <h1>Registro de Pacientes</h1>

    <form novalidate @submit.prevent="registrar">
      <CampoTexto
        id="nombre"
        v-model="valores.nombre"
        icono="👤"
        placeholder="Nombre completo"
        maxlength="50"
        :error="errores.nombre"
        @blur="validarCampo('nombre')"
      />

      <CampoTexto
        id="cedula"
        v-model="valores.cedula"
        icono="🪪"
        placeholder="Cédula"
        maxlength="10"
        inputmode="numeric"
        :error="errores.cedula"
        @blur="validarCampo('cedula')"
      />

      <!-- la fecha se escribe como texto y las barras se ponen solas -->
      <CampoTexto
        id="nacimiento"
        v-model="valores.nacimiento"
        icono="📅"
        placeholder="DD/MM/AAAA"
        maxlength="10"
        inputmode="numeric"
        autocomplete="bday"
        :formato="formatearFecha"
        :error="errores.nacimiento"
        @blur="validarCampo('nacimiento')"
      />

      <!-- el tipo de sangre es una lista desplegable, por eso usa CampoFormulario directamente -->
      <CampoFormulario id="tipoSangre" icono="🩸" :error="errores.tipoSangre">
        <select
          id="tipoSangre"
          v-model="valores.tipoSangre"
          required
          aria-label="Tipo de sangre"
          :aria-invalid="errores.tipoSangre ? 'true' : 'false'"
          :class="{ invalido: errores.tipoSangre }"
          @blur="validarCampo('tipoSangre')"
        >
          <option value="" disabled>Tipo de sangre</option>
          <option v-for="tipo in TIPOS_SANGRE" :key="tipo" :value="tipo">{{ tipo }}</option>
        </select>
      </CampoFormulario>

      <CampoTexto
        id="telefono"
        v-model="valores.telefono"
        icono="📞"
        placeholder="Teléfono"
        maxlength="10"
        inputmode="tel"
        :error="errores.telefono"
        @blur="validarCampo('telefono')"
      />

      <AvisoFormulario :aviso="aviso" />

      <button type="submit" class="boton boton-centrado">Registrar</button>
      <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'menu' })">Volver</button>
    </form>
  </main>
</template>