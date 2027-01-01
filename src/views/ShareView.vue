<script setup lang="ts">
import { computed, ref } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { api, ApiError, call } from '@/api/client'
import Page from '@/components/Page.vue'
import PhotoGrid from '@/components/PhotoGrid.vue'
import PhotoViewer from '@/components/PhotoViewer.vue'
import PublicPanel from '@/components/PublicPanel.vue'
import { errorText } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ slug: string }>()
const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = useInfiniteQuery({
  queryKey: ['share', () => props.slug],
  queryFn: ({ pageParam }) => call(api.GET('/public/shares/{slug}', { params: { path: { slug: props.slug }, query: { per_page: 60, ...(pageParam ? { cursor: pageParam } : {}) } } }), true),
  initialPageParam: '',
  getNextPageParam: (last) => last.meta.next_cursor ?? undefined,
  staleTime: Infinity,
})
const photos = computed(() => data.value?.pages.flatMap((p) => p.data) ?? [])
const info = computed(() => data.value?.pages[0])
const status = computed(() => (error.value instanceof ApiError ? error.value.status : 0))
const more = () => { if (hasNextPage.value && !isFetchingNextPage.value) void fetchNextPage() }

const index = ref(-1)
const key = computed(() => photos.value[index.value]?.key)
const detail = useQuery({
  queryKey: ['share-photo', () => props.slug, key],
  queryFn: () => call(api.GET('/public/shares/{slug}/photos/{key}', { params: { path: { slug: props.slug, key: key.value! } } }), true),
  enabled: () => !!key.value,
})
const current = computed(() => (detail.data.value?.key === key.value ? detail.data.value : undefined))

const code = ref('')
const codeError = ref('')
const busy = ref(false)
async function unlock() {
  busy.value = true
  codeError.value = ''
  try {
    await call(api.POST('/public/shares/{slug}/unlock', { params: { path: { slug: props.slug } }, body: { access_code: code.value.trim() } }))
    await refetch()
  } catch (e) {
    codeError.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Page v-if="info" :title="info.title || t('{author} 的分享', { author: info.author })" :text="t('{author} 分享了 {n} 张图片', { author: info.author, n: info.photo_count })">
    <PhotoGrid :photos="photos" :has-more="hasNextPage" @open="index = $event" @more="more" />
    <PhotoViewer v-model="index" :photos="photos" :has-more="hasNextPage" :src="current?.display_url" :failed="detail.isError.value" @more="more">
      <template #panel><PublicPanel :detail="current" /></template>
    </PhotoViewer>
  </Page>
  <main v-else class="flex min-h-dvh items-center justify-center px-4 pt-20">
    <form v-if="status === 401" class="leaf-card w-full max-w-sm p-7" @submit.prevent="unlock">
      <h1 class="text-xl font-semibold">{{ t('需要访问码') }}</h1>
      <p class="mt-1.5 text-sm text-mute dark:text-mute-dark">{{ t('请输入分享者提供的访问码。') }}</p>
      <input v-model="code" class="leaf-input mt-5 font-mono" :aria-label="t('访问码')" autocomplete="off" autofocus>
      <p v-if="codeError" class="mt-2 text-sm text-red-600 dark:text-red-400">{{ codeError }}</p>
      <button class="leaf-btn leaf-btn-primary mt-4 w-full" :disabled="busy || !code.trim()">{{ t('查看') }}</button>
    </form>
    <Empty v-else-if="status === 404" :title="t('分享不存在或已失效')" :text="t('链接可能已过期，或被分享者撤销。')"><RouterLink to="/" class="leaf-btn leaf-btn-primary">{{ t('回到首页') }}</RouterLink></Empty>
    <Empty v-else-if="!isPending" :title="t('分享读取失败')" :text="error?.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="refetch()">{{ t('重试') }}</button></Empty>
  </main>
</template>
