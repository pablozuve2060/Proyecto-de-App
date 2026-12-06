//validaciones de todos los formularios del sistema
//este archivo revisa lo que escribe el usuario antes de enviarlo
//ojo: esto solo valida en el navegador, cuando haya servidor en java se tiene que validar allá también

//funciones de ayuda

//quita los espacios del inicio y del final, y junta los espacios repetidos
export function limpiar(valor) {
  return valor.trim().replace(/\s+/g, " ");
}

//un nombre solo puede tener letras (con tildes y ñ) separadas por espacios, guiones o apóstrofes
const PATRON_NOMBRE = /^\p{L}+([ '-]\p{L}+)*$/u;

//revisa si una cédula es real con el algoritmo de ecuador
export function cedulaEcuatorianaValida(cedula) {
  //tiene que tener exactamente 10 números
  if (!/^\d{10}$/.test(cedula)) return false;

  //los dos primeros números son la provincia (del 01 al 24, o 30)
  const provincia = Number(cedula.slice(0, 2));
  if ((provincia < 1 || provincia > 24) && provincia !== 30) return false;

  //el tercer número no puede ser mayor a 5
  const tercerDigito = Number(cedula[2]);
  if (tercerDigito > 5) return false;

  //cada uno de los primeros 9 números se multiplica por 2 o por 1, alternando
  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let producto = Number(cedula[i]) * coeficientes[i];
    //si el resultado pasa de 9, se le resta 9
    if (producto > 9) producto -= 9;
    suma += producto;
  }

  //el último número de la cédula tiene que ser igual al dígito verificador que sale de la suma
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(cedula[9]);
}

//deja el texto de la fecha con el formato dd/mm/aaaa mientras se escribe
//- se quitan las letras y símbolos, solo quedan los números (máximo 8)
//- las barras se ponen solas
export function formatearFecha(texto) {
  const numeros = texto.replace(/\D/g, "").slice(0, 8);
  let resultado = numeros.slice(0, 2);
  if (numeros.length > 2) resultado += "/" + numeros.slice(2, 4);
  if (numeros.length > 4) resultado += "/" + numeros.slice(4, 8);
  return resultado;
}

//validadores de cada campo
//cada uno devuelve "" si todo está bien, o el mensaje de error si algo está mal

//validaciones del login (solo se revisa que no estén vacíos)
export function validarUsuarioLogin(valor) {
  //se valida que el usuario no esté vacío
  return limpiar(valor) === "" ? "Escribe tu usuario." : "";
}

export function validarContrasenaLogin(valor) {
  //se valida que la contraseña no esté vacía
  return valor === "" ? "Escribe tu contraseña." : "";
}

//validaciones al registrar un paciente
export function validarNombrePaciente(valor) {
  const texto = limpiar(valor);
  //se valida que el nombre no esté vacío
  if (texto === "") return "Escribe el nombre completo del paciente.";
  //se valida que el nombre tenga solo letras y espacios
  if (!PATRON_NOMBRE.test(texto)) return "El nombre solo puede tener letras y espacios.";
  //se valida que el nombre tenga al menos un nombre y un apellido
  if (texto.split(" ").length < 2) return "Escribe al menos un nombre y un apellido.";
  return "";
}

export function validarCedula(valor) {
  const texto = valor.trim();
  //se valida que la cédula no esté vacía
  if (texto === "") return "Escribe la cédula del paciente.";
  //se valida que la cédula tenga solo números
  if (!/^\d+$/.test(texto)) return "La cédula solo puede tener números.";
  //se valida que la cédula tenga 10 dígitos
  if (texto.length !== 10) return "La cédula debe tener 10 dígitos.";
  //se valida que la cédula sea real usando el algoritmo de ecuador
  if (!cedulaEcuatorianaValida(texto)) return "La cédula no es válida. Revisa los números.";
  return "";
}

//la fecha se escribe como texto: dd/mm/aaaa
export function validarFechaNacimiento(valor) {
  const texto = valor.trim();
  //se valida que la fecha no esté vacía
  if (texto === "") return "Escribe la fecha de nacimiento.";
  //se valida que tenga el formato dd/mm/aaaa
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) return "Escribe la fecha así: DD/MM/AAAA.";

  const partes = texto.split("/");
  const dia = Number(partes[0]);
  const mes = Number(partes[1]);
  const anio = Number(partes[2]);

  //se valida que la fecha exista (por ejemplo, el 31/02 no existe)
  const fecha = new Date(anio, mes - 1, dia);
  if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) {
    return "Esa fecha no existe. Revisa el día y el mes.";
  }

  //se valida que no sea una fecha del futuro
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (fecha > hoy) return "La fecha de nacimiento no puede ser futura.";

  //se valida que no sea de hace más de 120 años
  const limite = new Date(hoy);
  limite.setFullYear(hoy.getFullYear() - 120);
  if (fecha < limite) return "Revisa el año: la fecha es demasiado antigua.";

  return "";
}

