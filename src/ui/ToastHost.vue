<script setup lang="ts">
import { CircleAlert, CircleCheck, Info } from '@lucide/vue'
import { dismiss, toasts } from '@/lib/toast'

const icons = { ok: CircleCheck, error: CircleAlert, info: Info }
</script>

<template>
  <Teleport to="body">
    <div class="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      <TransitionGroup name="toast">
        <button v-for="t in toasts" :key="t.id" type="button" class="leaf-pop pointer-events-auto flex max-w-md items-center gap-2.5 px-4 py-2.5 text-left text-sm" @click="dismiss(t.id)">
          <component :is="icons[t.kind]" class="size-4.5 shrink-0" :class="t.kind === 'error' ? 'text-red-600 dark:text-red-400' : 'text-leaf-600 dark:text-leaf-400'" />
          {{ t.text }}
        </button>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style>
.toast-enter-active, .toast-leave-active { transition: opacity .25s ease, translate .25s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; translate: 0 12px; }
</style>
