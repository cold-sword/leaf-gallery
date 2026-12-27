import { shallowRef } from 'vue'

export interface ConfirmOptions { title: string; text?: string; ok?: string; danger?: boolean }
export const pending = shallowRef<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)

export function confirm(options: ConfirmOptions): Promise<boolean> {
  pending.value?.resolve(false)
  return new Promise((resolve) => {
    pending.value = { ...options, resolve: (v) => { pending.value = null; resolve(v) } }
  })
}
