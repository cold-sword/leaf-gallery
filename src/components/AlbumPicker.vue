<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { FolderHeart, Plus } from '@lucide/vue'
import { api, call } from '@/api/client'
import Modal from '@/ui/Modal.vue'
import AlbumDialog from './AlbumDialog.vue'
import { t } from '@/lib/i18n'

defineProps<{ count: number }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ pick: [key: string] }>()
const creating = ref(false)

const { data } = useQuery({ queryKey: ['albums'], queryFn: () => call(api.GET('/albums')), enabled: open })
// 智能相册按规则自动收录，不能手动添加
const albums = computed(() => data.value?.data.filter((a) => !a.is_smart) ?? [])
function pick(key: string) {
  open.value = false
  emit('pick', key)
}
</script>

<template>
  <Modal v-model:open="open" :title="t('把 {n} 张图片加入相册', { n: count })">
    <ul class="-mx-2 max-h-80 overflow-y-auto">
      <li><button type="button" class="menu-item py-2.5 font-medium text-leaf-700 dark:text-leaf-300" @click="creating = true"><Plus class="size-5" />{{ t('新建相册') }}</button></li>
      <li v-for="a in albums" :key="a.key">
        <button type="button" class="menu-item py-2" @click="pick(a.key)">
          <img v-if="a.cover?.thumbnail" :src="a.cover.thumbnail" alt="" class="size-9 rounded-lg object-cover">
          <span v-else class="flex size-9 items-center justify-center rounded-lg bg-leaf-100 dark:bg-leaf-900/50"><FolderHeart class="size-4" /></span>
          <span class="min-w-0 flex-1 truncate">{{ a.name }}</span>
          <span class="text-xs text-mute tabular-nums dark:text-mute-dark">{{ a.photo_count }}</span>
        </button>
      </li>
    </ul>
    <AlbumDialog v-model:open="creating" @saved="pick" />
  </Modal>
</template>
