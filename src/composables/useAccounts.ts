import { computed, onMounted, ref, shallowRef } from 'vue'
import { OssBrowserService } from '../services/oss'
import type { OssAccount } from '../types/accounts'
import type { OssListResult } from '../types/oss'
import { accountTargets, copyAccount, useTarget } from '../utils/buckets'
import { canAutoConnect, loadAccounts, saveAccounts } from '../utils/config-storage'
import type { UploadCredentials } from '../utils/upload'

export function useAccounts(locked: () => boolean, changed: (scope?: string, page?: OssListResult) => void,
  notify: (message: string) => void) {
  const service = shallowRef(new OssBrowserService())
  const accounts = ref<OssAccount[]>([])
  const activeAccountId = ref('')
  const configAccountId = ref('')
  const connectedAccount = ref<OssAccount | null>(null)
  const initializing = ref(true)
  const connecting = ref(false)
  const configOpen = ref(false)
  const configError = ref('')
  const accountBusy = computed(() => initializing.value || connecting.value || locked())
  const savedProfile = computed(() => accounts.value.find((item) => item.id === connectedAccount.value?.id))
  const targets = computed(() => savedProfile.value ? accountTargets(savedProfile.value) : [])
  const liveBucket = computed(() => connectedAccount.value?.config.bucket ?? '')
  let storageReady = false

  onMounted(async () => {
    try {
      const state = await loadAccounts()
      accounts.value = state.accounts
      activeAccountId.value = state.activeAccountId
      storageReady = true
      const account = state.accounts.find((item) => item.id === state.activeAccountId)
      initializing.value = false
      if (account && canAutoConnect(account.config)) await connect(account)
      else configOpen.value = true
      if (state.storageWarning) {
        configError.value = state.storageWarning
        configOpen.value = true
      }
    } catch (error) {
      report(error)
    } finally { initializing.value = false }
  })

  function report(error: unknown) {
    configError.value = error instanceof Error ? error.message : '账号操作失败。'
    configOpen.value = true
  }

  async function persist(next: OssAccount[], id: string) {
    if (!storageReady) throw new Error('账号存储尚未成功读取。请修复读取错误后重新启动，避免覆盖原有账号。')
    await saveAccounts({ version: 1, accounts: next, activeAccountId: id })
    accounts.value = next
    activeAccountId.value = id
  }

  async function run(action: () => Promise<void>) {
    if (accountBusy.value) return
    connecting.value = true
    configError.value = ''
    try { await action() }
    catch (error) { report(error) }
    finally { connecting.value = false }
  }

  function save(account: OssAccount, activate: boolean) {
    return run(async () => {
      const next = accounts.value.slice()
      const index = next.findIndex((item) => item.id === account.id)
      next[index === -1 ? next.length : index] = copyAccount(account)
      if (!activate) {
        await persist(next, activeAccountId.value || account.id)
        notify('账号已保存，连接后使用新的配置')
        return
      }

      // Commit the new session only after the first listing and local metadata save both succeed.
      configAccountId.value = account.id
      const candidate = new OssBrowserService()
      const page = await candidate.connect(account.config, account.id)
      await persist(next, account.id)
      service.value = candidate
      connectedAccount.value = copyAccount(account)
      configOpen.value = false
      const { bucket, region, endpoint } = account.config
      changed(JSON.stringify([account.id, bucket, region, endpoint]), page)
      notify(`已连接：${account.name} · ${bucket}`)
    })
  }

  function removeAccount(id: string) {
    return run(async () => {
      const next = accounts.value.filter((item) => item.id !== id)
      await persist(next, activeAccountId.value === id ? next[0]?.id || '' : activeAccountId.value)
      if (connectedAccount.value?.id === id) {
        service.value.disconnect()
        connectedAccount.value = null
        changed()
      }
      if (configAccountId.value === id) configAccountId.value = activeAccountId.value
      notify('已移除本机账号')
    })
  }

  function connect(account: OssAccount) { return save(account, true) }
  function selectAccount(event: Event) {
    const select = event.target as HTMLSelectElement
    const account = accounts.value.find((item) => item.id === select.value)
    select.value = connectedAccount.value?.id || ''
    if (!account || accountBusy.value) return
    configAccountId.value = account.id
    if (!canAutoConnect(account.config)) {
      configError.value = '请补充此账号的凭证后连接。'
      configOpen.value = true
      return
    }
    return connect(account)
  }

  function selectBucket(event: Event) {
    const select = event.target as HTMLSelectElement
    const index = targets.value.findIndex((target) => target.bucket === select.value)
    select.value = liveBucket.value
    const account = savedProfile.value
    if (!account || accountBusy.value || index < 0) return
    if (!canAutoConnect(account.config)) {
      configAccountId.value = account.id
      configError.value = '请补充此账号的凭证后连接。'
      configOpen.value = true
      return
    }
    return connect(useTarget(account, index))
  }

  function accountOptionLabel(account: OssAccount) {
    const live = connectedAccount.value?.id === account.id ? connectedAccount.value : null
    const pending = live && JSON.stringify(live) !== JSON.stringify(account)
    const shown = live || account
    return `${shown.name} · ${shown.config.bucket || '未填 Bucket'}${pending ? '（修改待重连）' : ''}`
  }

  function replaceCredentials(credentials: UploadCredentials) {
    const live = connectedAccount.value
    if (!live) return
    const saved = savedProfile.value
    // Do not attach live credentials to a pending profile edit with a different endpoint.
    if (saved && JSON.stringify(saved.config) === JSON.stringify(live.config)) Object.assign(saved.config, credentials)
    Object.assign(live.config, credentials)
  }

  return { service, accounts, activeAccountId, configAccountId, connectedAccount, liveBucket, targets,
    initializing, connecting, accountBusy, configOpen, configError, connect, selectAccount, selectBucket,
    accountOptionLabel, removeAccount, saveAccount: (account: OssAccount) => save(account, false), replaceCredentials }
}
