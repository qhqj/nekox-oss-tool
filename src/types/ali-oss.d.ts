// Narrow surface of the installed ali-oss Browser SDK used by this project.
declare module 'ali-oss' {
  export default class OSS {
    constructor(options: Record<string, unknown>)
    listV2(query: Record<string, string | number>): Promise<{
      prefixes?: string[]
      objects?: Array<{ name: string; size?: number | string }>
      isTruncated?: boolean
      nextContinuationToken?: string
    }>
    put(key: string, file: File, options: object): Promise<unknown>
    multipartUpload(key: string, file: File, options: object): Promise<unknown>
    signatureUrl(key: string, options: object): string
    request(params: object): Promise<unknown>
    cancel(): void
  }
}