//los tipos de sangre que se pueden elegir
export const TIPOS_SANGRE = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function validarTipoSangre(valor) {
  //se valida que se haya elegido un tipo de sangre
  if (valor === "") return "Selecciona el tipo de sangre.";
  //se valida que sea uno de la lista
  if (!TIPOS_SANGRE.includes(valor)) return "El tipo de sangre no es válido.";
  return "";
}

export function validarTelefono(valor) {
  //se quitan los espacios y guiones antes de revisar
  const texto = valor.replace(/[\s-]/g, "");
  //se valida que el teléfono no esté vacío
  if (texto === "") return "Escribe un teléfono de contacto.";
  //se valida que el teléfono tenga solo números
  if (!/^\d+$/.test(texto)) return "El teléfono solo puede tener números.";
  //celular: 09 y 8 números más. convencional: 0, un código de área del 2 al 7 y 7 números más
  if (!/^(09\d{8}|0[2-7]\d{7})$/.test(texto)) {
    return "Ingresa un celular de 10 dígitos (09…) o un convencional de 9 dígitos (02…).";
  }
  return "";
}

//validaciones al buscar un paciente (por nombre o por cédula)
//aquí la cédula no se revisa con el algoritmo, solo que tenga 10 dígitos
//porque al buscar no tiene sentido rechazar un número, el algoritmo se usa solo al registrar
export function validarBusqueda(valor) {
  const texto = limpiar(valor);
  //se valida que no esté vacío
  if (texto === "") return "Escribe el nombre o la cédula del paciente.";

  //si son puros números se toma como una cédula
  if (/^\d+$/.test(texto)) {
    return texto.length === 10 ? "" : "La cédula debe tener 10 dígitos.";
  }

  //si se mezcla letras y números, no se sabe qué busca
  if (/\d/.test(texto)) {
    return "Busca solo con letras (nombre) o solo con números (cédula).";
  }

  //se valida que el nombre tenga solo letras y espacios
  if (!PATRON_NOMBRE.test(texto)) return "El nombre solo puede tener letras y espacios.";
  return "";
}

//validaciones de la nueva consulta
//esta función crea un validador para cada campo de texto de la consulta
//- etiqueta: cómo se nombra el campo en el mensaje ("el motivo de consulta")
//- minimo: cuántos caracteres como mínimo
//- obligatorio: si es false, el campo puede quedar vacío
export function textoClinico(etiqueta, minimo, obligatorio) {
  return function (valor) {
    const texto = limpiar(valor);
    //si está vacío, es error solo cuando el campo es obligatorio
    if (texto === "") return obligatorio ? "Escribe " + etiqueta + "." : "";
    //se valida que tenga el mínimo de caracteres
    if (texto.length < minimo) return "Escribe al menos " + minimo + " caracteres.";
    return "";
  };
}

//validaciones al crear un usuario
export function validarUsuarioNuevo(valor) {
  const texto = limpiar(valor);
  //se valida que el usuario no esté vacío
  if (texto === "") return "Escribe el nombre de usuario.";
  //se valida que el usuario tenga al menos 3 caracteres
  if (texto.length < 3) return "El usuario debe tener al menos 3 caracteres.";
  //se valida que empiece con una letra y solo tenga letras, números, espacios y puntos
  if (!/^\p{L}[\p{L}0-9 .'-]*$/u.test(texto)) {
    return "El usuario solo puede tener letras, números, espacios y puntos.";
  }
  return "";
}

export function validarContrasenaNueva(valor) {
  //se valida que la contraseña no esté vacía
  if (valor === "") return "Escribe una contraseña.";
  //se valida que la contraseña tenga al menos 8 caracteres
  if (valor.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  //se valida que la contraseña no tenga espacios
  if (/\s/.test(valor)) return "La contraseña no puede tener espacios.";
  //se valida que la contraseña tenga letras y números
  if (!/[A-Za-z]/.test(valor) || !/\d/.test(valor)) {
    return "Combina letras y números en la contraseña.";
  }
  return "";
}

export function validarRol(valor) {
  //se valida que se haya elegido un rol
  return valor === "" ? "Selecciona un rol." : "";
}
