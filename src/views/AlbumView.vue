<script setup lang="ts">
import { onBeforeUnmount, ref, watchEffect } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'
import { Pencil, Share2, Trash2 } from '@lucide/vue'
import { api, call } from '@/api/client'
import AlbumDialog from '@/components/AlbumDialog.vue'
import Gallery from '@/components/Gallery.vue'
import Page from '@/components/Page.vue'
import ShareDialog from '@/components/ShareDialog.vue'
import { confirm } from '@/lib/confirm'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import { targetAlbum } from '@/lib/uploader'
import Empty from '@/ui/Empty.vue'

const props = defineProps<{ albumKey: string }>()
const router = useRouter()
const { data: album, error } = useQuery({
  queryKey: ['albums', () => props.albumKey],
  queryFn: () => call(api.GET('/albums/{key}', { params: { path: { key: props.albumKey } } })),
})
const editing = ref(false)
const sharing = ref(false)

// 在相册里上传的图片直接归入这个相册
watchEffect(() => { targetAlbum.value = album.value && !album.value.is_smart ? album.value.key : null })
onBeforeUnmount(() => { targetAlbum.value = null })

async function del() {
  if (!await confirm({ title: `删除相册“${album.value!.name}”？`, text: '图片会保留，这个相册的分享链接会失效。', ok: '删除相册', danger: true })) return
  try {
    await call(api.DELETE('/albums/{key}', { params: { path: { key: props.albumKey } } }))
    await router.push('/albums')
    void queryClient.invalidateQueries({ queryKey: ['albums'], exact: true })
    toast.ok('相册已删除')
  } catch (e) {
    toast.error(e)
  }
}
</script>

<template>
  <Page v-if="album" :title="album.name" :text="album.description">
    <template #actions>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="sharing = true"><Share2 class="size-4" />分享</button>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="editing = true"><Pencil class="size-4" />修改</button>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="del"><Trash2 class="size-4" />删除</button>
    </template>
    <Gallery :key="album.key" :album="album" />
    <AlbumDialog v-model:open="editing" :album="album" />
    <ShareDialog v-model:open="sharing" :album="album" />
  </Page>
  <main v-else-if="error" class="pt-28"><Empty title="找不到这个相册" :text="error.message"><RouterLink to="/albums" class="leaf-btn leaf-btn-primary">返回相册</RouterLink></Empty></main>
  <main v-else class="min-h-[80vh]" />
</template>
