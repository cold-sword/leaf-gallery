<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useRoute } from 'vue-router'
import { Search } from '@lucide/vue'
import { api, call } from '@/api/client'
import Page from '@/components/Page.vue'
import PublicGallery from '@/components/PublicGallery.vue'
import { useDebounce } from '@/lib/debounce'
import Segmented from '@/ui/Segmented.vue'
import { t } from '@/lib/i18n'

const SORTS = [{ key: '-listed_at', label: t('最新') }, { key: '-like_count', label: t('最受欢迎') }, { key: '-featured_at', label: t('精选') }] as const
const sort = ref<(typeof SORTS)[number]['key']>('-listed_at')
const tag = ref(String(useRoute().query.tag ?? ''))
const q = ref('')
const search = useDebounce(q, 350)
const filters = computed(() => ({ sort: sort.value, ...(search.value.trim() ? { q: search.value.trim() } : {}), ...(tag.value ? { 'filter[tag]': tag.value } : {}) }))
const filtered = computed(() => !!(search.value.trim() || tag.value))

const load = (cursor: string, signal: AbortSignal) => call(api.GET('/public/explore', { params: { query: { ...filters.value, per_page: 60, ...(cursor ? { cursor } : {}) } }, signal }))
const detail = (key: string) => call(api.GET('/public/explore/photos/{key}', { params: { path: { key } } }))
const { data: tags } = useQuery({ queryKey: ['explore', 'tags'], queryFn: () => call(api.GET('/public/explore/tags', { params: { query: { limit: 20 } } })) })
// 从图片详情选中的标签不一定在热门标签里
const tagNames = computed(() => {
  const names = tags.value?.data.map((t) => t.name) ?? []
  return tag.value && !names.includes(tag.value) ? [tag.value, ...names] : names
})
</script>

<template>
  <Page :title="t('图片广场')" :text="t('看看大家公开的图片。')">
    <div class="mb-5 flex flex-wrap items-center gap-2">
      <Segmented v-model="sort" :options="SORTS" :label="t('排序')" />
      <div class="relative min-w-0 flex-1 basis-56">
        <Search class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-mute dark:text-mute-dark" />
        <input v-model="q" type="search" class="leaf-input pl-10" :placeholder="t('搜索图片名称')" :aria-label="t('搜索图片名称')">
      </div>
    </div>
    <div v-if="tagNames.length" class="mb-5 flex flex-wrap gap-2">
      <button v-for="t in tagNames" :key="t" type="button" :aria-pressed="tag === t" class="rounded-full border px-3 py-1 text-sm" :class="tag === t ? 'border-leaf-600 bg-leaf-600/15 text-leaf-800 dark:text-leaf-200' : 'hover:border-leaf-500/50'" @click="tag = tag === t ? '' : t">{{ t }}</button>
    </div>
    <PublicGallery :id="['list', filters]" :load="load" :detail="detail" :empty-title="filtered ? t('没有找到图片') : t('广场还没有图片')"
                   :empty-text="filtered ? t('换个条件再试试。') : t('登录后打开自己的一张图片，在信息栏里打开“公开到广场”，它就会出现在这里。')" @tag="tag = $event" />
  </Page>
</template>
