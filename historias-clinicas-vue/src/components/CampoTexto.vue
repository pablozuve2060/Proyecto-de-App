<script setup>
import CampoFormulario from "./CampoFormulario.vue";

//un campo de texto con su ícono y su error
//se usa con v-model: <CampoTexto id="nombre" v-model="valores.nombre" />
const props = defineProps({
  id: { type: String, required: true },
  modelValue: { type: String, default: "" },
  tipo: { type: String, default: "text" },
  placeholder: { type: String, default: "" },
  maxlength: { type: [String, Number], default: undefined },
  inputmode: { type: String, default: undefined },
  autocomplete: { type: String, default: "off" },
  icono: { type: String, default: "" },
  error: { type: String, default: "" },
  //formato: una función que arregla el texto mientras se escribe (por ejemplo para poner las barras de la fecha)
  formato: { type: Function, default: null }
});

const emit = defineEmits(["update:modelValue", "blur"]);

//cada vez que se escribe algo en el campo
function alEscribir(evento) {
  let texto = evento.target.value;

  //si el campo tiene formato, se aplica antes de guardar el texto
  if (props.formato) {
    texto = props.formato(texto);
    evento.target.value = texto;
  }

  emit("update:modelValue", texto);
}
</script>

<template>
  <CampoFormulario :id="id" :error="error" :icono="icono">
    <input
      :id="id"
      :name="id"
      :type="tipo"
      :value="modelValue"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :inputmode="inputmode"
      :autocomplete="autocomplete"
      :aria-label="placeholder"
      :aria-invalid="error ? 'true' : 'false'"
      :aria-describedby="error ? id + '-error' : undefined"
      :class="{ invalido: error }"
      @input="alEscribir"
      @blur="emit('blur')"
    >
  </CampoFormulario>
</template>
