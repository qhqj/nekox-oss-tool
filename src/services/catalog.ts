import type OSS from 'ali-oss'
import type { BucketTarget } from '../types/accounts'
import type { OssListResult } from '../types/oss'
import { basename, encodeObjectKey } from '../utils/file'
import { formatOssConnectError } from '../utils/oss-config'

export function objectUrl(target: Omit<BucketTarget, 'endpoint'>, key: string): string {
  const base = target.publicBaseUrl || `https://${target.bucket}.${target.region}.aliyuncs.com`
  return `${base}/${encodeObjectKey(key)}`
}

/** One page only. Omit empty query fields to keep the V4 signature unambiguous. */
export async function readPage(client: OSS, prefix = '', token = ''): Promise<OssListResult> {
  const query: Record<string, string | number> = { delimiter: '/', 'max-keys': 300 }
  if (prefix) query.prefix = prefix
  if (token) query['continuation-token'] = token

  let raw
  try { raw = await client.listV2(query) }
  catch (error) { throw new Error(formatOssConnectError(error)) }
  const next = raw.nextContinuationToken
  if (raw.isTruncated && (!next || next === token)) throw new Error('OSS 分页标记异常，请刷新目录。')
  return {
    entries: [
      ...(raw.prefixes ?? []).map((key) => ({ type: 'folder' as const, name: basename(key), key, size: 0 })),
      ...(raw.objects ?? []).filter(({ name }) => name !== prefix && !name.endsWith('/'))
        .map(({ name, size }) => ({ type: 'file' as const, name: basename(name), key: name, size: Number(size ?? 0) })),
    ],
    nextContinuationToken: raw.isTruncated ? next! : '',
    isTruncated: Boolean(raw.isTruncated),
  }
}
