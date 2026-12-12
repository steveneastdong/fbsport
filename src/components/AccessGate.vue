<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'
import { updateAccess } from '../fb/access.js'

const emit = defineEmits(['success'])
const password = ref('')
const busy = ref(false)
const error = ref('')
async function login() {
  if (busy.value || !password.value) return
  busy.value = true
  error.value = ''
  try {
    await updateAccess({password:password.value})
    password.value = ''
    emit('success')
  } catch (err) {
    error.value = err.message === 'Incorrect password' ? err.message : 'Access unavailable'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="access">
    <form @submit.prevent="login">
      <h1><Icon name="football" :size="26" /> FB {{ $t('Sports') }}</h1>
      <label for="password">{{ $t('Access password') }}</label>
      <input id="password" type="password" v-model="password" autocomplete="current-password"
        required :disabled="busy" :aria-invalid="!!error" @input="error = ''" />
      <p v-if="error" role="alert">{{ $t(error) }}</p>
      <button type="submit" :disabled="busy || !password">{{ $t('Log In') }}</button>
    </form>
  </main>
</template>

<style scoped>
.access { min-height:100svh; padding:20px; display:grid; place-items:center; }
form { width:min(100%,360px); padding:26px; border-radius:18px; background:var(--card); box-shadow:var(--shadow); }
h1 { display:flex; align-items:center; gap:10px; color:var(--primary); margin:0 0 26px; font-size:22px; }
label { display:block; margin-bottom:8px; font-weight:600; }
input, button { display:block; width:100%; min-height:46px; border-radius:10px; font-size:16px; }
input { border:1px solid var(--line); background:var(--cell); padding:0 12px; outline-color:var(--primary); }
p { margin:10px 0 0; color:var(--up); }
button { margin-top:20px; background:var(--primary); color:white; font-weight:600; }
button:disabled { opacity:.6; cursor:default; }
</style>
