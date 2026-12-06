import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

//configuración de vite: se activa el plugin de vue
//y todo lo que empiece con /api se manda a la api en java (que corre en el puerto 8080)
//así el navegador cree que todo viene del mismo lugar y no hace falta configurar CORS
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      "/api": "http://localhost:8080"
    }
  }
});
