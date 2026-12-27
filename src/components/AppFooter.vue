<script setup lang="ts">
import { computed } from 'vue'
import { site, siteName } from '@/lib/session'

const footer = computed(() => site.value?.footer)
</script>

<template>
  <footer class="relative z-[1] border-t">
    <div class="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:px-6 py-8 text-sm text-mute sm:flex-row dark:text-mute-dark">
      <span>{{ footer?.copyright || `© ${new Date().getFullYear()} ${siteName}` }}</span>
      <div class="flex flex-wrap justify-center gap-x-6 gap-y-2">
        <a v-for="l in footer?.links" :key="l.url" :href="l.url" class="hover:text-leaf-700 dark:hover:text-leaf-300">{{ l.name }}</a>
        <a v-if="footer?.icp_number" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener" class="hover:text-leaf-700 dark:hover:text-leaf-300">{{ footer.icp_number }}</a>
      </div>
    </div>
  </footer>
</template>
