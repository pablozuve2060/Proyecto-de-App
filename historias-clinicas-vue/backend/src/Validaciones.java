import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.regex.Pattern;

//las mismas validaciones que tienen las pantallas (utils/validaciones.js), repetidas aquí
//- al servidor no se le puede confiar lo que manda el navegador: cualquiera puede saltarse las pantallas y llamar a la api directamente
//- cada método devuelve null si todo está bien, o el mensaje de error si algo está mal
public class Validaciones {

    //zona horaria de ecuador, para la fecha y la hora de cada registro
    public static final ZoneId ZONA = ZoneId.of("America/Guayaquil");

    public static final List<String> TIPOS_SANGRE = List.of("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-");

    private static final Pattern NOMBRE = Pattern.compile("^\\p{L}+([ '-]\\p{L}+)*$");
    private static final Pattern USUARIO = Pattern.compile("^\\p{L}[\\p{L}0-9 .'-]*$");
    private static final Pattern TELEFONO = Pattern.compile("^(09\\d{8}|0[2-7]\\d{7})$");

    //quita los espacios del inicio y del final, y junta los espacios repetidos
    public static String limpiar(String valor) {
        return valor.trim().replaceAll("\\s+", " ");
    }

    //revisa si una cédula es real con el algoritmo de ecuador
    public static boolean cedulaValida(String cedula) {
        if (!cedula.matches("\\d{10}")) return false;
        int provincia = Integer.parseInt(cedula.substring(0, 2));
        if ((provincia < 1 || provincia > 24) && provincia != 30) return false;
        if (cedula.charAt(2) - '0' > 5) return false;

        int[] coeficientes = {2, 1, 2, 1, 2, 1, 2, 1, 2};
        int suma = 0;
        for (int i = 0; i < 9; i++) {
            int producto = (cedula.charAt(i) - '0') * coeficientes[i];
            if (producto > 9) producto -= 9;
            suma += producto;
        }
        return (10 - (suma % 10)) % 10 == cedula.charAt(9) - '0';
    }

    //pacientes

    public static String nombrePaciente(String valor) {
        String texto = limpiar(valor);
        if (texto.isEmpty()) return "Escribe el nombre completo del paciente.";
        if (texto.length() > 50) return "El nombre no puede tener más de 50 caracteres.";
        if (!NOMBRE.matcher(texto).matches()) return "El nombre solo puede tener letras y espacios.";
        if (texto.split(" ").length < 2) return "Escribe al menos un nombre y un apellido.";
        return null;
    }

    public static String cedula(String valor) {
        String texto = valor.trim();
        if (texto.isEmpty()) return "Escribe la cédula del paciente.";
        if (!texto.matches("\\d+")) return "La cédula solo puede tener números.";
        if (texto.length() != 10) return "La cédula debe tener 10 dígitos.";
        if (!cedulaValida(texto)) return "La cédula no es válida. Revisa los números.";
        return null;
    }

    public static String fechaNacimiento(String valor) {
        String texto = valor.trim();
        if (texto.isEmpty()) return "Escribe la fecha de nacimiento.";
        if (!texto.matches("\\d{2}/\\d{2}/\\d{4}")) return "Escribe la fecha así: DD/MM/AAAA.";

        String[] partes = texto.split("/");
        LocalDate fecha;
        try {
            fecha = LocalDate.of(Integer.parseInt(partes[2]), Integer.parseInt(partes[1]), Integer.parseInt(partes[0]));
        } catch (DateTimeException e) {
            //por ejemplo, el 31/02 no existe
            return "Esa fecha no existe. Revisa el día y el mes.";
        }
        LocalDate hoy = LocalDate.now(ZONA);
        if (fecha.isAfter(hoy)) return "La fecha de nacimiento no puede ser futura.";
        if (fecha.isBefore(hoy.minusYears(120))) return "Revisa el año: la fecha es demasiado antigua.";
        return null;
    }

    public static String tipoSangre(String valor) {
        if (valor.isEmpty()) return "Selecciona el tipo de sangre.";
        if (!TIPOS_SANGRE.contains(valor)) return "El tipo de sangre no es válido.";
        return null;
    }

    //el teléfono se guarda sin espacios ni guiones
    public static String limpiarTelefono(String valor) {
        return valor.replaceAll("[\\s-]", "");
    }

    public static String telefono(String valor) {
        String texto = limpiarTelefono(valor);
        if (texto.isEmpty()) return "Escribe un teléfono de contacto.";
        if (!texto.matches("\\d+")) return "El teléfono solo puede tener números.";
        if (!TELEFONO.matcher(texto).matches()) {
            return "Ingresa un celular de 10 dígitos (09…) o un convencional de 9 dígitos (02…).";
        }
        return null;
    }

    //consultas

    //- etiqueta: cómo se nombra el campo en el mensaje ("el motivo de consulta")
    //- minimo: cuántos caracteres como mínimo
    public static String textoClinico(String valor, String etiqueta, int minimo) {
        String texto = limpiar(valor);
        if (texto.isEmpty()) return "Escribe " + etiqueta + ".";
        if (texto.length() < minimo) return "Escribe al menos " + minimo + " caracteres para " + etiqueta + ".";
        if (texto.length() > 100) return "No puede tener más de 100 caracteres (" + etiqueta + ").";
        return null;
    }

    //usuarios

    public static String usuarioNuevo(String valor) {
        String texto = limpiar(valor);
        if (texto.isEmpty()) return "Escribe el nombre de usuario.";
        if (texto.length() < 3) return "El usuario debe tener al menos 3 caracteres.";
        if (texto.length() > 50) return "El usuario no puede tener más de 50 caracteres.";
        if (!USUARIO.matcher(texto).matches()) return "El usuario solo puede tener letras, números, espacios y puntos.";
        return null;
    }

    public static String contrasenaNueva(String valor) {
        if (valor.isEmpty()) return "Escribe una contraseña.";
        if (valor.length() < 8) return "La contraseña debe tener al menos 8 caracteres.";
        if (valor.length() > 50) return "La contraseña no puede tener más de 50 caracteres.";
        if (valor.matches(".*\\s.*")) return "La contraseña no puede tener espacios.";
        if (!valor.matches(".*[A-Za-z].*") || !valor.matches(".*\\d.*")) return "La contraseña debe tener letras y números.";
        return null;
    }

    public static String rolNuevo(String valor) {
        if (!valor.equals("medico") && !valor.equals("recepcion")) return "Selecciona un rol válido.";
        return null;
    }
}