<script setup lang="ts" generic="T extends GridPhoto">
/** 全屏查看器。右侧（手机为下方）信息栏由各页面通过 panel 插槽提供 */
import { computed, ref, watch } from 'vue'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { ChevronLeft, ChevronRight, Info, X } from '@lucide/vue'
import type { GridPhoto } from '@/api/types'
import { t } from '@/lib/i18n'

const props = defineProps<{ photos: T[]; hasMore?: boolean; src: string | null | undefined; failed?: boolean }>()
const index = defineModel<number>({ required: true })
const emit = defineEmits<{ more: [] }>()

const panel = ref(matchMedia('(min-width: 1024px)').matches)
const loaded = ref('')
const photo = computed(() => props.photos[index.value])
const go = (d: number) => {
  const n = index.value + d
  if (n >= 0 && n < props.photos.length) index.value = n
}
watch(index, (i) => { if (props.hasMore && i >= props.photos.length - 5) emit('more') })
// 删除当前图片后落到相邻的一张，没有则关闭
watch(() => props.photos.length, (n) => { if (index.value >= n) index.value = n - 1 })

function onKey(e: KeyboardEvent) {
  if ((e.target as HTMLElement).closest('input, textarea, select')) return
  if (e.key === 'ArrowLeft') go(-1)
  else if (e.key === 'ArrowRight') go(1)
}
let startX = 0
let startY = 0
const onTouchStart = (e: TouchEvent) => { startX = e.touches.length === 1 ? e.touches[0].clientX : NaN; startY = e.touches[0].clientY }
function onTouchEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - startX
  const dy = e.changedTouches[0].clientY - startY
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx > 0 ? -1 : 1)
}
</script>

<template>
  <DialogRoot :open="index >= 0" @update:open="(v) => !v && (index = -1)">
    <DialogPortal>
      <DialogOverlay class="anim-fade fixed inset-0 z-50 bg-[#0a100d]/95" />
      <DialogContent v-if="photo" class="anim-fade dark fixed inset-0 z-50 flex flex-col text-ink-dark outline-none lg:flex-row" aria-describedby="" @keydown="onKey">
        <DialogTitle class="sr-only">{{ photo.name }}</DialogTitle>
        <div class="relative min-h-0 flex-1 overflow-hidden" @touchstart.passive="onTouchStart" @touchend.passive="onTouchEnd">
          <img v-if="photo.thumbnail" :key="`t-${photo.key}`" :src="photo.thumbnail" alt="" aria-hidden="true" class="absolute inset-0 size-full object-contain p-2 blur-sm transition-opacity sm:p-6" :class="loaded === photo.key && 'opacity-0'">
          <img v-if="src" :key="photo.key" :src="src" :alt="photo.name" class="absolute inset-0 size-full object-contain p-2 transition-opacity duration-300 sm:p-6" :class="loaded === photo.key ? 'opacity-100' : 'opacity-0'" @load="loaded = photo.key">
          <p v-if="failed" class="absolute inset-x-0 bottom-10 text-center text-sm">{{ t('图片详情读取失败，请关闭后重试') }}</p>
          <button v-if="index > 0" type="button" class="icon-btn absolute top-1/2 left-2 size-11 -translate-y-1/2 bg-black/40 hover:bg-black/60" :aria-label="t('上一张')" @click="go(-1)"><ChevronLeft class="size-6" /></button>
          <button v-if="index < photos.length - 1" type="button" class="icon-btn absolute top-1/2 right-2 size-11 -translate-y-1/2 bg-black/40 hover:bg-black/60" :aria-label="t('下一张')" @click="go(1)"><ChevronRight class="size-6" /></button>
          <div class="absolute top-[max(.75rem,env(safe-area-inset-top))] right-3 flex gap-2">
            <button type="button" class="icon-btn size-10 bg-black/40 hover:bg-black/60" :aria-label="panel ? t('隐藏信息') : t('显示信息')" :aria-pressed="panel" @click="panel = !panel"><Info class="size-5" /></button>
            <DialogClose class="icon-btn size-10 bg-black/40 hover:bg-black/60" :aria-label="t('关闭')"><X class="size-5" /></DialogClose>
          </div>
        </div>
        <aside v-if="panel" class="max-h-[50dvh] shrink-0 overflow-y-auto border-white/10 bg-[#121a16] p-5 max-lg:border-t lg:max-h-none lg:w-88 lg:border-l">
          <slot name="panel" :photo="photo" />
        </aside>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
