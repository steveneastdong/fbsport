<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import Icon from '../components/Icon.vue'
import { LOCALES } from '../i18n'

// 演示账号，仅用于本地模拟登录；接入后端后替换为真实登录接口
const DEMO_USER = 'demo'
const DEMO_PASS = '123456'

const store = useAppStore()
const router = useRouter()
const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
function setLang(v) {
  store.settings.lang = v
  store.persist()
}

function submit() {
  error.value = ''
  if (!username.value || !password.value) return (error.value = 'Please enter username and password')
  loading.value = true
  setTimeout(() => {
    loading.value = false
    if (username.value === DEMO_USER && password.value === DEMO_PASS) {
      store.login(username.value)
      router.replace('/')
    } else error.value = 'Incorrect username or password'
  }, 500)
}
</script>

<template>
  <div class="login">
    <div class="langs">
      <button v-for="l in LOCALES" :key="l.value" :class="{ on: store.settings.lang === l.value }" @click="setLang(l.value)">{{ l.label }}</button>
    </div>
    <div class="brand">
      <div class="logo"><Icon name="football" :size="34" /></div>
      <h1 :class="{ long: $t('StarSpeed Sports').length > 16 }">{{ $t('StarSpeed Sports') }}</h1>
      <p>{{ $t('SPORTS · ESPORTS · VIRTUAL') }}</p>
    </div>
    <form class="form" @submit.prevent="submit">
      <h2>{{ $t('Log In') }}</h2>
      <label><Icon name="user" :size="18" /><input v-model.trim="username" :placeholder="$t('Username')" autocomplete="username" /></label>
      <label><Icon name="lock" :size="18" /><input v-model="password" type="password" :placeholder="$t('Password')" autocomplete="current-password" /></label>
      <p v-if="error" class="err">{{ $t(error) }}</p>
      <button type="submit" :disabled="loading">{{ loading ? $t('Logging in…') : $t('Log In') }}</button>
      <p class="tip">{{ $t('Demo account: {user} / {pass}', { user: DEMO_USER, pass: DEMO_PASS }) }}</p>
    </form>
  </div>
</template>

<style scoped>
.langs {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 4px;
  padding: 3px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.15);
}
.langs button {
  background: transparent;
  border: none;
  padding: 5px clamp(4px, 1.8vw, 9px);
  border-radius: 13px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}
.langs button.on {
  background: #fff;
  color: #3a4bd8;
  font-weight: 600;
}
.login {
  position: relative;
  min-height: 100vh;
  background:
    radial-gradient(circle at 80% 0%, rgba(140, 92, 255, 0.55), transparent 50%),
    linear-gradient(160deg, #4c6fff, #1a3fd6 55%, #0b1f8a);
  color: #fff;
  padding: 0 24px;
  display: flex;
  flex-direction: column;
}
.brand {
  text-align: center;
  padding: 80px 0 36px;
}
.logo {
  width: 68px;
  height: 68px;
  border-radius: 20px;
  margin: 0 auto 14px;
  background: linear-gradient(135deg, #ffd54f, #ff9800);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1a3fd6;
  transform: rotate(-8deg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.25);
}
h1 {
  margin: 0;
  font-size: 30px;
  letter-spacing: 4px;
  font-style: italic;
  white-space: nowrap;
}
/* 品牌名较长的语言（如越南文）缩小字号避免换行 */
h1.long {
  font-size: 24px;
  letter-spacing: 1px;
}
.brand p {
  margin: 4px 0 0;
  font-size: 11px;
  letter-spacing: 4px;
  opacity: 0.7;
}
.form {
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
h2 {
  margin: 0 0 4px;
  text-align: center;
  font-size: 17px;
}
label {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  background: #fff;
  border-radius: 10px;
  padding: 0 12px;
  color: #9aa0b0;
}
input {
  flex: 1;
  border: 0;
  outline: 0;
  color: #121a33;
  background: none;
  font-size: 15px;
}
button {
  height: 46px;
  border-radius: 10px;
  background: #fff;
  color: #1a3fd6;
  font-weight: 700;
  font-size: 16px;
}
button:disabled {
  opacity: 0.7;
}
.err {
  margin: 0;
  color: #ffd54f;
  font-size: 13px;
}
.tip {
  margin: 0;
  text-align: center;
  font-size: 12px;
  opacity: 0.75;
}
</style>
