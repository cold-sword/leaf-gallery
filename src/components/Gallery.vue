<script setup lang="ts">
/** 自己的图片列表：全部图片或某个相册 */
import { computed, ref, watch } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { useRouter } from 'vue-router'
import { useDebounce } from '@/lib/debounce'
import { CloudUpload, FolderMinus, FolderPlus, Link, Search, Share2, Sparkles, Trash2, X } from '@lucide/vue'
import { api, call } from '@/api/client'
import type { Album, GridPhoto, PhotoSort } from '@/api/types'
import { AI_BATCH, aiBatch, scope as assistantScope, type AiBatchType } from '@/lib/ai'
import { confirm } from '@/lib/confirm'
import { bytes, copy, LINK_FORMATS, monthLabel, type LinkFormat, num } from '@/lib/format'
import { queryClient } from '@/lib/query'
import { can } from '@/lib/session'
import { toast } from '@/lib/toast'
import { pickFiles } from '@/lib/uploader'
import Empty from '@/ui/Empty.vue'
import AlbumPicker from './AlbumPicker.vue'
import MyPhotoPanel from './MyPhotoPanel.vue'
import PhotoGrid from './PhotoGrid.vue'
import PhotoViewer from './PhotoViewer.vue'
import ShareDialog from './ShareDialog.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ album?: Album }>()

const q = ref('')
const search = useDebounce(q, 350)
const sort = ref<PhotoSort>('-created_at')
const month = ref('')
// 按拍摄时间排序时也按拍摄月份归类，其余按上传月份
const byTaken = computed(() => sort.value === '-taken_at')
watch(byTaken, () => { month.value = '' })
const scope = computed(() => ({
  ...(search.value.trim() ? { q: search.value.trim() } : {}),
  ...(props.album ? { 'filter[album]': props.album.key } : {}),
}))
const filters = computed(() => ({
  sort: sort.value,
  ...scope.value,
  ...(month.value ? { 'filter[month]': month.value, 'filter[month_by]': byTaken.value ? 'taken' as const : 'created' as const } : {}),
}))
const { data: months } = useQuery({
  queryKey: ['photos', 'timeline', scope, byTaken],
  queryFn: () => call(api.GET('/photos/timeline', { params: { query: { ...scope.value, sort: byTaken.value ? '-taken_at' : '-created_at' } } })),
})
const { data: summary } = useQuery({
  queryKey: ['photos', 'summary', filters],
  queryFn: () => call(api.GET('/photos/summary', { params: { query: filters.value } })),
})

const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage, isPending, refetch } = useInfiniteQuery({
  queryKey: ['photos', filters],
  queryFn: ({ pageParam, signal }) => call(api.GET('/photos', { params: { query: { ...filters.value, per_page: 120, ...(pageParam ? { cursor: pageParam } : {}) } }, signal })).then((r) => r as Exclude<typeof r, string>), // 带 format 时才返回文件
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
})
const photos = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const more = () => { if (hasNextPage.value && !isFetchingNextPage.value) void fetchNextPage() }

const selected = ref(new Set<string>())
watch(filters, () => { selected.value = new Set() })
const selectedKeys = computed(() => photos.value.filter((p) => selected.value.has(p.key)).map((p) => p.key))

// ---- 查看器
const index = ref(-1)
/** 从“相似图片”打开的图片不一定在当前列表里，单独显示，关闭后回到原来那张 */
const solo = ref<GridPhoto | null>(null)
const shown = computed((): GridPhoto[] => (solo.value ? [solo.value] : photos.value))
const viewerIndex = computed({
  get: () => (solo.value ? 0 : index.value),
  set: (v) => { if (solo.value) { if (v < 0) solo.value = null } else index.value = v },
})
async function openKey(key: string) {
  const i = photos.value.findIndex((p) => p.key === key)
  if (i >= 0) { solo.value = null; index.value = i; return }
  try {
    const d = await call(api.GET('/photos/{key}', { params: { path: { key } } }))
    solo.value = { ...d, thumbnail: d.links?.thumbnail ?? null }
  } catch (e) {
    toast.error(e)
  }
}
const currentKey = computed(() => shown.value[viewerIndex.value]?.key)
const detail = useQuery({
  queryKey: ['photo', currentKey],
  queryFn: () => call(api.GET('/photos/{key}', { params: { path: { key: currentKey.value! } } })),
  enabled: () => !!currentKey.value,
})
const currentDetail = computed(() => (detail.data.value?.key === currentKey.value ? detail.data.value : undefined))

// ---- 操作。target 为空表示作用于选中的图片
const target = ref<string[]>([])
const albumOpen = ref(false)
const shareOpen = ref(false)
const busy = ref(false)

