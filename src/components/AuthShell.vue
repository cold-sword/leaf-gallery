<script setup lang="ts">
import { computed } from 'vue'
import { site } from '@/lib/session'

defineProps<{ title: string; text?: string }>()
const look = computed(() => site.value?.appearance)
</script>

<template>
  <main class="flex min-h-dvh items-center justify-center px-4 pt-24 pb-12">
    <div class="leaf-pop grid w-full max-w-md overflow-hidden rounded-3xl lg:max-w-5xl lg:grid-cols-[1.1fr_1fr]">
      <div class="relative hidden min-h-[36rem] bg-leaf-900 bg-cover bg-center lg:block" :style="look?.login_backgrounds[0] && { backgroundImage: `url(${JSON.stringify(look.login_backgrounds[0].image)})` }">
        <div class="absolute inset-0 bg-linear-to-t from-leaf-950/85 via-leaf-950/20 to-transparent" />
        <div class="absolute inset-x-0 bottom-0 p-10 text-white">
          <p class="text-2xl leading-snug font-bold">{{ look?.login_title || '让每张图片都有落脚的地方' }}</p>
          <p class="mt-3 text-sm leading-relaxed whitespace-pre-line text-white/80">{{ look?.login_intro }}</p>
        </div>
      </div>
      <div class="flex flex-col justify-center p-7 sm:p-10">
        <h1 class="text-2xl font-bold tracking-tight">{{ title }}</h1>
        <p v-if="text" class="mt-2 text-sm text-mute dark:text-mute-dark">{{ text }}</p>
        <div class="mt-7"><slot /></div>
      </div>
    </div>
  </main>
</template>
