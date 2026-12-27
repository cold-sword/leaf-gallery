import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { heroSceneEnabled, heroSceneProgress as progress } from './heroScene'

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * 首屏 → 第二屏过场：首屏固定在视口内，由滚动推进。
 * 标题前的叶子脱离标题 → 飘到屏幕中央并放大 → 闪光、迸发 → 钟摆般荡着落到第二屏标题上方。
 * 访客开启「减少动态效果」时整段关闭，页面按普通方式滚动。
 */
export function useLeafScene(refs: {
  wrap: Ref<HTMLElement | undefined>
  stage: Ref<HTMLElement | undefined>
  mark: Ref<HTMLElement | undefined>
  slot: Ref<HTMLElement | undefined>
}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const on = ref(!reduced.matches)
  const leaf = ref({ x: 0, y: 0, s: 0, rot: 0, flip: 1, glow: 0, show: false })
  let start: { x: number; y: number; s: number } | null = null
  let leafRaf = 0
  let scrollRaf = 0

  const fade = computed(() => (on.value ? smooth((progress.value - 0.03) / 0.33) : 0))
  const heroStyle = computed(() => {
    const e = fade.value
    if (e <= 0) return {}
    return {
      opacity: String(1 - e),
      transform: `translateY(${-50 * e}px) scale(${1 - 0.1 * e})`,
      filter: e > 0.02 ? `blur(${(7 * e).toFixed(2)}px)` : undefined,
      // 看不见时不能再点到或用键盘聚焦
      visibility: e > 0.98 ? 'hidden' as const : undefined,
      pointerEvents: e > 0.5 ? 'none' as const : undefined,
    }
  })
  const statementIn = computed(() => (on.value ? smooth((progress.value - 0.5) / 0.2) : 0))
  const statementStyle = computed(() => ({
    opacity: String(statementIn.value),
    transform: `translateY(${(1 - statementIn.value) * 40}px) scale(${0.94 + 0.06 * statementIn.value})`,
  }))

  function measureStart() {
    const s = refs.stage.value?.getBoundingClientRect()
    const r = refs.mark.value?.getBoundingClientRect()
    if (s && r && r.width >= 2) start = { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, s: r.width }
  }

  function updateLeaf(p: number) {
    const stage = refs.stage.value
    if (!on.value || !stage || p <= 0.003) {
      if (p <= 0.003) measureStart()
      if (leaf.value.show) leaf.value = { ...leaf.value, show: false }
      return
    }
    if (!start) measureStart()
    if (!start) return
    const w = stage.clientWidth
    const h = stage.clientHeight
    const big = Math.min(w, h) * (w < 640 ? 0.36 : 0.26)
    const t = performance.now() / 1000
    const a = smooth(p / 0.36)                         // 飘向中央并放大
    const b = smooth((p - 0.5) / 0.24)                 // 落到第二屏
    const glow = Math.exp(-(((p - 0.44) / 0.06) ** 2)) // 闪光
    // 不滚动时也随风轻晃、偶尔翻面
    const idleRot = Math.sin(t * 1.25) * 5 + Math.sin(t * 2.1 + 1) * 2
    const idleFlip = 0.1 * (1 - Math.cos(t * 1.6)) / 2
    let x = lerp(start.x, w / 2, a) + Math.sin(a * Math.PI * 2) * w * 0.04
    let y = lerp(start.y, h / 2, a) - Math.sin(a * Math.PI) * h * 0.08
    let size = lerp(start.s, big, a)
    let rot = Math.cos(a * Math.PI * 2) * 20 * Math.sin(a * Math.PI) + idleRot
    let flip = 1 - 0.5 * Math.abs(Math.sin(a * Math.PI * 2)) - idleFlip
    if (b > 0) {
      const slot = refs.slot.value?.getBoundingClientRect()
      const sr = stage.getBoundingClientRect()
      const ex = slot ? slot.left - sr.left + slot.width / 2 : w / 2
      const ey = slot ? slot.top - sr.top + slot.height / 2 : h * 0.3
      // 钟摆式飘落：倾斜与侧移同相，摆幅逐渐衰减到摆正
      const swing = Math.sin(b * Math.PI * 2.5) * (1 - b)
      x = lerp(x, ex, b) + swing * w * (w < 640 ? 0.08 : 0.05)
      y = lerp(y, ey, b)
      size = lerp(size, slot?.width ?? 56, b)
      rot = lerp(rot, idleRot * 0.6, b) + swing * 28
      flip = lerp(flip, 1 - idleFlip, b) - Math.abs(Math.sin(b * Math.PI * 2)) * 0.4 * (1 - b)
    }
    size *= 1 + glow * 0.14
    leaf.value = { x, y, s: size, rot, flip: Math.max(0.3, flip), glow, show: true }
    // 过场还在视口内时逐帧更新（时间驱动的轻晃），滚过去后停下
    if (!leafRaf && stage.getBoundingClientRect().bottom > 0) {
      leafRaf = requestAnimationFrame(() => { leafRaf = 0; if (leaf.value.show) updateLeaf(progress.value) })
    }
  }
  const leafStyle = computed(() => {
    const l = leaf.value
    return {
      width: `${l.s}px`, height: `${l.s}px`, opacity: l.show ? '1' : '0',
      transform: `translate(${l.x - l.s / 2}px, ${l.y - l.s / 2}px) rotate(${l.rot}deg) scaleX(${l.flip})`,
      '--leaf-halo': String(0.9 + l.glow * 1.4),
    }
  })

  function update() {
    const r = refs.wrap.value?.getBoundingClientRect()
    const total = r ? r.height - innerHeight : 0
    progress.value = on.value && r && total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0
    updateLeaf(progress.value)
  }
  const schedule = () => { scrollRaf ||= requestAnimationFrame(() => { scrollRaf = 0; update() }) }
  const onMotion = () => { on.value = !reduced.matches }
  watch(on, (v) => { heroSceneEnabled.value = v; schedule() }, { immediate: true })

  onMounted(() => {
    addEventListener('scroll', schedule, { passive: true })
    addEventListener('resize', schedule)
    reduced.addEventListener('change', onMotion)
    update()
  })
  onBeforeUnmount(() => {
    removeEventListener('scroll', schedule)
    removeEventListener('resize', schedule)
    reduced.removeEventListener('change', onMotion)
    cancelAnimationFrame(leafRaf)
    cancelAnimationFrame(scrollRaf)
    heroSceneEnabled.value = false
    progress.value = 0
  })
  return { on, leaf, leafStyle, fade, heroStyle, statementIn, statementStyle }
}
