// Loaded only by the offline child-process contract test. No fallback to the network.
import assert from 'node:assert/strict'
globalThis.fetch = async (url, options) => {
  const target = new URL(url)
  assert.equal(target.origin, 'https://example-bucket.oss-cn-beijing.aliyuncs.com')
  assert.equal(options.redirect, 'error')
  assert.equal(options.credentials, 'omit')
  assert.match(options.headers.authorization, /^OSS4-HMAC-SHA256 /)
  if (options.method === 'GET') {
    const prefix = target.searchParams.get('prefix')
    assert.ok(prefix?.startsWith('docs/'))
    if (prefix === 'docs/error/') return new Response('<Error><Code>AccessDenied</Code><Message>synthetic-secret</Message></Error>', { status: 403 })
    if (prefix === 'docs/') {
      assert.equal(target.searchParams.get('delimiter'), '/')
      assert.equal(target.searchParams.get('continuation-token'), 'next')
      assert.equal(target.searchParams.get('max-keys'), '300')
    }
    const file = prefix === 'docs/' || prefix === 'docs/demo.txt'
      ? '<Contents><Key>docs/demo.txt</Key><Size>4</Size></Contents>' : ''
    return new Response('<ListBucketResult><IsTruncated>false</IsTruncated>' + file + '</ListBucketResult>')
  }
  assert.equal(options.method, 'PUT')
  assert.equal(decodeURIComponent(target.pathname), '/docs/demo (1).txt')
  assert.equal(options.headers['x-oss-forbid-overwrite'], 'true')
  assert.deepEqual([...options.body], [0, 10, 128, 255])
  return new Response('', { headers: { ETag: 'synthetic' } })
}
