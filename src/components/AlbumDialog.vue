<script setup lang="ts">
/** 新建或修改相册 */
import { ref, watch } from 'vue'
import { api, ApiError, call } from '@/api/client'
import type { Album } from '@/api/types'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import Field from '@/ui/Field.vue'
import Modal from '@/ui/Modal.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ album?: Album | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [key: string] }>()

const name = ref('')
const description = ref('')
const busy = ref(false)
const error = ref<ApiError | null>(null)
watch(open, (v) => {
  if (!v) return
  name.value = props.album?.name ?? ''
  description.value = props.album?.description ?? ''
  error.value = null
}, { immediate: true })

async function submit() {
  busy.value = true
  error.value = null
  try {
    const body = { name: name.value.trim(), description: description.value.trim() || null }
    let key = props.album?.key
    if (key) await call(api.PATCH('/albums/{key}', { params: { path: { key } }, body }))
    else key = (await call(api.POST('/albums', { body }))).key
    await queryClient.invalidateQueries({ queryKey: ['albums'] })
    open.value = false
    emit('saved', key)
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) error.value = e
    else toast.error(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal v-model:open="open" :title="album ? t('修改相册') : t('新建相册')">
    <form class="space-y-4" @submit.prevent="submit">
      <Field v-slot="{ id }" :label="t('名称')" :error="error?.field('name')"><input :id="id" v-model="name" class="leaf-input" required></Field>
      <Field v-slot="{ id }" :label="t('描述（可不填）')" :error="error?.field('description')"><textarea :id="id" v-model="description" class="leaf-input" rows="3" /></Field>
      <button class="leaf-btn leaf-btn-primary w-full" :disabled="busy || !name.trim()">{{ album ? t('保存') : t('新建') }}</button>
    </form>
  </Modal>
</template>
