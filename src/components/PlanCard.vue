<script setup lang="ts">
/** 助手提出的操作计划，确认后才执行 */
import { computed, onBeforeUnmount, ref } from 'vue'
import { useQueries } from '@tanstack/vue-query'
import { api, call } from '@/api/client'
import type { ChatPlan } from '@/api/types'
import { queryClient } from '@/lib/query'
import { toast } from '@/lib/toast'
import { t } from '@/lib/i18n'

const props = defineProps<{ plan: ChatPlan }>()
const emit = defineEmits<{ changed: [] }>()

type Operation = ChatPlan['operations'][number]
function describe(o: Operation): string {
  switch (o.tool) {
    case 'create_album': return t('新建相册“{name}”', { name: o.name })
    case 'add_to_album': return t('把 {n} 张图片加入相册“{album_name}”', { n: o.count, album_name: o.album_name })
    case 'remove_from_album': return t('把 {n} 张图片移出相册“{album_name}”', { n: o.count, album_name: o.album_name })
    case 'add_tags': return t('给 {n} 张图片添加标签：{tags}', { n: o.count, tags: o.tags.join(', ') })
    case 'remove_tags': return t('从 {n} 张图片去掉标签：{tags}', { n: o.count, tags: o.tags.join(', ') })
    case 'move_to_trash': return t('把 {n} 张图片移到“最近删除”，外链会失效', { n: o.count })
  }
}
const destructive = computed(() => props.plan.operations.some((o) => o.tool === 'move_to_trash'))

const now = ref(Date.now())
const timer = setInterval(() => { now.value = Date.now() }, 10_000)
onBeforeUnmount(() => clearInterval(timer))
const state = computed(() => (props.plan.state === 'pending' && new Date(props.plan.expires_at).getTime() < now.value ? 'expired' : props.plan.state))
const LABEL = { confirmed: t('已执行'), cancelled: t('已取消'), expired: t('已失效，需要的话请重新提出') }

// 确认前让用户看到涉及哪些图片
const keys = computed(() => [...new Set(props.plan.operations.flatMap((o) => ('keys' in o ? o.keys : [])))])
const previews = useQueries({
  queries: computed(() => (state.value === 'pending' ? keys.value.slice(0, 8) : []).map((key) => ({
    queryKey: ['photo', key],
    queryFn: () => call(api.GET('/photos/{key}', { params: { path: { key } } })),
  }))),
})

const busy = ref(false)
async function run(ok: boolean) {
  busy.value = true
  try {
    if (ok) {
      await call(api.POST('/ai/chat/confirm', { body: { plan_key: props.plan.plan_key } }))
      toast.ok(destructive.value ? t('已提交，图片会陆续移走') : t('已执行'))
      for (const k of ['photos', 'photo', 'albums', 'trash']) void queryClient.invalidateQueries({ queryKey: [k] })
    } else {
      await call(api.POST('/ai/chat/plans/{key}/cancellations', { params: { path: { key: props.plan.plan_key } } }))
    }
  } catch (e) {
    toast.error(e)
  } finally {
    busy.value = false
    emit('changed')
  }
}
</script>

<template>
  <div class="leaf-card mt-3 p-4 text-sm">
    <ul class="space-y-1.5 font-medium"><li v-for="(o, i) in plan.operations" :key="i">{{ describe(o) }}</li></ul>
    <div v-if="previews.length" class="mt-3 flex flex-wrap items-center gap-1.5">
      <template v-for="(p, i) in previews" :key="i">
        <img v-if="p.data?.links?.thumbnail" :src="p.data.links.thumbnail" :alt="p.data.name" :title="p.data.name" class="size-12 rounded-lg object-cover">
        <span v-else class="size-12 rounded-lg bg-leaf-600/15" />
      </template>
      <span v-if="keys.length > previews.length" class="px-1 text-xs text-mute dark:text-mute-dark">+{{ keys.length - previews.length }}</span>
    </div>
    <div v-if="state === 'pending'" class="mt-4 flex gap-2">
      <button type="button" class="leaf-btn leaf-btn-sm" :class="destructive ? 'leaf-btn-danger' : 'leaf-btn-primary'" :disabled="busy" @click="run(true)">{{ t('确认执行') }}</button>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" :disabled="busy" @click="run(false)">{{ t('取消') }}</button>
    </div>
    <p v-else class="mt-2 text-xs text-mute dark:text-mute-dark">{{ LABEL[state] }}</p>
  </div>
</template>
