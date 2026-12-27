<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { Heart, Search } from '@lucide/vue'
import { api, ApiError, call } from '@/api/client'
import type { ExplorePhoto } from '@/api/types'
import Page from '@/components/Page.vue'
import PhotoGrid from '@/components/PhotoGrid.vue'
import PhotoViewer from '@/components/PhotoViewer.vue'
import PublicPanel from '@/components/PublicPanel.vue'
import { useDebounce } from '@/lib/debounce'
import { user } from '@/lib/session'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'

const SORTS = [{ key: '-listed_at', label: '最新' }, { key: '-like_count', label: '最受欢迎' }, { key: '-featured_at', label: '精选' }] as const
const sort = ref<(typeof SORTS)[number]['key']>('-listed_at')
const tag = ref('')
const q = ref('')
const search = useDebounce(q, 350)
const filters = computed(() => ({ sort: sort.value, ...(search.value.trim() ? { q: search.value.trim() } : {}), ...(tag.value ? { 'filter[tag]': tag.value } : {}) }))

const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
  queryKey: ['explore', filters],
  queryFn: ({ pageParam, signal }) => call(api.GET('/public/explore', { params: { query: { ...filters.value, per_page: 60, ...(pageParam ? { cursor: pageParam } : {}) } }, signal })),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
})
const photos = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const more = () => { if (hasNextPage.value && !isFetchingNextPage.value) void fetchNextPage() }
const { data: tags } = useQuery({ queryKey: ['explore', 'tags'], queryFn: () => call(api.GET('/public/explore/tags', { params: { query: { limit: 20 } } })) })

const index = ref(-1)
const key = computed(() => photos.value[index.value]?.key)
const detail = useQuery({
  queryKey: ['explore-photo', key],
  queryFn: () => call(api.GET('/public/explore/photos/{key}', { params: { path: { key: key.value! } } })),
  enabled: () => !!key.value,
})
const current = computed(() => (detail.data.value?.key === key.value ? detail.data.value : undefined))

const liked = ref<Record<string, { liked: boolean; like_count: number }>>({})
const likeOf = (p: ExplorePhoto) => liked.value[p.key] ?? { liked: p.is_liked, like_count: p.like_count }
async function like(p: ExplorePhoto) {
  if (!user.value) return toast.info('登录后才能点赞')
  const params = { path: { key: p.key } }
  try {
    liked.value[p.key] = await call(likeOf(p).liked ? api.DELETE('/explore/photos/{key}/like', { params }) : api.PUT('/explore/photos/{key}/like', { params }))
  } catch (e) {
    toast.error(e)
  }
}
</script>

<template>
  <Page title="图片广场" text="看看大家公开的图片。">
    <div class="mb-5 flex flex-wrap items-center gap-2">
      <div class="fx-glass flex rounded-xl p-1" role="radiogroup" aria-label="排序">
        <button v-for="s in SORTS" :key="s.key" type="button" role="radio" :aria-checked="sort === s.key" class="h-9 rounded-lg px-4 text-sm font-medium" :class="sort === s.key ? 'bg-leaf-700 text-white dark:bg-leaf-400 dark:text-leaf-950' : 'hover:bg-leaf-600/10'" @click="sort = s.key">{{ s.label }}</button>
      </div>
      <div class="relative min-w-0 flex-1 basis-56">
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute dark:text-mute-dark" />
        <input v-model="q" type="search" class="leaf-input pl-10" placeholder="搜索图片名称" aria-label="搜索图片名称">
      </div>
    </div>
    <div v-if="tags?.data.length" class="mb-5 flex flex-wrap gap-2">
      <button v-for="t in tags.data" :key="t.normalized_name" type="button" :aria-pressed="tag === t.name" class="rounded-full border px-3 py-1 text-sm" :class="tag === t.name ? 'border-leaf-600 bg-leaf-600/15 text-leaf-800 dark:text-leaf-200' : 'hover:border-leaf-500/50'" @click="tag = tag === t.name ? '' : t.name">{{ t.name }}</button>
    </div>

    <Empty v-if="error" :title="error instanceof ApiError && error.status === 404 ? '图片广场没有开放' : '图片读取失败'" :text="error.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">重试</button></Empty>
    <div v-else-if="isPending" class="flex flex-wrap gap-2"><div v-for="i in 12" :key="i" class="h-32 grow animate-pulse rounded-xl bg-leaf-600/10 sm:h-52" :style="{ flexBasis: `${120 + (i * 67) % 180}px` }" /></div>
    <Empty v-else-if="!photos.length" :title="search || tag ? '没有找到图片' : '广场还没有图片'" :text="search || tag ? '换个条件再试试。' : '登录后打开自己的一张图片，在信息栏里打开“公开到广场”，它就会出现在这里。'" />
    <PhotoGrid v-else :photos="photos" :has-more="hasNextPage" @open="index = $event" @more="more">
      <template #caption="{ photo }"><span class="flex items-center justify-between gap-3"><span class="truncate">{{ photo.author.name || photo.author.username }}</span><span class="flex shrink-0 items-center gap-1"><Heart class="size-3.5" />{{ likeOf(photo).like_count }}</span></span></template>
    </PhotoGrid>

    <PhotoViewer v-model="index" :photos="photos" :has-more="hasNextPage" :src="current?.display_url" :failed="detail.isError.value" @more="more">
      <template #panel="{ photo }">
        <PublicPanel :detail="current">
          <div class="flex items-center justify-between gap-4">
            <div class="flex min-w-0 items-center gap-2.5"><img v-if="photo.author.avatar_url" :src="photo.author.avatar_url" alt="" class="size-8 rounded-full object-cover"><span class="truncate">{{ photo.author.name || photo.author.username }}</span></div>
            <button type="button" class="flex items-center gap-2 rounded-full border px-3.5 py-1.5 hover:bg-white/10" :aria-pressed="likeOf(photo).liked" aria-label="点赞" @click="like(photo)"><Heart class="size-4" :class="likeOf(photo).liked && 'fill-red-400 text-red-400'" /><span class="tabular-nums">{{ likeOf(photo).like_count }}</span></button>
          </div>
          <div v-if="current?.tags.length" class="flex flex-wrap gap-1.5"><button v-for="t in current.tags" :key="t" type="button" class="rounded-full bg-leaf-300/15 px-3 py-1 text-xs text-leaf-200" @click="tag = t; index = -1">{{ t }}</button></div>
        </PublicPanel>
      </template>
    </PhotoViewer>
  </Page>
</template>
