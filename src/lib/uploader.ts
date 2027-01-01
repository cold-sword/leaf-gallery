import { computed, reactive, ref } from 'vue'
import { api, call, csrfHeader, toApiError } from '@/api/client'
import type { Uploaded } from '@/api/types'
import { queryClient } from './query'
import { has, uploadLimit, user } from './session'
import { limitBytes } from './format'
import { errorText, toast } from './toast'
import { locale, t } from './i18n'

type Status = 'queued' | 'captcha' | 'uploading' | 'processing' | 'done' | 'error'
export interface UploadItem {
  id: number
  file: File
  /** 从网址上传时由服务器下载，file 是空的 */
  url: string | null
  preview: string
  status: Status
  /** 0..1 */
  progress: number
  error: string
  album: string | null
  result: (Uploaded & { deletion_url?: string }) | null
  xhr: XMLHttpRequest | null
}

const CHUNK = 4 * 1024 * 1024        // 服务端单个分片上限
const CHUNK_FROM = 8 * 1024 * 1024   // 超过这个大小改用分片
const PARALLEL = 3
const URL_PARALLEL = 2               // 服务端限制每人同时下载 2 项

export const uploads = ref<UploadItem[]>([])
export const drawerOpen = ref(false)
export const urlDialogOpen = ref(false)
/** 当前页面所在的相册，新上传的图片会放进去 */
export const targetAlbum = ref<string | null>(null)

export const canUpload = computed(() => !!user.value || has('guest_upload'))
export const active = computed(() => uploads.value.filter((u) => u.status === 'uploading' || u.status === 'processing' || u.status === 'queued').length)
export const waitingCaptcha = computed(() => uploads.value.find((u) => u.status === 'captcha') ?? null)
export const finished = computed(() => uploads.value.filter((u) => u.status === 'done'))

let seq = 0

export function addFiles(files: Iterable<File>) {
  if (!canUpload.value) {
    toast.info(t('请先登录再上传图片'))
    return
  }
  const list = [...files]
  const images = list.filter((f) => f.type.startsWith('image/') || /\.(heic|heif|avif|svg|ico|tiff?|bmp)$/i.test(f.name))
  if (images.length < list.length) toast.info(t('已跳过 {n} 个不是图片的文件', { n: list.length - images.length }))
  if (!images.length) return
  const needCaptcha = !user.value && has('guest_upload_captcha')
  for (const file of images) {
    const item: UploadItem = reactive({
      id: ++seq, file, url: null, preview: URL.createObjectURL(file), status: needCaptcha ? 'captcha' : 'queued', progress: 0, error: '',
      album: user.value ? targetAlbum.value : null, result: null, xhr: null,
    })
    if (file.size > uploadLimit.value) fail(item, t('文件超过 {limit} 的上限', { limit: limitBytes(uploadLimit.value) }))
    uploads.value.unshift(item)
  }
  drawerOpen.value = true
  pump()
}

export function addUrls(urls: string[]) {
  for (const url of urls) {
    let name = url.split(/[?#]/)[0].split('/').pop() || url
    try { name = decodeURIComponent(name) } catch { /* 不是 UTF-8 编码，显示原样 */ }
    uploads.value.unshift(reactive({
      id: ++seq, file: new File([], name), url, preview: '', status: 'queued', progress: 0, error: '', album: targetAlbum.value, result: null, xhr: null,
    }) as UploadItem)
  }
  drawerOpen.value = true
  pump()
}

function fail(item: UploadItem, error: string) {
  item.status = 'error'
  item.error = error
}

function pump() {
  for (const [isUrl, limit] of [[false, PARALLEL], [true, URL_PARALLEL]] as const) {
    const list = uploads.value.filter((u) => !!u.url === isUrl)
    const running = list.filter((u) => u.status === 'uploading' || u.status === 'processing').length
    // 列表是新的在前，从后往前取以保持选择顺序
    for (const item of list.filter((u) => u.status === 'queued').reverse().slice(0, Math.max(0, limit - running))) void run(item)
  }
}

/** 游客每上传一张都要一次人机验证 */
export function submitCaptcha(token: string) {
  const item = waitingCaptcha.value
  return item ? run(item, token) : Promise.resolve()
}

async function run(item: UploadItem, captcha?: string) {
  item.status = 'uploading'
  item.progress = 0
  item.error = ''
  try {
    if (item.url) await fromUrl(item, item.url)
    else if (user.value && item.file.size > CHUNK_FROM) await chunked(item)
    else await direct(item, captcha)
    item.status = 'done'
    item.progress = 1
    if (user.value) {
      void queryClient.invalidateQueries({ queryKey: ['photos'] })
      if (item.album) void queryClient.invalidateQueries({ queryKey: ['albums'] })
    }
  } catch (e) {
    // 取消时条目已移除
    if (uploads.value.includes(item)) fail(item, errorText(e))
  } finally {
    item.xhr = null
    pump()
  }
}

async function fromUrl(item: UploadItem, url: string) {
  const { results: [r] } = await call(api.POST('/photos/from-url', { body: { urls: [url], on_duplicate: 'reuse', ...(item.album ? { album: item.album } : {}) } }))
  if (!('links' in r.body)) throw toApiError(r.status, r.body, String(r.retry_after ?? ''))
  item.result = r.body
}

/** fetch 拿不到上传进度，这里用 XHR */
function send(item: UploadItem, method: string, url: string, body: XMLHttpRequestBodyInit | null, headers: Record<string, string>, onProgress: (n: number) => void) {
  return new Promise<XMLHttpRequest>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    item.xhr = xhr
    xhr.open(method, url)
    for (const [k, v] of Object.entries({ Accept: 'application/json', 'Accept-Language': locale, ...csrfHeader(), ...headers })) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => onProgress(e.loaded)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve(xhr)
      let data: unknown = null
      try { data = JSON.parse(xhr.responseText) } catch { /* 网关错误页 */ }
      reject(toApiError(xhr.status, data, xhr.getResponseHeader('Retry-After')))
    }
    xhr.onerror = () => reject(toApiError(0, null))
    xhr.onabort = () => reject(toApiError(0, { message: t('已取消') }))
    xhr.send(body)
  })
}

