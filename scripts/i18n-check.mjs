/** 检查界面文字是否都有英文翻译，以及有没有漏包 t() 的中文 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
const files = walk('src').filter((f) => /\.(ts|vue)$/.test(f) && !/\.d\.ts$|locales|i18n\.ts$/.test(f))
const unquote = (s) => s.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1')
const STR = "'((?:[^'\\\\]|\\\\.)*)'"

const used = new Map()
const problems = []
for (const f of files) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(new RegExp(`\\bt\\(${STR}`, 'g'))) used.set(unquote(m[1]), f)
  // 去掉注释和 t() 后，剩下的中文就是漏掉的（语言切换按钮除外）
  const rest = src.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|\s)\/\/.*$/gm, '').replace(new RegExp(`\\bt\\(${STR}`, 'g'), '').replace(/'(切换到)?中文'/g, '')
  const left = rest.match(/.{0,20}[\u4e00-\u9fff].{0,20}/)
  if (left) problems.push(`没有用 t()：${f}：${left[0].trim()}`)
}
const dict = new Map([...readFileSync('src/locales/en.ts', 'utf8').matchAll(new RegExp(`^\\s*${STR}: ${STR},$`, 'gm'))].map((m) => [unquote(m[1]), unquote(m[2])]))
const params = (s) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join()
for (const [k, f] of used) {
  if (!dict.has(k)) problems.push(`缺少英文：${k}（${f}）`)
  else if (dict.get(k).split('|').some((v) => [...params(v).split(',')].some((p) => p && !params(k).includes(p)))) problems.push(`参数对不上：${k}`)
}
for (const k of dict.keys()) if (!used.has(k)) problems.push(`多余的翻译：${k}`)
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${used.size} 条文字都有英文翻译`)
