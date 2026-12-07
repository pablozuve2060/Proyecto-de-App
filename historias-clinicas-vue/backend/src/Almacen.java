import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.security.spec.InvalidKeySpecException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

//aquí se guardan los datos del sistema, pero en un archivo (datos.json) en vez de una base de datos
//- todos los métodos son synchronized: el servidor atiende varias peticiones a la vez y así no se pisan
//- cada vez que algo cambia se reescribe el archivo, por eso lo guardado sigue ahí si se reinicia el servidor
//- las contraseñas nunca se guardan como texto: se guarda un hash (PBKDF2 con sal)
public class Almacen {

    private final Path archivo;
    private final List<Map<String, Object>> usuarios = new ArrayList<>();
    //cada paciente lleva dentro su lista de consultas
    private final List<Map<String, Object>> pacientes = new ArrayList<>();
    private final SecureRandom azar = new SecureRandom();

    public Almacen(Path archivo) {
        this.archivo = archivo;
        cargar();
    }

    //carga y guardado

    @SuppressWarnings("unchecked")
    private void cargar() {
        try {
            if (Files.exists(archivo)) {
                Map<String, Object> datos = (Map<String, Object>) Json.leer(Files.readString(archivo, StandardCharsets.UTF_8));
                for (Object u : (List<Object>) datos.get("usuarios")) usuarios.add((Map<String, Object>) u);
                if (datos.get("pacientes") != null) {
                    for (Object p : (List<Object>) datos.get("pacientes")) pacientes.add((Map<String, Object>) p);
                } else {
                    //el archivo viene de la parte 1 (solo tenía usuarios): se agregan los pacientes de prueba y se conserva lo demás
                    pacientesIniciales();
                    guardar();
                }
                return;
            }
        } catch (IOException | RuntimeException e) {
            System.err.println("No se pudo leer " + archivo + ", se empieza con los datos de prueba: " + e.getMessage());
            usuarios.clear();
            pacientes.clear();
        }
        //si no hay archivo (o no se entiende), se empieza con los datos iniciales
        usuariosIniciales();
        pacientesIniciales();
        guardar();
    }

