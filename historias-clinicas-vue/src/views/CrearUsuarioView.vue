<script setup>
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import CampoTexto from "../components/CampoTexto.vue";
import CampoFormulario from "../components/CampoFormulario.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { useFormulario } from "../composables/useFormulario";
import { validarUsuarioNuevo, validarContrasenaNueva, validarRol } from "../utils/validaciones";
import { crearUsuario } from "../datos/api";

const router = useRouter();

//qué se valida al crear un usuario
const { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso, marcarError, reiniciar } = useFormulario(
  { usuario: validarUsuarioNuevo, contrasena: validarContrasenaNueva, rol: validarRol },
  { usuario: "", contrasena: "", rol: "" }
);

//al presionar "Crear Usuario"
async function crear() {
  //si algún campo tiene error, no se avanza
  if (!validarTodo()) return;

  //la api guarda el usuario
  const resultado = await crearUsuario(valores);

  //si no se pudo guardar y es porque ya existe ese nombre, se marca el error en el usuario
  if (!resultado.ok && /Ya existe/.test(resultado.error)) {
    marcarError("usuario", resultado.error);
    mostrarAviso("error", "Revisa los campos marcados en rojo.");
    document.getElementById("usuario").focus();
    return;
  }

  //si falló por otra cosa (servidor apagado, datos rechazados), se muestra el motivo
  if (!resultado.ok) {
    mostrarAviso("error", resultado.error);
    return;
  }

  //si se guardó, se avisa y se deja el formulario vacío para crear otro usuario
  const nombre = valores.usuario;
  reiniciar();
  mostrarAviso("exito", "Usuario creado correctamente: " + nombre + ".");
}
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta">
    <h1>Nuevo usuario</h1>
    <h2 class="subtitulo">Ingrese los datos del nuevo usuario</h2>

    <form novalidate @submit.prevent="crear">
      <CampoTexto
        id="usuario"
        v-model="valores.usuario"
        placeholder="Nombre de usuario"
        maxlength="50"
        :error="errores.usuario"
        @blur="validarCampo('usuario')"
      />

      <CampoTexto
        id="contrasena"
        v-model="valores.contrasena"
        tipo="password"
        placeholder="Contraseña"
        maxlength="50"
        autocomplete="new-password"
        :error="errores.contrasena"
        @blur="validarCampo('contrasena')"
      />

      <!-- el rol es una lista desplegable, por eso usa CampoFormulario directamente -->
      <CampoFormulario id="rol" :error="errores.rol">
        <select
          id="rol"
          v-model="valores.rol"
          required
          aria-label="Rol"
          :aria-invalid="errores.rol ? 'true' : 'false'"
          :class="{ invalido: errores.rol }"
          @blur="validarCampo('rol')"
        >
          <option value="" disabled>Seleccione un rol</option>
          <option value="medico">Médico</option>
          <option value="recepcion">Recepción</option>
        </select>
      </CampoFormulario>

      <AvisoFormulario :aviso="aviso" />

      <button type="submit" class="boton boton-centrado">Crear Usuario</button>
      <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'usuarios' })">Volver</button>
    </form>
  </main>
</template>
