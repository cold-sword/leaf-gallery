<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, ApiError, call } from '@/api/client'
import AuthShell from '@/components/AuthShell.vue'
import { useCaptchaScene } from '@/lib/captcha'
import { errorText, toast } from '@/lib/toast'
import Captcha from '@/ui/Captcha.vue'
import Field from '@/ui/Field.vue'
import { t } from '@/lib/i18n'

const router = useRouter()
const needCaptcha = useCaptchaScene('password_forgot')
const step = ref<1 | 2>(1)
const email = ref('')
const code = ref('')
const password = ref('')
const repeat = ref('')
const token = ref('')
const captcha = ref<InstanceType<typeof Captcha>>()
const busy = ref(false)
const error = ref<unknown>(null)

async function run(fn: () => Promise<unknown>) {
  busy.value = true
  error.value = null
  try {
    await fn()
  } catch (e) {
    error.value = e
    void captcha.value?.refresh()
  } finally {
    busy.value = false
  }
}
const send = () => run(async () => {
  await call(api.POST('/auth/password/forgot', { body: { channel: 'email', target: email.value.trim(), ...(needCaptcha() ? { captcha: token.value } : {}) } }))
  step.value = 2
})
const reset = () => run(async () => {
  if (password.value !== repeat.value) throw new ApiError(422, t('两次输入的密码不一致'))
  await call(api.POST('/auth/password/reset', { body: { channel: 'email', target: email.value.trim(), code: code.value.trim(), password: password.value, password_confirmation: repeat.value } }))
  toast.ok(t('密码已重置，请重新登录'))
  await router.replace('/login')
})
</script>

<template>
  <AuthShell :title="t('找回密码')" :text="step === 1 ? t('输入注册时的邮箱，我们会发送验证码。') : t('如果 {email} 已注册，几分钟内会收到验证码。', { email })">
    <form class="space-y-4" @submit.prevent="step === 1 ? send() : reset()">
      <template v-if="step === 1">
        <Field v-slot="{ id }" :label="t('邮箱')"><input :id="id" v-model="email" type="email" class="leaf-input" autocomplete="email" required autofocus></Field>
        <Captcha v-if="needCaptcha()" ref="captcha" v-model="token" />
      </template>
      <template v-else>
        <Field v-slot="{ id }" :label="t('验证码')"><input :id="id" v-model="code" class="leaf-input font-mono" inputmode="numeric" autocomplete="one-time-code" required></Field>
        <Field v-slot="{ id }" :label="t('新密码')"><input :id="id" v-model="password" type="password" class="leaf-input" autocomplete="new-password" required></Field>
        <Field v-slot="{ id }" :label="t('再输入一次新密码')"><input :id="id" v-model="repeat" type="password" class="leaf-input" autocomplete="new-password" required></Field>
      </template>
      <p v-if="error" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ errorText(error) }}</p>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy || (step === 1 && needCaptcha() && !token)">{{ step === 1 ? t('发送验证码') : t('重置密码') }}</button>
      <button v-if="step === 2" type="button" class="w-full text-center text-sm text-leaf-700 hover:underline dark:text-leaf-300" @click="step = 1; error = null">{{ t('没收到，重新发送') }}</button>
    </form>
    <p class="mt-6 text-center text-sm"><RouterLink to="/login" class="text-leaf-700 hover:underline dark:text-leaf-300">{{ t('返回登录') }}</RouterLink></p>
  </AuthShell>
</template>
