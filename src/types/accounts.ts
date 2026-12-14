import type { OssConfig } from './oss'

export type BucketTarget = Pick<OssConfig, 'region' | 'bucket' | 'endpoint' | 'publicBaseUrl'>

export interface OssAccount {
  id: string
  name: string
  notes: string
  config: OssConfig
  /** Additional destinations sharing this account's session credentials. */
  buckets?: BucketTarget[]
}

export interface AccountState {
  version: 1
  accounts: OssAccount[]
  activeAccountId: string
  /** A recoverable local migration/storage problem, safe to display. */
  storageWarning?: string
}
