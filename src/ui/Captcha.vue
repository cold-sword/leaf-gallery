<script setup lang="ts">
/** 人机验证：本地图形验证码或 Turnstile，取决于站点设置。token 为空表示尚未完成 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RefreshCw } from '@lucide/vue'
import { api, call } from '@/api/client'
import { errorText } from '@/lib/toast'
import { isDark } from '@/lib/theme'
import { t } from '@/lib/i18n'

const token = defineModel<string>({ required: true })
const emit = defineEmits<{ enter: [] }>()

const provider = ref<string | null>(null)
const image = ref('')
const answer = ref('')
const error = ref('')
const box = ref<HTMLElement>()
let id = ''
let widget = ''

interface Turnstile {
  render(el: HTMLElement, o: Record<string, unknown>): string
  reset(id: string): void
  remove(id: string): void
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile

async function loadTurnstile(sitekey: string) {
  if (!turnstile()) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      s.onload = () => resolve()
      s.onerror = () => reject(new Error('turnstile'))
      document.head.append(s)
    })
  }
  if (box.value) {
    widget = turnstile()!.render(box.value, {
      sitekey, theme: isDark.value ? 'dark' : 'light',
      callback: (t: string) => { token.value = t },
      'expired-callback': () => { token.value = '' },
    })
  }
}

async function refresh() {
  token.value = ''
  answer.value = ''
  error.value = ''
  try {
    if (provider.value === 'local') {
      const c = await call(api.POST('/captcha/challenges'))
      id = c.id
      image.value = c.image
    } else if (widget) {
      turnstile()?.reset(widget)
    }
  } catch (e) {
    error.value = errorText(e)
  }
}

onMounted(async () => {
  try {
    const c = await call(api.GET('/captcha'))
    provider.value = c.provider
    if (c.provider === 'turnstile' && c.site_key) await loadTurnstile(c.site_key)
    else await refresh()
  } catch (e) {
    error.value = errorText(e)
  }
})
onBeforeUnmount(() => { if (widget) turnstile()?.remove(widget) })
watch(answer, (v) => { token.value = v.trim() ? `${id}:${v.trim()}` : '' })

// 每个验证只能用一次，提交失败后由父组件调用 refresh
defineExpose({ refresh })
</script>

<template>
  <div>
    <div v-if="provider === 'local'" class="flex gap-2">
      <input v-model="answer" class="leaf-input" :placeholder="t('图形验证码')" :aria-label="t('图形验证码')" autocomplete="off" autocapitalize="off" @keydown.enter="emit('enter')">
      <button type="button" class="group relative h-11 w-[132px] shrink-0 overflow-hidden rounded-xl border bg-white" :aria-label="t('换一张验证码')" @click="refresh">
        <img v-if="image" :src="image" :alt="t('图形验证码')" class="size-full object-contain">
        <span class="absolute inset-0 flex items-center justify-center bg-leaf-950/50 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><RefreshCw class="size-4" /></span>
      </button>
    </div>
    <div v-show="provider === 'turnstile'" ref="box" />
    <p v-if="error" class="mt-1.5 text-sm text-red-600 dark:text-red-400">{{ error }}</p>
  </div>
</template>
