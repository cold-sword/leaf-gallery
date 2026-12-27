import { onBeforeUnmount, ref } from 'vue'

/** 验证码发送按钮的 60 秒倒计时 */
export function useCountdown() {
  const left = ref(0)
  let timer = 0
  const start = (s = 60) => {
    clearInterval(timer)
    left.value = s
    timer = window.setInterval(() => { if (--left.value <= 0) clearInterval(timer) }, 1000)
  }
  onBeforeUnmount(() => clearInterval(timer))
  return { left, start }
}
