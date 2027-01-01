<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CloudUpload } from '@lucide/vue'
import AppFooter from './components/AppFooter.vue'
import AppHeader from './components/AppHeader.vue'
import UploadDrawer from './components/UploadDrawer.vue'
import { user } from './lib/session'
import { addFiles } from './lib/uploader'
import ConfirmHost from './ui/ConfirmHost.vue'
import ToastHost from './ui/ToastHost.vue'
import { t } from '@/lib/i18n'

const route = useRoute()
const router = useRouter()

// 登录过期时，需要登录的页面转到登录页，登录后回到原处
watch(user, (u) => {
  if (!u && route.meta.auth) void router.push({ path: '/login', query: { redirect: route.fullPath } })
})

// 全站拖拽与粘贴上传
const dragging = ref(false)
let depth = 0
const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
const onEnter = (e: DragEvent) => { if (hasFiles(e)) { depth++; dragging.value = true } }
const onLeave = (e: DragEvent) => { if (hasFiles(e) && --depth <= 0) { depth = 0; dragging.value = false } }
const onOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault() }
function onDrop(e: DragEvent) {
  if (!hasFiles(e)) return
  e.preventDefault()
  depth = 0
  dragging.value = false
  addFiles(e.dataTransfer!.files)
}
function onPaste(e: ClipboardEvent) {
  const files = [...(e.clipboardData?.files ?? [])]
  if (files.length) { e.preventDefault(); addFiles(files) }
}
onMounted(() => {
  addEventListener('dragenter', onEnter)
  addEventListener('dragleave', onLeave)
  addEventListener('dragover', onOver)
  addEventListener('drop', onDrop)
  addEventListener('paste', onPaste)
})
onBeforeUnmount(() => {
  removeEventListener('dragenter', onEnter)
  removeEventListener('dragleave', onLeave)
  removeEventListener('dragover', onOver)
  removeEventListener('drop', onDrop)
  removeEventListener('paste', onPaste)
})
</script>

<template>
  <div v-if="route.name !== 'home'" class="leaf-ambient pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />
  <AppHeader />
  <RouterView v-slot="{ Component }"><component :is="Component" :key="String(route.matched[0]?.path) + JSON.stringify(route.params)" /></RouterView>
  <AppFooter v-if="!route.meta.bare" />
  <UploadDrawer />
  <ConfirmHost />
  <ToastHost />
  <div v-if="dragging" class="pointer-events-none fixed inset-3 z-[80] flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-leaf-500 bg-leaf-50/85 text-lg font-semibold text-leaf-800 backdrop-blur-md dark:bg-leaf-950/85 dark:text-leaf-200">
    <CloudUpload class="size-12 animate-float" />{{ t('松开即可上传') }}
  </div>
</template>
