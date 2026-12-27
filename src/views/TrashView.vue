<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInfiniteQuery } from '@tanstack/vue-query'
import { ArchiveRestore, Trash2 } from '@lucide/vue'
import { api, call } from '@/api/client'
import Page from '@/components/Page.vue'
import { confirm } from '@/lib/confirm'
import { bytes, dateTime } from '@/lib/format'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'

const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
  queryKey: ['trash'],
  queryFn: ({ pageParam }) => call(api.GET('/trash', { params: { query: { per_page: 100, ...(pageParam ? { cursor: pageParam } : {}) } } })),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
})
const items = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const selected = ref(new Set<string>())
const keys = computed(() => items.value.filter((i) => selected.value.has(i.key)).map((i) => i.key))
const all = computed(() => items.value.length > 0 && keys.value.length === items.value.length)
const toggleAll = () => { selected.value = all.value ? new Set() : new Set(items.value.map((i) => i.key)) }
function toggle(key: string) {
  const next = new Set(selected.value)
  if (!next.delete(key)) next.add(key)
  selected.value = next
}

const busy = ref(false)
async function run(list: string[], purge: boolean) {
  if (purge && !await confirm({ title: `彻底删除 ${list.length} 张图片？`, text: '彻底删除后无法恢复。', ok: '彻底删除', danger: true })) return
  busy.value = true
  let failed = 0
  try {
    for (let i = 0; i < list.length; i += 100) {
      const body = { keys: list.slice(i, i + 100) }
      const r = await call(purge ? api.POST('/trash/purge', { body }) : api.POST('/trash/restore', { body }))
      failed += r.results.filter((x) => x.status === 'failed' || x.status === 'conflict').length
    }
    if (failed) toast.error(`${failed} 张没有成功，请稍后重试`)
    else toast.ok(purge ? `已彻底删除 ${list.length} 张` : `已恢复 ${list.length} 张`)
    selected.value = new Set()
  } catch (e) {
    toast.error(e)
  } finally {
    busy.value = false
    for (const k of ['trash', 'photos', 'albums']) void queryClient.invalidateQueries({ queryKey: [k] })
  }
}
</script>

<template>
  <Page title="最近删除" text="恢复后，图片会回到原来的图库里。">
    <template #actions><RouterLink to="/photos" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass">返回图片</RouterLink></template>
    <Empty v-if="error" title="读取失败" :text="error.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">重试</button></Empty>
    <div v-else-if="isPending" class="space-y-2"><div v-for="i in 6" :key="i" class="h-16 animate-pulse rounded-2xl bg-leaf-600/10" /></div>
    <Empty v-else-if="!items.length" title="这里是空的" text="删除的图片会先放在这里。" />
    <template v-else>
      <div class="mb-3 flex min-h-10 flex-wrap items-center gap-2 text-sm">
        <label class="mr-auto flex items-center gap-2.5 px-4"><input type="checkbox" class="size-4 accent-leaf-600" :checked="all" :indeterminate="!all && keys.length > 0" @change="toggleAll">{{ keys.length ? `已选 ${keys.length}` : '全选' }}</label>
        <template v-if="keys.length">
          <button type="button" class="leaf-btn leaf-btn-primary leaf-btn-sm" :disabled="busy" @click="run(keys, false)"><ArchiveRestore class="size-4" />恢复</button>
          <button type="button" class="leaf-btn leaf-btn-danger leaf-btn-sm" :disabled="busy" @click="run(keys, true)"><Trash2 class="size-4" />彻底删除</button>
        </template>
      </div>
      <ul class="space-y-2">
        <li v-for="i in items" :key="i.key" class="leaf-card flex items-center gap-3 py-2.5 pr-2.5 pl-4">
          <input type="checkbox" class="size-4 shrink-0 accent-leaf-600" :checked="selected.has(i.key)" :aria-label="`选择 ${i.name}`" @change="toggle(i.key)">
          <!-- 删除后没有缩略图，用主色示意 -->
          <span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-leaf-600/15 text-[10px] font-semibold uppercase" :style="i.color ? { backgroundColor: i.color, color: '#fff', textShadow: '0 1px 2px #0008' } : undefined">{{ i.ext }}</span>
          <div class="min-w-0 flex-1">
            <div class="truncate font-medium">{{ i.name }}</div>
            <div class="mt-0.5 text-xs text-mute dark:text-mute-dark">{{ bytes(i.size) }}<span v-if="i.width" class="max-sm:hidden">，{{ i.width }} × {{ i.height }}</span><template v-if="i.deleted_at">，{{ dateTime(i.deleted_at) }} 删除</template></div>
          </div>
          <button type="button" class="icon-btn" :disabled="busy" :aria-label="`恢复 ${i.name}`" @click="run([i.key], false)"><ArchiveRestore class="size-4.5" /></button>
          <button type="button" class="icon-btn text-red-600 dark:text-red-400" :disabled="busy" :aria-label="`彻底删除 ${i.name}`" @click="run([i.key], true)"><Trash2 class="size-4.5" /></button>
        </li>
      </ul>
      <button v-if="hasNextPage" type="button" class="leaf-btn leaf-btn-ghost fx-glass mx-auto mt-6 flex" :disabled="isFetchingNextPage" @click="fetchNextPage()">加载更多</button>
    </template>
  </Page>
</template>