/** 同步批量接口每次最多 100 张 */
async function batch(keys: string[], body: { action: 'delete' } | { action: 'add_to_album' | 'remove_from_album'; album: string }) {
  let failed = 0
  for (let i = 0; i < keys.length; i += 100) {
    const r = await call(api.POST('/photos/batch', { body: { ...body, keys: keys.slice(i, i + 100) } as never })) as { results?: { status: string }[] } | undefined
    failed += r?.results?.filter((x) => x.status === 'failed' || x.status === 'conflict').length ?? 0
  }
  return failed
}

async function act(keys: string[], fn: () => Promise<number>, done: string) {
  busy.value = true
  try {
    const failed = await fn()
    if (failed) toast.error(t('{failed} 张没有成功，请稍后重试', { failed }))
    else toast.ok(done)
    const next = new Set(selected.value)
    keys.forEach((k) => next.delete(k))
    selected.value = next
  } catch (e) {
    toast.error(e)
  } finally {
    busy.value = false
    void queryClient.invalidateQueries({ queryKey: ['photos'] })
    void queryClient.invalidateQueries({ queryKey: ['albums'] })
    void queryClient.invalidateQueries({ queryKey: ['trash'] })
  }
}

async function del(keys: string[]) {
  if (await confirm({ title: t('删除 {n} 张图片？', { n: keys.length }), text: t('图片会移到“最近删除”，外链随即失效。需要时可以到“最近删除”里恢复。'), ok: t('删除'), danger: true })) {
    await act(keys, () => batch(keys, { action: 'delete' }), t('已删除 {n} 张', { n: keys.length }))
    if (solo.value && keys.includes(solo.value.key)) solo.value = null
  }
}
const addToAlbum = (album: string) => act(target.value, () => batch(target.value, { action: 'add_to_album', album }), t('已加入相册'))
const removeFromAlbum = (keys: string[]) => act(keys, () => batch(keys, { action: 'remove_from_album', album: props.album!.key }), t('已移出相册'))

async function copyLinks(f: LinkFormat) {
  try {
    const out: string[] = []
    for (let i = 0; i < selectedKeys.value.length; i += 100) {
      const r = await call(api.POST('/photos/links', { body: { keys: selectedKeys.value.slice(i, i + 100) } }))
      out.push(...r.data.flatMap((d) => d.links?.[f] ?? []))
    }
    await copy(out.join('\n'), t('已复制 {n} 条', { n: out.length }))
  } catch (e) {
    toast.error(e)
  }
}
const router = useRouter()
const aiTypes = AI_BATCH.filter((x) => can(`ai.${x.key}`))
async function onAi(value: AiBatchType | 'chat') {
  const keys = selectedKeys.value
  if (keys.length > 100) return toast.info(t('AI 一次最多处理 100 张'))
  if (value === 'chat') {
    assistantScope.value = keys
    return void router.push('/assistant')
  }
  busy.value = true
  if (await aiBatch(value, keys)) selected.value = new Set()
  busy.value = false
}
function openShare(keys: string[]) {
  if (keys.length > 100) return toast.info(t('一次最多分享 100 张，更多图片可以放进相册再分享'))
  target.value = keys
  shareOpen.value = true
}
function openAlbum(keys: string[]) {
  target.value = keys
  albumOpen.value = true
}
</script>

