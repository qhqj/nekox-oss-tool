import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import type { OssBrowserService } from '../services/oss'
import type { OssEntry, OssListResult } from '../types/oss'
import { validateUploadRelativePath } from '../utils/file'

export function parsePrefix(path: string) {
  if (path === '' || path === '/') return ''
  const relative = path.replace(/^\//, '').replace(/\/$/, '')
  return validateUploadRelativePath(relative) + '/'
}

export function useDirectory(read: OssBrowserService['list'], locked: () => boolean) {
  const currentPrefix = ref('')
  const entries = shallowRef<OssEntry[]>([])
  const loading = ref(false)
  const listError = ref('')
  const tokens = ref([''])
  const nextToken = ref('')
  const pageIndex = computed(() => tokens.value.length)
  const recent = ref<string[]>([])
  const bookmarks = ref<string[]>([])
  const saved = new Map<string, string[]>()
  let scope = ''
  let request = 0
  onBeforeUnmount(() => { request++ })

  const breadcrumbs = computed(() => {
    const items = [{ label: '根目录', prefix: '' }]
    let prefix = ''
    for (const part of currentPrefix.value.split('/').slice(0, -1)) {
      prefix += part + '/'
      items.push({ label: part || '（空段）', prefix })
    }
    return items
  })

  function accept(result: OssListResult) {
    entries.value = result.entries
    nextToken.value = result.isTruncated ? result.nextContinuationToken : ''
  }

  function reset(target = '', initial?: OssListResult) {
    request++
    scope = target
    bookmarks.value = saved.get(scope) ?? []
    recent.value = []
    currentPrefix.value = nextToken.value = listError.value = ''
    entries.value = []
    tokens.value = ['']
    loading.value = false
    if (initial) accept(initial)
  }

  function toggleBookmark(prefix: string) {
    if (!prefix || !scope) return
    bookmarks.value = bookmarks.value.includes(prefix)
      ? bookmarks.value.filter((item) => item !== prefix) : [prefix, ...bookmarks.value]
    saved.set(scope, bookmarks.value)
  }

  async function load(prefix: string, history: string[]) {
    const id = ++request
    loading.value = true
    listError.value = ''
    currentPrefix.value = prefix
    tokens.value = history
    entries.value = []
    nextToken.value = ''
    try {
      const result = await read(prefix, history[history.length - 1])
      if (request !== id) return false
      if (result.isTruncated && (!result.nextContinuationToken || history.includes(result.nextContinuationToken))) {
        throw new Error('OSS 分页标记异常，请刷新目录。')
      }
      accept(result)
      if (prefix) recent.value = [prefix, ...recent.value.filter((item) => item !== prefix)].slice(0, 6)
      return true
    } catch (error) {
      if (request === id) listError.value = error instanceof Error ? error.message : '目录读取失败。'
      return false
    } finally {
      if (request === id) loading.value = false
    }
  }

  function enterFolder(prefix: string) {
    if (!locked()) return load(prefix, [''])
  }
  function changePage(action: 'first' | 'previous' | 'next' | 'retry') {
    if (loading.value || locked()) return
    const history = [...tokens.value]
    if (action === 'next') {
      if (!nextToken.value) return
      history.push(nextToken.value)
    } else if (action === 'previous') {
      if (history.length < 2) return
      history.pop()
    } else if (action === 'first') history.length = 1
    return load(currentPrefix.value, history)
  }

  return { currentPrefix, entries, loading, listError, nextToken, pageIndex, recent, bookmarks, breadcrumbs,
    reset, toggleBookmark, enterFolder, changePage, refresh: () => load(currentPrefix.value, ['']) }
}
