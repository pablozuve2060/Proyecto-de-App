import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

//la api del sistema (servidor http que viene con el jdk, sin librerías externas)
//para correrla: javac -d out src/*.java  y después  java -cp out Servidor
//escucha en http://localhost:8080
//
//rutas:
//  GET  /api/estado                    (sin sesión)              -> { ok: true }  sirve para saber si la API está encendida
//  POST /api/login                     { usuario, contrasena }  -> { token, usuario }
//  POST /api/logout                                              -> { ok }
//  GET  /api/sesion                                              -> { usuario }  (sirve para saber si la sesión sigue valida)
//  GET  /api/usuarios                  (solo administrador)      -> [ usuarios ]
//  POST /api/usuarios                  (solo administrador)      { usuario, contrasena, rol }
//  POST /api/usuarios/estado           (solo administrador)      { usuario }  suspende o habilita
//  GET  /api/pacientes?q=texto         (solo médico)             -> [ { nombre, cedula } ]  sugerencias de la búsqueda
//  GET  /api/pacientes/{cedula}        (solo médico)             -> paciente con todas sus consultas
//  POST /api/pacientes                 (solo recepción)          { nombre, cedula, nacimiento, tipoSangre, telefono }
//  POST /api/pacientes/{cedula}/consultas  (solo médico)         { motivo, diagnostico, tratamiento, observaciones }
//  GET  /api/estadisticas              (solo administrador)      -> { medicos, pacientes, historias }
//  GET  /api/salud?q=diagnostico       (solo médico)             -> { termino, fuente, resultados }  información de MedlinePlus (api online)
public class Servidor {

    private static Almacen almacen;
    //sesiones abiertas: token -> nombre de usuario (viven en memoria, si se reinicia el servidor hay que volver a entrar)
    private static final Map<String, String> sesiones = new ConcurrentHashMap<>();
    private static final SecureRandom azar = new SecureRandom();

    public static void main(String[] args) throws IOException {
        //el puerto y el archivo de datos se pueden dar de tres formas (en este orden): como argumento, como variable de entorno, o el valor de siempre
        //- PORT: los servicios en internet (como Render) dicen por aquí en qué puerto hay que escuchar
        //- DATOS_ARCHIVO: dónde guardar los datos
        String puertoEntorno = System.getenv("PORT");
        String archivoEntorno = System.getenv("DATOS_ARCHIVO");
        int puerto = args.length > 0 ? Integer.parseInt(args[0]) : (puertoEntorno != null ? Integer.parseInt(puertoEntorno) : 8080);
        Path archivo = Path.of(args.length > 1 ? args[1] : (archivoEntorno != null ? archivoEntorno : "datos.json"));
        almacen = new Almacen(archivo);

        HttpServer servidor = HttpServer.create(new InetSocketAddress(puerto), 0);
        servidor.createContext("/api/", Servidor::atender);
        servidor.start();
        System.out.println("API lista en http://localhost:" + puerto + " (datos en " + archivo.toAbsolutePath() + ")");
    }

