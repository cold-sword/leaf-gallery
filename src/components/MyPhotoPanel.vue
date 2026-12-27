<script setup lang="ts">
/** 查看器信息栏：自己的图片 */
import { computed, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { Download, FolderPlus, ImageUp, Share2, Trash2, X } from '@lucide/vue'
import { api, call } from '@/api/client'
import type { PhotoDetail } from '@/api/types'
import { confirm } from '@/lib/confirm'
import { bytes, dateTime } from '@/lib/format'
import { queryClient } from '@/lib/query'
import { site } from '@/lib/session'
import { toast } from '@/lib/toast'
import LinkCopy from './LinkCopy.vue'

const props = defineProps<{ detail: PhotoDetail | undefined }>()
defineEmits<{ album: []; share: []; delete: []; open: [key: string] }>()

const similarFor = ref('')
const name = ref('')
const description = ref('')
const tag = ref('')
const listed = ref<boolean | null>(null)
watch(() => props.detail, async (d) => {
  name.value = d?.name ?? ''
  description.value = d?.description ?? ''
  listed.value = null
  if (d?.key !== similarFor.value) similarFor.value = ''
  if (!d || site.value?.explore_access === 'off') return
  try {
    const s = await call(api.GET('/photos/{key}/listing', { params: { path: { key: d.key } } }))
    if (props.detail?.key === d.key) listed.value = s.listed
  } catch { /* 读不到就不显示开关 */ }
}, { immediate: true })

async function patch(body: { name?: string; description?: string | null; tags?: string[] }) {
  const key = props.detail!.key
  try {
    await call(api.PATCH('/photos/{key}', { params: { path: { key } }, body }))
    await queryClient.invalidateQueries({ queryKey: ['photo', key] })
    if (body.name) void queryClient.invalidateQueries({ queryKey: ['photos'] })
    toast.ok('已保存')
  } catch (e) {
    toast.error(e)
    name.value = props.detail?.name ?? ''
    description.value = props.detail?.description ?? ''
  }
}
function saveName() {
  const v = name.value.trim()
  if (!v) name.value = props.detail!.name
  else if (v !== props.detail!.name) void patch({ name: v })
}
function saveDescription() {
  const v = description.value.trim() || null
  if (v !== (props.detail!.description || null)) void patch({ description: v })
}
const tags = computed(() => props.detail?.tags.map((t) => t.name) ?? [])
function addTag() {
  const v = tag.value.trim()
  tag.value = ''
  if (v && !tags.value.includes(v)) void patch({ tags: [...tags.value, v] })
}

const key = computed(() => props.detail?.key ?? '')
const { data: stats } = useQuery({
  queryKey: ['photo-stats', key],
  queryFn: () => call(api.GET('/photos/{key}/stats', { params: { path: { key: key.value } } })),
  enabled: () => !!key.value,
})
// 查找相似图片要比对整个图库，点了才查
const similar = useQuery({
  queryKey: ['photo', key, 'similar'],
  queryFn: () => call(api.GET('/photos/{key}/similar', { params: { path: { key: key.value } } })),
  enabled: () => !!key.value && similarFor.value === key.value,
})

const replacing = ref(false)
function replace() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*,.heic,.heif'
  input.onchange = async () => {
    const file = input.files?.[0]
    const old = props.detail
    if (!file || !old) return
    if (!await confirm({ title: '用新图片替换这张？', text: `将换成“${file.name}”。原来的图片内容会被覆盖，不能恢复。`, ok: '替换', danger: true })) return
    replacing.value = true
    const params = { path: { key: old.key } }
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('revision', String(old.revision))
      await call(api.POST('/photos/{key}/replacement', { params, body: form as never, bodySerializer: (b) => b as unknown as FormData }))
      const now = await call(api.GET('/photos/{key}', { params }))
      if (old.links && now.links && now.links.url !== old.links.url) toast.info('已替换。外链地址有变化，请重新复制')
      else toast.ok('已替换。外链地址不变，缓存更新可能要等一会儿')
    } catch (e) {
      toast.error(e)
    } finally {
      replacing.value = false
      void queryClient.invalidateQueries({ queryKey: ['photo', old.key] })
      void queryClient.invalidateQueries({ queryKey: ['photos'] })
    }
  }
  input.click()
}

async function toggleListed() {
  const next = !listed.value
  try {
    const r = await call(api.PUT('/photos/{key}/listing', { params: { path: { key: props.detail!.key } }, body: { listed: next } }))
    listed.value = r.listed
    void queryClient.invalidateQueries({ queryKey: ['explore'] })
    toast.ok(r.listed ? '已公开到广场' : '已从广场撤下')
  } catch (e) {
    toast.error(e)
  }
}
</script>

