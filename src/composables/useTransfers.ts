import { onBeforeUnmount, ref } from 'vue'
import type { OssBrowserService } from '../services/oss'
import type { OssEntry } from '../types/oss'
import { downloadToUserDevice } from '../utils/download'

export function useTransfers(getService: () => OssBrowserService, notify: (message: string) => void) {
  const downloadingKey = ref('')
  const downloadBytes = ref(0)
  const preview = ref<{ name: string; url: string; error: string } | null>(null)
  let controller: AbortController | undefined
  function cancelDownload() { controller?.abort() }
  onBeforeUnmount(cancelDownload)

  function openPreview(entry: OssEntry) {
    try { preview.value = { name: entry.name, url: getService().signedPreviewUrl(entry.key), error: '' } }
    catch { preview.value = { name: entry.name, url: '', error: '无法生成预览链接，请重新连接账号。' } }
  }

  async function download(entry: OssEntry) {
    if (controller) return
    downloadingKey.value = entry.key
    downloadBytes.value = 0
    controller = new AbortController()
    const service = getService()
    try {
      const result = await downloadToUserDevice((filename) => service.signedDownloadUrl(entry.key, filename), entry.name, {
        signal: controller.signal,
        onProgress: (bytes) => { downloadBytes.value = bytes },
      })
      if (result.status === 'saved') notify(`已保存：${result.path}`)
      else if (result.status === 'started') notify('已交给浏览器下载，请查看浏览器下载列表')
      else notify('已取消下载')
    } catch (error) {
      notify(error instanceof Error ? error.message : '下载失败，请重试。')
    } finally {
      downloadingKey.value = ''
      controller = undefined
    }
  }
  return { downloadingKey, downloadBytes, cancelDownload, download, preview, openPreview }
}
