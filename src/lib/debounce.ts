import { ref, watch, type Ref } from 'vue'

export function useDebounce<T>(source: Ref<T>, ms: number): Ref<T> {
  const out = ref(source.value) as Ref<T>
  let timer = 0
  watch(source, (v) => {
    clearTimeout(timer)
    timer = window.setTimeout(() => { out.value = v }, ms)
  })
  return out
}
