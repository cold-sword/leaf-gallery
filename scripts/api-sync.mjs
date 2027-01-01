/**
 * 从 V3 站点拉取接口文档，只保留代码里用到的接口，生成 api/openapi.json 与 src/api/schema.d.ts。
 * 说明文字和示例会去掉，因此 git diff 只反映真正的接口变化（CI 每天用它检查）。
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const origin = process.env.LSKY_ORIGIN?.replace(/\/+$/, '')
if (!origin) throw new Error('请先设置 LSKY_ORIGIN，例如写进 .env 文件')
const res = await fetch(`${origin}/api/v3/openapi.json`)
if (!res.ok) throw new Error(`读取接口文档失败：${res.status}`)
const doc = await res.json()

// 上传用 XHR（要显示进度）、助手回复用流式读取，都不经过 api.POST，单独列出
const used = new Set(['post /photos', 'post /public/guest-uploads', 'post /uploads', 'patch /uploads/{id}', 'post /ai/conversations/{key}/messages'])
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)])
for (const f of walk('src').filter((f) => /\.(ts|vue)$/.test(f) && !f.endsWith('.d.ts'))) {
  for (const m of readFileSync(f, 'utf8').matchAll(/api\.(GET|POST|PUT|PATCH|DELETE)\(\s*'([^']+)'/g)) {
    used.add(`${m[1].toLowerCase()} ${m[2]}`)
  }
}

const missing = []
const paths = {}
for (const key of [...used].sort()) {
  const [method, path] = key.split(' ')
  const op = doc.paths[path]?.[method]
  if (!op) { missing.push(key); continue }
  paths[path] ??= doc.paths[path].parameters ? { parameters: doc.paths[path].parameters } : {}
  paths[path][method] = op
}
if (missing.length) {
  console.error(`接口文档里找不到这些接口：\n  ${missing.join('\n  ')}`)
  process.exit(1)
}

// 去掉说明文字。properties 下的键是字段名（可能就叫 description），不能删
const strip = (v, isMap = false) => {
  if (Array.isArray(v)) return v.map((x) => strip(x))
  if (!v || typeof v !== 'object') return v
  return Object.fromEntries(Object.entries(v)
    .filter(([k]) => isMap || !['description', 'summary', 'example', 'examples', 'title', 'tags'].includes(k))
    .map(([k, x]) => [k, strip(x, !isMap && ['properties', 'schemas', 'responses', 'parameters', 'headers', 'content'].includes(k))]))
}
const out = { openapi: doc.openapi, info: { title: 'Lsky Pro+ V3 (used subset)', version: '3' }, paths: strip(paths, true), components: {} }

const all = strip(doc.components)
const queue = [JSON.stringify(out.paths)]
while (queue.length) {
  for (const [, kind, name] of queue.pop().matchAll(/#\/components\/(\w+)\/([\w.-]+)/g)) {
    if (out.components[kind]?.[name] || !all[kind]?.[name]) continue
    ;(out.components[kind] ??= {})[name] = all[kind][name]
    queue.push(JSON.stringify(all[kind][name]))
  }
}
for (const k of Object.keys(out.components)) {
  out.components[k] = Object.fromEntries(Object.entries(out.components[k]).sort(([a], [b]) => (a < b ? -1 : 1)))
}
// 响应对象必须有 description 字段
for (const p of Object.values(out.paths)) for (const o of Object.values(p)) {
  for (const r of Object.values(o.responses ?? {})) if (!r.$ref) r.description = ''
}
for (const r of Object.values(out.components.responses ?? {})) r.description = ''

writeFileSync('api/openapi.json', JSON.stringify(out, null, 2) + '\n')
execFileSync('npx', ['openapi-typescript', 'api/openapi.json', '-o', 'src/api/schema.d.ts'], { stdio: 'inherit' })
console.log(`已同步 ${used.size} 个接口`)
