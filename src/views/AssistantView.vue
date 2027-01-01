<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useRoute, useRouter } from 'vue-router'
import { ArrowUp, History, Images, Plus, Square, Trash2, X } from '@lucide/vue'
import { api, ApiError, call, stream } from '@/api/client'
import Page from '@/components/Page.vue'
import PlanCard from '@/components/PlanCard.vue'
import LeafMark from '@/leaf/LeafMark.vue'
import { scope } from '@/lib/ai'
import { confirm } from '@/lib/confirm'
import { queryClient } from '@/lib/query'
import { user } from '@/lib/session'
import { toast } from '@/lib/toast'
import Empty from '@/ui/Empty.vue'
import { t } from '@/lib/i18n'

const route = useRoute()
const router = useRouter()
// 对话标识放在查询参数里：切换对话时页面不会重建，正在接收的回复不中断
const current = computed(() => String(route.query.c ?? ''))
const open = (key: string) => { listOpen.value = false; return router.replace({ query: key ? { c: key } : {} }) }

/** 正在发送的一轮，完成后以服务器保存的内容为准 */
const draft = ref<{ key: string; text: string; reply: string } | null>(null)

const listOpen = ref(false)
const list = useQuery({ queryKey: ['ai-conversations'], queryFn: () => call(api.GET('/ai/conversations')), retry: false })
const conversation = useQuery({
  queryKey: ['ai-conversation', current],
  queryFn: () => call(api.GET('/ai/conversations/{key}', { params: { path: { key: current.value } } })),
  enabled: () => !!current.value,
  staleTime: 0,
  // 离开过页面时，上一条可能还在处理
  refetchInterval: (q) => (!draft.value && q.state.data?.messages.some((m) => m.pending) ? 2000 : false),
})
const { data } = conversation
// 对话已被删除或清理
watch(conversation.error, (e) => { if (e instanceof ApiError && e.status === 404) void open('') })

const text = ref('')
let abort: AbortController | null = null
const live = computed(() => (draft.value && draft.value.key === current.value ? draft.value : null))
const messages = computed(() => {
  const all = (data.value?.key === current.value && data.value.messages) || []
  // 服务器可能已经存下这一轮的提问，避免重复显示
  return live.value ? all.filter((m) => !m.pending) : all
})
const waiting = computed(() => !live.value && messages.value.some((m) => m.pending))

const prompts = computed(() => {
  const own = user.value?.preferences.ai?.prompts ?? []
  return own.length ? own.slice(0, 6) : [t('找出上个月上传的图片'), t('哪些图片还没有标签？'), t('把名字里带“截图”的图片放进一个新相册')].map((x) => ({ title: x, text: x }))
})

const box = ref<HTMLTextAreaElement>()
const bottom = () => nextTick(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
watch([() => messages.value.length, () => live.value?.text], bottom)
watch(() => live.value?.reply, () => {
  // 用户往上翻看时不打扰
  if (document.documentElement.scrollHeight - innerHeight - scrollY < 200) void bottom()
})

async function send(content = text.value) {
  const message = content.trim()
  if (!message || draft.value || waiting.value) return
  const keys = scope.value
  text.value = ''
  const turn = ref({ key: current.value, text: message, reply: '' })
  draft.value = turn.value
  abort = new AbortController()
  let started = false
  try {
    if (!turn.value.key) {
      const key = (await call(api.POST('/ai/conversations'))).key
      turn.value.key = key
      await open(key)
    }
    const body = {
      message,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      scope_label: keys.length ? t('选中的 {n} 张图片', { n: keys.length }) : t('整个图库'),
      ...(keys.length ? { selection: { keys } } : {}),
    }
    for await (const { event, data: d } of stream(`/ai/conversations/${turn.value.key}/messages`, body, abort.signal)) {
      started = true
      if (event === 'text_delta') turn.value.reply += String(d.text ?? '')
      else if (event === 'error') toast.error(String(d.message || t('回复失败，请重试')))
    }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast.error(e)
    // 没有开始处理的消息还给输入框
    if (!started && !text.value) text.value = message
  } finally {
    abort = null
    await queryClient.invalidateQueries({ queryKey: ['ai-conversation', turn.value.key] })
    draft.value = null
    void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
  }
}
const stop = () => abort?.abort()

async function remove(key: string) {
  if (!await confirm({ title: t('删除这个对话？'), text: t('只删除聊天记录，图片不受影响。'), ok: t('删除'), danger: true })) return
  try {
    await call(api.DELETE('/ai/conversations/{key}', { params: { path: { key } } }))
    if (key === current.value) await open('')
  } catch (e) {
    toast.error(e)
  }
  void queryClient.invalidateQueries({ queryKey: ['ai-conversations'] })
}

function onEnter(e: KeyboardEvent) {
  // 输入法选字时的回车不发送
  if (e.shiftKey || e.isComposing) return
  e.preventDefault()
  void send()
}
/** 只识别 **加粗**，其余按纯文本显示 */
const parts = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => ({ text: x, bold: i % 2 === 1 }))
</script>

