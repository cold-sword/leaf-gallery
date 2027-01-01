<script setup lang="ts">
import { AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle } from 'reka-ui'
import { pending } from '@/lib/confirm'
import { t } from '@/lib/i18n'
</script>

<template>
  <AlertDialogRoot :open="!!pending" @update:open="(v) => !v && pending?.resolve(false)">
    <AlertDialogPortal>
      <AlertDialogOverlay class="anim-fade fixed inset-0 z-[70] bg-leaf-950/35 backdrop-blur-sm dark:bg-black/55" />
      <AlertDialogContent class="leaf-pop anim-pop fixed top-1/2 left-1/2 z-[70] w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 p-6 outline-none">
        <AlertDialogTitle class="text-lg font-semibold">{{ pending?.title }}</AlertDialogTitle>
        <AlertDialogDescription class="mt-2 text-sm leading-relaxed text-mute dark:text-mute-dark">{{ pending?.text }}</AlertDialogDescription>
        <div class="mt-6 flex justify-end gap-2">
          <AlertDialogCancel class="leaf-btn leaf-btn-ghost fx-glass leaf-btn-sm">{{ t('取消') }}</AlertDialogCancel>
          <!-- 不用 AlertDialogAction：它会先触发关闭，被当成取消 -->
          <button type="button" class="leaf-btn leaf-btn-sm" :class="pending?.danger ? 'leaf-btn-danger' : 'leaf-btn-primary'" @click="pending?.resolve(true)">
            {{ pending?.ok ?? t('确定') }}
          </button>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
