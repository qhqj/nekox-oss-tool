import type { BucketTarget, OssAccount } from '../types/accounts'
import { applyParsedOssHost, normalizeHttpsUrl } from './oss-config'

// Explicit allowlist. A saved bucket must never capture its account's credentials.
export function bucketTarget({ bucket, region, endpoint, publicBaseUrl }: BucketTarget): BucketTarget {
  return { bucket, region, endpoint, publicBaseUrl }
}

export function copyAccount(account: OssAccount): OssAccount {
  return { ...account, config: { ...account.config }, buckets: account.buckets?.map(bucketTarget) }
}

export function normalizeTarget(input: BucketTarget): BucketTarget {
  const target = {
    bucket: input.bucket.trim(), region: input.region.trim(),
    endpoint: normalizeHttpsUrl(input.endpoint, 'OSS Endpoint'),
    publicBaseUrl: normalizeHttpsUrl(input.publicBaseUrl, '公共访问基础地址', true),
  }
  for (const value of [target.bucket, target.region, target.endpoint]) {
    if (applyParsedOssHost(target, value)) break
  }
  return target
}

export function accountTargets(account: OssAccount): BucketTarget[] {
  return [bucketTarget(account.config), ...(account.buckets ?? []).map(bucketTarget)]
}

/** Keep the active target in config for compatibility with single-bucket profiles. */
export function useTarget(account: OssAccount, index: number): OssAccount {
  const targets = accountTargets(account)
  if (!targets[index]) throw new Error('请选择有效的 Bucket。')
  const [active] = targets.splice(index, 1)
  return { ...account, config: { ...account.config, ...active }, buckets: targets.length ? targets : undefined }
}

export function normalizedAccount(account: OssAccount): OssAccount {
  const targets = accountTargets(account).map(normalizeTarget)
  if (targets.length > 100) throw new Error('每个账号最多配置 100 个 Bucket。')
  if (targets.length > 1 && targets.some((item) => !item.bucket || !item.region)) {
    throw new Error('请为每个 Bucket 填写名称和地域，或移除未填写的配置。')
  }
  if (new Set(targets.map((item) => item.bucket)).size !== targets.length) {
    throw new Error('同一账号的 Bucket 名称不能重复。')
  }
  return { ...account, config: { ...account.config, ...targets[0] }, buckets: targets.length > 1 ? targets.slice(1) : undefined }
}
