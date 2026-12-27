<script setup lang="ts">
import LeafMark from '@/leaf/LeafMark.vue'

defineProps<{ title: string; text?: string }>()
</script>

<template>
  <div class="flex flex-col items-center px-6 py-20 text-center">
    <LeafMark class="size-16!" />
    <h2 class="mt-6 text-lg font-semibold">{{ title }}</h2>
    <p v-if="text" class="mt-2 max-w-sm text-sm leading-relaxed text-mute dark:text-mute-dark">{{ text }}</p>
    <div class="mt-6 flex flex-wrap justify-center gap-3"><slot /></div>
  </div>
</template>
