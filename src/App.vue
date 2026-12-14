<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import ConfigModal from './components/ConfigModal.vue'
import ImagePreviewModal from './components/ImagePreviewModal.vue'
import UploadModal from './components/UploadModal.vue'
import WindowControls from './components/WindowControls.vue'
import ObjectList from './components/ObjectList.vue'
import Icon from './components/Icon.vue'
import { useAccounts } from './composables/useAccounts'
import { useDirectory, parsePrefix } from './composables/useDirectory'
import { useTransfers } from './composables/useTransfers'
import type { OssEntry } from './types/oss'
import type { UploadCredentials } from './utils/upload'
import { copyText } from './utils/clipboard'
import { formatBytes } from './utils/file'
import { isDesktopShell, startWindowDrag, toggleMaximizeWindow } from './utils/windowControls'
import { version } from '../package.json'

const isDesktop = isDesktopShell()
const toast = ref('')
let toastTimer = 0
onBeforeUnmount(() => window.clearTimeout(toastTimer))
function notify(message: string) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { toast.value = '' }, message.length > 28 ? 3600 : 2200)
}

const uploadOpen = ref(false)
const uploading = ref(false)
const editing = ref(false)
const pathInput = ref<HTMLInputElement>()
const pathDraft = ref('')
const {
  service, accounts, activeAccountId, configAccountId, connectedAccount, liveBucket, targets,
  initializing, connecting, accountBusy, configOpen, configError, connect, selectAccount, selectBucket,
  accountOptionLabel, removeAccount, saveAccount, replaceCredentials,
} = useAccounts(() => uploadOpen.value || !!downloadingKey.value, (scope, page) => {
  editing.value = false
  preview.value = null
  reset(scope, page)
}, notify)
const { downloadingKey, downloadBytes, cancelDownload, download, preview, openPreview } = useTransfers(() => service.value, notify)
const navigationLocked = computed(() => !connectedAccount.value || connecting.value || uploadOpen.value)
const {
  currentPrefix, entries, loading, listError, nextToken, pageIndex, recent, bookmarks, breadcrumbs,
  reset, toggleBookmark, enterFolder, changePage, refresh,
} = useDirectory((prefix, token) => service.value.list(prefix, token), () => navigationLocked.value)
const folders = computed(() => entries.value.filter((entry) => entry.type === 'folder'))
const accountLabel = computed(() => connectedAccount.value ? `${connectedAccount.value.name} · ${liveBucket.value}` : '未连接账号')

function navigate(prefix: string) {
  editing.value = false
  return enterFolder(prefix)
}
function editPath() {
  pathDraft.value = currentPrefix.value
  editing.value = true
  nextTick(() => { pathInput.value?.focus(); pathInput.value?.select() })
}
function jump() {
  try { navigate(parsePrefix(pathDraft.value)) }
  catch { notify('输入相对目录，例如 photos/2026/，不要包含 ..、空段或盘符。') }
}
async function reload() {
  if (!navigationLocked.value && !loading.value && await refresh()) notify('目录已刷新')
}

function updateUploadCredentials(value: UploadCredentials) {
  if (uploadOpen.value && !uploading.value) replaceCredentials(value)
}

async function copy(value: string, success = '链接已复制') {
  notify(await copyText(value) ? success : '复制失败，请检查剪贴板权限。')
}

function copyEntries(items: OssEntry[], format: 'links' | 'keys' | 'json') {
  if (format === 'json') {
    const files = items.map(({ name, key, size }) => ({ name, key, size, publicUrl: service.value.publicUrl(key) }))
    return copy(JSON.stringify({ version: 1, bucket: liveBucket.value, prefix: currentPrefix.value, files }, null, 2), 'JSON 清单已复制')
  }
  if (format === 'keys' && items.some((item) => /[\r\n]/.test(item.key))) {
    return notify('Key 含换行符，请复制 JSON 清单以保留原始名称。')
  }
  const lines = items.map(({ key }) => format === 'keys' ? key : service.value.publicUrl(key))
  return copy(lines.join('\n'), `已复制 ${lines.length} 个${format === 'keys' ? ' Key' : '公共链接'}`)
}

