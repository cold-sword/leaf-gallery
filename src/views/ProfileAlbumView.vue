<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'
import { api, call } from '@/api/client'
import Page from '@/components/Page.vue'
import PublicGallery from '@/components/PublicGallery.vue'
import Empty from '@/ui/Empty.vue'

const props = defineProps<{ username: string; publicAlbum: string }>()
const router = useRouter()
const path = computed(() => ({ username: props.username, key: props.publicAlbum }))
const page = (cursor = '', signal?: AbortSignal) => call(api.GET('/public/users/{username}/albums/{key}', { params: { path: path.value, query: { per_page: 60, ...(cursor ? { cursor } : {}) } }, signal }), true)
const { data, error } = useQuery({ queryKey: computed(() => ['profile', props.username, props.publicAlbum]), queryFn: () => page() })
const detail = (photo_key: string) => call(api.GET('/public/users/{username}/albums/{key}/photos/{photo_key}', { params: { path: { ...path.value, photo_key } } }), true)
</script>

<template>
  <Page v-if="data" :title="data.album.name" :text="data.album.description || `共 ${data.album.photo_count} 张图片`">
    <template #actions><RouterLink :to="`/u/${encodeURIComponent(username)}`" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass">作者主页</RouterLink></template>
    <PublicGallery :id="['user', username, publicAlbum]" :load="page" :detail="detail" hide-author empty-title="这个相册还是空的" @tag="router.push({ path: '/explore', query: { tag: $event } })" />
  </Page>
  <main v-else-if="error" class="min-h-[80vh] pt-28"><Empty title="找不到这个相册" :text="error.message"><RouterLink to="/" class="leaf-btn leaf-btn-primary">回到首页</RouterLink></Empty></main>
  <main v-else class="min-h-[80vh]" />
</template>
