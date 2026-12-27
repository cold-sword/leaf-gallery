import { computed, shallowRef } from 'vue'
import { api, call, whenUnauthorized } from '@/api/client'
import type { Bootstrap } from '@/api/types'
import { queryClient } from './query'

const boot = shallowRef<Bootstrap | null>(null)

export const site = computed(() => boot.value?.site ?? null)
export const user = computed(() => boot.value?.user ?? null)
export const siteName = computed(() => site.value?.name || '绿叶图床')
export const uploadMax = computed(() => boot.value?.upload_max_bytes ?? 32 * 1024 * 1024)
export const registration = computed(() => boot.value?.registration ?? null)
export const nav = computed(() => boot.value?.nav ?? null)
export const has = (feature: string) => !!boot.value?.features.includes(feature)
export const canExplore = computed(() => {
  const a = site.value?.explore_access
  return a === 'public' || (a === 'login' && !!user.value)
})
/** 本站没有的功能（设置、订单、工单、管理等）跳转到 V3 自带界面 */
export const consoleUrl = (path = '/') => (site.value?.url ?? 'https://img.css.sd').replace(/\/$/, '') + path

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

whenUnauthorized(() => {
  if (boot.value?.user) boot.value = { ...boot.value, user: null }
})
