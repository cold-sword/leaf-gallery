<script setup lang="ts">
defineProps<{ title: string; text?: string | null }>()
</script>

<template>
  <main class="mx-auto min-h-[80vh] max-w-7xl px-4 pt-28 pb-28 sm:px-6">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div class="min-w-0">
        <h1 class="truncate text-2xl font-bold tracking-tight sm:text-3xl">{{ title }}</h1>
        <p v-if="text" class="mt-1.5 max-w-2xl text-sm text-mute dark:text-mute-dark">{{ text }}</p>
      </div>
      <div class="flex flex-wrap gap-2"><slot name="actions" /></div>
    </div>
    <slot />
  </main>
</template>