<template>
  <div>
    <div class="mb-5 flex flex-wrap items-center gap-2">
      <div class="relative min-w-0 flex-1 basis-56">
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute dark:text-mute-dark" />
        <input v-model="q" type="search" class="leaf-input pl-10" :placeholder="t('搜索图片')" :aria-label="t('搜索图片')">
      </div>
      <select v-model="sort" class="leaf-input w-auto!" :aria-label="t('排序')">
        <option value="-created_at">{{ t('最近上传') }}</option><option value="created_at">{{ t('最早上传') }}</option><option value="-taken_at">{{ t('拍摄时间') }}</option>
        <option value="name">{{ t('名称') }}</option><option value="-size">{{ t('从大到小') }}</option>
        <option v-if="album && !album.is_smart" value="position">{{ t('相册顺序') }}</option>
      </select>
      <select v-if="months && (months.length > 1 || month)" v-model="month" class="leaf-input w-auto!" :aria-label="t('月份')">
        <option value="">{{ t('全部月份') }}</option>
        <option v-for="m in months" :key="m.month" :value="m.month">{{ t('{month}（{n}）', { month: monthLabel(m.month), n: m.count }) }}</option>
      </select>
    </div>
    <p v-if="summary?.count" class="-mt-2 mb-4 text-sm text-mute tabular-nums dark:text-mute-dark">{{ t('共 {n} 张，{total_size}', { n: num(summary.count), total_size: bytes(summary.total_size) }) }}</p>

    <Empty v-if="error" :title="t('图片读取失败')" :text="error.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">{{ t('重试') }}</button></Empty>
    <div v-else-if="isPending" class="flex flex-wrap gap-2" :aria-label="t('正在读取图片')"><div v-for="i in 18" :key="i" class="h-32 grow animate-pulse rounded-xl bg-leaf-600/10 sm:h-52" :style="{ flexBasis: `${120 + (i * 67) % 180}px` }" /></div>
    <Empty v-else-if="!photos.length && (search || month)" :title="t('没有找到图片')" :text="t('换个关键字再试试。')" />
    <Empty v-else-if="!photos.length" :title="album ? t('这个相册还是空的') : t('还没有图片')" :text="t('把图片拖到页面上，或直接粘贴截图，就能上传。')">
      <button type="button" class="leaf-btn leaf-btn-primary" @click="pickFiles"><CloudUpload class="size-4.5" />{{ t('选择图片') }}</button>
    </Empty>
    <PhotoGrid v-else v-model:selected="selected" :photos="photos" :has-more="hasNextPage" selectable @open="index = $event" @more="more" />

    <!-- 选择工具栏 -->
    <Transition name="toast">
      <div v-if="selectedKeys.length" class="leaf-pop fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full p-1.5 text-sm" role="toolbar" :aria-label="t('批量操作')">
        <button type="button" class="icon-btn" :aria-label="t('取消选择')" @click="selected = new Set()"><X class="size-4.5" /></button>
        <span class="pr-2 whitespace-nowrap tabular-nums">{{ t('已选 {n}', { n: selectedKeys.length }) }}</span>
        <label class="relative flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap focus-within:outline-2 hover:bg-leaf-600/10">
          <Link class="size-4" /><span class="max-sm:sr-only">{{ t('复制链接') }}</span>
          <select class="absolute inset-0 cursor-pointer opacity-0" :aria-label="t('复制链接的格式')" @change="copyLinks(($event.target as HTMLSelectElement).value as LinkFormat); ($event.target as HTMLSelectElement).value = ''">
            <option value="" hidden>{{ t('格式') }}</option><option v-for="f in LINK_FORMATS" :key="f.key" :value="f.key">{{ f.label }}</option>
          </select>
        </label>
        <button type="button" class="flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap hover:bg-leaf-600/10" :disabled="busy" @click="openAlbum(selectedKeys)"><FolderPlus class="size-4" /><span class="max-sm:sr-only">{{ t('加入相册') }}</span></button>
        <button v-if="album && !album.is_smart" type="button" class="flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap hover:bg-leaf-600/10" :disabled="busy" @click="removeFromAlbum(selectedKeys)"><FolderMinus class="size-4" /><span class="max-sm:sr-only">{{ t('移出相册') }}</span></button>
        <button type="button" class="flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap hover:bg-leaf-600/10" :disabled="busy" @click="openShare(selectedKeys)"><Share2 class="size-4" /><span class="max-sm:sr-only">{{ t('分享') }}</span></button>
        <label v-if="aiTypes.length || can('ai.chat')" class="relative flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap focus-within:outline-2 hover:bg-leaf-600/10">
          <Sparkles class="size-4" /><span>AI</span>
          <select class="absolute inset-0 cursor-pointer opacity-0" :aria-label="t('AI 处理')" :disabled="busy" @change="onAi(($event.target as HTMLSelectElement).value as AiBatchType); ($event.target as HTMLSelectElement).value = ''">
            <option value="" hidden>AI</option><option v-for="x in aiTypes" :key="x.key" :value="x.key">{{ x.label }}</option><option v-if="can('ai.chat')" value="chat">{{ t('问图库助手') }}</option>
          </select>
        </label>
        <button type="button" class="flex h-9 items-center gap-1.5 rounded-full px-3 whitespace-nowrap text-red-600 hover:bg-red-600/10 dark:text-red-400" :disabled="busy" @click="del(selectedKeys)"><Trash2 class="size-4" /><span class="max-sm:sr-only">{{ t('删除') }}</span></button>
      </div>
    </Transition>

    <PhotoViewer v-model="viewerIndex" :photos="shown" :has-more="!solo && hasNextPage" :src="currentDetail?.display_url ?? currentDetail?.links?.url" :failed="detail.isError.value" @more="more">
      <template #panel="{ photo }"><MyPhotoPanel :detail="currentDetail" @album="openAlbum([photo.key])" @share="openShare([photo.key])" @delete="del([photo.key])" @open="openKey" /></template>
    </PhotoViewer>
    <AlbumPicker v-model:open="albumOpen" :count="target.length" @pick="addToAlbum" />
    <ShareDialog v-model:open="shareOpen" :keys="target" />
  </div>
</template>