async function direct(item: UploadItem, captcha?: string) {
  const form = new FormData()
  form.append('file', item.file)
  if (user.value) {
    form.append('on_duplicate', 'reuse')
    if (item.album) form.append('album', item.album)
  } else if (captcha) {
    form.append('captcha', captcha)
  }
  const total = item.file.size || 1
  const xhr = await send(item, 'POST', user.value ? '/api/v3/photos' : '/api/v3/public/guest-uploads', form, {}, (n) => {
    item.progress = Math.min(1, n / total)
    if (n >= total) item.status = 'processing'
  })
  item.result = JSON.parse(xhr.responseText)
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))

async function chunked(item: UploadItem) {
  const tus = { 'Tus-Resumable': '1.0.0' }
  const { file } = item
  const meta = [`filename ${b64(file.name)}`, `on_duplicate ${b64('reuse')}`]
  if (file.type) meta.push(`filetype ${b64(file.type)}`)
  if (item.album) meta.push(`album ${b64(item.album)}`)
  const created = await send(item, 'POST', '/api/v3/uploads', null, { ...tus, 'Upload-Length': String(file.size), 'Upload-Metadata': meta.join(',') }, () => {})
  const id = created.getResponseHeader('Location')?.split('/').pop()
  if (!id) throw toApiError(502, null)
  let offset = 0
  while (offset < file.size) {
    const start = offset
    const part = file.slice(start, start + CHUNK)
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await send(item, 'PATCH', `/api/v3/uploads/${id}`, part,
          { ...tus, 'Upload-Offset': String(start), 'Content-Type': 'application/offset+octet-stream' },
          (n) => { item.progress = Math.min(1, (start + n) / file.size); if (start + n >= file.size) item.status = 'processing' })
        offset = Number(res.getResponseHeader('Upload-Offset')) || start + part.size
        break
      } catch (e) {
        const status = (e as { status?: number }).status ?? 0
        if (!uploads.value.includes(item) || attempt >= 3 || (status !== 0 && status < 500)) throw e
        await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
        // 断线时分片可能已经写入，以服务端记录为准
        const state = await call(api.GET('/uploads/{id}', { params: { path: { id } } }))
        if (!('received' in state) || state.received !== start) {
          offset = 'received' in state ? state.received : file.size
          break
        }
      }
    }
  }
  item.status = 'processing'
  for (let i = 0; i < 60; i++) {
    const state = await call(api.GET('/uploads/{id}', { params: { path: { id } } }))
    if ('key' in state) { item.result = state; return }
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw toApiError(504, { message: t('图片处理时间过长，请稍后到“我的图片”查看') })
}

export function retry(item: UploadItem) {
  item.status = !user.value && has('guest_upload_captcha') ? 'captcha' : 'queued'
  item.error = ''
  pump()
}

export function remove(item: UploadItem) {
  uploads.value = uploads.value.filter((u) => u.id !== item.id)
  item.xhr?.abort()
  if (item.preview) URL.revokeObjectURL(item.preview)
  pump()
}

export const clearFinished = () => finished.value.forEach(remove)

export function pickFiles() {
  if (!canUpload.value) return addFiles([])
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.accept = 'image/*,.heic,.heif'
  input.onchange = () => addFiles(input.files ?? [])
  input.click()
}
