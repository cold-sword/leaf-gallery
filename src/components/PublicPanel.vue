<script setup lang="ts">
/** 查看器信息栏：广场与分享里的图片 */
import { computed } from 'vue'
import type { ExploreDetail, SharedDetail } from '@/api/types'
import { bytes, dateTime } from '@/lib/format'
import LinkCopy from './LinkCopy.vue'
import { t } from '@/lib/i18n'

const props = defineProps<{ detail: ExploreDetail | SharedDetail | undefined }>()
const camera = computed(() => {
  const e = props.detail?.exif
  if (!e) return ''
  return [[e.make, e.model].filter(Boolean).join(' '), e.lens, e.aperture && `f/${e.aperture}`, e.iso && `ISO ${e.iso}`].filter(Boolean).join(t('，'))
})
</script>

<template>
  <div v-if="!detail" class="space-y-3" aria-hidden="true"><div v-for="i in 4" :key="i" class="h-9 animate-pulse rounded-lg bg-white/5" /></div>
  <div v-else class="space-y-5 text-sm">
    <h2 class="text-base font-semibold break-words">{{ detail.name }}</h2>
    <slot />
    <LinkCopy :links="{ url: detail.links.url }" />
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-xs">
      <template v-if="detail.width"><dt class="text-mute-dark">{{ t('尺寸') }}</dt><dd class="text-right">{{ detail.width }} × {{ detail.height }}</dd></template>
      <dt class="text-mute-dark">{{ t('大小') }}</dt><dd class="text-right">{{ t('{size}，{format}', { size: bytes(detail.size), format: detail.ext.toUpperCase() }) }}</dd>
      <dt class="text-mute-dark">{{ t('时间') }}</dt><dd class="text-right">{{ dateTime(detail.taken_at || detail.created_at) }}</dd>
      <template v-if="camera"><dt class="text-mute-dark">{{ t('相机') }}</dt><dd class="text-right">{{ camera }}</dd></template>
    </dl>
  </div>
</template>
