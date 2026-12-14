import { objectUrl } from './services/catalog'
import { OssBrowserService } from './services/oss'
import type { OssConfig, OssListResult, UploadResult } from './types/oss'
import { validateUploadFileName, validateUploadRelativePath } from './utils/file'
import { normalizeHttpsUrl, parseOssHostInput } from './utils/oss-config'
import { UploadStoppedError, isCredentialFailure } from './utils/upload'

export const apiVersion = 1
export type PublicTarget = Pick<OssConfig, 'bucket' | 'region'> & { publicBaseUrl?: string }
export type ClientConfig = PublicTarget & Pick<OssConfig, 'accessKeyId' | 'accessKeySecret'> & {
  stsToken?: string
  endpoint?: string
}
export type ApiErrorCode = 'INVALID_INPUT' | 'LIST_FAILED' | 'UPLOAD_FAILED' | 'CREDENTIALS' | 'CANCELLED' | 'BUSY'
export class ApiError extends Error {
  constructor(public readonly code: ApiErrorCode) {
    super(code)
    this.name = 'ApiError'
  }
}

export interface NekoxClient {
  list(options?: { prefix?: string; continuationToken?: string }): Promise<OssListResult>
  upload(file: File, options?: {
    prefix?: string
    name?: string
    conflict?: 'skip' | 'rename'
    signal?: AbortSignal
    onProgress?: (percent: number) => void
  }): Promise<{ status: 'success'; result: UploadResult } | { status: 'skipped'; key: string }>
}

function input<T>(read: () => T): T {
  try { return read() }
  catch { throw new ApiError('INVALID_INPUT') }
}

function text(value: unknown, fallback?: string): string {
  if (value === undefined && fallback !== undefined) return fallback
  if (typeof value !== 'string' || (fallback === undefined && !value.trim())) throw new ApiError('INVALID_INPUT')
  return value
}

function target(config: PublicTarget) {
  const bucket = text(config.bucket)
  const region = text(config.region)
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) || !/^oss-[a-z0-9-]+$/.test(region)) throw new ApiError('INVALID_INPUT')
  return { bucket, region, publicBaseUrl: normalizeHttpsUrl(text(config.publicBaseUrl, ''), 'CDN', true) }
}

function directory(prefix = ''): string {
  if (prefix === '') return prefix
  if (typeof prefix !== 'string' || !prefix.endsWith('/')) throw new ApiError('INVALID_INPUT')
  validateUploadRelativePath(prefix.slice(0, -1))
  return prefix
}

/** Offline. Never signs or checks object accessibility. */
export function publicUrl(config: PublicTarget, key: string): string {
  return input(() => objectUrl(target(config), validateUploadRelativePath(text(key))))
}

/** Each instance owns one destination. No account vault, credential refresh, or root probe. */
export function createClient(config: ClientConfig): NekoxClient {
  const service = input(() => {
    const endpoint = normalizeHttpsUrl(text(config.endpoint, ''), 'Endpoint')
    if (parseOssHostInput(endpoint)) throw new ApiError('INVALID_INPUT')
    return OssBrowserService.create({
      ...target(config), accessKeyId: text(config.accessKeyId), accessKeySecret: text(config.accessKeySecret),
      stsToken: text(config.stsToken, ''), endpoint,
    })
  })
  let busy = false
  return {
    async list(options = {}) {
      const [prefix, token] = input(() => [directory(options.prefix), text(options.continuationToken, '')])
      try { return await service.list(prefix, token) }
      catch { throw new ApiError('LIST_FAILED') }
    },
    async upload(file, options = {}) {
      if (busy) throw new ApiError('BUSY')
      const { name, prefix, conflict } = input(() => {
        if (!(file instanceof File)) throw new ApiError('INVALID_INPUT')
        const conflict = options.conflict === undefined ? 'skip' : options.conflict
        if (conflict !== 'skip' && conflict !== 'rename') throw new ApiError('INVALID_INPUT')
        const name = validateUploadFileName(text(options.name === undefined ? file.name : options.name))
        return { name, prefix: directory(options.prefix), conflict }
      })
      busy = true
      try {
        return await service.uploadFile(prefix, file, name, {
          signal: options.signal,
          onProgress: (value) => {
            // An observer failure must not turn a completed PUT into a retryable failure.
            try { options.onProgress?.(value) } catch { /* caller-owned callback */ }
          },
          resolveConflict: async () => conflict,
        })
      } catch (error) {
        if (error instanceof UploadStoppedError) throw new ApiError('CANCELLED')
        throw new ApiError(isCredentialFailure(error) ? 'CREDENTIALS' : 'UPLOAD_FAILED')
      } finally { busy = false }
    },
  }
}
