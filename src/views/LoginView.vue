<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, ApiError, call } from '@/api/client'
import AuthShell from '@/components/AuthShell.vue'
import { useCaptchaScene } from '@/lib/captcha'
import { consoleUrl, has, sessionChanged, user } from '@/lib/session'
import { errorText } from '@/lib/toast'
import Captcha from '@/ui/Captcha.vue'
import Field from '@/ui/Field.vue'
import { otherLocale, t } from '@/lib/i18n'

const route = useRoute()
const router = useRouter()
const needCaptcha = useCaptchaScene('login')

const username = ref('')
const password = ref('')
const remember = ref(true)
const token = ref('')
const captcha = ref<InstanceType<typeof Captcha>>()
const step = ref<'password' | 'code'>('password')
const code = ref('')
const recovery = ref(false)
const busy = ref(false)
const error = ref<unknown>(null)
const field = (n: string) => (error.value instanceof ApiError ? error.value.field(n) : undefined)

async function done() {
  await sessionChanged()
  const to = String(route.query.redirect ?? '')
  // 只接受站内路径，避免被用来跳到外部网站
  const path = /^\/(?![/\\])/.test(to) ? to : '/photos'
  if (otherLocale(user.value?.preferences.appearance.locale)) location.assign(path)
  else await router.replace(path)
}

async function login() {
  busy.value = true
  error.value = null
  try {
    const r = await call(api.POST('/auth/login', { body: { username: username.value.trim(), password: password.value, remember: remember.value, ...(needCaptcha() ? { captcha: token.value } : {}) } }), true)
    if ('two_factor' in r) step.value = 'code'
    else await done()
  } catch (e) {
    if (e instanceof ApiError && e.code === 'guest_only') return await done()
    error.value = e
    void captcha.value?.refresh()
  } finally {
    busy.value = false
  }
}

async function verify() {
  busy.value = true
  error.value = null
  try {
    const v = code.value.trim()
    await call(api.POST('/auth/two-factor', { body: recovery.value ? { recovery_code: v } : { code: v } }), true)
    await done()
  } catch (e) {
    error.value = e
    if (e instanceof ApiError && e.code === 'two_factor_expired') {
      step.value = 'password'
      password.value = ''
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell v-if="step === 'password'" :title="t('登录')">
    <form class="space-y-4" @submit.prevent="login">
      <Field v-slot="{ id }" :label="t('用户名')" :error="field('username')"><input :id="id" v-model="username" class="leaf-input" autocomplete="username" autocapitalize="off" required autofocus></Field>
      <Field v-slot="{ id }" :label="t('密码')" :error="field('password')"><input :id="id" v-model="password" type="password" class="leaf-input" autocomplete="current-password" required></Field>
      <Captcha v-if="needCaptcha()" ref="captcha" v-model="token" />
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <label class="flex items-center gap-2"><input v-model="remember" type="checkbox" class="size-4 accent-leaf-600">{{ t('保持登录') }}</label>
        <RouterLink to="/forgot" class="text-leaf-700 hover:underline dark:text-leaf-300">{{ t('忘记密码') }}</RouterLink>
      </div>
      <p v-if="error && !field('username') && !field('password')" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ errorText(error) }}</p>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy || (needCaptcha() && !token)">{{ busy ? t('正在登录') : t('登录') }}</button>
    </form>
    <p v-if="has('register')" class="mt-6 text-center text-sm text-mute dark:text-mute-dark">{{ t('还没有账号？') }}<RouterLink to="/register" class="font-medium text-leaf-700 hover:underline dark:text-leaf-300">{{ t('注册') }}</RouterLink></p>
    <p v-if="has('oauth_login') || has('passkey')" class="mt-3 text-center text-xs text-mute dark:text-mute-dark">{{ t('社交账号和通行密钥请到') }}<a :href="consoleUrl('/login')" class="underline underline-offset-4">{{ t('主站登录') }}</a></p>
  </AuthShell>
  <AuthShell v-else :title="t('两步验证')" :text="recovery ? t('请输入一个恢复码，每个只能用一次。') : t('请输入验证器应用里的 6 位验证码。')">
    <form class="space-y-4" @submit.prevent="verify">
      <Field v-slot="{ id }" :label="recovery ? t('恢复码') : t('验证码')"><input :id="id" v-model="code" class="leaf-input font-mono" :inputmode="recovery ? 'text' : 'numeric'" autocomplete="one-time-code" required autofocus></Field>
      <p v-if="error" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ errorText(error) }}</p>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy || !code.trim()">{{ t('验证') }}</button>
      <button type="button" class="w-full text-center text-sm text-leaf-700 hover:underline dark:text-leaf-300" @click="recovery = !recovery; code = ''; error = null">{{ recovery ? t('改用验证码') : t('改用恢复码') }}</button>
    </form>
  </AuthShell>
</template>
