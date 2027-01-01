<script setup lang="ts">
import { ref } from 'vue'
import { ClipboardPaste, CloudUpload, Compass, FolderHeart, Images, Link, LogIn, Plus, Search, Share2, ShieldCheck } from '@lucide/vue'
import SiteStats from '@/components/SiteStats.vue'
import LeafField from '@/leaf/LeafField.vue'
import LeafMark from '@/leaf/LeafMark.vue'
import LeafTitle from '@/leaf/LeafTitle.vue'
import { useLeafScene } from '@/leaf/useLeafScene'
import { limitBytes } from '@/lib/format'
import { canExplore, consoleUrl, has, siteName, uploadLimit, uploadMax, user } from '@/lib/session'
import { canUpload, pickFiles } from '@/lib/uploader'
import { t } from '@/lib/i18n'

const wrap = ref<HTMLElement>()
const stage = ref<HTMLElement>()
const mark = ref<HTMLElement>()
const slot = ref<HTMLElement>()
const scene = useLeafScene({ wrap, stage, mark, slot })
const { on, leaf, leafStyle, fade, heroStyle, statementIn, statementStyle } = scene

const FEATURES = [
  { icon: ClipboardPaste, title: t('拖拽、粘贴都能传'), text: t('在任意页面拖入图片，或直接粘贴截图，马上开始上传。') },
  { icon: Link, title: t('四种链接格式'), text: t('链接、Markdown、HTML 和 BBCode，单张或批量一键复制。') },
  { icon: FolderHeart, title: t('相册整理'), text: t('按主题归类图片，在相册里上传的图片会自动归入。') },
  { icon: Share2, title: t('分享给别人看'), text: t('选几张图片或整个相册生成链接，可以加访问码和有效期。') },
  { icon: Search, title: t('搜索与标签'), text: t('给图片改名、写描述、加标签，以后能很快找回来。') },
  { icon: ShieldCheck, title: t('误删可以找回'), text: t('删除的图片先移到最近删除，需要时能恢复。') },
]
const FAQ = [
  { q: t('不登录能上传吗？'), a: () => has('guest_upload') ? t('可以。每张图片要做一次人机验证，上传后会给你一个删除链接，请保存好。登录后可以批量上传和管理图片。') : t('暂时不行，请先登录。') },
  { q: t('单张图片最大多少？'), a: () => user.value || uploadLimit.value >= uploadMax.value ? t('单个文件最大 {limit}。', { limit: limitBytes(uploadLimit.value) }) : t('不登录时最大 {limit}，登录后最大 {max}，以账号的实际上限为准。', { limit: limitBytes(uploadLimit.value), max: limitBytes(uploadMax.value) }) },
  { q: t('支持哪些格式？'), a: () => t('JPG、PNG、GIF、WebP、AVIF、SVG 和 iPhone 的 HEIC 等常见格式都可以。') },
  { q: t('怎么用程序上传？'), a: () => t('在主站的设置里创建 API Token，按接口文档调用上传接口即可。') },
]
</script>

