<script setup lang="ts">
import { computed, ref } from 'vue'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { Check, ChevronDown, CircleAlert, Copy, Link, Plus, RotateCw, X } from '@lucide/vue'
import Captcha from '@/ui/Captcha.vue'
import LinkCopy from './LinkCopy.vue'
import UrlDialog from './UrlDialog.vue'
import { user } from '@/lib/session'
import { active, clearFinished, drawerOpen, finished, pickFiles, remove, retry, submitCaptcha, uploads, urlDialogOpen, waitingCaptcha, type UploadItem } from '@/lib/uploader'
import { bytes, copy, LINK_FORMATS, type LinkFormat } from '@/lib/format'
import { t } from '@/lib/i18n'

const expanded = ref<number | null>(null)
const token = ref('')
const captcha = ref<InstanceType<typeof Captcha>>()
const sending = ref(false)
const waiting = computed(() => uploads.value.filter((u) => u.status === 'captcha').length)

const title = computed(() => active.value ? t('正在上传，还剩 {active} 张', { active: active.value }) : waiting.value ? t('{waiting} 张等待验证', { waiting: waiting.value }) : finished.value.length ? t('已上传 {n} 张', { n: finished.value.length }) : t('上传图片'))

async function verify() {
  if (!token.value || sending.value) return
  sending.value = true
  await submitCaptcha(token.value)
  sending.value = false
  await captcha.value?.refresh()
}

function status(u: UploadItem) {
  if (u.status === 'done') return u.result?.reused ? t('图库里已有这张图片') : bytes(u.result?.size ?? u.file.size)
  if (u.status === 'error') return u.error
  if (u.url && u.status === 'uploading') return t('正在下载')
  if (u.status === 'uploading') return t('{percent}%，共 {size}', { percent: Math.round(u.progress * 100), size: bytes(u.file.size) })
  return { captcha: t('等待验证'), processing: t('正在处理'), queued: t('排队中') }[u.status]
}
const copyAll = (f: LinkFormat) => copy([...finished.value].reverse().map((u) => u.result!.links[f]).join('\n'), t('已复制 {n} 条', { n: finished.value.length }))
</script>

