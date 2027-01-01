<script setup lang="ts">
/** 全站数据：来自主站首页的“数据条”版块，后台隐藏该版块或某一项时这里也不显示 */
import { computed, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { api, call } from '@/api/client'
import { bytes, num } from '@/lib/format'
import { t } from '@/lib/i18n'

const props = defineProps<{ active: boolean }>()

const LABELS = { photos: t('图片数'), users: t('用户数'), storage: t('已用存储'), days: t('运营天数') }
type Key = keyof typeof LABELS

const { data } = useQuery({
  queryKey: ['home-layout'],
  queryFn: () => call(api.GET('/public/page-layouts/{key}', { params: { path: { key: 'home' } } })),
  staleTime: 300_000,
})
const items = computed(() => {
  const s = data.value?.sections.find((x) => x.type === 'stats')
  const values = (s?.data ?? {}) as Partial<Record<Key, number>>
  const order = (s?.settings.items ?? Object.keys(values)) as Key[]
  return order.filter((k) => k in LABELS && typeof values[k] === 'number').map((k) => ({ key: k, label: LABELS[k], value: values[k]! }))
})

// 第一次出现时从 0 数上来
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const grown = ref(still ? 1 : 0)
watch(() => props.active && items.value.length > 0, (go) => {
  if (!go || grown.value) return
  const t0 = performance.now()
  const tick = (now: number) => {
    const p = Math.min(1, Math.max(0, now - t0) / 1100)
    grown.value = 1 - (1 - p) ** 3 || 0.0001
    if (p < 1) requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}, { immediate: true })

const show = (k: Key, v: number) => (k === 'storage' ? bytes(v * grown.value) : num(Math.round(v * grown.value)))
</script>

<template>
  <dl v-if="items.length" class="mx-auto flex max-w-3xl justify-center text-center">
    <div v-for="i in items" :key="i.key" class="flex min-w-0 flex-1 flex-col-reverse gap-1.5 px-2">
      <dt class="text-xs text-mute sm:text-sm dark:text-mute-dark">{{ i.label }}</dt>
      <dd class="text-xl font-bold tracking-tight whitespace-nowrap text-leaf-700 tabular-nums sm:text-3xl md:text-4xl dark:text-leaf-300" :data-stat="i.key">{{ show(i.key, i.value) }}</dd>
    </div>
  </dl>
</template>