<template>
  <main class="relative">
    <LeafField />
    <div class="relative z-[1]">
      <!-- 过场容器：高度决定过场需要滚动多远 -->
      <div ref="wrap" class="relative" :class="on && 'h-[220vh] lg:h-[260vh]'" :data-leaf="on ? 'stream' : undefined">
        <section ref="stage" class="relative overflow-hidden" :class="on && 'sticky top-0 h-svh'" :data-leaf="on ? undefined : 'orbit'">
          <div class="leaf-grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
          <div class="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-linear-to-b from-leaf-300/40 via-leaf-200/20 to-transparent blur-3xl dark:from-leaf-500/20 dark:via-leaf-700/10" />

          <div class="relative mx-auto grid min-h-svh max-w-6xl items-center gap-12 px-6 pt-24 pb-24 lg:grid-cols-[1.1fr_1fr] lg:pt-20 [&>*]:min-w-0" :style="heroStyle">
            <div class="space-y-7 text-center lg:text-left">
              <h1 class="leaf-enter text-5xl leading-[1.15] font-extrabold tracking-tight sm:text-6xl lg:text-7xl" style="--leaf-d: 120ms">
                <span ref="mark" class="mr-3 inline-flex align-[-.1em]" :style="{ opacity: leaf.show ? 0 : undefined }"><LeafMark data-leaf-home class="size-[.92em]!" /></span><LeafTitle :text="siteName" />
              </h1>
              <p class="leaf-enter mx-auto max-w-xl text-lg leading-relaxed text-mute lg:mx-0 dark:text-mute-dark" style="--leaf-d: 220ms">{{ t('上传图片，马上拿到链接，贴进博客、论坛和文档。') }}</p>
              <div class="leaf-enter flex flex-wrap justify-center gap-3 lg:justify-start" style="--leaf-d: 320ms">
                <button v-if="canUpload" type="button" class="leaf-btn leaf-btn-primary h-12 px-6 text-base" @click="pickFiles"><CloudUpload class="size-5" />{{ t('选择图片') }}</button>
                <RouterLink v-if="user" to="/photos" class="leaf-btn leaf-btn-ghost fx-glass h-12 px-6 text-base"><Images class="size-5" />{{ t('我的图片') }}</RouterLink>
                <RouterLink v-else to="/login" class="leaf-btn h-12 px-6 text-base" :class="canUpload ? 'leaf-btn-ghost fx-glass' : 'leaf-btn-primary'"><LogIn class="size-5" />{{ t('登录') }}</RouterLink>
                <RouterLink v-if="canExplore" to="/explore" class="leaf-btn leaf-btn-ghost fx-glass h-12 px-6 text-base max-sm:hidden"><Compass class="size-5" />{{ t('图片广场') }}</RouterLink>
              </div>
            </div>

            <div class="leaf-enter leaf-enter-card relative hidden w-full lg:block" style="--leaf-d: 260ms">
              <div class="leaf-card p-3">
                <button type="button" class="group flex w-full flex-col items-center gap-5 rounded-xl border-2 border-dashed border-leaf-600/30 bg-linear-to-b from-leaf-50/60 to-white/30 px-6 py-20 text-center transition-colors hover:border-leaf-600/60 hover:from-leaf-100/70 dark:border-leaf-400/25 dark:from-leaf-400/[.06] dark:to-transparent dark:hover:border-leaf-400/50"
                        @click="canUpload ? pickFiles() : $router.push('/login')">
                  <span class="flex size-16 animate-float items-center justify-center rounded-2xl bg-leaf-700 text-white shadow-[0_12px_30px_-10px_rgba(16,120,66,.9)] dark:bg-leaf-400 dark:text-leaf-950"><CloudUpload class="size-8" /></span>
                  <span><span class="block text-base font-semibold">{{ canUpload ? t('拖到这里，或点击选择') : t('登录后上传图片') }}</span>
                    <span class="mt-1.5 block text-sm text-mute dark:text-mute-dark">{{ t('也可以直接粘贴截图，单张最大 {limit}', { limit: limitBytes(uploadLimit) }) }}</span></span>
                </button>
              </div>
            </div>
          </div>

          <!-- 过场主角：从标题前脱离的叶子 -->
          <div v-if="on" class="pointer-events-none absolute top-0 left-0 z-[3]" :style="leafStyle" aria-hidden="true"><LeafMark class="size-full!" /></div>
          <div v-if="on" class="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center px-6 text-center" :style="statementStyle" :aria-hidden="statementIn < 0.5">
            <div class="w-full max-w-4xl">
              <span ref="slot" class="mx-auto mb-8 block size-16 md:size-20" aria-hidden="true" />
              <p class="text-4xl leading-tight font-extrabold tracking-tight text-balance text-leaf-800 md:text-6xl dark:text-leaf-200">{{ t('让每张图片') }}<br class="sm:hidden">{{ t('都有落脚的地方') }}</p>
              <p class="mt-5 text-base text-mute md:text-lg dark:text-mute-dark">{{ t('写作时随手一贴，几年后也能找回来。') }}</p>
              <SiteStats class="mt-12 md:mt-16" :active="statementIn > 0.5" />
            </div>
          </div>
          <span v-if="on" class="pointer-events-none absolute bottom-6 left-1/2 h-10 w-px overflow-hidden bg-ink/10 dark:bg-white/15" :style="{ opacity: String(1 - fade) }" aria-hidden="true"><span class="absolute inset-x-0 top-0 h-1/2 animate-[leaf-scroll-line_1.8s_ease-in-out_infinite] bg-leaf-500" /></span>
        </section>
      </div>

      <!-- 减少动态效果时没有第二屏，数据放在首屏之后 -->
      <SiteStats v-if="!on" class="px-6 pt-16" active />

      <section id="features" class="mx-auto max-w-6xl px-6 py-24" data-leaf="fall">
        <h2 class="text-center text-3xl font-bold tracking-tight md:text-left">{{ t('上传之后，还能做这些') }}</h2>
        <ul class="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="f in FEATURES" :key="f.title" class="flex gap-4">
            <component :is="f.icon" class="mt-0.5 size-6 shrink-0 text-leaf-600 dark:text-leaf-400" />
            <div><h3 class="font-semibold">{{ f.title }}</h3><p class="mt-1.5 text-sm leading-relaxed text-mute dark:text-mute-dark">{{ f.text }}</p></div>
          </li>
        </ul>
      </section>

      <section id="faq" class="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-[1fr_1.8fr]" data-leaf="sides">
        <h2 class="text-center text-3xl font-bold tracking-tight lg:text-left">{{ t('常见问题') }}</h2>
        <div class="space-y-3">
          <details v-for="(f, i) in FAQ" :key="f.q" class="leaf-card group px-5" :open="i === 0">
            <summary class="flex list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">{{ f.q }}<Plus class="size-4.5 shrink-0 text-leaf-600 transition-transform group-open:rotate-45 dark:text-leaf-400" /></summary>
            <p class="pb-5 text-sm leading-relaxed text-mute dark:text-mute-dark">{{ f.a() }}</p>
          </details>
        </div>
      </section>

      <section v-if="!user && has('register')" class="px-6 pt-10 pb-24" data-leaf="spiral">
        <div class="fx-float mx-auto max-w-6xl overflow-hidden rounded-3xl bg-leaf-900/90 px-8 py-14 text-center text-white backdrop-blur-xl dark:bg-leaf-950/70">
          <h2 class="text-2xl font-bold tracking-tight md:text-3xl">{{ t('注册一个账号，图片就不会散落各处') }}</h2>
          <div class="mt-8 flex flex-wrap justify-center gap-3">
            <RouterLink to="/register" class="leaf-btn h-12 bg-white! px-6 text-base text-leaf-800">{{ t('注册') }}</RouterLink>
            <a :href="consoleUrl('/')" class="leaf-btn h-12 border-white/25! px-6 text-base">{{ t('访问主站') }}</a>
          </div>
        </div>
      </section>
      <div v-else class="h-24" data-leaf="spiral" />
    </div>
  </main>
</template>