<template>
  <DialogRoot v-model:open="drawerOpen" :modal="false">
    <DialogPortal>
      <DialogContent
        class="leaf-pop upload-drawer fixed inset-x-2 bottom-[max(.5rem,env(safe-area-inset-bottom))] z-[45] flex max-h-[75dvh] flex-col overflow-hidden rounded-3xl outline-none
               sm:inset-x-auto sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-96"
        aria-describedby="" @interact-outside.prevent @open-auto-focus.prevent
      >
        <div class="flex items-center justify-between gap-2 py-3 pr-3 pl-5">
          <DialogTitle class="font-semibold">{{ title }}</DialogTitle>
          <div class="flex">
            <button v-if="user" type="button" class="icon-btn" :aria-label="t('从网址上传')" @click="urlDialogOpen = true"><Link class="size-4.5" /></button>
            <button type="button" class="icon-btn" :aria-label="t('添加图片')" @click="pickFiles"><Plus class="size-5" /></button>
            <DialogClose class="icon-btn" :aria-label="t('收起')"><X class="size-5" /></DialogClose>
          </div>
        </div>

        <div v-if="waitingCaptcha" class="mx-4 mb-3 rounded-2xl bg-leaf-600/8 p-3.5 dark:bg-leaf-300/8">
          <p class="mb-2.5 text-sm">{{ t('未登录时，每张图片都要验证一次。') }}<RouterLink to="/login" class="font-medium text-leaf-700 underline underline-offset-4 dark:text-leaf-300">{{ t('登录后可批量上传') }}</RouterLink></p>
          <Captcha ref="captcha" v-model="token" @enter="verify" />
          <button type="button" class="leaf-btn leaf-btn-primary leaf-btn-sm mt-2.5 w-full" :disabled="!token || sending" @click="verify">{{ sending ? t('正在上传') : t('验证并上传这一张') }}</button>
        </div>

        <ul class="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-4">
          <li v-for="u in uploads" :key="u.id" class="overflow-hidden rounded-2xl border bg-white/50 dark:bg-white/[.03]">
            <div class="flex items-center gap-3 p-2.5">
              <div class="relative size-12 shrink-0 overflow-hidden rounded-xl bg-leaf-100 dark:bg-leaf-900/40">
                <img v-if="u.result?.links.thumbnail || u.preview" :src="u.result?.links.thumbnail || u.preview" alt="" class="size-full object-cover">
                <span v-if="u.status === 'done'" class="absolute right-0.5 bottom-0.5 flex size-4 items-center justify-center rounded-full bg-leaf-600 text-white"><Check class="size-3" /></span>
                <span v-else-if="u.status === 'error'" class="absolute inset-0 flex items-center justify-center bg-red-950/50 text-white"><CircleAlert class="size-5" /></span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="truncate text-sm font-medium">{{ u.result?.name || u.file.name }}</div>
                <div class="mt-0.5 text-xs" :class="u.status === 'error' ? 'text-red-600 dark:text-red-400' : 'text-mute dark:text-mute-dark'">{{ status(u) }}</div>
              </div>
              <template v-if="u.status === 'done'">
                <button type="button" class="icon-btn" :aria-label="t('复制链接')" @click="copy(u.result!.links.url, t('已复制链接'))"><Copy class="size-4" /></button>
                <button type="button" class="icon-btn" :aria-label="expanded === u.id ? t('收起其他格式') : t('其他格式')" :aria-expanded="expanded === u.id" @click="expanded = expanded === u.id ? null : u.id">
                  <ChevronDown class="size-4 transition-transform" :class="expanded === u.id && 'rotate-180'" />
                </button>
              </template>
              <template v-else>
                <button v-if="u.status === 'error'" type="button" class="icon-btn" :aria-label="t('重试')" @click="retry(u)"><RotateCw class="size-4" /></button>
                <!-- 服务器已经开始下载的不能取消 -->
                <button v-if="!u.url || u.status !== 'uploading'" type="button" class="icon-btn" :aria-label="u.status === 'error' ? t('移除') : t('取消')" @click="remove(u)"><X class="size-4" /></button>
              </template>
            </div>
            <div v-if="u.status === 'uploading' || u.status === 'processing'" class="h-0.5 bg-leaf-600/10">
              <div class="h-full origin-left bg-leaf-500 transition-transform duration-200" :class="(u.url || u.status === 'processing') && 'animate-pulse'" :style="{ transform: `scaleX(${u.url ? 1 : u.progress})` }" />
            </div>
            <div v-if="expanded === u.id && u.result" class="border-t p-2.5">
              <LinkCopy :links="u.result.links" />
              <button v-if="u.result.deletion_url" type="button" class="mt-2 w-full rounded-lg border border-amber-600/30 bg-amber-500/10 px-3 py-2 text-left text-xs leading-relaxed" @click="copy(u.result.deletion_url, t('已复制删除链接'))">
                {{ t('复制删除链接。这是以后删除这张图片的唯一方式，关闭页面后无法再找回。') }}
              </button>
            </div>
          </li>
          <li v-if="!uploads.length">
            <button type="button" class="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed py-14 text-sm text-mute hover:border-leaf-500/50 dark:text-mute-dark" @click="pickFiles">
              <Plus class="size-6" />{{ t('选择图片，或直接拖拽、粘贴到页面') }}
            </button>
          </li>
        </ul>

        <div v-if="finished.length" class="flex items-center gap-1 border-t px-4 py-2.5 text-xs">
          <span class="mr-1 text-mute dark:text-mute-dark">{{ t('全部复制') }}</span>
          <button v-for="f in LINK_FORMATS" :key="f.key" type="button" class="rounded-md px-1.5 py-1.5 font-medium text-leaf-700 hover:bg-leaf-600/10 dark:text-leaf-300" @click="copyAll(f.key)">{{ f.label }}</button>
          <button type="button" class="ml-auto rounded-md px-1.5 py-1.5 hover:bg-leaf-600/10" @click="clearFinished">{{ t('清除') }}</button>
        </div>
      </DialogContent>
      <DialogOverlay class="hidden" />
    </DialogPortal>
  </DialogRoot>
  <UrlDialog />
</template>

<style>
.upload-drawer[data-state="open"] { animation: drawer-in .35s cubic-bezier(.2, .8, .2, 1); }
.upload-drawer[data-state="closed"] { animation: fade-out .15s ease; }
@keyframes drawer-in { from { opacity: 0; transform: translateY(24px) } }
@media (min-width: 640px) { @keyframes drawer-in { from { opacity: 0; transform: translateX(32px) } } }
</style>
