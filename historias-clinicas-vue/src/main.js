import { createApp, watch } from "vue";
import App from "./App.vue";
import router from "./router";
import { sesion } from "./stores/sesion";
import { revisarSesion } from "./datos/api";
import "./assets/estilos.css";

//cuando un campo tiene el cursor y se hace clic en un botón, el campo lo pierde y se valida justo antes del clic
//si ese error mueve la página, el botón se corre de lugar y el clic se pierde (había que hacer clic dos veces)
//por eso, al presionar un botón no se deja que el campo pierda el cursor (el clic funciona igual)
document.addEventListener("mousedown", function (evento) {
  const boton = evento.target.closest(".boton");
  const activo = document.activeElement;
  const enUnCampo = activo && ["INPUT", "SELECT", "TEXTAREA"].includes(activo.tagName);
  if (boton && enUnCampo) evento.preventDefault();
});

//si el sistema cierra la sesión por su cuenta (por ejemplo, le suspenden la cuenta a quien está adentro), se le manda al login con el motivo
watch(
  function () {
    return sesion.perdida;
  },
  function (motivo) {
    if (motivo) router.push({ name: "login", query: { motivo: motivo } });
  }
);

//cada pocos segundos (y al volver a la pestaña) se le pregunta a la api si la sesión sigue valida
//no se hace nada con la respuesta: si ya no sirve, api.js cierra la sesión y el watch de arriba lleva al login
function revisarSiSigueValida() {
  if (sesion.token) revisarSesion();
}
setInterval(revisarSiSigueValida, 5000);
window.addEventListener("focus", revisarSiSigueValida);

//se crea la aplicación de vue, se le pone el router y se monta en el div #app
createApp(App).use(router).mount("#app");