    //recibe todas las peticiones, y si algo falla responde un error en vez de dejar colgado al navegador
    private static void atender(HttpExchange ex) throws IOException {
        try {
            ex.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
            ex.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type, Authorization");
            ex.getResponseHeaders().add("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
            if (ex.getRequestMethod().equals("OPTIONS")) {
                ex.sendResponseHeaders(204, -1);
                return;
            }
            enrutar(ex, ex.getRequestMethod(), ex.getRequestURI().getPath());
        } catch (IllegalArgumentException | ClassCastException e) {
            responder(ex, 400, error("Los datos enviados no son válidos."));
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(ex, 500, error("Error interno del servidor."));
        }
    }

    private static void enrutar(HttpExchange ex, String metodo, String ruta) throws IOException {
        //estado: sirve para saber si la API está encendida (y para despertarla si el servicio la apagó por no usarse), no pide sesión
        if (metodo.equals("GET") && ruta.equals("/api/estado")) { responder(ex, 200, Map.of("ok", true)); return; }

        //login: la otra ruta que no pide sesión
        if (metodo.equals("POST") && ruta.equals("/api/login")) { login(ex); return; }

        //todas las demás piden un token válido y una cuenta que siga activa
        Map<String, Object> actual = usuarioDeLaSesion(ex);
        if (actual == null) {
            responder(ex, 401, error("Sesión no válida."));
            return;
        }
        if (!Boolean.TRUE.equals(actual.get("activo"))) {
            //si le suspendieron la cuenta con la sesión abierta, se le cierra
            sesiones.remove(token(ex));
            responder(ex, 403, error("Tu cuenta fue suspendida. Contacta al administrador."));
            return;
        }

        if (metodo.equals("POST") && ruta.equals("/api/logout")) {
            sesiones.remove(token(ex));
            responder(ex, 200, Map.of("ok", true));
        } else if (metodo.equals("GET") && ruta.equals("/api/sesion")) {
            responder(ex, 200, Map.of("usuario", actual));
        } else if (ruta.startsWith("/api/usuarios")) {
            //el rol se revisa aquí, en el servidor (no solo en las pantallas)
            if (!"administrador".equals(actual.get("rol"))) {
                responder(ex, 403, error("No tienes permiso para esta acción."));
            } else if (metodo.equals("GET") && ruta.equals("/api/usuarios")) {
                responder(ex, 200, almacen.listar());
            } else if (metodo.equals("POST") && ruta.equals("/api/usuarios")) {
                crearUsuario(ex);
            } else if (metodo.equals("POST") && ruta.equals("/api/usuarios/estado")) {
                cambiarEstado(ex);
            } else {
                responder(ex, 404, error("Ruta no encontrada."));
            }
        } else if (ruta.startsWith("/api/pacientes")) {
            pacientes(ex, metodo, ruta, actual);
        } else if (metodo.equals("GET") && ruta.equals("/api/salud")) {
            salud(ex, actual);
        } else if (metodo.equals("GET") && ruta.equals("/api/estadisticas")) {
            if (!"administrador".equals(actual.get("rol"))) responder(ex, 403, error("No tienes permiso para esta acción."));
            else responder(ex, 200, almacen.totales());
        } else {
            responder(ex, 404, error("Ruta no encontrada."));
        }
    }

    //rutas

    private static void login(HttpExchange ex) throws IOException {
        Map<String, Object> cuerpo = cuerpo(ex);
        String usuario = texto(cuerpo, "usuario");
        String contrasena = texto(cuerpo, "contrasena");

        Map<String, Object> encontrado = almacen.verificar(usuario, contrasena);
        if (encontrado == null) {
            responder(ex, 401, error("Usuario o contraseña incorrectos."));
            return;
        }
        if (!Boolean.TRUE.equals(encontrado.get("activo"))) {
            responder(ex, 403, error("Tu cuenta está suspendida. Contacta al administrador."));
            return;
        }

        //token al azar, imposible de adivinar
        byte[] bytes = new byte[32];
        azar.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sesiones.put(token, (String) encontrado.get("usuario"));

        Map<String, Object> respuesta = new LinkedHashMap<>();
        respuesta.put("token", token);
        respuesta.put("usuario", encontrado);
        responder(ex, 200, respuesta);
    }

    private static void crearUsuario(HttpExchange ex) throws IOException {
        Map<String, Object> cuerpo = cuerpo(ex);
        String usuario = texto(cuerpo, "usuario").trim().replaceAll("\\s+", " ");
        String contrasena = texto(cuerpo, "contrasena");
        String rol = texto(cuerpo, "rol");

        //las mismas reglas de las pantallas, repetidas aquí porque al servidor no se le puede confiar lo que mande el navegador
        String fallo = Validaciones.usuarioNuevo(usuario);
        if (fallo == null) fallo = Validaciones.contrasenaNueva(contrasena);
        if (fallo == null) fallo = Validaciones.rolNuevo(rol);
        if (fallo != null) {
            responder(ex, 400, error(fallo));
            return;
        }

        fallo = almacen.crear(usuario, contrasena, rol);
        if (fallo != null) responder(ex, 409, error(fallo));
        else responder(ex, 201, Map.of("ok", true));
    }

    private static void cambiarEstado(HttpExchange ex) throws IOException {
        String fallo = almacen.cambiarEstado(texto(cuerpo(ex), "usuario"));
        if (fallo != null) responder(ex, 400, error(fallo));
        else responder(ex, 200, Map.of("ok", true));
    }

    //pacientes y consultas
    //el rol se revisa aquí: la recepción solo registra pacientes, y solo el médico busca, ve historiales y registra consultas
    private static void pacientes(HttpExchange ex, String metodo, String ruta, Map<String, Object> actual) throws IOException {
        String rol = (String) actual.get("rol");
        String resto = ruta.substring("/api/pacientes".length());

        //POST /api/pacientes
        if (resto.isEmpty() && metodo.equals("POST")) {
            if (!rol.equals("recepcion")) { responder(ex, 403, error("No tienes permiso para esta acción.")); return; }
            registrarPaciente(ex);
            return;
        }

        //el resto de rutas son del médico
        if (!rol.equals("medico")) { responder(ex, 403, error("No tienes permiso para esta acción.")); return; }

        //GET /api/pacientes?q=texto
        if (resto.isEmpty() && metodo.equals("GET")) {
            responder(ex, 200, almacen.buscarPacientes(parametro(ex, "q")));
            return;
        }

        //GET /api/pacientes/{cedula}
        if (metodo.equals("GET") && resto.matches("/\\d{10}")) {
            Map<String, Object> paciente = almacen.obtenerPaciente(resto.substring(1));
            if (paciente == null) responder(ex, 404, error("No se encontró al paciente."));
            else responder(ex, 200, paciente);
            return;
        }

        //POST /api/pacientes/{cedula}/consultas
        if (metodo.equals("POST") && resto.matches("/\\d{10}/consultas")) {
            registrarConsulta(ex, resto.substring(1, 11), actual);
            return;
        }

        responder(ex, 404, error("Ruta no encontrada."));
    }

    private static void registrarPaciente(HttpExchange ex) throws IOException {
        Map<String, Object> cuerpo = cuerpo(ex);
        String nombre = Validaciones.limpiar(texto(cuerpo, "nombre"));
        String cedula = texto(cuerpo, "cedula").trim();
        String nacimiento = texto(cuerpo, "nacimiento").trim();
        String tipoSangre = texto(cuerpo, "tipoSangre");
        String telefono = Validaciones.limpiarTelefono(texto(cuerpo, "telefono"));

        //las mismas reglas de las pantallas
        String fallo = Validaciones.nombrePaciente(nombre);
        if (fallo == null) fallo = Validaciones.cedula(cedula);
        if (fallo == null) fallo = Validaciones.fechaNacimiento(nacimiento);
        if (fallo == null) fallo = Validaciones.tipoSangre(tipoSangre);
        if (fallo == null) fallo = Validaciones.telefono(telefono);
        if (fallo != null) {
            responder(ex, 400, error(fallo));
            return;
        }

        fallo = almacen.registrarPaciente(nombre, cedula, nacimiento, tipoSangre, telefono);
        if (fallo != null) responder(ex, 409, error(fallo));
        else responder(ex, 201, Map.of("ok", true));
    }

    private static void registrarConsulta(HttpExchange ex, String cedula, Map<String, Object> medico) throws IOException {
        Map<String, Object> cuerpo = cuerpo(ex);
        String motivo = Validaciones.limpiar(texto(cuerpo, "motivo"));
        String diagnostico = Validaciones.limpiar(texto(cuerpo, "diagnostico"));
        String tratamiento = Validaciones.limpiar(texto(cuerpo, "tratamiento"));
        String observaciones = Validaciones.limpiar(texto(cuerpo, "observaciones"));

        String fallo = Validaciones.textoClinico(motivo, "el motivo de consulta", 5);
        if (fallo == null) fallo = Validaciones.textoClinico(diagnostico, "el diagnóstico", 3);
        if (fallo == null) fallo = Validaciones.textoClinico(tratamiento, "el tratamiento", 5);
        if (fallo == null) fallo = Validaciones.textoClinico(observaciones, "las observaciones", 5);
        if (fallo != null) {
            responder(ex, 400, error(fallo));
            return;
        }

        //el médico no viene del navegador: es el dueño de la sesión
        Map<String, Object> consulta = almacen.registrarConsulta(cedula, motivo, diagnostico, tratamiento, observaciones,
            (String) medico.get("nombre"), (String) medico.get("usuario"));
        if (consulta == null) responder(ex, 404, error("No se encontró al paciente."));
        else responder(ex, 201, consulta);
    }

    //información de salud sobre un diagnóstico, que sale de una api online (MedlinePlus)
    private static void salud(HttpExchange ex, Map<String, Object> actual) throws IOException {
        if (!"medico".equals(actual.get("rol"))) {
            responder(ex, 403, error("No tienes permiso para esta acción."));
            return;
        }

        String termino = Validaciones.limpiar(parametro(ex, "q"));
        if (termino.isEmpty()) {
            responder(ex, 400, error("Escribe qué quieres buscar."));
        } else if (termino.length() > 100) {
            responder(ex, 400, error("La búsqueda no puede tener más de 100 caracteres."));
        } else {
            try {
                responder(ex, 200, Salud.buscar(termino));
            } catch (Salud.SaludException e) {
                responder(ex, e.codigo, error(e.getMessage()));
            }
        }
    }

    //ayudas

    //lee un parámetro de la dirección (por ejemplo ?q=juan), o "" si no viene
    private static String parametro(HttpExchange ex, String nombre) {
        String consulta = ex.getRequestURI().getRawQuery();
        if (consulta == null) return "";
        for (String par : consulta.split("&")) {
            String[] partes = par.split("=", 2);
            if (partes[0].equals(nombre) && partes.length == 2) {
                return java.net.URLDecoder.decode(partes[1], StandardCharsets.UTF_8);
            }
        }
        return "";
    }

    private static String token(HttpExchange ex) {
        String cabecera = ex.getRequestHeaders().getFirst("Authorization");
        return cabecera != null && cabecera.startsWith("Bearer ") ? cabecera.substring(7) : "";
    }

    //el usuario dueño del token, con su estado de ahora mismo, o null si el token no sirve
    private static Map<String, Object> usuarioDeLaSesion(HttpExchange ex) {
        String nombre = sesiones.get(token(ex));
        return nombre == null ? null : almacen.obtener(nombre);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> cuerpo(HttpExchange ex) throws IOException {
        String texto = new String(ex.getRequestBody().readNBytes(100_000), StandardCharsets.UTF_8);
        return (Map<String, Object>) Json.leer(texto);
    }

    //lee un campo de texto del cuerpo (si falta o no es texto, lanza error y el servidor responde 400)
    private static String texto(Map<String, Object> cuerpo, String campo) {
        return cuerpo.get(campo).toString();
    }

    private static Map<String, Object> error(String mensaje) {
        return Map.of("error", mensaje);
    }

    private static void responder(HttpExchange ex, int codigo, Object cuerpo) throws IOException {
        byte[] bytes = Json.escribir(cuerpo).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(codigo, bytes.length);
        try (OutputStream salida = ex.getResponseBody()) {
            salida.write(bytes);
        }
    }
}