<template>
  <div v-if="!detail" class="space-y-3" aria-hidden="true"><div v-for="i in 6" :key="i" class="h-9 animate-pulse rounded-lg bg-white/5" /></div>
  <div v-else class="space-y-6 text-sm">
    <div class="space-y-2">
      <input v-model="name" class="leaf-input font-medium" aria-label="图片名称" @blur="saveName" @keydown.enter="($event.target as HTMLElement).blur()">
      <textarea v-model="description" class="leaf-input" rows="2" placeholder="添加描述" aria-label="图片描述" @blur="saveDescription" />
    </div>
    <div class="grid grid-cols-5 gap-0.5 text-xs">
      <a v-if="detail.links" :href="detail.links.url" target="_blank" rel="noopener" class="flex flex-col items-center gap-1.5 rounded-xl py-2.5 hover:bg-white/8"><Download class="size-5" />原图</a>
      <button type="button" class="flex flex-col items-center gap-1.5 rounded-xl py-2.5 hover:bg-white/8" @click="$emit('album')"><FolderPlus class="size-5" />加入相册</button>
      <button type="button" class="flex flex-col items-center gap-1.5 rounded-xl py-2.5 hover:bg-white/8" @click="$emit('share')"><Share2 class="size-5" />分享</button>
      <button type="button" class="flex flex-col items-center gap-1.5 rounded-xl py-2.5 hover:bg-white/8" :disabled="replacing" @click="replace"><ImageUp class="size-5" :class="replacing && 'animate-pulse'" />{{ replacing ? '替换中' : '替换' }}</button>
      <button type="button" class="flex flex-col items-center gap-1.5 rounded-xl py-2.5 text-red-300 hover:bg-red-400/10" @click="$emit('delete')"><Trash2 class="size-5" />删除</button>
    </div>
    <LinkCopy v-if="detail.links" :links="detail.links" />
    <p v-else class="rounded-xl bg-amber-400/10 p-3 text-amber-200">{{ detail.blocked_reason || '这张图片暂时没有可用的链接' }}</p>
    <div>
      <h3 class="mb-2 font-medium">标签</h3>
      <div class="flex flex-wrap gap-1.5">
        <span v-for="t in tags" :key="t" class="inline-flex items-center gap-1 rounded-full bg-leaf-300/15 py-1 pr-1.5 pl-3 text-xs text-leaf-200">
          {{ t }}<button type="button" class="rounded-full p-0.5 hover:bg-white/15" :aria-label="`移除标签 ${t}`" @click="patch({ tags: tags.filter((x) => x !== t) })"><X class="size-3" /></button>
        </span>
        <input v-model="tag" class="w-28 rounded-full border border-white/15 bg-transparent px-3 py-1 text-xs placeholder:text-mute-dark" placeholder="添加标签" aria-label="添加标签" maxlength="32" @keydown.enter="addTag" @blur="addTag">
      </div>
    </div>
    <button v-if="listed !== null" type="button" role="switch" :aria-checked="listed" class="flex w-full items-center justify-between gap-4 rounded-xl bg-white/5 px-3.5 py-3 text-left" @click="toggleListed">
      <span>公开到广场<span class="mt-0.5 block text-xs text-mute-dark">所有人都能在图片广场看到它</span></span>
      <span class="flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors" :class="listed ? 'bg-leaf-500' : 'bg-white/20'"><span class="size-5 rounded-full bg-white transition-transform" :class="listed && 'translate-x-4'" /></span>
    </button>
    <div>
      <button v-if="similarFor !== detail.key" type="button" class="w-full rounded-xl bg-white/5 px-3.5 py-3 text-left hover:bg-white/8" @click="similarFor = detail.key">查找相似图片</button>
      <template v-else>
        <h3 class="mb-2 font-medium">相似图片</h3>
        <p v-if="similar.isPending.value" class="text-xs text-mute-dark">正在查找</p>
        <p v-else-if="similar.error.value" class="text-xs text-red-300">{{ similar.error.value.message }}</p>
        <p v-else-if="!similar.data.value?.data.length" class="text-xs text-mute-dark">没有找到相似的图片</p>
        <ul v-else class="grid grid-cols-3 gap-2">
          <li v-for="s in similar.data.value.data" :key="s.key">
            <button type="button" class="relative block aspect-square w-full overflow-hidden rounded-lg bg-white/5" :aria-label="`查看 ${s.name}`" @click="$emit('open', s.key)">
              <img v-if="s.thumbnail" :src="s.thumbnail" alt="" class="size-full object-cover">
              <span v-if="s.kind === 'identical'" class="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-[10px]">完全相同</span>
            </button>
          </li>
        </ul>
      </template>
    </div>
    <dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-xs">
      <template v-if="detail.width"><dt class="text-mute-dark">尺寸</dt><dd class="text-right">{{ detail.width }} × {{ detail.height }}</dd></template>
      <dt class="text-mute-dark">大小</dt><dd class="text-right">{{ bytes(detail.size) }}，{{ detail.ext.toUpperCase() }}</dd>
      <dt class="text-mute-dark">上传时间</dt><dd class="text-right">{{ dateTime(detail.created_at) }}</dd>
      <template v-if="detail.taken_at"><dt class="text-mute-dark">拍摄时间</dt><dd class="text-right">{{ dateTime(detail.taken_at) }}</dd></template>
      <template v-if="detail.expires_at"><dt class="text-mute-dark">到期时间</dt><dd class="text-right">{{ dateTime(detail.expires_at) }}</dd></template>
      <template v-if="stats && (stats.collecting || stats.totals.requests)"><dt class="text-mute-dark">近 30 天访问</dt><dd class="text-right">{{ stats.totals.requests.toLocaleString('zh-CN') }} 次，{{ bytes(stats.totals.bytes) }}</dd></template>
      <dt class="text-mute-dark">存储</dt><dd class="text-right">{{ detail.storage.name }}</dd>
    </dl>
  </div>
</template>
