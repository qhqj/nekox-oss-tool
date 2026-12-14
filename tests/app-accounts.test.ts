import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../src/App.vue'

const mocks = vi.hoisted(() => ({
  load: vi.fn(), save: vi.fn(), connect: vi.fn(), list: vi.fn(), disconnect: vi.fn(),
  download: vi.fn(), signDownload: vi.fn(), desktop: false,
}))
vi.mock('../src/utils/download', () => ({ downloadToUserDevice: mocks.download }))
vi.mock('../src/utils/config-storage', () => ({
  createInitialConfig: () => ({ region: 'oss-cn-beijing', bucket: '', accessKeyId: '', accessKeySecret: '', stsToken: '', endpoint: '', publicBaseUrl: '' }),
  canAutoConnect: (config: { accessKeySecret: string }) => Boolean(config.accessKeySecret),
  loadAccounts: mocks.load,
  saveAccounts: mocks.save,
}))
vi.mock('../src/services/oss', () => ({
  OssBrowserService: class {
    async connect(...args: unknown[]) { await mocks.connect(...args); return mocks.list('', '') }
    list = mocks.list
    disconnect = mocks.disconnect
    signedDownloadUrl = mocks.signDownload
    publicUrl = (key: string) => 'https://cdn.example.test/' + key
  },
}))
vi.mock('../src/utils/windowControls', () => ({
  isDesktopShell: () => mocks.desktop, startWindowDrag: vi.fn(), toggleMaximizeWindow: vi.fn(),
}))
const account = (id: string) => ({
  id, name: `账号 ${id}`, notes: `备注 ${id}`,
  config: { region: 'oss-cn-beijing', bucket: `bucket-${id}`, accessKeyId: `id-${id}`, accessKeySecret: 'synthetic-secret', stsToken: '', endpoint: '', publicBaseUrl: '' },
})
const result = (name: string) => ({ entries: [{ type: 'file', name, key: name, size: 12 }], isTruncated: false, nextContinuationToken: '' })
const start = () => mount(App, { global: { stubs: {
  ConfigModal: { name: 'ConfigModal', props: ['open', 'accounts', 'activeAccountId', 'error'], template: '<div />' },
  UploadModal: { name: 'UploadModal', props: ['open', 'prefix', 'service', 'accountLabel'], template: '<div />' },
  ImagePreviewModal: true, WindowControls: true,
} } })

beforeEach(() => {
  vi.resetAllMocks()
  mocks.load.mockResolvedValue({ version: 1, accounts: [account('a'), account('b')], activeAccountId: 'a' })
  mocks.save.mockResolvedValue(undefined)
  mocks.connect.mockResolvedValue(undefined)
  mocks.list.mockResolvedValue(result('first.txt'))
  mocks.desktop = false
  mocks.download.mockResolvedValue({ status: 'started' })
  mocks.signDownload.mockReturnValue('https://synthetic.example.test/file')
})

