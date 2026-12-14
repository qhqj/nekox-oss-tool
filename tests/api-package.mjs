import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

const cli = fileURLToPath(new URL('../install/api/cli.mjs', import.meta.url))
const transport = new URL('./api-fetch.mjs', import.meta.url)
const config = { bucket: 'example-bucket', region: 'oss-cn-beijing', accessKeyId: 'synthetic-id',
  accessKeySecret: 'synthetic-secret', stsToken: 'synthetic-token', publicBaseUrl: 'https://cdn.example.test/base' }

function call(request, status = 0, bytes = []) {
  const header = typeof request === 'string' ? request : JSON.stringify({ version: 1, config, ...request })
  const result = spawnSync(process.execPath, ['--import', transport.href, cli], {
    input: Buffer.concat([Buffer.from(header + '\n'), Buffer.from(bytes)]), encoding: 'utf8', timeout: 7500,
  })
  assert.doesNotMatch(result.stdout + result.stderr, /synthetic-(secret|token|id)|Authorization:/i)
  assert.equal(result.status, status)
  const response = JSON.parse(result.stdout)
  assert.equal(response.version, 1)
  assert.equal(response.ok, !status)
  return status ? response.error.code : response.data
}
assert.match(readFileSync(new URL('../install/api/types/oss.d.ts', import.meta.url), 'utf8'), /interface OssListResult/)
assert.equal(call({ method: 'publicUrl', key: '封面 #.png' }).publicUrl, 'https://cdn.example.test/base/%E5%B0%81%E9%9D%A2%20%23.png')
assert.deepEqual(call({ method: 'list', prefix: 'docs/', continuationToken: 'next' }).entries,
  [{ type: 'file', name: 'demo.txt', size: 4, key: 'docs/demo.txt' }])
const payload = [0, 10, 128, 255]
const upload = { method: 'upload', prefix: 'docs/', name: 'demo.txt', size: payload.length }
assert.deepEqual(call(upload, 0, payload), { status: 'skipped', key: 'docs/demo.txt' })
assert.deepEqual(call({ ...upload, conflict: 'rename' }, 0, payload), {
  status: 'success', result: { key: 'docs/demo (1).txt', publicUrl: 'https://cdn.example.test/base/docs/demo%20(1).txt', renamed: true },
})
assert.equal(call({ method: 'list', prefix: 'docs/error/' }, 1), 'LIST_FAILED')
for (const request of [
  '{"accessKeySecret":"synthetic-secret"', { version: 2, method: 'list' }, { method: 'delete' }, upload,
  { method: 'list', prefix: '../' }, { method: 'list', config: { ...config, endpoint: 'http://example.test' } },
  { ...upload, size: 0, conflict: 'overwrite' }, { ...upload, size: 0, name: 'a/b' },
]) assert.equal(call(request, 2), 'INVALID_INPUT')
console.log('Offline API package checks passed')
