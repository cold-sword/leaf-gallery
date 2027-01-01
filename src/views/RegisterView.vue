<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { api, ApiError, call } from '@/api/client'
import AuthShell from '@/components/AuthShell.vue'
import { useCountdown } from '@/lib/codeSender'
import { consoleUrl, has, registration, sessionChanged } from '@/lib/session'
import { errorText, toast } from '@/lib/toast'
import Captcha from '@/ui/Captcha.vue'
import Field from '@/ui/Field.vue'
import { t } from '@/lib/i18n'

const route = useRoute()
const router = useRouter()
const { data: agreements } = useQuery({ queryKey: ['agreements'], queryFn: () => call(api.GET('/agreements')) })

const username = ref('')
const email = ref('')
const emailCode = ref('')
const password = ref('')
const repeat = ref('')
const invite = ref(String(route.query.invite ?? ''))
const agreed = ref(false)
const token = ref('')
const captcha = ref<InstanceType<typeof Captcha>>()
const busy = ref(false)
const sending = ref(false)
const error = ref<unknown>(null)
const { left, start } = useCountdown()

const withEmail = computed(() => !!registration.value?.email_verification)
const field = (n: string) => (error.value instanceof ApiError ? error.value.field(n) : undefined)
const known = ['username', 'email', 'email_code', 'password', 'password_confirmation', 'invite_code', 'target']
const general = computed(() => error.value && !known.some(field) ? errorText(error.value) : '')
const AGREEMENT = { terms: t('服务条款'), privacy: t('隐私政策') }

async function sendCode() {
  sending.value = true
  error.value = null
  try {
    await call(api.POST('/auth/register/code', { body: { channel: 'email', target: email.value.trim(), ...(registration.value?.captcha === 'code' ? { captcha: token.value } : {}) } }))
    start()
    toast.ok(t('验证码已发送，请查收邮件'))
  } catch (e) {
    error.value = e
    if (e instanceof ApiError && e.status === 429 && e.retryAfter) start(Math.min(e.retryAfter, 3600))
  } finally {
    sending.value = false
    void captcha.value?.refresh()
  }
}

async function submit() {
  error.value = null
  if (password.value !== repeat.value) {
    error.value = new ApiError(422, '', null, { password_confirmation: [t('两次输入的密码不一致')] })
    return
  }
  busy.value = true
  try {
    await call(api.POST('/auth/register', {
      body: {
        username: username.value.trim(), password: password.value, password_confirmation: repeat.value, remember: true,
        ...(withEmail.value ? { email: email.value.trim(), email_code: emailCode.value.trim() } : {}),
        ...(registration.value?.captcha === 'register' ? { captcha: token.value } : {}),
        ...(invite.value.trim() ? { invite_code: invite.value.trim() } : {}),
        agreements: agreements.value?.data.map(({ type, version }) => ({ type, version })) ?? [],
      },
    }))
    await sessionChanged()
    await router.replace('/photos')
  } catch (e) {
    error.value = e
    void captcha.value?.refresh()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell v-if="!has('register')" :title="t('暂不开放注册')"><RouterLink to="/login" class="leaf-btn leaf-btn-primary w-full">{{ t('去登录') }}</RouterLink></AuthShell>
  <AuthShell v-else-if="registration?.phone_verification" :title="t('注册')" :text="t('注册需要验证手机号，请到主站完成，然后回来登录。')"><a :href="consoleUrl('/register')" class="leaf-btn leaf-btn-primary w-full">{{ t('去主站注册') }}</a></AuthShell>
  <AuthShell v-else :title="t('注册')">
    <form class="space-y-4" @submit.prevent="submit">
      <Field v-slot="{ id }" :label="t('用户名')" :error="field('username')"><input :id="id" v-model="username" class="leaf-input" autocomplete="username" autocapitalize="off" required></Field>
      <template v-if="withEmail">
        <Field v-slot="{ id }" :label="t('邮箱')" :error="field('email') || field('target')"><input :id="id" v-model="email" type="email" class="leaf-input" autocomplete="email" required></Field>
        <Captcha v-if="registration?.captcha === 'code'" ref="captcha" v-model="token" />
        <Field v-slot="{ id }" :label="t('邮箱验证码')" :error="field('email_code')">
          <div class="flex gap-2">
            <input :id="id" v-model="emailCode" class="leaf-input font-mono" inputmode="numeric" autocomplete="one-time-code" required>
            <button type="button" class="leaf-btn leaf-btn-ghost fx-glass min-w-28 px-3!" :disabled="sending || left > 0 || !email || (registration?.captcha === 'code' && !token)" @click="sendCode">{{ left > 0 ? t('{left} 秒', { left }) : t('发送验证码') }}</button>
          </div>
        </Field>
      </template>
      <Field v-slot="{ id }" :label="t('密码')" :error="field('password')"><input :id="id" v-model="password" type="password" class="leaf-input" autocomplete="new-password" required></Field>
      <Field v-slot="{ id }" :label="t('再输入一次密码')" :error="field('password_confirmation')"><input :id="id" v-model="repeat" type="password" class="leaf-input" autocomplete="new-password" required></Field>
      <Field v-if="has('referral') || invite" v-slot="{ id }" :label="t('邀请码（可不填）')" :error="field('invite_code')"><input :id="id" v-model="invite" class="leaf-input font-mono" autocomplete="off"></Field>
      <Captcha v-if="registration?.captcha === 'register'" ref="captcha" v-model="token" />
      <label v-if="agreements?.data.length" class="flex items-start gap-2 text-sm"><input v-model="agreed" type="checkbox" class="mt-0.5 size-4 accent-leaf-600" required>
        <span>{{ t('我已阅读并同意') }}<template v-for="a in agreements.data" :key="a.type"> <a v-if="a.url" :href="a.url" target="_blank" rel="noopener" class="underline underline-offset-4">{{ AGREEMENT[a.type] }}</a><template v-else>{{ AGREEMENT[a.type] }}</template></template></span></label>
      <p v-if="general" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ general }}</p>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy || (registration?.captcha === 'register' && !token)">{{ busy ? t('正在注册') : t('注册') }}</button>
    </form>
    <p class="mt-6 text-center text-sm text-mute dark:text-mute-dark">{{ t('已有账号？') }}<RouterLink to="/login" class="font-medium text-leaf-700 hover:underline dark:text-leaf-300">{{ t('登录') }}</RouterLink></p>
  </AuthShell>
</template>