describe('account and upload isolation', () => {
  it('ignores repeated download clicks and profile changes until cancellation finishes', async () => {
    mocks.desktop = true
    let finish!: (value: { status: 'cancelled' }) => void
    mocks.download.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const wrapper = start(); await flushPromises()
    const download = wrapper.findAll('button').find((button) => button.text() === '下载')!
    await download.trigger('click'); await download.trigger('click')
    expect(mocks.download).toHaveBeenCalledOnce()
    const options = mocks.download.mock.calls[0][2]
    await wrapper.findAll('button').find((button) => button.text() === '取消下载')!.trigger('click')
    expect(options.signal.aborted).toBe(true)
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('connect', account('b'))
    await flushPromises(); expect(mocks.connect).toHaveBeenCalledOnce()
    finish({ status: 'cancelled' }); await flushPromises()
    expect(wrapper.get('#account-switch').attributes('disabled')).toBeUndefined()
    expect(wrapper.findAll('button').some((button) => button.text() === '取消下载')).toBe(false)
    wrapper.unmount()
  })
  it('ignores repeated profile connection requests while the first is pending', async () => {
    const wrapper = start(); await flushPromises()
    let finish!: () => void
    mocks.connect.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve }))
    const modal = wrapper.findComponent({ name: 'ConfigModal' })
    modal.vm.$emit('connect', account('b')); modal.vm.$emit('connect', account('b'))
    await flushPromises(); expect(mocks.connect).toHaveBeenCalledTimes(2)
    expect(mocks.save).toHaveBeenCalledOnce()
    finish(); await flushPromises()
    expect(mocks.save).toHaveBeenCalledTimes(2); expect(wrapper.get('#account-switch').element.value).toBe('b')
    wrapper.unmount()
  })
  it('accepts same-account upload credential replacement in memory without saving or reconnecting', async () => {
    const wrapper = start(); await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === '上传文件 / 文件夹')!.trigger('click')
    const saveCount = mocks.save.mock.calls.length, connectCount = mocks.connect.mock.calls.length
    wrapper.findComponent({ name: 'UploadModal' }).vm.$emit('credentials', {
      accessKeyId: 'new-id', accessKeySecret: 'synthetic-new-secret', stsToken: 'synthetic-new-token',
    })
    await flushPromises()
    expect(mocks.save).toHaveBeenCalledTimes(saveCount)
    expect(mocks.connect).toHaveBeenCalledTimes(connectCount)
    wrapper.findComponent({ name: 'UploadModal' }).vm.$emit('close'); await flushPromises()
    const updated = wrapper.findComponent({ name: 'ConfigModal' }).props('accounts')[0]
    expect(updated.config).toMatchObject({ bucket: 'bucket-a', accessKeyId: 'new-id', accessKeySecret: 'synthetic-new-secret' })
    expect(wrapper.text()).not.toContain('synthetic-new-secret')
    wrapper.unmount()
  })
  it('hands browser downloads off without claiming they were saved', async () => {
    const wrapper = start(); await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === '下载')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('已交给浏览器下载')
    expect(wrapper.text()).not.toContain('已保存：')
    const factory = mocks.download.mock.calls[0][0]
    factory('safe.txt')
    expect(mocks.signDownload).toHaveBeenCalledWith('first.txt', 'safe.txt')
    wrapper.unmount()
  })

  it('keeps the current account fixed and allows cancellation during a desktop download', async () => {
    mocks.desktop = true
    let finish!: (value: { status: 'cancelled' }) => void
    mocks.download.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const wrapper = start(); await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === '下载')!.trigger('click')
    const options = mocks.download.mock.calls[0][2]
    expect(wrapper.get('#account-switch').attributes('disabled')).toBeDefined()
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('connect', account('b'))
    await flushPromises(); expect(mocks.connect).toHaveBeenCalledTimes(1)
    options.onProgress(1024); await flushPromises()
    expect(wrapper.text()).toContain('已接收 1.0 KB')
    await wrapper.get('.tree-root').trigger('click'); await flushPromises()
    expect(wrapper.findAll('button').find((button) => button.text() === '取消下载')).toBeDefined()
    await wrapper.findAll('button').find((button) => button.text() === '取消下载')!.trigger('click')
    expect(options.signal.aborted).toBe(true)
    finish({ status: 'cancelled' }); await flushPromises()
    expect(wrapper.text()).toContain('已取消下载')
    expect(wrapper.get('#account-switch').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('reports a saved desktop file only after the download helper completes', async () => {
    mocks.desktop = true
    mocks.download.mockResolvedValueOnce({ status: 'saved', path: 'C:\\synthetic\\saved.txt' })
    const wrapper = start(); await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === '下载')!.trigger('click')
    await flushPromises(); expect(wrapper.text()).toContain('已保存：C:\\synthetic\\saved.txt')
    expect(wrapper.findAll('button').some((button) => button.text() === '取消下载')).toBe(false)
    wrapper.unmount()
  })

  it('aborts an active download when the view unmounts', async () => {
    let finish!: (value: { status: 'cancelled' }) => void
    mocks.download.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const wrapper = start(); await flushPromises()
    await wrapper.findAll('button').find((button) => button.text() === '下载')!.trigger('click')
    const signal = mocks.download.mock.calls[0][2].signal
    wrapper.unmount(); expect(signal.aborted).toBe(true)
    finish({ status: 'cancelled' }); await flushPromises()
  })

  it('labels saved edits while continuing to identify the actual connected bucket', async () => {
    const wrapper = start()
    await flushPromises()
    const edited = account('a')
    edited.config.bucket = 'new-saved-bucket'
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('save', edited)
    await flushPromises()
    expect(wrapper.get('#account-switch').text()).toContain('bucket-a（修改待重连）')
    expect(wrapper.findComponent({ name: 'UploadModal' }).props('accountLabel')).toBe('账号 a · bucket-a')
    expect(mocks.connect).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('does not advance pagination twice while a page request is pending', async () => {
    mocks.list.mockResolvedValueOnce({ ...result('first.txt'), isTruncated: true, nextContinuationToken: 'page-two' })
    const wrapper = start()
    await flushPromises()
    let finish: (value: ReturnType<typeof result>) => void = () => {}
    mocks.list.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve }))
    const next = wrapper.findAll('button').find((button) => button.text() === '下一页')!
    await next.trigger('click')
    await next.trigger('click')
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('第 2 页')
    finish(result('second.txt'))
    await flushPromises()
    expect(wrapper.text()).toContain('second.txt')
    wrapper.unmount()
  })

  it('keeps the existing connection and files when switching fails', async () => {
    const wrapper = start()
    await flushPromises()
    mocks.connect.mockRejectedValueOnce(new Error('连接失败'))
    await wrapper.get('#account-switch').setValue('b')
    await flushPromises()
    expect(wrapper.text()).toContain('bucket-a')
    expect(wrapper.text()).toContain('first.txt')
    expect(wrapper.findComponent({ name: 'ConfigModal' }).props('error')).toBe('连接失败')
    expect(mocks.save).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('keeps the current connection if a successfully checked profile cannot be saved', async () => {
    const wrapper = start()
    await flushPromises()
    mocks.save.mockRejectedValueOnce(new Error('无法保存'))
    await wrapper.get('#account-switch').setValue('b')
    await flushPromises()
    expect(wrapper.text()).toContain('bucket-a')
    expect(wrapper.findComponent({ name: 'ConfigModal' }).props('error')).toBe('无法保存')
    wrapper.unmount()
  })

  it('switches to the new account only after connect and persistence succeed', async () => {
    const wrapper = start()
    await flushPromises()
    mocks.list.mockResolvedValueOnce(result('second.txt'))
    await wrapper.get('#account-switch').setValue('b')
    await flushPromises()
    expect(wrapper.text()).toContain('bucket-b')
    expect(wrapper.text()).toContain('second.txt')
    expect(wrapper.text()).not.toContain('first.txt')
    expect(mocks.save.mock.lastCall?.[0].activeAccountId).toBe('b')
    wrapper.unmount()
  })

  it('switches configured buckets atomically and isolates bookmarks and directory requests', async () => {
    const profile = { ...account('a'), buckets: [{ bucket: 'assets', region: 'oss-cn-hangzhou', endpoint: '', publicBaseUrl: 'https://assets.example.test' }] }
    mocks.load.mockResolvedValue({ accounts: [profile], activeAccountId: 'a' })
    const wrapper = start(); await flushPromises()
    await wrapper.get('[aria-label="输入目录路径"]').trigger('click')
    await wrapper.get('form input').setValue('photos/2026')
    await wrapper.get('form').trigger('submit'); await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith('photos/2026/', '')
    await wrapper.get('.star').trigger('click')
    expect(wrapper.get('.places').text()).toContain('photos/2026/')
    mocks.list.mockRejectedValueOnce(new Error('列表被拒绝'))
    await wrapper.get('#bucket-switch').setValue('assets'); await flushPromises()
    expect(wrapper.get('h1').text()).toBe('bucket-a')
    expect(wrapper.get('.path-bar').text()).toContain('photos')
    expect(mocks.save).toHaveBeenCalledTimes(1)
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('close')
    let release!: (value: ReturnType<typeof result>) => void
    mocks.list.mockImplementationOnce(() => new Promise((resolve) => { release = resolve }))
    await wrapper.get('.refresh').trigger('click')
    await wrapper.get('#bucket-switch').setValue('assets'); await flushPromises()
    expect(mocks.connect).toHaveBeenLastCalledWith(expect.objectContaining({ bucket: 'assets', region: 'oss-cn-hangzhou', accessKeySecret: 'synthetic-secret' }), 'a')
    expect(wrapper.get('h1').text()).toBe('assets')
    expect(wrapper.get('.places').text()).not.toContain('photos/2026/')
    release(result('late.txt')); await flushPromises()
    expect(wrapper.text()).not.toContain('late.txt')
    await wrapper.get('#bucket-switch').setValue('bucket-a'); await flushPromises()
    expect(wrapper.get('.places').text()).toContain('photos/2026/')
    expect(wrapper.get('.path-bar').text()).toBe('根目录')
    wrapper.unmount()
  })

  it('copies only visible files, without credentials or network calls, and clears selection on paging', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    mocks.list.mockResolvedValueOnce({ entries: [...result('image.PNG').entries, ...result('a.md').entries,
      { type: 'folder', name: 'image', key: 'image/', size: 0 }], isTruncated: true, nextContinuationToken: 'two' })
    const wrapper = start(); await flushPromises()
    const click = async (label: string) => wrapper.findAll('button').find((item) => item.text() === label)!.trigger('click')
    await wrapper.get('[type=search]').setValue('IMAGE')
    await wrapper.get('[aria-label="全选可见文件"]').setValue(true)
    await click('复制 JSON 清单'); await flushPromises()
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({ version: 1, bucket: 'bucket-a', prefix: '',
      files: [{ name: 'image.PNG', key: 'image.PNG', size: 12, publicUrl: 'https://cdn.example.test/image.PNG' }] })
    expect(mocks.list).toHaveBeenCalledOnce()
    expect(mocks.signDownload).not.toHaveBeenCalled()
    await click('下一页'); await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith('', 'two')
    expect(wrapper.text()).not.toContain('已选')
    await click('上一页'); await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith('', '')
    wrapper.unmount()
    Reflect.deleteProperty(navigator, 'clipboard')
  })

  it('blocks profile changes for the lifetime of an upload dialog', async () => {
    const wrapper = start()
    await flushPromises()
    const upload = wrapper.findAll('button').find((button) => button.text() === '上传文件 / 文件夹')!
    await upload.trigger('click')
    expect(wrapper.get('#account-switch').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#bucket-switch').attributes('disabled')).toBeDefined()
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('connect', account('b'))
    await flushPromises()
    expect(mocks.connect).toHaveBeenCalledTimes(1)
    expect(wrapper.findComponent({ name: 'UploadModal' }).props('accountLabel')).toBe('账号 a · bucket-a')
    wrapper.unmount()
  })

  it('disconnects when removing the current local account', async () => {
    const wrapper = start()
    await flushPromises()
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('remove', 'a')
    await flushPromises()
    expect(mocks.disconnect).toHaveBeenCalledOnce()
    expect(wrapper.text()).not.toContain('first.txt')
    expect(mocks.save.mock.lastCall?.[0].accounts.map((item: { id: string }) => item.id)).toEqual(['b'])
    wrapper.unmount()
  })

  it('does not overwrite account storage after a vault load error', async () => {
    mocks.load.mockRejectedValueOnce(new Error('无法读取账号'))
    const wrapper = start()
    await flushPromises()
    wrapper.findComponent({ name: 'ConfigModal' }).vm.$emit('save', account('c'))
    await flushPromises()
    expect(mocks.save).not.toHaveBeenCalled()
    expect(wrapper.findComponent({ name: 'ConfigModal' }).props('error')).toContain('避免覆盖原有账号')
    wrapper.unmount()
  })
})
