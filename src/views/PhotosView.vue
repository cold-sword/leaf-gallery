<script setup lang="ts">
import { Link, Trash2 } from '@lucide/vue'
import Gallery from '@/components/Gallery.vue'
import Page from '@/components/Page.vue'
import { urlDialogOpen } from '@/lib/uploader'
import { t } from '@/lib/i18n'
</script>

<template>
  <Page :title="t('我的图片')">
    <template #actions>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="urlDialogOpen = true"><Link class="size-4" />{{ t('从网址上传') }}</button>
      <RouterLink to="/trash" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass"><Trash2 class="size-4" />{{ t('最近删除') }}</RouterLink>
    </template>
    <Gallery />
  </Page>
</template>
