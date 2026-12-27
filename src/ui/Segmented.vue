<script setup lang="ts" generic="K extends string">
defineProps<{ options: readonly { key: K; label: string }[]; label: string }>()
const value = defineModel<K>({ required: true })
</script>

<template>
  <div class="fx-glass flex rounded-xl p-1" role="radiogroup" :aria-label="label">
    <button v-for="o in options" :key="o.key" type="button" role="radio" :aria-checked="value === o.key" class="h-9 rounded-lg px-4 text-sm font-medium" :class="value === o.key ? 'bg-leaf-700 text-white dark:bg-leaf-400 dark:text-leaf-950' : 'hover:bg-leaf-600/10'" @click="value = o.key">{{ o.label }}</button>
  </div>
</template>
