import { ref, watchEffect } from 'vue'

const media = matchMedia('(prefers-color-scheme: dark)')
const read = () => { try { return localStorage.getItem('theme') } catch { return null } }

const saved = ref(read())
const system = ref(media.matches)
media.addEventListener('change', (e) => { system.value = e.matches })

export const isDark = ref(false)
watchEffect(() => {
  isDark.value = saved.value ? saved.value === 'dark' : system.value
  document.documentElement.classList.toggle('dark', isDark.value)
})

export function toggleTheme() {
  const next = isDark.value ? 'light' : 'dark'
  // 与系统一致时不保存，继续跟随系统
  saved.value = (next === 'dark') === system.value ? null : next
  try {
    if (saved.value) localStorage.setItem('theme', saved.value)
    else localStorage.removeItem('theme')
  } catch { /* 无痕模式等场景忽略 */ }
}
