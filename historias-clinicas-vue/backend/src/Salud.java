import java.io.IOException;
import java.io.StringReader;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

//consulta a una api online: el servicio web de MedlinePlus (Biblioteca Nacional de Medicina de EE. UU.)
//- es gratis y no pide registro ni clave
//- recibe un texto (aquí, el diagnóstico de una consulta) y devuelve temas de salud en español, con un resumen y el enlace a la página
//- documentación: https://medlineplus.gov/about/developers/webservices/
//
//reglas de uso que pide MedlinePlus, y cómo se cumplen aquí:
//- no más de 85 peticiones por minuto por IP -> aquí el límite propio es de 60 por minuto
//- guardar los resultados de 12 a 24 horas -> se guardan 12 horas (si el mismo diagnóstico se vuelve a pedir, no se llama otra vez)
//- mandar los parámetros tool y email para que NLM sepa quién usa el servicio -> se manda tool
//- decir que la información es de MedlinePlus.gov, sin usar su logo -> la respuesta lleva la fuente y la pantalla la muestra
public class Salud {

    //error que se puede mostrar tal cual a la persona, con el código http que le corresponde
    public static class SaludException extends Exception {
        private static final long serialVersionUID = 1L;

        public final int codigo;

        public SaludException(int codigo, String mensaje) {
            super(mensaje);
            this.codigo = codigo;
        }
    }

    //dirección del servicio (se puede cambiar con la variable de entorno SALUD_URL, útil para hacer pruebas sin internet)
    private static final String URL_BASE = System.getenv("SALUD_URL") != null
        ? System.getenv("SALUD_URL")
        : "https://wsearch.nlm.nih.gov/ws/query";

    private static final long HORAS_EN_MEMORIA = 12;
    private static final int MAXIMO_POR_MINUTO = 60;
    //cuántos temas se piden a MedlinePlus para elegir entre ellos (al final solo se muestra uno)
    private static final int MAXIMO_TEMAS = 5;
    //el resumen se muestra completo; este tope alto es solo por seguridad (por si una respuesta viniera enorme)
    private static final int LARGO_RESUMEN = 3000;

    private static final HttpClient cliente = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .followRedirects(HttpClient.Redirect.NORMAL)
        .build();

    //resultados ya pedidos: texto buscado -> { vence, datos }
    private static final Map<String, Object[]> memoria = new ConcurrentHashMap<>();
    //momentos de las últimas peticiones reales, para no pasarse del límite
    private static final Deque<Long> peticiones = new ArrayDeque<>();

    //busca el texto en MedlinePlus (en español) y devuelve { termino, fuente, resultados: [ { titulo, resumen, url } ] }
    //resultados trae un solo tema (el que mejor coincide con lo buscado), o ninguno si MedlinePlus no encontró nada
    public static Map<String, Object> buscar(String termino) throws SaludException {
        String clave = Almacen.normalizar(termino);

        //si ya se pidió hace poco, se responde desde la memoria
        Object[] guardado = memoria.get(clave);
        if (guardado != null && (Long) guardado[0] > System.currentTimeMillis()) {
            return respuesta(termino, castLista(guardado[1]));
        }

        revisarLimite();

        String xml = descargar(termino);
        //MedlinePlus devuelve varios temas relacionados (por ejemplo, para "Cáncer" también salen cáncer de pulmón y de cabeza y cuello)
        //aquí se deja solo el que corresponde al diagnóstico
        List<Map<String, Object>> temas = elegirMejor(leerTemas(xml), termino);

        //se guarda en memoria (y si ya hay demasiadas búsquedas guardadas, se vacía para no crecer sin fin)
        if (memoria.size() > 500) memoria.clear();
        memoria.put(clave, new Object[] {System.currentTimeMillis() + HORAS_EN_MEMORIA * 3_600_000L, temas});
        return respuesta(termino, temas);
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> castLista(Object o) {
        return (List<Map<String, Object>>) o;
    }

    private static Map<String, Object> respuesta(String termino, List<Map<String, Object>> temas) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("termino", termino);
        r.put("fuente", "MedlinePlus.gov");
        r.put("resultados", temas);
        return r;
    }

