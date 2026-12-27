import { useQuery } from '@tanstack/vue-query'
import { api, call } from '@/api/client'

/** 某个场景是否需要人机验证 */
export function useCaptchaScene(scene: 'login' | 'register' | 'password_forgot') {
  const { data } = useQuery({ queryKey: ['captcha'], queryFn: () => call(api.GET('/captcha')) })
  return () => !!data.value?.provider && data.value.scenes.includes(scene)
}
