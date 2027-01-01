<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInfiniteQuery } from '@tanstack/vue-query'
import { Check, X } from '@lucide/vue'
import { api, ApiError, call } from '@/api/client'
import type { AiSuggestion } from '@/api/types'
import Page from '@/components/Page.vue'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'
import { t } from '@/lib/i18n'

// AI 在后台处理，停留在本页时定期刷新
const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
  queryKey: ['ai-tasks'],
  queryFn: ({ pageParam }) => call(api.GET('/ai-tasks', { params: { query: { pending: 1, ...(pageParam ? { cursor: pageParam } : {}) } } })),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
  refetchInterval: 15_000,
})
/** 已处理的先移除，不等刷新 */
const decided = ref(new Set<number>())
const items = computed(() => data.value?.pages.flatMap((p) => p.data).filter((i) => !decided.value.has(i.id)) ?? [])

/** 不想要的标签，格式为 任务 id:标签 */
const off = ref(new Set<string>())
const tagsOf = (i: AiSuggestion) => (i.result && 'tags' in i.result ? i.result.tags : [])
const nameOf = (i: AiSuggestion) => (i.result && 'name' in i.result ? i.result.name : '')
const kept = (i: AiSuggestion) => tagsOf(i).filter((x) => !off.value.has(`${i.id}:${x}`))
function toggle(i: AiSuggestion, tag: string) {
  const next = new Set(off.value)
  const k = `${i.id}:${tag}`
  if (!next.delete(k)) next.add(k)
  off.value = next
}

const busy = ref(0)
async function decide(i: AiSuggestion, decision: 'accepted' | 'dismissed') {
  busy.value = i.id
  const partial = decision === 'accepted' && i.type === 'tags' && kept(i).length < tagsOf(i).length
  try {
    await call(api.POST('/ai-tasks/{id}/decision', { params: { path: { id: i.id } }, body: { decision, ...(partial ? { tags: kept(i) } : {}) } }))
    decided.value = new Set(decided.value).add(i.id)
    if (decision === 'accepted') {
      toast.ok(i.type === 'tags' ? t('标签已添加') : t('已改名'))
      void queryClient.invalidateQueries({ queryKey: ['photo', i.photo_key] })
      void queryClient.invalidateQueries({ queryKey: ['photos'] })
    }
  } catch (e) {
    toast.error(e)
    // 图片已变化或建议已失效，重新读取
    if (e instanceof ApiError && (e.status === 404 || e.status === 409)) void refetch()
  } finally {
    busy.value = 0
  }
}
</script>

<template>
  <Page :title="t('AI 建议')" :text="t('确认后才会改动图片。不想要的标签，点一下就能去掉。')">
    <template #actions><RouterLink to="/photos" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass">{{ t('返回图片') }}</RouterLink></template>
    <Empty v-if="error && !data" :title="t('读取失败')" :text="error.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">{{ t('重试') }}</button></Empty>
    <div v-else-if="isPending" class="space-y-2"><div v-for="i in 5" :key="i" class="h-24 animate-pulse rounded-2xl bg-leaf-600/10" /></div>
    <Empty v-else-if="!items.length && !hasNextPage" :title="t('没有待确认的建议')" :text="t('在图片页选中图片，点“AI”就能让它推荐标签或文件名。结果会出现在这里。')"><RouterLink to="/photos" class="leaf-btn leaf-btn-primary">{{ t('去选图片') }}</RouterLink></Empty>
    <template v-else>
      <ul class="space-y-2">
        <li v-for="i in items" :key="i.id" class="leaf-card flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
          <img v-if="i.photo.thumbnail_url" :src="i.photo.thumbnail_url" alt="" loading="lazy" class="size-18 shrink-0 rounded-xl object-cover">
          <span v-else class="size-18 shrink-0 rounded-xl bg-leaf-600/15" />
          <div class="min-w-0 flex-1 basis-40">
            <div class="truncate text-sm" :class="i.type === 'filename' ? 'text-mute line-through dark:text-mute-dark' : 'font-medium'">{{ i.photo.name }}</div>
            <div v-if="i.type === 'filename'" class="mt-1 font-medium break-words">{{ nameOf(i) }}</div>
            <div v-else class="mt-2 flex flex-wrap gap-1.5">
              <button v-for="x in tagsOf(i)" :key="x" type="button" :aria-pressed="!off.has(`${i.id}:${x}`)" class="rounded-full px-3 py-1 text-xs font-medium"
                      :class="off.has(`${i.id}:${x}`) ? 'text-mute line-through ring-1 ring-leaf-900/15 ring-inset dark:text-mute-dark dark:ring-white/15' : 'bg-leaf-600/15 text-leaf-800 dark:bg-leaf-300/20 dark:text-leaf-200'" @click="toggle(i, x)">{{ x }}</button>
            </div>
          </div>
          <div class="ml-auto flex gap-2">
            <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" :disabled="busy === i.id" @click="decide(i, 'dismissed')"><X class="size-4" />{{ t('忽略') }}</button>
            <button type="button" class="leaf-btn leaf-btn-primary leaf-btn-sm" :disabled="busy === i.id || (i.type === 'tags' && !kept(i).length)" @click="decide(i, 'accepted')"><Check class="size-4" />{{ t('采纳') }}</button>
          </div>
        </li>
      </ul>
      <button v-if="hasNextPage" type="button" class="leaf-btn leaf-btn-ghost fx-glass mx-auto mt-6 flex" :disabled="isFetchingNextPage" @click="fetchNextPage()">{{ t('加载更多') }}</button>
    </template>
  </Page>
</template>
