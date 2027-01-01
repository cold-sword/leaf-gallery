<script setup lang="ts">
import { computed } from 'vue'
import { useInfiniteQuery } from '@tanstack/vue-query'
import { Copy, ExternalLink, Lock, Trash2 } from '@lucide/vue'
import { api, call } from '@/api/client'
import type { Share } from '@/api/types'
import Page from '@/components/Page.vue'
import { confirm } from '@/lib/confirm'
import { copy, dateTime } from '@/lib/format'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'
import { t } from '@/lib/i18n'

const { data, error, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
  queryKey: ['shares'],
  queryFn: ({ pageParam }) => call(api.GET('/shares', { params: { query: pageParam ? { cursor: pageParam } : {} } })),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
})
const shares = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const url = (s: Share) => `${location.origin}/s/${s.slug}`

function state(s: Share) {
  if (s.disabled_at) return s.disabled_reason || t('已停用')
  if (!s.expires_at) return t('长期有效')
  return new Date(s.expires_at) < new Date() ? t('已过期') : t('{expires_at} 到期', { expires_at: dateTime(s.expires_at) })
}
async function revoke(s: Share) {
  if (!await confirm({ title: t('撤销这个分享？'), text: t('链接会立即失效，图片不受影响。'), ok: t('撤销'), danger: true })) return
  try {
    await call(api.DELETE('/shares/{slug}', { params: { path: { slug: s.slug } } }))
    toast.ok(t('分享已撤销'))
  } catch (e) {
    toast.error(e)
  }
  void queryClient.invalidateQueries({ queryKey: ['shares'] })
}
</script>

<template>
  <Page :title="t('我的分享')">
    <Empty v-if="error" :title="t('分享读取失败')" :text="error.message" />
    <Empty v-else-if="!isPending && !shares.length" :title="t('还没有分享')" :text="t('在图片页选中图片，或打开一个相册，点“分享”就能生成链接。')"><RouterLink to="/photos" class="leaf-btn leaf-btn-primary">{{ t('去选图片') }}</RouterLink></Empty>
    <ul v-else class="space-y-3">
      <template v-if="isPending"><li v-for="i in 4" :key="i" class="h-20 animate-pulse rounded-2xl bg-leaf-600/10" /></template>
      <li v-for="s in shares" :key="s.slug" class="leaf-card flex items-center gap-2 py-3.5 pr-3 pl-5">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 font-medium"><span class="truncate">{{ s.title || (s.album ? t('相册分享') : t('图片分享')) }}</span><Lock v-if="s.has_access_code" class="size-3.5 shrink-0 text-mute dark:text-mute-dark" :aria-label="t('需要访问码')" /></div>
          <div class="mt-1 text-xs text-mute dark:text-mute-dark">{{ t('{state}，浏览 {n} 次，{created_at} 创建', { state: state(s), n: s.view_count, created_at: dateTime(s.created_at) }) }}</div>
        </div>
        <button type="button" class="icon-btn" :aria-label="t('复制链接')" @click="copy(url(s), t('已复制分享链接'))"><Copy class="size-4.5" /></button>
        <a :href="url(s)" target="_blank" class="icon-btn" :aria-label="t('打开分享')"><ExternalLink class="size-4.5" /></a>
        <button type="button" class="icon-btn text-red-600 dark:text-red-400" :aria-label="t('撤销分享')" @click="revoke(s)"><Trash2 class="size-4.5" /></button>
      </li>
    </ul>
    <button v-if="hasNextPage" type="button" class="leaf-btn leaf-btn-ghost fx-glass mx-auto mt-6 flex" :disabled="isFetchingNextPage" @click="fetchNextPage()">{{ t('加载更多') }}</button>
  </Page>
</template>
