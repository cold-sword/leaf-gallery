import { ref } from 'vue'
import { api, call } from '@/api/client'
import { confirm } from './confirm'
import { queryClient } from './query'
import { toast } from './toast'
import { t } from './i18n'

/** 标签和文件名先成为建议，由用户逐条确认；描述和文字识别直接写入图片 */
export const AI_BATCH = [
  { key: 'tags', label: t('推荐标签'), review: true },
  { key: 'filename', label: t('推荐文件名'), review: true },
  { key: 'description', label: t('生成描述'), review: false },
  { key: 'ocr', label: t('识别文字'), review: false },
] as const
export type AiBatchType = (typeof AI_BATCH)[number]['key']

/** 从图片页带到助手的图片，空表示整个图库 */
export const scope = ref<string[]>([])

export async function aiBatch(type: AiBatchType, keys: string[]): Promise<boolean> {
  const { label, review } = AI_BATCH.find((x) => x.key === type)!
  const ok = await confirm({
    title: t('{label}：{n} 张图片', { label, n: keys.length }),
    text: review ? t('每张图片用一次 AI 次数。完成后到“AI 建议”里逐条确认，确认前不会改动图片。') : t('每张图片用一次 AI 次数。完成后直接写入图片，已有的内容可能被覆盖。'),
    ok: t('开始'),
  })
  if (!ok) return false
  try {
    const r = await call(api.POST('/ai/batches', { body: { type, selection: { keys } } }))
    const reason = r.skipped[0]?.reason ?? ''
    if (!r.created) toast.error(t('没有图片可以处理：{reason}', { reason }))
    else if (r.skipped.length) toast.info(t('已提交 {created} 张，跳过 {n} 张：{reason}', { created: r.created, n: r.skipped.length, reason }))
    else toast.ok(t('已提交 {created} 张，稍后完成', { created: r.created }))
    void queryClient.invalidateQueries({ queryKey: ['ai-tasks'] })
    void queryClient.invalidateQueries({ queryKey: ['photo'] })
    return r.created > 0
  } catch (e) {
    toast.error(e)
    return false
  }
}
