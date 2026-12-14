#!/usr/bin/env node
// One bounded request per child process. Never read a caller-specified local path.
const maxHeader = 64 * 1024
const maxBytes = 64 * 1024 * 1024

async function readRequest() {
  let header = Buffer.alloc(0)
  let request
  const chunks = []
  let received = 0
  for await (let chunk of process.stdin) {
    if (!request) {
      const newline = chunk.indexOf(10)
      const end = newline < 0 ? chunk.length : newline
      if (header.length + end > maxHeader) throw new Error()
      header = Buffer.concat([header, chunk.subarray(0, end)])
      if (newline < 0) continue
      request = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(header))
      if (request?.version !== 1) throw new Error()
      chunk = chunk.subarray(end + 1)
    }
    received += chunk.length
    if (received > maxBytes) throw new Error()
    if (chunk.length) chunks.push(chunk)
  }
  if (!request) request = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(header))
  if (request?.version !== 1 || !['publicUrl', 'list', 'upload'].includes(request.method)) throw new Error()
  if (request.method === 'upload') {
    if (request.size !== received || typeof request.name !== 'string') throw new Error()
  } else if (received) throw new Error()
  return { request, chunks }
}

function reply(body) {
  process.stdout.write(JSON.stringify({ version: 1, ...body }) + '\n')
}

let api
try {
  if (process.argv.length !== 2 || process.stdin.isTTY) throw new Error()
  const { request, chunks } = await readRequest()
  // Browser.js only needs these globals at module startup and for the HTTPS default.
  // The CLI runs in its own process and the transport uses native fetch.
  globalThis.window = globalThis
  globalThis.location = new URL('https://localhost/')
  api = await import('./nekox.mjs')
  const { config, method, key, prefix, continuationToken, name, conflict } = request
  let data
  if (method === 'publicUrl') data = { publicUrl: api.publicUrl(config, key) }
  else {
    const client = api.createClient(config)
    if (method === 'list') data = await client.list({ prefix, continuationToken })
    else data = await client.upload(new File(chunks, name), { prefix, name, conflict })
  }
  reply({ ok: true, data })
} catch (error) {
  // Neither JSON.parse errors nor SDK exceptions may be printed verbatim.
  const code = api && error instanceof api.ApiError ? error.code : 'INVALID_INPUT'
  reply({ ok: false, error: { code } })
  process.exitCode = code === 'INVALID_INPUT' ? 2 : 1
}
