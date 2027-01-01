<script setup lang="ts">
import { computed, ref } from 'vue'
import { safeUrl } from '@/lib/format'
import { addUrls, urlDialogOpen } from '@/lib/uploader'
import Field from '@/ui/Field.vue'
import Modal from '@/ui/Modal.vue'
import { t } from '@/lib/i18n'

const text = ref('')
const lines = computed(() => [...new Set(text.value.split(/\s+/).filter(Boolean))])
const bad = computed(() => lines.value.find((l) => !safeUrl(l)))
const error = computed(() => bad.value ? t('这不是有效的网址：{url}', { url: bad.value.slice(0, 60) }) : lines.value.length > 50 ? t('一次最多 50 个网址') : undefined)
function submit() {
  if (!lines.value.length || error.value) return
  addUrls(lines.value)
  text.value = ''
  urlDialogOpen.value = false
}
</script>

<template>
  <Modal v-model:open="urlDialogOpen" :title="t('从网址上传')">
    <form class="space-y-5" @submit.prevent="submit">
      <Field v-slot="{ id }" :label="t('图片网址')" :error="error" :hint="t('每行一个。图片由服务器下载，对方网站可能拒绝。')">
        <textarea :id="id" v-model="text" class="leaf-input font-mono text-sm" rows="5" placeholder="https://" spellcheck="false" />
      </Field>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="!lines.length || !!error">{{ lines.length > 1 && !error ? t('上传 {n} 张', { n: lines.length }) : t('上传') }}</button>
    </form>
  </Modal>
</template>
