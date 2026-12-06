import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

//lector y escritor de json hecho a mano (así el proyecto no necesita librerías externas)
//- objeto json = Map<String, Object>, lista = List<Object>, texto = String, número = Double, booleano = Boolean, vacío = null
public class Json {

    private final String texto;
    private int pos = 0;

    private Json(String texto) {
        this.texto = texto;
    }

    //convierte un texto json en Map / List / String / Double / Boolean / null
    //si el texto no es json válido lanza IllegalArgumentException
    public static Object leer(String texto) {
        Json lector = new Json(texto);
        lector.saltarEspacios();
        Object valor = lector.valor();
        lector.saltarEspacios();
        if (lector.pos != texto.length()) throw new IllegalArgumentException("Sobra texto al final del JSON");
        return valor;
    }

    private void saltarEspacios() {
        while (pos < texto.length() && Character.isWhitespace(texto.charAt(pos))) pos++;
    }

    private Object valor() {
        if (pos >= texto.length()) throw new IllegalArgumentException("JSON incompleto");
        char c = texto.charAt(pos);
        if (c == '{') return objeto();
        if (c == '[') return lista();
        if (c == '"') return cadena();
        if (texto.startsWith("true", pos)) { pos += 4; return Boolean.TRUE; }
        if (texto.startsWith("false", pos)) { pos += 5; return Boolean.FALSE; }
        if (texto.startsWith("null", pos)) { pos += 4; return null; }
        return numero();
    }

    private Map<String, Object> objeto() {
        Map<String, Object> mapa = new LinkedHashMap<>();
        pos++; //salta la {
        saltarEspacios();
        if (texto.charAt(pos) == '}') { pos++; return mapa; }
        while (true) {
            saltarEspacios();
            String clave = cadena();
            saltarEspacios();
            esperar(':');
            saltarEspacios();
            mapa.put(clave, valor());
            saltarEspacios();
            if (texto.charAt(pos) == ',') { pos++; continue; }
            esperar('}');
            return mapa;
        }
    }

    private List<Object> lista() {
        List<Object> lista = new ArrayList<>();
        pos++; //salta la [
        saltarEspacios();
        if (texto.charAt(pos) == ']') { pos++; return lista; }
        while (true) {
            saltarEspacios();
            lista.add(valor());
            saltarEspacios();
            if (texto.charAt(pos) == ',') { pos++; continue; }
            esperar(']');
            return lista;
        }
    }

    private String cadena() {
        esperar('"');
        StringBuilder sb = new StringBuilder();
        while (true) {
            if (pos >= texto.length()) throw new IllegalArgumentException("Texto sin cerrar");
            char c = texto.charAt(pos++);
            if (c == '"') return sb.toString();
            if (c != '\\') { sb.append(c); continue; }
            char e = texto.charAt(pos++);
            switch (e) {
                case 'n': sb.append('\n'); break;
                case 't': sb.append('\t'); break;
                case 'r': sb.append('\r'); break;
                case 'b': sb.append('\b'); break;
                case 'f': sb.append('\f'); break;
                case 'u':
                    sb.append((char) Integer.parseInt(texto.substring(pos, pos + 4), 16));
                    pos += 4;
                    break;
                default: sb.append(e); //\" \\ \/
            }
        }
    }

    private Double numero() {
        int inicio = pos;
        while (pos < texto.length() && "+-0123456789.eE".indexOf(texto.charAt(pos)) >= 0) pos++;
        if (inicio == pos) throw new IllegalArgumentException("JSON no válido en la posición " + pos);
        return Double.valueOf(texto.substring(inicio, pos));
    }

    private void esperar(char c) {
        if (pos >= texto.length() || texto.charAt(pos) != c) {
            throw new IllegalArgumentException("Se esperaba '" + c + "' en la posición " + pos);
        }
        pos++;
    }

    //convierte Map / List / String / número / Boolean / null en texto json
    public static String escribir(Object valor) {
        StringBuilder sb = new StringBuilder();
        escribir(valor, sb);
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    private static void escribir(Object v, StringBuilder sb) {
        if (v == null) {
            sb.append("null");
        } else if (v instanceof String) {
            sb.append('"');
            for (char c : ((String) v).toCharArray()) {
                switch (c) {
                    case '"': sb.append("\\\""); break;
                    case '\\': sb.append("\\\\"); break;
                    case '\n': sb.append("\\n"); break;
                    case '\r': sb.append("\\r"); break;
                    case '\t': sb.append("\\t"); break;
                    default:
                        if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                        else sb.append(c);
                }
            }
            sb.append('"');
        } else if (v instanceof Boolean) {
            sb.append(v);
        } else if (v instanceof Number) {
            double d = ((Number) v).doubleValue();
            if (d == Math.rint(d)) sb.append((long) d); else sb.append(d);
        } else if (v instanceof Map) {
            sb.append('{');
            boolean primero = true;
            for (Map.Entry<String, Object> e : ((Map<String, Object>) v).entrySet()) {
                if (!primero) sb.append(',');
                primero = false;
                escribir(e.getKey(), sb);
                sb.append(':');
                escribir(e.getValue(), sb);
            }
            sb.append('}');
        } else if (v instanceof List) {
            sb.append('[');
            boolean primero = true;
            for (Object o : (List<Object>) v) {
                if (!primero) sb.append(',');
                primero = false;
                escribir(o, sb);
            }
            sb.append(']');
        } else {
            throw new IllegalArgumentException("Tipo no soportado: " + v.getClass());
        }
    }
}
