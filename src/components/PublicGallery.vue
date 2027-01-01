<script setup lang="ts">
/** 公开图片列表：广场、作者主页、公开相册共用 */
import { computed, ref } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { Heart } from '@lucide/vue'
import { api, ApiError, call } from '@/api/client'
import type { ExploreDetail, ExplorePhoto } from '@/api/types'
import { user } from '@/lib/session'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'
import PhotoGrid from './PhotoGrid.vue'
import PhotoViewer from './PhotoViewer.vue'
import PublicPanel from './PublicPanel.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{
  /** 查询条件，变化时重新读取 */
  id: unknown[]
  load: (cursor: string, signal: AbortSignal) => Promise<{ data: ExplorePhoto[]; meta: { next_cursor: string | null } }>
  detail: (key: string) => Promise<ExploreDetail>
  emptyTitle: string
  emptyText?: string
  /** 作者主页里不必重复显示作者 */
  hideAuthor?: boolean
}>()
const emit = defineEmits<{ tag: [name: string] }>()

const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
  queryKey: computed(() => ['explore', ...props.id]),
  queryFn: ({ pageParam, signal }) => props.load(pageParam, signal),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
})
const photos = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const more = () => { if (hasNextPage.value && !isFetchingNextPage.value) void fetchNextPage() }

const index = ref(-1)
const key = computed(() => photos.value[index.value]?.key)
const detail = useQuery({
  queryKey: computed(() => ['explore-photo', ...props.id, key.value]),
  queryFn: () => props.detail(key.value!),
  enabled: () => !!key.value,
})
const current = computed(() => (detail.data.value?.key === key.value ? detail.data.value : undefined))

const liked = ref<Record<string, { liked: boolean; like_count: number }>>({})
const likeOf = (p: ExplorePhoto) => liked.value[p.key] ?? { liked: p.is_liked, like_count: p.like_count }
async function like(p: ExplorePhoto) {
  if (!user.value) return toast.info(t('登录后才能点赞'))
  const params = { path: { key: p.key } }
  try {
    liked.value[p.key] = await call(likeOf(p).liked ? api.DELETE('/explore/photos/{key}/like', { params }) : api.PUT('/explore/photos/{key}/like', { params }))
  } catch (e) {
    toast.error(e)
  }
}
function pickTag(t: string) {
  index.value = -1
  emit('tag', t)
}
</script>

<template>
  <Empty v-if="error" :title="error instanceof ApiError && error.status === 404 ? t('没有开放或不存在') : t('图片读取失败')" :text="error.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">{{ t('重试') }}</button></Empty>
  <div v-else-if="isPending" class="flex flex-wrap gap-2"><div v-for="i in 12" :key="i" class="h-32 grow animate-pulse rounded-xl bg-leaf-600/10 sm:h-52" :style="{ flexBasis: `${120 + (i * 67) % 180}px` }" /></div>
  <Empty v-else-if="!photos.length" :title="emptyTitle" :text="emptyText" />
  <PhotoGrid v-else :photos="photos" :has-more="hasNextPage" @open="index = $event" @more="more">
    <template #caption="{ photo }"><span class="flex items-center justify-between gap-3"><span class="truncate">{{ hideAuthor ? photo.name : photo.author.name || photo.author.username }}</span><span class="flex shrink-0 items-center gap-1"><Heart class="size-3.5" />{{ likeOf(photo).like_count }}</span></span></template>
  </PhotoGrid>

  <PhotoViewer v-model="index" :photos="photos" :has-more="hasNextPage" :src="current?.display_url" :failed="detail.isError.value" @more="more">
    <template #panel="{ photo }">
      <PublicPanel :detail="current">
        <div class="flex items-center justify-between gap-4">
          <RouterLink :to="`/u/${encodeURIComponent(photo.author.username)}`" class="flex min-w-0 items-center gap-2.5 underline-offset-4 hover:underline" @click="index = -1"><img v-if="photo.author.avatar_url" :src="photo.author.avatar_url" alt="" class="size-8 rounded-full object-cover"><span class="truncate">{{ photo.author.name || photo.author.username }}</span></RouterLink>
          <!-- 只在公开相册里、没有单独公开的图片不能点赞 -->
          <button v-if="photo.listed_at" type="button" class="flex items-center gap-2 rounded-full border px-3.5 py-1.5 hover:bg-white/10" :aria-pressed="likeOf(photo).liked" :aria-label="t('点赞')" @click="like(photo)"><Heart class="size-4" :class="likeOf(photo).liked && 'fill-red-400 text-red-400'" /><span class="tabular-nums">{{ likeOf(photo).like_count }}</span></button>
        </div>
        <div v-if="current?.tags.length" class="flex flex-wrap gap-1.5"><button v-for="t in current.tags" :key="t" type="button" class="rounded-full bg-leaf-300/15 px-3 py-1 text-xs text-leaf-200" @click="pickTag(t)">{{ t }}</button></div>
      </PublicPanel>
    </template>
  </PhotoViewer>
</template>
