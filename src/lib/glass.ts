/** 悬浮玻璃：阴影与高光跟随鼠标，变量由 styles/main.css 使用 */
const SELECTOR = '.leaf-card, .leaf-btn, .fx-float, .glass-capsule'
let active: HTMLElement[] = []
let raf = 0
let last: PointerEvent | null = null

const reset = (el: HTMLElement) => ['--fx-mx', '--fx-my', '--fx-sx', '--fx-sy'].forEach((p) => el.style.removeProperty(p))

function update() {
  raf = 0
  if (!last) return
  const chain: HTMLElement[] = []
  let el = (last.target as Element | null)?.closest?.<HTMLElement>(SELECTOR)
  while (el) {
    chain.push(el)
    el = el.parentElement?.closest<HTMLElement>(SELECTOR)
  }
  for (const old of active) if (!chain.includes(old)) reset(old)
  active = chain
  for (const node of chain) {
    const r = node.getBoundingClientRect()
    if (!r.width || !r.height) continue
    const x = (last.clientX - r.left) / r.width
    const y = (last.clientY - r.top) / r.height
    // 鼠标像一盏灯：阴影朝鼠标的反方向偏移
    const k = Math.min(1, 260 / Math.max(r.width, r.height))
    node.style.setProperty('--fx-mx', `${(x * 100).toFixed(1)}%`)
    node.style.setProperty('--fx-my', `${(y * 100).toFixed(1)}%`)
    node.style.setProperty('--fx-sx', `${((0.5 - x) * 26 * (0.5 + k)).toFixed(1)}px`)
    node.style.setProperty('--fx-sy', `${(12 + (0.5 - y) * 20 * (0.5 + k)).toFixed(1)}px`)
  }
}

export function setupGlass() {
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    last = e
    raf ||= requestAnimationFrame(update)
  }, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => { active.forEach(reset); active = [] })
}
