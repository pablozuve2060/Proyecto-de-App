<script setup>
import { useRoute, useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import CampoTexto from "../components/CampoTexto.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { useFormulario } from "../composables/useFormulario";
import { validarUsuarioLogin, validarContrasenaLogin } from "../utils/validaciones";
import { despertarServidor, iniciarSesion } from "../datos/api";
import { guardarSesion } from "../stores/sesion";
import logo from "../assets/logo.png";

const router = useRouter();
const route = useRoute();

//qué se valida en el login (solo que los campos no estén vacíos)
const { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso } = useFormulario(
  { usuario: validarUsuarioLogin, contrasena: validarContrasenaLogin },
  { usuario: "", contrasena: "" }
);

//se despierta la API (por si estaba apagada), mientras la persona escribe
despertarServidor();

//si se llegó aquí porque el sistema cerró la sesión, se le explica por qué
if (route.query.motivo === "suspendida") {
  mostrarAviso("error", "Tu cuenta fue suspendida. Contacta al administrador.");
} else if (route.query.motivo === "expirada") {
  mostrarAviso("error", "Tu sesión terminó. Vuelve a iniciar sesión.");
} else if (route.query.motivo === "sinservidor") {
  mostrarAviso("error", "No se pudo conectar con el servidor. Revisa que la API esté encendida.");
}

//al presionar "Ingresar"
async function ingresar() {
  //si algún campo tiene error, no se avanza
  if (!validarTodo()) return;

  //la api revisa el usuario y la contraseña
  const resultado = await iniciarSesion(valores.usuario, valores.contrasena);

  //si el usuario no existe, la contraseña está mal o la cuenta está suspendida, se avisa y no se avanza
  if (!resultado.ok) {
    mostrarAviso("error", resultado.error);
    return;
  }

  //si todo está bien, se guarda la sesión y se va al menú de ese usuario
  guardarSesion(resultado.datos.usuario, resultado.datos.token);
  router.push({ name: "menu" });
}
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta">
    <h1>Login</h1>
    <img :src="logo" alt="Logo" class="logo-login">

    <form novalidate @submit.prevent="ingresar">
      <CampoTexto
        id="usuario"
        v-model="valores.usuario"
        placeholder="Usuario"
        maxlength="50"
        autocomplete="username"
        :error="errores.usuario"
        @blur="validarCampo('usuario')"
      />

      <CampoTexto
        id="contrasena"
        v-model="valores.contrasena"
        tipo="password"
        placeholder="Contraseña"
        maxlength="50"
        autocomplete="current-password"
        :error="errores.contrasena"
        @blur="validarCampo('contrasena')"
      />

      <AvisoFormulario :aviso="aviso" />

      <button type="submit" class="boton boton-centrado">Ingresar</button>
    </form>
  </main>
</template>