    //deja pasar la petición solo si en el último minuto no se hicieron más de las permitidas
    private static void revisarLimite() throws SaludException {
        synchronized (peticiones) {
            long ahora = System.currentTimeMillis();
            while (!peticiones.isEmpty() && ahora - peticiones.peekFirst() > 60_000) peticiones.pollFirst();
            if (peticiones.size() >= MAXIMO_POR_MINUTO) {
                throw new SaludException(429, "Se hicieron muchas consultas seguidas. Espera un minuto e inténtalo de nuevo.");
            }
            peticiones.addLast(ahora);
        }
    }

    //hace la petición a MedlinePlus y devuelve el xml de la respuesta
    //db=healthTopicsSpanish: temas de salud en español (la búsqueda también tiene que estar en español)
    private static String descargar(String termino) throws SaludException {
        String direccion = URL_BASE
            + "?db=healthTopicsSpanish"
            + "&term=" + URLEncoder.encode(termino, StandardCharsets.UTF_8)
            + "&retmax=" + MAXIMO_TEMAS
            + "&rettype=brief"
            + "&tool=historias-clinicas-uleam";
        try {
            HttpRequest peticion = HttpRequest.newBuilder(URI.create(direccion))
                .timeout(Duration.ofSeconds(8))
                .header("User-Agent", "historias-clinicas-uleam")
                .GET()
                .build();
            HttpResponse<String> respuesta = cliente.send(peticion, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (respuesta.statusCode() != 200) throw new IOException("Respuesta " + respuesta.statusCode());
            return respuesta.body();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw noDisponible(e);
        } catch (IOException | IllegalArgumentException e) {
            throw noDisponible(e);
        }
    }

    private static SaludException noDisponible(Exception causa) {
        System.err.println("No se pudo consultar MedlinePlus: " + causa);
        return new SaludException(502, "No se pudo consultar MedlinePlus en este momento. Inténtalo de nuevo más tarde.");
    }

    //palabras que no dicen nada del tema (para comparar solo las palabras importantes)
    private static final List<String> PALABRAS_VACIAS = List.of(
        "de", "del", "la", "el", "los", "las", "y", "e", "o", "u", "en", "con", "por", "para", "a", "al", "un", "una", "sin", "sobre");

    //las palabras importantes de un texto, sin tildes ni mayúsculas (por ejemplo "Dolor de cabeza" -> dolor, cabeza)
    private static List<String> palabrasClave(String texto) {
        List<String> palabras = new ArrayList<>();
        for (String palabra : Almacen.normalizar(texto).split("[^a-z0-9]+")) {
            if (!palabra.isEmpty() && !PALABRAS_VACIAS.contains(palabra)) palabras.add(palabra);
        }
        return palabras;
    }

    //dos palabras son "la misma" si son iguales o una empieza con la otra (así "migraña" coincide con "migrañas" e "infección" con "infecciones")
    //las palabras cortas (como "tos") solo cuentan si son idénticas, para no juntar cosas distintas
    private static boolean mismaPalabra(String a, String b) {
        if (a.length() < 4 || b.length() < 4) return a.equals(b);
        return a.startsWith(b) || b.startsWith(a);
    }

    //cuántas palabras del diagnóstico aparecen en un nombre del tema
    private static int coincidencias(List<String> diagnostico, String nombre) {
        List<String> palabrasNombre = palabrasClave(nombre);
        int total = 0;
        for (String palabra : diagnostico) {
            for (String otra : palabrasNombre) {
                if (mismaPalabra(palabra, otra)) {
                    total++;
                    break;
                }
            }
        }
        return total;
    }

    //de todos los temas que devolvió MedlinePlus, se queda con uno solo: el que de verdad se refiere al diagnóstico
    //(el buscador de MedlinePlus también devuelve temas donde el diagnóstico solo se menciona de pasada, por ejemplo
    //"Escalofríos" trae infecciones por estafilococo; mostrar eso sería engañar, así que en ese caso no se muestra nada)
    //- se compara el diagnóstico con el título del tema y con sus otros nombres
    //- 1 o 2 palabras importantes: tienen que aparecer todas; 3 o más: puede faltar una
    //- si hay un tema con el título exactamente igual (sin importar tildes ni mayúsculas), ese gana
    //- entre los demás, gana el que coincide con más palabras; si empatan, el primero (MedlinePlus los ordena por relevancia)
    //devuelve una lista con ese tema, o vacía si ninguno se refiere al diagnóstico
    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> elegirMejor(List<Map<String, Object>> temas, String termino) {
        List<Map<String, Object>> elegido = new ArrayList<>();
        List<String> diagnostico = palabrasClave(termino);
        if (temas.isEmpty() || diagnostico.isEmpty()) return elegido;

        int minimo = diagnostico.size() <= 2 ? diagnostico.size() : diagnostico.size() - 1;
        String buscado = Almacen.normalizar(termino);

        Map<String, Object> mejor = null;
        int mejorPuntaje = 0;
        for (Map<String, Object> tema : temas) {
            String titulo = (String) tema.get("titulo");
            //un título igual al diagnóstico es lo mejor que puede pasar
            if (Almacen.normalizar(titulo).equals(buscado)) {
                mejor = tema;
                break;
            }

            //se mira el título y los otros nombres, y se toma el que más coincide
            int puntaje = coincidencias(diagnostico, titulo);
            for (String alterno : (List<String>) tema.get("_alternos")) {
                puntaje = Math.max(puntaje, coincidencias(diagnostico, alterno));
            }
            if (puntaje >= minimo && puntaje > mejorPuntaje) {
                mejor = tema;
                mejorPuntaje = puntaje;
            }
        }

        if (mejor != null) {
            //la lista de otros nombres era solo para comparar, no sale hacia la pantalla
            mejor.remove("_alternos");
            elegido.add(mejor);
        }
        return elegido;
    }

    //lee el xml de MedlinePlus y se queda con los temas: título, resumen y enlace
    private static List<Map<String, Object>> leerTemas(String xml) throws SaludException {
        List<Map<String, Object>> temas = new ArrayList<>();
        try {
            //el lector no debe cargar nada externo (así una respuesta rara no puede hacerle daño al servidor)
            DocumentBuilderFactory fabrica = DocumentBuilderFactory.newInstance();
            fabrica.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            fabrica.setFeature("http://xml.org/sax/features/external-general-entities", false);
            fabrica.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            fabrica.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
            fabrica.setXIncludeAware(false);
            fabrica.setExpandEntityReferences(false);
            Document doc = fabrica.newDocumentBuilder().parse(new InputSource(new StringReader(xml)));

            NodeList documentos = doc.getElementsByTagName("document");
            for (int i = 0; i < documentos.getLength() && temas.size() < MAXIMO_TEMAS; i++) {
                Element documento = (Element) documentos.item(i);

                //solo se aceptan enlaces a medlineplus.gov (así no se puede colar un enlace raro en la pantalla)
                String url = documento.getAttribute("url");
                if (!url.startsWith("https://medlineplus.gov/")) continue;

                String titulo = "";
                String resumen = "";
                String fragmento = "";
                //otros nombres con los que MedlinePlus conoce el tema (solo sirven para comparar, no se muestran)
                List<String> alternos = new ArrayList<>();
                NodeList contenidos = documento.getElementsByTagName("content");
                for (int j = 0; j < contenidos.getLength(); j++) {
                    Element contenido = (Element) contenidos.item(j);
                    String nombre = contenido.getAttribute("name");
                    //textContent quita las etiquetas (<span>, <p>...) y deja solo el texto
                    if (nombre.equals("title") && titulo.isEmpty()) titulo = limpiarTexto(textoDe(contenido), false);
                    else if (nombre.equalsIgnoreCase("FullSummary") && resumen.isEmpty()) resumen = limpiarTexto(textoDe(contenido), true);
                    else if (nombre.equals("snippet") && fragmento.isEmpty()) fragmento = limpiarTexto(textoDe(contenido), true);
                    else if (nombre.equalsIgnoreCase("altTitle")) alternos.add(limpiarTexto(textoDe(contenido), false));
                }
                if (titulo.isEmpty()) continue;
                //si el tema no trae resumen, se usa el fragmento que arma el buscador
                if (resumen.isEmpty()) resumen = fragmento;

                Map<String, Object> tema = new LinkedHashMap<>();
                tema.put("titulo", titulo);
                tema.put("resumen", acortar(resumen));
                tema.put("url", url);
                tema.put("_alternos", alternos);
                temas.add(tema);
            }
        } catch (Exception e) {
            System.err.println("No se pudo leer la respuesta de MedlinePlus: " + e);
            throw new SaludException(502, "MedlinePlus respondió algo que no se pudo leer. Inténtalo de nuevo más tarde.");
        }
        return temas;
    }

    //saca solo el texto de un elemento (sin las etiquetas), dejando un salto de línea entre párrafos y listas
    //(con getTextContent() el final de un párrafo y el inicio del siguiente quedaban pegados)
    private static String textoDe(Node nodo) {
        StringBuilder sb = new StringBuilder();
        NodeList hijos = nodo.getChildNodes();
        for (int i = 0; i < hijos.getLength(); i++) {
            Node hijo = hijos.item(i);
            if (hijo.getNodeType() == Node.TEXT_NODE || hijo.getNodeType() == Node.CDATA_SECTION_NODE) {
                sb.append(hijo.getNodeValue());
            } else if (hijo.getNodeType() == Node.ELEMENT_NODE) {
                String etiqueta = hijo.getNodeName().toLowerCase();
                boolean bloque = etiqueta.equals("p") || etiqueta.equals("br") || etiqueta.equals("li")
                    || etiqueta.equals("ul") || etiqueta.equals("ol") || etiqueta.equals("div");
                if (bloque) sb.append('\n');
                sb.append(textoDe(hijo));
                if (bloque) sb.append('\n');
            }
        }
        return sb.toString();
    }

    //limpia un texto de MedlinePlus: quita las etiquetas html que hayan quedado y arregla los espacios
    //- las etiquetas de bloque (<p>, <br>, <li>...) cuentan como salto de párrafo
    //- las demás (como <span> de las palabras resaltadas) se quitan sin dejar nada, porque van en medio de una frase
    //  (si se cambiaran por un espacio quedaría "la gripe ." en vez de "la gripe.")
    //- conParrafos: si es true, los párrafos quedan separados por una línea en blanco; si es false, todo va en una sola línea
    private static String limpiarTexto(String texto, boolean conParrafos) {
        String limpio = texto
            .replaceAll("(?i)</?(p|br|li|ul|ol|div)(\\s[^>]*)?/?>", "\n")
            .replaceAll("<[^>]+>", "")
            .replaceAll("&nbsp;", " ")
            //espacios y tabulaciones repetidos (sin tocar los saltos de línea)
            .replaceAll("[ \\t\\x0B\\f\\r]+", " ");

        if (!conParrafos) return limpio.replaceAll("\\s+", " ").trim();

        //se quitan los espacios sueltos alrededor de cada salto, y varios saltos seguidos quedan como una línea en blanco
        return limpio.replaceAll(" ?\n ?", "\n").replaceAll("\n{2,}", "\n").replaceAll("\n", "\n\n").trim();
    }

    //corta el resumen en una palabra completa y le pone "..." si era más largo
    private static String acortar(String texto) {
        if (texto.length() <= LARGO_RESUMEN) return texto;
        int corte = texto.lastIndexOf(' ', LARGO_RESUMEN);
        return texto.substring(0, corte > 0 ? corte : LARGO_RESUMEN) + "...";
    }
}