function drag(event: MouseEvent) {
  if (event.button === 0 && !(event.target as HTMLElement).closest('button, .window-controls')) void startWindowDrag()
}
</script>

<template>
  <div class="app-shell" data-theme="light">
    <header v-if="isDesktop" class="app-chrome" data-tauri-drag-region="" @mousedown="drag" @dblclick.self="toggleMaximizeWindow">
      <span>Nekox OSS Tool</span><WindowControls />
    </header>
    <main class="workspace">
      <aside class="sidebar">
        <div class="brand"><img src="/app-icon.svg" alt="" /><strong>Nekox</strong><span>OSS TOOL</span></div>
        <div class="profile">
          <label for="account-switch"><Icon name="user" />当前账号</label>
          <select id="account-switch" :value="connectedAccount?.id || ''" :disabled="accountBusy || !accounts.length" @change="selectAccount">
            <option value="" disabled>{{ initializing ? '读取账号中…' : '选择账号并连接' }}</option>
            <option v-for="account in accounts" :key="account.id" :value="account.id">{{ accountOptionLabel(account) }}</option>
          </select>
          <label for="bucket-switch"><Icon name="bucket" />存储桶</label>
          <select id="bucket-switch" :value="liveBucket" :disabled="accountBusy || !targets.length" @change="selectBucket">
            <option v-if="!targets.some(item => item.bucket === liveBucket)" :value="liveBucket" disabled>{{ liveBucket || '尚未连接' }}</option>
            <option v-for="target in targets" :key="target.bucket" :value="target.bucket">{{ target.bucket }}</option>
          </select>
          <p v-if="connectedAccount?.notes" :title="connectedAccount.notes">{{ connectedAccount.notes }}</p>
          <button type="button" :disabled="accountBusy" @click="configOpen = true">管理账号与存储桶<Icon name="arrow" /></button>
        </div>
        <nav class="places" aria-label="目录导航">
          <button class="tree-root" type="button" :disabled="navigationLocked" :class="{ active: !currentPrefix }" @click="navigate('')">
            <Icon name="folder" />根目录
          </button>
          <h3>会话收藏</h3>
          <button v-for="path in bookmarks" :key="path" type="button" :disabled="navigationLocked" :title="path" :class="{ active: currentPrefix === path }" @click="navigate(path)">
            <Icon name="star" /><span>{{ path }}</span>
          </button>
          <p v-if="!bookmarks.length">进入目录后，点星标收藏。</p>
          <template v-if="recent.length">
            <h3>最近访问</h3>
            <button v-for="path in recent" :key="path" type="button" :disabled="navigationLocked" :title="path" @click="navigate(path)">
              <Icon name="clock" /><span>{{ path }}</span>
            </button>
          </template>
          <template v-if="folders.length">
            <h3>本页子目录</h3>
            <button v-for="item in folders" :key="item.key" type="button" :disabled="navigationLocked" @click="navigate(item.key)">
              <Icon name="folder" /><span>{{ item.name }}</span>
            </button>
          </template>
        </nav>
        <div class="side-foot"><Icon name="shield" />凭据仅限本次会话<span>v{{ version }}</span></div>
      </aside>

      <section class="content-panel">
        <header class="workspace-head">
          <div>
            <h1 :title="liveBucket">{{ liveBucket || '文件工作台' }}</h1>
            <span class="connection" :class="{ online: connectedAccount }">
              {{ connecting ? '正在连接…' : connectedAccount ? '已连接 · ' + connectedAccount.config.region : '未连接' }}
            </span>
          </div>
          <button class="secondary-button" type="button" :disabled="accountBusy" @click="configOpen = true"><Icon name="user" />账号</button>
          <button class="primary-button" type="button" :disabled="navigationLocked || loading || !!listError" @click="uploadOpen = true">
            <Icon name="upload" />上传文件 / 文件夹
          </button>
        </header>

        <div v-if="!connectedAccount" class="empty welcome">
          <img src="/app-icon.svg" alt="" />
          <h2>连接你的 OSS 存储桶</h2>
          <span>浏览目录，上传文件，复制公共链接。</span>
          <button class="primary-button" type="button" :disabled="accountBusy" @click="configOpen = true">{{ initializing ? '读取账号中…' : '添加或连接账号' }}</button>
        </div>
        <template v-else>
          <div class="location">
            <form v-if="editing" @submit.prevent="jump">
              <input ref="pathInput" v-model="pathDraft" aria-label="目录路径" placeholder="例如 photos/2026/" @keydown.esc.prevent="editing = false" />
              <button type="submit" class="primary-button" :disabled="navigationLocked">前往</button>
              <button type="button" class="secondary-button" @click="editing = false">取消</button>
            </form>
            <template v-else>
              <nav aria-label="目录路径" class="path-bar">
                <template v-for="(item, index) in breadcrumbs" :key="item.prefix">
                  <Icon v-if="index" name="arrow" />
                  <button type="button" :title="item.prefix" :disabled="navigationLocked" @click="navigate(item.prefix)">{{ item.label }}</button>
                </template>
              </nav>
              <button class="tool" type="button" title="输入目录路径" aria-label="输入目录路径" :disabled="navigationLocked" @click="editPath"><Icon name="edit" /></button>
              <button v-if="currentPrefix" class="tool star" type="button" title="收藏或取消收藏当前目录" aria-label="收藏当前目录" :aria-pressed="bookmarks.includes(currentPrefix)" :disabled="loading || !!listError" @click="toggleBookmark(currentPrefix)"><Icon name="star" /></button>
              <button class="tool refresh" type="button" :disabled="navigationLocked || loading" @click="reload"><Icon name="refresh" />刷新</button>
            </template>
          </div>
          <div v-if="isDesktop && downloadingKey" class="download-bar" role="status">
            <span>下载 {{ downloadingKey }} · 已接收 {{ formatBytes(downloadBytes) }}</span>
            <button type="button" @click="cancelDownload">取消下载</button>
          </div>
          <div v-if="listError" class="empty error-state" role="alert">
            <strong>目录读取失败</strong><span>{{ listError }}</span>
            <button type="button" class="secondary-button" @click="changePage('retry')">重试</button>
            <button v-if="pageIndex > 1" type="button" class="secondary-button" @click="changePage('previous')">上一页</button>
          </div>
          <ObjectList v-else :entries="entries" :loading="loading" :busy="navigationLocked" :downloading-key="downloadingKey"
            :page="pageIndex" :has-next="!!nextToken" @folder="navigate" @download="download" @preview="openPreview"
            @copy="copyEntries" @page-change="changePage" />
        </template>
      </section>
    </main>

    <ConfigModal :open="configOpen" :accounts="accounts" :initial-selected-account-id="configAccountId || activeAccountId"
      :active-account-id="connectedAccount?.id || ''" :connecting="connecting || initializing" :error="configError"
      @close="configOpen = false" @connect="connect" @save="saveAccount" @remove="removeAccount" />
    <ImagePreviewModal :open="!!preview" :name="preview?.name || ''" :url="preview?.url || ''" :error="preview?.error || ''" @close="preview = null" />
    <UploadModal :open="uploadOpen" :prefix="currentPrefix" :service="service" :account-label="accountLabel"
      @close="!uploading && (uploadOpen = false)" @busy="uploading = $event" @credentials="updateUploadCredentials"
      @completed="refresh" @copy="copy" />
    <transition name="toast"><div v-if="toast" class="toast" role="status">{{ toast }}</div></transition>
  </div>
</template>
