<script setup lang="ts">
import { Copy } from '@lucide/vue'
import { copy, LINK_FORMATS, type LinkFormat } from '@/lib/format'
import { t } from '@/lib/i18n'

defineProps<{ links: Partial<Record<LinkFormat, string | null>> }>()
</script>

<template>
  <div class="space-y-1.5">
    <template v-for="f in LINK_FORMATS" :key="f.key">
      <button v-if="links[f.key]" type="button" class="group flex w-full items-center gap-2 rounded-lg border bg-white/60 px-2.5 py-2 text-left text-xs hover:border-leaf-500/50 dark:bg-white/[.04]"
              :aria-label="t('复制{label}', { label: f.label })" @click="copy(links[f.key]!, t('已复制{label}', { label: f.label }))">
        <span class="w-16 shrink-0 font-medium text-leaf-700 dark:text-leaf-300">{{ f.label }}</span>
        <span class="min-w-0 flex-1 truncate font-mono text-mute dark:text-mute-dark">{{ links[f.key] }}</span>
        <Copy class="size-3.5 shrink-0 opacity-50 group-hover:opacity-100" />
      </button>
    </template>
  </div>
</template>
