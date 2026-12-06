# Historias Clínicas - Policlínico ULEAM (Vue 3)

Interfaces del sistema de historias clínicas hechas con **Vue 3 + Vite + Vue Router**.
Todavía no hay servidor ni base de datos: lo que se registra se guarda en el navegador (`localStorage`) y el servidor Java se conecta después.

## Cómo correrlo

Necesitas Node 18 o más nuevo.

```bash
npm install      # instala las dependencias (solo la primera vez)
npm run dev      # abre el sistema en http://localhost:5173
npm run build    # genera la versión final en la carpeta dist
```

## Usuarios de prueba

| Usuario     | Contraseña     | Entra como                             | Nombre en el menú       |
|-------------|----------------|----------------------------------------|-------------------------|
| `admin`     | `Admin123`     | **Administrador (cuenta predeterminada)** | Admin. Alfredo Caicedo  |
| `medico`    | `Medico123`    | Médico                                 | Dr. Juan Pérez          |
| `recepcion` | `Recepcion123` | Recepción                              | Recep. Julio Rodríguez  |

`admin` es la cuenta de administrador que existe desde el inicio: aparece marcada como "Predeterminada" en la tabla de usuarios y **no se puede suspender**
(así siempre hay alguien que pueda administrar el sistema). Desde "Nuevo usuario" solo se crean médicos y recepción.

El usuario no distingue mayúsculas ni tildes, la contraseña sí.
Cada rol solo puede entrar a sus pantallas (si intenta otra, el sistema lo manda a su menú).
Los usuarios que el administrador crea desde "Nuevo usuario" también pueden iniciar sesión.

## Pantallas

| Pantalla                | Dirección                          | Quién entra    |
|-------------------------|------------------------------------|----------------|
| Login                   | `#/`                               | todos          |
| Menú principal          | `#/menu`                           | todos (cambia según el rol) |
| Registro de pacientes   | `#/registro-paciente`              | recepción      |
| Búsqueda de pacientes   | `#/busqueda`                       | médico         |
| Historial               | `#/historial/:cedula`              | médico         |
| Detalle de consulta     | `#/detalles/:cedula/:consulta`     | médico         |
| Nueva consulta          | `#/nueva-consulta/:cedula`         | médico         |
| Gestión de usuarios     | `#/usuarios`                       | administrador  |
| Nuevo usuario           | `#/usuarios/nuevo`                 | administrador  |
| Estadísticas            | `#/estadisticas`                   | administrador  |

## Qué se guarda

| Pantalla            | Qué guarda                                                                                  |
|---------------------|---------------------------------------------------------------------------------------------|
| Registro de pacientes | Nombre, cédula, fecha de nacimiento, **tipo de sangre** y teléfono. No deja repetir la cédula. |
| Nueva consulta      | La consulta en el historial del paciente, con la fecha de hoy y el médico que tiene la sesión iniciada. Después vuelve al historial. |
| Nuevo usuario       | El usuario con su contraseña y rol. No deja repetir el nombre. Aparece en la tabla y puede iniciar sesión. |
| Gestión de usuarios | **Suspender** y **Habilitar** cambian el estado del usuario y se guardan. |

Las estadísticas (médicos, pacientes, historias médicas) se calculan con lo que hay guardado, así que suben solas.
Los médicos son los usuarios con rol médico (activos o suspendidos).

## Suspender y habilitar usuarios

- Una cuenta suspendida **no puede iniciar sesión**: sale "Tu cuenta está suspendida. Contacta al administrador."
  (si la contraseña está mal, sale el mensaje normal de "incorrectos", para no revelar nada).
- Si suspenden a alguien **mientras tiene la sesión abierta** (por ejemplo, en otra pestaña), se le cierra la sesión sola y ve el motivo en el login.
- La cuenta de administrador predeterminada no se puede suspender.
- Los usuarios del wireframe (María Solórzano, Paúl Gonzalez, Julián Valencia, Carlos Luna) no tienen contraseña: solo llenan la tabla.

## Exportar PDF

En el detalle de una consulta, **Exportar PDF** descarga un archivo A4 con el nombre `Consulta_Nombre_Apellido_dd-mm-aaaa.pdf`.
Trae el paciente, la cédula, el tipo de sangre, los datos de la consulta y, al pie, quién y cuándo lo generó.
Se hace en el navegador con la librería `jspdf`, que solo se descarga cuando se presiona el botón.
Los símbolos que la fuente del PDF no tiene (emojis, otros alfabetos) salen como `?`.

## Varias pestañas

