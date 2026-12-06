import { reactive, ref, watch, nextTick } from "vue";

//maneja los valores, los errores y el aviso de un formulario
//- reglas: el validador de cada campo, por ejemplo { usuario: validarUsuarioLogin }
//- valoresIniciales: lo que trae cada campo al empezar (normalmente texto vacío)
export function useFormulario(reglas, valoresIniciales) {
  //lo que el usuario va escribiendo en cada campo
  const valores = reactive({ ...valoresIniciales });
  //el mensaje de error de cada campo ("" si está bien)
  const errores = reactive({});
  //el aviso general del formulario: null, o { tipo: "exito" | "error", mensaje: "..." }
  const aviso = ref(null);
  //errores que puso la aplicación y no las reglas (por ejemplo "ya existe esa cédula")
  //se guarda el texto que tenía el campo en ese momento, así el error se mantiene mientras ese texto no cambie
  const externos = {};

  //muestra el aviso general, tipo puede ser "exito" (verde) o "error" (rojo)
  function mostrarAviso(tipo, mensaje) {
    aviso.value = { tipo: tipo, mensaje: mensaje };
  }

  //marca un error en un campo desde afuera (por ejemplo cuando al guardar se descubre que la cédula ya existe)
  function marcarError(id, mensaje) {
    errores[id] = mensaje;
    externos[id] = valores[id];
  }

  //valida un campo, guarda su error y devuelve true si está bien
  function validarCampo(id) {
    //si la aplicación marcó un error en este campo y el texto sigue igual, el error se mantiene
    //(si no, al salir del campo se borraría solo, porque el texto en sí es válido)
    if (externos[id] !== undefined) {
      if (externos[id] === valores[id]) return false;
      delete externos[id];
    }

    errores[id] = reglas[id](valores[id]);
    return errores[id] === "";
  }

  //si un campo ya tenía error, se vuelve a revisar mientras escribe para que se quite apenas se corrija
  Object.keys(reglas).forEach(function (id) {
    watch(
      function () { return valores[id]; },
      function () {
        if (errores[id]) validarCampo(id);
      }
    );
  });

  //valida todos los campos y devuelve true si todo está bien
  function validarTodo() {
    //se validan todos y se guarda cuál fue el primero con error
    let primerInvalido = null;
    Object.keys(reglas).forEach(function (id) {
      const correcto = validarCampo(id);
      if (!correcto && primerInvalido === null) primerInvalido = id;
    });

    //si hay algún error, se avisa y el cursor va al primer campo con error
    if (primerInvalido) {
      mostrarAviso("error", "Revisa los campos marcados en rojo.");
      nextTick(function () {
        const campo = document.getElementById(primerInvalido);
        if (campo) campo.focus();
      });
      return false;
    }

    //si todo está bien, se quita cualquier aviso que hubiera
    aviso.value = null;
    return true;
  }

  //deja el formulario como al empezar: los campos vacíos y sin errores (por ejemplo, después de guardar)
  function reiniciar() {
    Object.keys(externos).forEach(function (id) {
      delete externos[id];
    });
    Object.keys(errores).forEach(function (id) {
      errores[id] = "";
    });
    Object.keys(valoresIniciales).forEach(function (id) {
      valores[id] = valoresIniciales[id];
    });
  }

  return { valores, errores, aviso, validarCampo, validarTodo, mostrarAviso, marcarError, reiniciar };
}