<template>
  <Page :title="t('图库助手')" :text="t('用一句话查找和整理图片。涉及改动时会先列出计划，你确认后才执行。')">
    <template #actions>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass lg:hidden" :aria-expanded="listOpen" @click="listOpen = !listOpen"><History class="size-4" />{{ t('历史对话') }}</button>
      <button type="button" class="leaf-btn leaf-btn-ghost leaf-btn-sm fx-glass" @click="open(''); box?.focus()"><Plus class="size-4" />{{ t('新对话') }}</button>
    </template>

    <Empty v-if="list.error.value" :title="t('助手暂时不可用')" :text="list.error.value.message"><button type="button" class="leaf-btn leaf-btn-primary" @click="list.refetch()">{{ t('重试') }}</button></Empty>
    <div v-else class="grid items-start gap-6 lg:grid-cols-[15rem_1fr]">
      <aside class="lg:sticky lg:top-28" :class="!listOpen && 'max-lg:hidden'" :aria-label="t('历史对话')">
        <p v-if="list.data.value && !list.data.value.length" class="px-3 py-2 text-sm text-mute dark:text-mute-dark">{{ t('还没有对话') }}</p>
        <ul class="max-h-[60dvh] space-y-0.5 overflow-y-auto">
          <li v-for="c in list.data.value" :key="c.key" class="group flex items-center rounded-xl" :class="c.key === current ? 'bg-leaf-600/15 dark:bg-leaf-300/15' : 'hover:bg-leaf-600/10'">
            <button type="button" class="min-w-0 flex-1 truncate px-3 py-2.5 text-left text-sm" :aria-current="c.key === current" @click="open(c.key)">{{ c.title || t('新对话') }}</button>
            <button type="button" class="icon-btn mr-1 size-8 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100" :aria-label="t('删除对话 {title}', { title: c.title })" @click="remove(c.key)"><Trash2 class="size-4" /></button>
          </li>
        </ul>
      </aside>

      <section class="flex min-h-[calc(100dvh-17rem)] min-w-0 flex-col">
        <div class="flex-1 space-y-6 pb-6" aria-live="polite">
          <div v-if="current && conversation.isPending.value && !live" class="space-y-4"><div v-for="i in 3" :key="i" class="h-14 animate-pulse rounded-2xl bg-leaf-600/10" /></div>
          <div v-else-if="!messages.length && !live" class="flex flex-col items-center py-12 text-center">
            <LeafMark class="size-14!" />
            <p class="mt-5 text-lg font-semibold">{{ t('想找什么，或者想怎么整理？') }}</p>
            <div class="mt-6 flex w-full max-w-xl flex-wrap justify-center gap-2">
              <button v-for="p in prompts" :key="p.title" type="button" class="leaf-card max-w-full px-4 py-2.5 text-sm" @click="text = p.text; box?.focus()">{{ p.title }}</button>
            </div>
          </div>
          <template v-for="m in messages" :key="m.id">
            <div v-if="m.role === 'user'" class="ml-auto w-fit max-w-[85%]">
              <p class="rounded-2xl rounded-br-md bg-leaf-700 px-4 py-2.5 whitespace-pre-wrap break-words text-white dark:bg-leaf-400 dark:text-leaf-950">{{ m.content }}</p>
              <p v-if="m.selection && m.scope_label" class="mt-1 text-right text-xs text-mute dark:text-mute-dark">{{ m.scope_label }}</p>
            </div>
            <div v-else class="max-w-[95%]">
              <p v-if="m.content" class="leading-relaxed whitespace-pre-wrap break-words"><component :is="x.bold ? 'strong' : 'span'" v-for="(x, i) in parts(m.content)" :key="i">{{ x.text }}</component></p>
              <p v-if="m.status !== 'done'" class="text-sm" :class="m.status === 'failed' ? 'text-red-600 dark:text-red-400' : 'text-mute dark:text-mute-dark'">{{ m.status === 'failed' ? m.error || t('回复失败，请重试') : t('已停止') }}</p>
              <PlanCard v-if="m.plan" :plan="m.plan" @changed="conversation.refetch()" />
            </div>
          </template>
          <template v-if="live">
            <p class="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-leaf-700 px-4 py-2.5 whitespace-pre-wrap break-words text-white dark:bg-leaf-400 dark:text-leaf-950">{{ live.text }}</p>
            <p v-if="live.reply" class="max-w-[95%] leading-relaxed whitespace-pre-wrap break-words"><component :is="x.bold ? 'strong' : 'span'" v-for="(x, i) in parts(live.reply)" :key="i">{{ x.text }}</component></p>
          </template>
          <p v-if="waiting || (live && !live.reply)" class="flex items-center gap-2 text-sm text-mute dark:text-mute-dark"><LeafMark class="size-5! animate-sway" />{{ t('正在处理') }}</p>
        </div>

        <form class="leaf-pop sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 p-2" @submit.prevent="send()">
          <div v-if="scope.length" class="flex px-2 pt-1 pb-1.5">
            <span class="inline-flex items-center gap-1.5 rounded-full bg-leaf-600/15 py-1 pr-1 pl-3 text-xs font-medium text-leaf-800 dark:bg-leaf-300/20 dark:text-leaf-200"><Images class="size-3.5" />{{ t('只看选中的 {n} 张', { n: scope.length }) }}<button type="button" class="rounded-full p-1 hover:bg-leaf-600/20" :aria-label="t('改为整个图库')" @click="scope = []"><X class="size-3" /></button></span>
          </div>
          <div class="flex items-end gap-2">
            <textarea ref="box" v-model="text" rows="1" maxlength="2000" class="field-sizing-content max-h-40 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-mute/70 sm:text-sm dark:placeholder:text-mute-dark/60" :placeholder="t('例如：找出带猫的图片')" :aria-label="t('给助手的消息')" @keydown.enter="onEnter" />
            <button v-if="draft" type="button" class="leaf-btn leaf-btn-ghost fx-glass size-11 rounded-full p-0" :aria-label="t('停止')" @click="stop"><Square class="size-4" /></button>
            <button v-else class="leaf-btn leaf-btn-primary size-11 rounded-full p-0" :aria-label="t('发送')" :disabled="!text.trim() || waiting"><ArrowUp class="size-5" /></button>
          </div>
        </form>
      </section>
    </div>
  </Page>
</template>