Todas las pestañas del mismo navegador comparten los datos y se actualizan solas.
Por ejemplo, si recepción registra un paciente en una pestaña, la pestaña del administrador cambia las estadísticas sin recargar.

**Dónde está guardado:** en `localStorage` del navegador, con la clave `baseDatosHistoriasClinicas`.
- Cada navegador tiene su propia copia, y no se comparte entre computadoras.
- Si el formato de los datos cambia entre versiones del sistema, los datos guardados se pasan al formato nuevo (la versión 1 se migra sola).
- Para volver a los datos de prueba: abre la consola del navegador (F12), escribe `localStorage.clear()` y recarga la página.
- Las contraseñas se guardan sin cifrar. Es solo para pruebas: con el servidor Java se guardan con hash.

**Para conectar el servidor Java:** todo el acceso a los datos está en `src/datos/baseDatos.js`.
Las pantallas solo llaman a sus funciones (`registrarPaciente`, `registrarConsulta`, `crearUsuario`, `buscarPacientes`, `iniciarSesion`, etc.).
Cuando exista la API, se cambia ese archivo para que pida y envíe los datos al servidor, y las pantallas casi no se tocan
(las funciones pasarían a ser asíncronas, con `await`).

## Carpetas

```
src/
├─ main.js               arranca la aplicación
├─ App.vue               muestra la pantalla que corresponda
├─ router/index.js       las rutas y la protección por rol
├─ stores/sesion.js      quién inició sesión
├─ views/                una pantalla por archivo
├─ components/           piezas que se repiten (cabecera, campos, buscador, avisos)
├─ composables/          useFormulario: valores, errores y aviso de un formulario
├─ utils/                validaciones.js, fechas.js y pdf.js (exportar a PDF)
├─ datos/datosPrueba.js  los datos iniciales de prueba
├─ datos/baseDatos.js    guarda y consulta todo (en localStorage por ahora)
└─ assets/               estilos.css y los logos
```

## Cosas para cambiar

- **Logos:** `src/assets/logo.png` (login) y `src/assets/logoU.png` (menú) son recortes de capturas de pantalla.
  Reemplázalos por tus archivos originales con los mismos nombres.
- **Colores:** están al inicio de `src/assets/estilos.css`.
- **Datos de prueba:** `src/datos/datosPrueba.js` (los que trae el sistema al empezar). Cuando haya base de datos, ese archivo se borra.

## Lo que todavía no hace nada

- Las validaciones son del lado del navegador; cuando haya servidor (Java) hay que repetirlas allá.
- El login y los roles son de prueba (las contraseñas de los usuarios de prueba están visibles en el código). El servidor es el que debe revisarlos.

## API en Java

La API está en `backend/`, hecha con Java puro (el servidor HTTP que trae el JDK, sin librerías). No usa base de datos: guarda todo en `backend/datos.json`. Las contraseñas se guardan con hash (PBKDF2). Las validaciones están repetidas en `Validaciones.java`, y el rol de cada usuario se revisa en el servidor.

Para correrla (necesita JDK 17 o más):

```bash
cd backend
javac -d out src/*.java
java -cp out Servidor
```

Escucha en http://localhost:8080. Después, en otra terminal, el frontend (`npm run dev`), que manda lo que empiece con `/api` a esa dirección.

| Ruta | Quién puede |
| --- | --- |
| POST /api/login, POST /api/logout, GET /api/sesion | todos |
| GET/POST /api/usuarios, POST /api/usuarios/estado | administrador |
| GET /api/estadisticas | administrador |
| POST /api/pacientes | recepción |
| GET /api/pacientes?q=, GET /api/pacientes/{cedula}, POST /api/pacientes/{cedula}/consultas | médico |

El médico, la fecha y la hora de cada consulta los pone el servidor (hora de Ecuador), no el navegador. Todo el frontend habla con la API desde `src/datos/api.js`.

## API online (MedlinePlus)

En el detalle de una consulta, el botón "Ver información" busca el diagnóstico en el servicio web de MedlinePlus (Biblioteca Nacional de Medicina de EE. UU., https://medlineplus.gov/about/developers/webservices/). Es gratis y no pide clave. La llamada la hace nuestra API en Java (`backend/src/Salud.java`), que usa `healthTopicsSpanish` para traer temas en español.

- Solo la usa el médico: `GET /api/salud?q=diagnostico`.
- Guarda los resultados 12 horas y no pasa de 60 consultas por minuto (MedlinePlus permite 85).
- Para probar sin internet se puede apuntar a otro servidor con la variable de entorno `SALUD_URL`.