    //escribe en un archivo temporal y después lo renombra, así si se corta la luz a la mitad no queda un archivo roto
    private void guardar() {
        try {
            Map<String, Object> datos = new LinkedHashMap<>();
            datos.put("usuarios", usuarios);
            datos.put("pacientes", pacientes);
            Path temporal = Path.of(archivo + ".tmp");
            Files.writeString(temporal, Json.escribir(datos), StandardCharsets.UTF_8);
            Files.move(temporal, archivo, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new RuntimeException("No se pudo guardar " + archivo, e);
        }
    }

    //los mismos usuarios con los que arrancaba el frontend
    //los 4 del wireframe no tienen contraseña (null): solo llenan la tabla y no pueden iniciar sesión
    private void usuariosIniciales() {
        //la contraseña del administrador se puede cambiar con la variable de entorno CLAVE_ADMIN (útil al publicar el sistema en internet,
        //para no dejar la contraseña de prueba); si no existe, es Admin123
        String claveAdmin = System.getenv("CLAVE_ADMIN");
        if (claveAdmin == null || claveAdmin.length() < 8) claveAdmin = "Admin123";
        agregarInicial("admin", claveAdmin, "administrador", "Admin. Alfredo Caicedo", true, true);
        agregarInicial("medico", "Medico123", "medico", "Dr. Juan Pérez", true, false);
        agregarInicial("recepcion", "Recepcion123", "recepcion", "Recep. Julio Rodríguez", true, false);
        agregarInicial("María Solórzano", null, "medico", "María Solórzano", true, false);
        agregarInicial("Paúl Gonzalez", null, "recepcion", "Paúl Gonzalez", true, false);
        agregarInicial("Julián Valencia", null, "recepcion", "Julián Valencia", false, false);
        agregarInicial("Carlos Luna", null, "medico", "Carlos Luna", true, false);
    }

    //los pacientes de prueba (los mismos con los que arrancaba el frontend)
    //las consultas de prueba no tienen hora ni usuario del médico, solo la fecha y el nombre
    private void pacientesIniciales() {
        Map<String, Object> juan = agregarPaciente("Juan Pérez", "0123456789", "15/03/1990", "O+", "0991112233");
        agregarConsultaInicial(juan, 1, "01/10/2026", "Dr. Zuñiga", "Fiebre", "Gripe", "Reposo",
            "Fiebre de 38 °C desde el día anterior, sin otros síntomas. Se recomienda reposo e hidratación.");
        agregarConsultaInicial(juan, 2, "29/09/2026", "Dra. Alvarez", "Dolor de cabeza", "Migraña", "Analgésicos",
            "El paciente refiere dolor de cabeza intenso desde hace dos días, sin fiebre. Control en una semana si los síntomas continúan.");
        agregarConsultaInicial(juan, 3, "20/09/2026", "Dr. Caicedo", "Revisión preventiva", "Saludable", "Recomendaciones",
            "Examen general sin hallazgos. Se dan recomendaciones de alimentación y actividad física.");
        agregarConsultaInicial(juan, 4, "17/09/2026", "Dra. Bravo", "Dolor de garganta", "Gripe", "Reposo y beber líquidos",
            "Molestia al tragar desde hace tres días. Sin dificultad para respirar.");

        //este paciente no tiene consultas, sirve para probar el mensaje de historial vacío
        agregarPaciente("Juan Vélez", "1234567890", "02/11/1985", "A+", "0984445566");
        //mismo nombre que el primer paciente pero otra cédula, así se distinguen por la cédula
        agregarPaciente("Juan Pérez", "0987654321", "20/07/2001", "B+", "0977778899");

        Map<String, Object> alexis = agregarPaciente("Alexis Gómez", "1122334455", "09/01/1998", "O-", "0961231234");
        agregarConsultaInicial(alexis, 1, "12/10/2026", "Dr. Caicedo", "Dolor de espalda", "Contractura muscular", "Relajante muscular",
            "Dolor lumbar tras cargar peso. Se recomienda reposo relativo y calor local.");
        agregarConsultaInicial(alexis, 2, "03/10/2026", "Dra. Bravo", "Chequeo general", "Saludable", "Ninguno",
            "Sin hallazgos relevantes en el examen.");

        Map<String, Object> maria = agregarPaciente("María Cedeño", "1312345679", "30/05/1975", "AB+", "052612345");
        agregarConsultaInicial(maria, 1, "05/10/2026", "Dra. Alvarez", "Control de presión", "Presión normal", "Ninguno",
            "Presión arterial dentro de los valores normales. Próximo control en seis meses.");
    }

    private Map<String, Object> agregarPaciente(String nombre, String cedula, String nacimiento, String tipoSangre, String telefono) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("nombre", nombre);
        p.put("cedula", cedula);
        p.put("nacimiento", nacimiento);
        p.put("tipoSangre", tipoSangre);
        p.put("telefono", telefono);
        p.put("consultas", new ArrayList<Map<String, Object>>());
        pacientes.add(p);
        return p;
    }

