<script setup lang="ts" generic="T extends GridPhoto">
/** 等高行图片墙：只渲染视口附近的行 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useWindowVirtualizer } from '@tanstack/vue-virtual'
import { Check, ImageOff } from '@lucide/vue'
import type { GridPhoto } from '@/api/types'
import { t } from '@/lib/i18n'

const props = defineProps<{ photos: T[]; hasMore?: boolean; selectable?: boolean }>()
const selected = defineModel<Set<string>>('selected', { default: () => new Set() })
const emit = defineEmits<{ open: [index: number]; more: [] }>()

const GAP = 8
const root = ref<HTMLElement>()
const width = ref(0)
const offset = ref(0)
const broken = ref(new Set<string>())

interface Cell { photo: T; index: number; width: number }
const rows = computed(() => {
  const out: { height: number; cells: Cell[] }[] = []
  const w = width.value
  if (!w) return out
  const goal = w < 640 ? 130 : 210
  let line: { photo: T; index: number; ratio: number }[] = []
  let sum = 0
  const flush = (last: boolean) => {
    const free = w - GAP * (line.length - 1)
    // 最后一行不拉伸，避免一两张图占满整行
    const height = Math.min(last ? goal : goal * 1.8, free / sum)
    out.push({ height, cells: line.map((c) => ({ photo: c.photo, index: c.index, width: height * c.ratio })) })
    line = []
    sum = 0
  }
  props.photos.forEach((photo, index) => {
    const ratio = Math.min(2.6, Math.max(0.55, photo.width && photo.height ? photo.width / photo.height : 1))
    line.push({ photo, index, ratio })
    sum += ratio
    if ((w - GAP * (line.length - 1)) / sum <= goal) flush(false)
  })
  if (line.length) flush(!props.hasMore)
  return out
})

const virtualizer = useWindowVirtualizer(computed(() => ({
  count: rows.value.length,
  estimateSize: (i: number) => (rows.value[i]?.height ?? 200) + GAP,
  overscan: 4,
  scrollMargin: offset.value,
})))
const visible = computed(() => virtualizer.value.getVirtualItems().filter((v) => rows.value[v.index]))

watch(rows, () => nextTick(() => virtualizer.value.measure()))
watch(() => [visible.value.at(-1)?.index, props.photos.length, props.hasMore] as const, ([last]) => {
  if (props.hasMore && last !== undefined && last >= rows.value.length - 4) emit('more')
})

let ro: ResizeObserver
function measure() {
  if (!root.value) return
  width.value = root.value.clientWidth
  offset.value = root.value.getBoundingClientRect().top + window.scrollY
}
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  ro.observe(root.value!)
  ro.observe(document.body)
})
onBeforeUnmount(() => ro.disconnect())

let anchor = -1
function toggle(index: number, range: boolean) {
  const next = new Set(selected.value)
  const { key } = props.photos[index]
  const on = !next.has(key)
  const from = range && anchor >= 0 ? Math.min(anchor, index) : index
  const to = range && anchor >= 0 ? Math.max(anchor, index) : index
  for (let i = from; i <= to; i++) {
    if (on) next.add(props.photos[i].key)
    else next.delete(props.photos[i].key)
  }
  anchor = index
  selected.value = next
}
function onClick(e: MouseEvent, index: number) {
  if (props.selectable && selected.value.size) toggle(index, e.shiftKey)
  else emit('open', index)
}
</script>

<template>
  <div ref="root" class="relative w-full" :style="{ height: `${virtualizer.getTotalSize()}px` }">
    <div v-for="row in visible" :key="row.index" class="absolute top-0 left-0 flex w-full" :style="{ gap: `${GAP}px`, height: `${rows[row.index].height}px`, transform: `translateY(${row.start - offset}px)` }">
      <div v-for="c in rows[row.index].cells" :key="c.photo.key" class="group relative overflow-hidden rounded-xl bg-leaf-100 dark:bg-leaf-900/40" :style="{ width: `${c.width}px`, backgroundColor: c.photo.color ?? undefined }">
        <button type="button" class="block size-full focus-visible:outline-offset-[-3px]" :aria-label="c.photo.name" @click="onClick($event, c.index)">
          <img v-if="c.photo.thumbnail && !broken.has(c.photo.key)" :src="c.photo.thumbnail" :alt="c.photo.name" loading="lazy" decoding="async"
               class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" :class="selected.has(c.photo.key) && 'scale-90 rounded-lg'"
               @error="broken.add(c.photo.key)">
          <span v-else class="flex size-full items-center justify-center text-leaf-800/50 dark:text-leaf-200/40"><ImageOff class="size-6" /></span>
        </button>
        <span v-if="c.photo.is_animated" class="pointer-events-none absolute top-2 right-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white">GIF</span>
        <div class="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-3 pt-8 pb-2 text-xs text-white opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <slot name="caption" :photo="c.photo"><span class="block truncate">{{ c.photo.name }}</span></slot>
        </div>
        <button v-if="selectable" type="button" role="checkbox" :aria-checked="selected.has(c.photo.key)" :aria-label="t('选择 {name}', { name: c.photo.name })"
                class="absolute top-0 left-0 p-2 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
                :class="selected.has(c.photo.key) || selected.size ? 'opacity-100' : 'opacity-0'" @click="toggle(c.index, $event.shiftKey)">
          <span class="flex size-5.5 items-center justify-center rounded-full border-2 border-white shadow" :class="selected.has(c.photo.key) ? 'bg-leaf-600 text-white' : 'bg-black/25'"><Check v-if="selected.has(c.photo.key)" class="size-3.5" /></span>
        </button>
      </div>
    </div>
  </div>
</template>
