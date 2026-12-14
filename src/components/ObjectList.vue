<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { OssEntry } from '../types/oss'
import { formatBytes, isImageFile } from '../utils/file'
import Icon from './Icon.vue'

const props = defineProps<{
  entries: OssEntry[]
  downloadingKey: string
  loading: boolean
  busy: boolean
  page: number
  hasNext: boolean
}>()
const emit = defineEmits<{
  folder: [prefix: string]
  preview: [entry: OssEntry]
  download: [entry: OssEntry]
  copy: [items: OssEntry[], format: 'links' | 'json' | 'keys']
  pageChange: [action: 'first' | 'previous' | 'next']
}>()

const query = ref('')
const filter = ref('all')
const order = ref('original')
const grid = ref(false)
const selected = ref<string[]>([])
const list = ref<HTMLElement | null>(null)
const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
const visible = computed(() => {
  const term = query.value.trim().toLowerCase()
  const items = props.entries.filter((item) => item.name.toLowerCase().includes(term) &&
    (filter.value === 'all' || filter.value === item.type ||
      (filter.value === 'image' && item.type === 'file' && isImageFile(item.name))))
  if (order.value === 'original') return items
  return items.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1
    if (order.value.startsWith('size') && a.size !== b.size) {
      return order.value === 'sizeDesc' ? b.size - a.size : a.size - b.size
    }
    return collator.compare(a.name, b.name) * (order.value === 'nameDesc' ? -1 : 1)
  })
})
const files = computed(() => visible.value.filter((entry) => entry.type === 'file'))
const picked = computed(() => files.value.filter((entry) => selected.value.includes(entry.key)))
const all = computed(() => !!files.value.length && picked.value.length === files.value.length)
const total = computed(() => files.value.reduce((sum, entry) => sum + entry.size, 0))

function clearFilters() { query.value = ''; filter.value = 'all' }
watch(() => props.entries, () => { clearFilters(); selected.value = [] })
watch([query, filter], () => { selected.value = [] })
watch(visible, () => { if (list.value) list.value.scrollTop = 0 })
</script>

<template>
  <div class="list-tools">
    <div class="search">
      <Icon name="search" />
      <input v-model="query" type="search" aria-label="筛选本页名称" placeholder="筛选本页名称" :disabled="loading" />
    </div>
    <select v-model="filter" aria-label="本页类型" :disabled="loading">
      <option value="all">全部类型</option><option value="folder">文件夹</option>
      <option value="file">文件</option><option value="image">图片</option>
    </select>
    <select v-model="order" aria-label="本页排序">
      <option value="original">默认顺序</option><option value="name">名称升序</option>
      <option value="nameDesc">名称降序</option><option value="sizeDesc">大文件优先</option>
      <option value="size">小文件优先</option>
    </select>
    <div class="view-switch">
      <button type="button" title="列表视图" aria-label="列表视图" :aria-pressed="!grid" @click="grid = false"><Icon name="list" /></button>
      <button type="button" title="网格视图" aria-label="网格视图" :aria-pressed="grid" @click="grid = true"><Icon name="grid" /></button>
    </div>
  </div>
  <div class="list-head" :class="{ picking: picked.length }">
    <input type="checkbox" aria-label="全选可见文件" :disabled="!files.length" :checked="all"
      :indeterminate="!!picked.length && !all" @change="selected = all ? [] : files.map(item => item.key)" />
    <template v-if="picked.length">
      <strong>已选 {{ picked.length }} 项</strong>
      <button type="button" @click="emit('copy', picked, 'links')">复制链接</button>
      <button type="button" @click="emit('copy', picked, 'keys')">复制 Key</button>
      <button type="button" @click="emit('copy', picked, 'json')">复制 JSON 清单</button>
      <button type="button" @click="selected = []">取消选择</button>
    </template>
    <template v-else-if="!grid"><span>名称</span><span>大小</span><span>操作</span></template>
    <span v-else>全选可见文件</span>
  </div>
  <div ref="list" class="file-area" :aria-busy="loading">
    <div v-if="loading" class="loading-list" role="status">正在读取目录…</div>
    <div v-else-if="!visible.length" class="empty">
      <Icon :name="entries.length ? 'search' : 'folder'" />
      <strong>{{ entries.length ? '本页没有匹配项' : '当前页没有文件或文件夹' }}</strong>
      <button v-if="entries.length" type="button" class="secondary-button" @click="clearFilters">清除筛选</button>
      <span v-else-if="!hasNext && page === 1">上传文件后会显示在这里。</span>
    </div>
    <div v-else class="file-list" :class="{ grid }">
      <div v-for="entry in visible" :key="entry.key" class="file-row" :class="{ picked: selected.includes(entry.key) }">
        <input v-if="entry.type === 'file'" v-model="selected" type="checkbox" :aria-label="'选择 ' + entry.name" :value="entry.key" />
        <span v-else class="spacer" />
        <button v-if="entry.type === 'folder'" class="file-name folder-name" type="button" :title="entry.key" :disabled="busy" @click="emit('folder', entry.key)">
          <Icon name="folder" /><span>{{ entry.name || '（空段）' }}</span>
        </button>
        <button v-else-if="isImageFile(entry.name)" class="file-name image-name" type="button" :title="'点击预览 ' + entry.name" @click="emit('preview', entry)">
          <Icon name="image" /><span>{{ entry.name }}</span>
        </button>
        <div v-else class="file-name" :title="entry.name"><Icon name="file" /><span>{{ entry.name }}</span></div>
        <span class="file-size">{{ entry.type === 'folder' ? '—' : formatBytes(entry.size) }}</span>
        <div class="row-actions">
          <template v-if="entry.type === 'file'">
            <button type="button" title="复制公共链接" @click="emit('copy', [entry], 'links')"><Icon name="link" />复制链接</button>
            <button type="button" title="下载文件" :disabled="!!downloadingKey || busy" @click="emit('download', entry)">
              <Icon name="download" />{{ downloadingKey === entry.key ? '下载中…' : '下载' }}
            </button>
          </template>
          <button v-else type="button" :disabled="busy" @click="emit('folder', entry.key)">打开<Icon name="arrow" /></button>
        </div>
      </div>
    </div>
  </div>
  <footer class="list-footer">
    <span aria-live="polite">本页 {{ visible.length - files.length }} 个文件夹 · {{ files.length }} 个文件 · {{ formatBytes(total) }}</span>
    <nav aria-label="目录分页">
      <button v-if="page > 2" type="button" :disabled="busy || loading" @click="emit('pageChange', 'first')">第一页</button>
      <button v-if="page > 1" type="button" :disabled="busy || loading" @click="emit('pageChange', 'previous')">上一页</button>
      <span>第 {{ page }} 页</span>
      <button v-if="hasNext" type="button" :disabled="busy || loading" @click="emit('pageChange', 'next')">下一页</button>
    </nav>
  </footer>
</template>