    @SuppressWarnings("unchecked")
    private void agregarConsultaInicial(Map<String, Object> paciente, int id, String fecha, String medico,
                                        String motivo, String diagnostico, String tratamiento, String observaciones) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("id", id);
        c.put("fecha", fecha);
        c.put("hora", null);
        c.put("medico", medico);
        c.put("medicoUsuario", null);
        c.put("motivo", motivo);
        c.put("diagnostico", diagnostico);
        c.put("tratamiento", tratamiento);
        c.put("observaciones", observaciones);
        ((List<Map<String, Object>>) paciente.get("consultas")).add(c);
    }

    private void agregarInicial(String usuario, String contrasena, String rol, String nombre, boolean activo, boolean predeterminado) {
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("usuario", usuario);
        u.put("hash", contrasena == null ? null : hashear(contrasena));
        u.put("rol", rol);
        u.put("nombre", nombre);
        u.put("activo", activo);
        u.put("predeterminado", predeterminado);
        usuarios.add(u);
    }

    //contraseñas

    //devuelve "sal:hash" en base64
    private String hashear(String contrasena) {
        byte[] sal = new byte[16];
        azar.nextBytes(sal);
        return Base64.getEncoder().encodeToString(sal) + ":" + Base64.getEncoder().encodeToString(derivar(contrasena, sal));
    }

    private byte[] derivar(String contrasena, byte[] sal) {
        try {
            PBEKeySpec spec = new PBEKeySpec(contrasena.toCharArray(), sal, 120_000, 256);
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (NoSuchAlgorithmException | InvalidKeySpecException e) {
            throw new RuntimeException(e);
        }
    }

    private boolean coincide(String contrasena, String guardado) {
        if (guardado == null) return false;
        String[] partes = guardado.split(":");
        byte[] esperado = Base64.getDecoder().decode(partes[1]);
        byte[] actual = derivar(contrasena, Base64.getDecoder().decode(partes[0]));
        //MessageDigest.isEqual compara en tiempo constante
        return java.security.MessageDigest.isEqual(esperado, actual);
    }

    //usuarios

    //quita las tildes y las mayúsculas para comparar ("Pérez" queda igual que "perez")
    static String normalizar(String texto) {
        return Normalizer.normalize(texto, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase().trim();
    }

    //copia del usuario sin el hash (esto es lo único que sale hacia el navegador)
    private Map<String, Object> publico(Map<String, Object> u) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("usuario", u.get("usuario"));
        p.put("nombre", u.get("nombre"));
        p.put("rol", u.get("rol"));
        p.put("activo", u.get("activo"));
        p.put("predeterminado", u.get("predeterminado"));
        return p;
    }

    private Map<String, Object> buscarExacto(String usuario) {
        for (Map<String, Object> u : usuarios) if (u.get("usuario").equals(usuario)) return u;
        return null;
    }

    //el usuario no distingue mayúsculas ni tildes, la contraseña sí
    //devuelve el usuario si todo está bien, o null si el usuario no existe o la contraseña está mal
    public synchronized Map<String, Object> verificar(String usuario, String contrasena) {
        String buscado = normalizar(usuario);
        for (Map<String, Object> u : usuarios) {
            if (normalizar((String) u.get("usuario")).equals(buscado) && coincide(contrasena, (String) u.get("hash"))) {
                return publico(u);
            }
        }
        return null;
    }

    //devuelve el usuario tal como está ahora (con su estado actual), o null si ya no existe
    public synchronized Map<String, Object> obtener(String usuario) {
        Map<String, Object> u = buscarExacto(usuario);
        return u == null ? null : publico(u);
    }

    public synchronized List<Map<String, Object>> listar() {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (Map<String, Object> u : usuarios) lista.add(publico(u));
        return lista;
    }

    //devuelve null si se creó, o el mensaje de error si no se pudo
    public synchronized String crear(String usuario, String contrasena, String rol) {
        String buscado = normalizar(usuario);
        for (Map<String, Object> u : usuarios) {
            if (normalizar((String) u.get("usuario")).equals(buscado) || normalizar((String) u.get("nombre")).equals(buscado)) {
                return "Ya existe un usuario con ese nombre.";
            }
        }
        Map<String, Object> u = new LinkedHashMap<>();
        u.put("usuario", usuario);
        u.put("hash", hashear(contrasena));
        u.put("rol", rol);
        u.put("nombre", usuario);
        u.put("activo", true);
        u.put("predeterminado", false);
        usuarios.add(u);
        guardar();
        return null;
    }

    //suspende al usuario si está activo, o lo habilita si está suspendido
    //devuelve null si se pudo, o el mensaje de error
    public synchronized String cambiarEstado(String usuario) {
        Map<String, Object> u = buscarExacto(usuario);
        if (u == null) return "No se encontró al usuario.";
        if (Boolean.TRUE.equals(u.get("predeterminado"))) {
            return "La cuenta de administrador predeterminada no se puede suspender.";
        }
        u.put("activo", !Boolean.TRUE.equals(u.get("activo")));
        guardar();
        return null;
    }

    //pacientes

    //copia profunda: lo que sale hacia fuera nunca es el objeto original, porque otra petición podría cambiarlo mientras se escribe la respuesta
    @SuppressWarnings("unchecked")
    private static <T> T copiar(T objeto) {
        return (T) Json.leer(Json.escribir(objeto));
    }

    private Map<String, Object> buscarPaciente(String cedula) {
        for (Map<String, Object> p : pacientes) if (p.get("cedula").equals(cedula)) return p;
        return null;
    }

    //busca los pacientes que coinciden con lo que se escribió (devuelve solo nombre y cédula)
    //- si son puros números, busca las cédulas que empiecen con esos números
    //- si son letras, busca los nombres que tengan ese texto en cualquier parte
    //- si no se escribió nada, no hay resultados
    public synchronized List<Map<String, Object>> buscarPacientes(String texto) {
        String consulta = normalizar(texto);
        List<Map<String, Object>> resultado = new ArrayList<>();
        if (consulta.isEmpty()) return resultado;

        boolean porCedula = consulta.matches("\\d+");
        for (Map<String, Object> p : pacientes) {
            boolean coincide = porCedula
                ? ((String) p.get("cedula")).startsWith(consulta)
                : normalizar((String) p.get("nombre")).contains(consulta);
            if (coincide) {
                Map<String, Object> resumen = new LinkedHashMap<>();
                resumen.put("nombre", p.get("nombre"));
                resumen.put("cedula", p.get("cedula"));
                resultado.add(resumen);
            }
        }
        return resultado;
    }

    //el paciente con todas sus consultas, o null si no existe
    public synchronized Map<String, Object> obtenerPaciente(String cedula) {
        Map<String, Object> p = buscarPaciente(cedula);
        return p == null ? null : copiar(p);
    }

    //guarda un paciente nuevo (los datos ya vienen validados)
    //devuelve null si se guardó, o el mensaje de error
    public synchronized String registrarPaciente(String nombre, String cedula, String nacimiento, String tipoSangre, String telefono) {
        //no puede haber dos pacientes con la misma cédula
        if (buscarPaciente(cedula) != null) return "Ya existe un paciente registrado con esa cédula.";
        agregarPaciente(nombre, cedula, nacimiento, tipoSangre, telefono);
        guardar();
        return null;
    }

    //guarda una consulta nueva en el historial del paciente
    //- medicoNombre: el nombre que se muestra, medicoUsuario: la cuenta que la registró (para saber siempre quién fue)
    //la fecha y la hora las pone el servidor (hora de ecuador), el navegador no puede mandarlas
    //devuelve la consulta guardada, o null si el paciente no existe
    @SuppressWarnings("unchecked")
    public synchronized Map<String, Object> registrarConsulta(String cedula, String motivo, String diagnostico, String tratamiento,
                                                             String observaciones, String medicoNombre, String medicoUsuario) {
        Map<String, Object> paciente = buscarPaciente(cedula);
        if (paciente == null) return null;

        List<Map<String, Object>> consultas = (List<Map<String, Object>>) paciente.get("consultas");
        //el número de la consulta es el siguiente al más alto que ya tiene el paciente
        int id = 1;
        for (Map<String, Object> c : consultas) id = Math.max(id, ((Number) c.get("id")).intValue() + 1);

        java.time.LocalDateTime ahora = java.time.LocalDateTime.now(Validaciones.ZONA);
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("id", id);
        c.put("fecha", ahora.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")));
        c.put("hora", ahora.format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")));
        c.put("medico", medicoNombre);
        c.put("medicoUsuario", medicoUsuario);
        c.put("motivo", motivo);
        c.put("diagnostico", diagnostico);
        c.put("tratamiento", tratamiento);
        c.put("observaciones", observaciones);
        consultas.add(c);
        guardar();
        return copiar(c);
    }

    //estadísticas

    //totales para la pantalla de estadísticas del administrador
    //- medicos: cuántos usuarios son médicos
    //- pacientes: cuántos pacientes están registrados
    //- historias: cuántas consultas hay registradas entre todos los pacientes
    @SuppressWarnings("unchecked")
    public synchronized Map<String, Object> totales() {
        int medicos = 0;
        for (Map<String, Object> u : usuarios) if ("medico".equals(u.get("rol"))) medicos++;
        int historias = 0;
        for (Map<String, Object> p : pacientes) historias += ((List<Object>) p.get("consultas")).size();

        Map<String, Object> t = new LinkedHashMap<>();
        t.put("medicos", medicos);
        t.put("pacientes", pacientes.size());
        t.put("historias", historias);
        return t;
    }
}