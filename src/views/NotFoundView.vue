<script setup lang="ts">
import LeafField from '@/leaf/LeafField.vue'
import Empty from '@/ui/Empty.vue'
import { t } from '@/lib/i18n'
</script>

<template>
  <main class="relative flex min-h-dvh items-center justify-center" data-leaf="fall">
    <LeafField />
    <Empty class="relative z-[1]" :title="t('这里什么都没有')" :text="t('页面可能已经移走，或者地址写错了。')"><RouterLink to="/" class="leaf-btn leaf-btn-primary">{{ t('回到首页') }}</RouterLink></Empty>
  </main>
</template>
