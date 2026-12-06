<script setup>
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import CabeceraSistema from "../components/CabeceraSistema.vue";
import AvisoFormulario from "../components/AvisoFormulario.vue";
import { listarUsuarios, cambiarEstadoUsuario } from "../datos/api";
import { nombreMostrado } from "../utils/nombres";

const router = useRouter();

//cómo se escribe cada rol en la tabla
const ETIQUETAS_ROL = { medico: "Médico", recepcion: "Recepción", administrador: "Administrador" };

//todos los usuarios del sistema (vienen de la api)
const usuarios = ref([]);

//si algo falla (por ejemplo, no se puede cambiar el estado de un usuario), aquí queda el aviso
const aviso = ref(null);

//pide la lista de usuarios a la api
async function cargar() {
  const resultado = await listarUsuarios();
  if (resultado.ok) {
    usuarios.value = resultado.datos;
  } else {
    aviso.value = { tipo: "error", mensaje: resultado.error };
  }
}

onMounted(cargar);

//botones "Suspender" y "Habilitar": la api cambia el estado del usuario y después se vuelve a pedir la lista
async function cambiarEstado(usuario) {
  const resultado = await cambiarEstadoUsuario(usuario.usuario);
  aviso.value = resultado.ok ? null : { tipo: "error", mensaje: resultado.error };
  await cargar();
}
</script>

<template>
  <CabeceraSistema />

  <main class="tarjeta tarjeta-ancha">
    <h1>Usuarios del sistema</h1>

    <div class="barra-superior">
      <button type="button" class="boton boton-secundario" @click="router.push({ name: 'usuarios-nuevo' })">Nuevo Usuario</button>
    </div>

    <AvisoFormulario :aviso="aviso" />

    <div class="tabla-contenedor">
      <table>
        <thead>
          <tr>
            <th scope="col">Usuario</th>
            <th scope="col">Rol</th>
            <th scope="col">Estado</th>
            <th scope="col">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <!-- una fila por cada usuario -->
          <tr v-for="usuario in usuarios" :key="usuario.usuario">
            <td>
              {{ nombreMostrado(usuario) }}
              <span v-if="usuario.predeterminado" class="etiqueta etiqueta-protegida">Predeterminada</span>
            </td>
            <td>{{ ETIQUETAS_ROL[usuario.rol] }}</td>
            <td>
              <span class="etiqueta" :class="usuario.activo ? 'etiqueta-activo' : 'etiqueta-suspendido'">
                {{ usuario.activo ? "Activo" : "Suspendido" }}
              </span>
            </td>
            <td>
              <!-- la cuenta predeterminada no se puede suspender -->
              <span v-if="usuario.predeterminado" class="nota-protegida">Cuenta protegida</span>
              <!-- si está activo aparece "Suspender" y si está suspendido "Habilitar" -->
              <button v-else-if="usuario.activo" type="button" class="boton boton-peligro boton-chico" @click="cambiarEstado(usuario)">Suspender</button>
              <button v-else type="button" class="boton boton-exito boton-chico" @click="cambiarEstado(usuario)">Habilitar</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <button type="button" class="boton boton-secundario boton-bloque" @click="router.push({ name: 'menu' })">Volver</button>
  </main>
</template>