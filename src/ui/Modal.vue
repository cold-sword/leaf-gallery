<script setup lang="ts">
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { X } from '@lucide/vue'
import { t } from '@/lib/i18n'

defineProps<{ title: string; description?: string }>()
const open = defineModel<boolean>('open', { required: true })
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="anim-fade fixed inset-0 z-50 bg-leaf-950/35 backdrop-blur-sm dark:bg-black/55" />
      <DialogContent
        class="leaf-pop anim-pop fixed top-1/2 left-1/2 z-50 max-h-[88dvh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-6 outline-none"
        :aria-describedby="description ? undefined : ''"
      >
        <div class="mb-5 flex items-start justify-between gap-4">
          <div>
            <DialogTitle class="text-lg font-semibold">{{ title }}</DialogTitle>
            <DialogDescription v-if="description" class="mt-1 text-sm text-mute dark:text-mute-dark">{{ description }}</DialogDescription>
          </div>
          <DialogClose class="icon-btn -mt-1 -mr-2" :aria-label="t('关闭')"><X class="size-4.5" /></DialogClose>
        </div>
        <slot />
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
