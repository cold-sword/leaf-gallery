import { computed, shallowRef } from 'vue'
import { api, call, whenUnauthorized } from '@/api/client'
import type { Bootstrap } from '@/api/types'
import { locale, remember, type Locale } from './i18n'
import { queryClient } from './query'

const boot = shallowRef<Bootstrap | null>(null)

export const site = computed(() => boot.value?.site ?? null)
export const user = computed(() => boot.value?.user ?? null)
export const siteName = computed(() => site.value?.name || document.title)
/** 站点的单文件上限 */
export const uploadMax = computed(() => boot.value?.upload_max_bytes ?? 32 * 1024 * 1024)
/** 当前访客的单文件上限，3.2.0 起提供 */
export const uploadLimit = computed(() => boot.value?.upload_limit_bytes ?? uploadMax.value)
export const registration = computed(() => boot.value?.registration ?? null)
export const nav = computed(() => boot.value?.nav ?? null)
export const has = (feature: string) => !!boot.value?.features.includes(feature)
/** 当前用户能用的功能：角色组可能不允许部分 AI 功能 */
export const can = (feature: string) => !!boot.value?.user && !!boot.value.user_features?.includes(feature)
export const canExplore = computed(() => {
  const a = site.value?.explore_access
  return a === 'public' || (a === 'login' && !!user.value)
})
/** 本站没有的功能（设置、订单、工单、管理等）跳转到 V3 自带界面 */
export const consoleUrl = (path = '/') => (site.value?.url ?? '').replace(/\/$/, '') + path

export async function refreshSession() {
  boot.value = await call(api.GET('/bootstrap'))
}

/** 登录、注册、退出后调用：换用户时不能留下上一个用户的数据 */
export async function sessionChanged() {
  queryClient.clear()
  await refreshSession()
}

export async function logout() {
  await call(api.POST('/auth/logout'))
  await sessionChanged()
}

/** 切换界面语言。登录用户存到账号里，与主站一致 */
export async function switchLocale() {
  const next: Locale = locale === 'en' ? 'zh-CN' : 'en'
  if (user.value) await call(api.PUT('/me/preferences', { body: { appearance: { locale: next } } }))
  remember(next)
  location.reload()
}

whenUnauthorized(() => {
  if (boot.value?.user) boot.value = { ...boot.value, user: null }
})
