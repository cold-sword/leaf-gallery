<script setup lang="ts">
import { ref, watch } from 'vue'
import { Copy } from '@lucide/vue'
import { api, ApiError, call } from '@/api/client'
import { copy } from '@/lib/format'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import Field from '@/ui/Field.vue'
import Modal from '@/ui/Modal.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ keys?: string[]; album?: { key: string; name: string } }>()
const open = defineModel<boolean>('open', { required: true })

const title = ref('')
const code = ref('')
const days = ref(0)
const busy = ref(false)
const error = ref<ApiError | null>(null)
const result = ref<{ url: string; code: string | null } | null>(null)

watch(open, (v) => {
  if (!v) return
  title.value = props.album?.name ?? ''
  code.value = ''
  days.value = 0
  error.value = null
  result.value = null
}, { immediate: true })

async function submit() {
  busy.value = true
  error.value = null
  try {
    const common = {
      title: title.value.trim() || null,
      access_code: code.value.trim() || null,
      expires_at: days.value ? new Date(Date.now() + days.value * 86400_000).toISOString() : null,
    }
    const share = await call(api.POST('/shares', {
      body: props.album ? { ...common, album: props.album.key } : { ...common, keys: props.keys! },
    }))
    result.value = { url: `${location.origin}/s/${share.slug}`, code: share.access_code }
    void queryClient.invalidateQueries({ queryKey: ['shares'] })
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) error.value = e
    else toast.error(e)
  } finally {
    busy.value = false
  }
}
const text = () => result.value!.code ? t('{url}\n访问码：{code}', { url: result.value!.url, code: result.value!.code }) : result.value!.url
</script>

<template>
  <Modal v-model:open="open" :title="result ? t('分享已创建') : album ? t('分享相册“{name}”', { name: album.name }) : t('分享 {n} 张图片', { n: keys?.length ?? 0 })">
    <div v-if="result" class="space-y-4">
      <div class="rounded-xl border bg-white/60 px-3.5 py-3 text-sm break-all dark:bg-white/[.04]">
        {{ result.url }}
        <div v-if="result.code" class="mt-1 text-mute dark:text-mute-dark">{{ t('访问码：') }}<span class="font-mono font-semibold text-ink dark:text-ink-dark">{{ result.code }}</span></div>
      </div>
      <button type="button" class="leaf-btn leaf-btn-primary w-full" @click="copy(text(), t('已复制分享链接'))"><Copy class="size-4" />{{ result.code ? t('复制链接和访问码') : t('复制链接') }}</button>
    </div>
    <form v-else class="space-y-4" @submit.prevent="submit">
      <Field v-slot="{ id }" :label="t('标题（可不填）')" :error="error?.field('title')"><input :id="id" v-model="title" class="leaf-input" maxlength="255"></Field>
      <Field v-slot="{ id }" :label="t('访问码（可不填）')" :hint="t('4 到 32 位字母或数字，留空则任何人都能看')" :error="error?.field('access_code')"><input :id="id" v-model="code" class="leaf-input font-mono" pattern="[A-Za-z0-9]{4,32}" autocomplete="off"></Field>
      <Field v-slot="{ id }" :label="t('有效期')" :error="error?.field('expires_at')">
        <select :id="id" v-model.number="days" class="leaf-input"><option :value="0">{{ t('长期有效') }}</option><option :value="1">{{ t('1 天') }}</option><option :value="7">{{ t('7 天') }}</option><option :value="30">{{ t('30 天') }}</option></select>
      </Field>
      <p v-if="error && !error.field('title') && !error.field('access_code') && !error.field('expires_at')" class="text-sm text-red-600 dark:text-red-400">{{ error.message }}</p>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy">{{ busy ? t('正在创建') : t('创建分享') }}</button>
    </form>
  </Modal>
</template>
