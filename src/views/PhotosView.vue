<script setup lang="ts">
import { Link, Trash2 } from '@lucide/vue'
import Gallery from '@/components/Gallery.vue'
import Page from '@/components/Page.vue'
import { urlDialogOpen } from '@/lib/uploader'
</script>

<template>
  <Page title="我的图片">
    <template #actions>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="urlDialogOpen = true"><Link class="size-4" />从网址上传</button>
      <RouterLink to="/trash" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass"><Trash2 class="size-4" />最近删除</RouterLink>
    </template>
    <Gallery />
  </Page>
</template>
