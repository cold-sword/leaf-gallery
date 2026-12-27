<script setup lang="ts">
import { ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { FolderHeart, Plus, Sparkles } from '@lucide/vue'
import { api, call } from '@/api/client'
import AlbumDialog from '@/components/AlbumDialog.vue'
import Page from '@/components/Page.vue'
import Empty from '@/ui/Empty.vue'

const creating = ref(false)
const { data, error, isPending } = useQuery({ queryKey: ['albums'], queryFn: () => call(api.GET('/albums')) })
</script>

<template>
  <Page title="相册">
    <template #actions><button type="button" class="leaf-btn leaf-btn-primary leaf-btn-sm" @click="creating = true"><Plus class="size-4" />新建相册</button></template>
    <Empty v-if="error" title="相册读取失败" :text="error.message" />
    <Empty v-else-if="!isPending && !data?.data.length" title="还没有相册" text="把同一主题的图片放进相册，方便查找，也能整册分享。"><button type="button" class="leaf-btn leaf-btn-primary" @click="creating = true">新建相册</button></Empty>
    <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
      <template v-if="isPending"><li v-for="i in 5" :key="i" class="aspect-[4/5] animate-pulse rounded-2xl bg-leaf-600/10" /></template>
      <li v-for="a in data?.data" :key="a.key">
        <RouterLink :to="`/albums/${a.key}`" class="leaf-card group block overflow-hidden">
          <div class="aspect-square overflow-hidden bg-leaf-100 dark:bg-leaf-900/40">
            <img v-if="a.cover?.thumbnail" :src="a.cover.thumbnail" alt="" loading="lazy" class="size-full object-cover transition-transform duration-500 group-hover:scale-105">
            <span v-else class="flex size-full items-center justify-center text-leaf-600/40 dark:text-leaf-300/30"><FolderHeart class="size-10" /></span>
          </div>
          <div class="px-4 py-3">
            <div class="flex items-center gap-1.5 font-medium"><span class="truncate">{{ a.name }}</span><Sparkles v-if="a.is_smart" class="size-3.5 shrink-0 text-leaf-600 dark:text-leaf-400" aria-label="智能相册" /></div>
            <div class="mt-0.5 text-xs text-mute dark:text-mute-dark">{{ a.photo_count }} 张</div>
          </div>
        </RouterLink>
      </li>
    </ul>
    <AlbumDialog v-model:open="creating" @saved="(k) => $router.push(`/albums/${k}`)" />
  </Page>
</template>
