import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

//configuración de vite: se activa el plugin de vue
//y lo que empiece con /ws se manda al servicio web de MedlinePlus (api online) mientras se programa
//(ya publicado, esto lo hace vercel.json). Así el navegador cree que todo viene del mismo lugar y no hay problemas de CORS
//la variable NLM_URL permite apuntar a otro servidor, útil para hacer pruebas sin internet
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      "/ws": {
        target: process.env.NLM_URL || "https://wsearch.nlm.nih.gov",
        changeOrigin: true
      }
    }
  }
});