# Nekox OSS API v1

下载 GitHub Release 的 `Nekox-OSS-Tool-1.0.0-api.zip` 并解压。无需安装桌面端、运行本地服务或 npm install。浏览器应用使用 `nekox.mjs` 和配套类型，Python、C# 等程序启动 Node.js 22+ 子进程调用 `cli.mjs`。保留解压后的目录结构。

## 试跑（无需联网）

在解压目录运行 `python example.py`。输出应为 `https://example-bucket.oss-cn-hangzhou.aliyuncs.com/images/%E5%B0%81%E9%9D%A2%2001.png`。

## 浏览器 / WebView

从可信站点以 JavaScript 模块加载。按用户操作调用下面的函数。由宿主在内存中提供短期凭据，不要把密钥放进前端代码、URL、命令行、磁盘或日志。浏览器连接需允许实际来源的 CORS。

```js
import { apiVersion, createClient, publicUrl } from './nekox.mjs'

const target = { bucket: 'example-bucket', region: 'oss-cn-hangzhou' }
const url = publicUrl(target, 'images/封面 01.png')

export async function listImages(credentials, continuationToken = '') {
  const client = createClient({ ...target, ...credentials })
  return client.list({ prefix: 'images/', continuationToken })
}

export async function sendFile(credentials, file, signal) {
  const client = createClient({ ...target, ...credentials })
  return client.upload(file, { prefix: 'images/', conflict: 'rename', signal })
}
```

- `apiVersion` 为数字 1。类型见 `nekox.d.mts`。一个客户端固定一个目标，一次上传一个 File，可传 `onProgress(percent)`、`signal`、`name`。取消无法撤回已接受的请求。更换目标或凭据请新建客户端。
- `publicUrl(config, key)` 离线生成公共链接，不签名，不检查对象或访问权限。`config` 需要 `bucket` 和 `region`（形如 `oss-cn-beijing`），可选 `publicBaseUrl`（HTTPS，可带路径）。Key 为未编码的相对对象名。
- `createClient(config)` 另需 `accessKeyId`、`accessKeySecret`，临时凭据还需 `stsToken`。可选 `endpoint` 是调用方信任的 HTTPS 区域端点，不能包含路径、桶名、用户信息、查询或片段。不要让外部输入控制目标端点。初始化没有探测请求，不读取账号库或续期凭据。
- `list({ prefix, continuationToken })` 每次只读一页 ListObjectsV2 元数据，delimiter 为 /，最多 300 项。返回 `{ entries: [{ type, key, name, size }], isTruncated, nextContinuationToken }`。type 为 folder 或 file，文件大小以字节计。仅在同一个目标与 Prefix 下继续使用返回的标记。根目录 Prefix 传空字符串；其他目录形如 `images/2026/`，禁止绝对路径、空段、反斜杠、. 和 ..。
- `upload(file, options)` 检查同名后上传，8 MiB 起分片。文件名不能包含路径。冲突默认 `skip`，可选 `rename`，不允许主动覆盖。返回 `{status:"skipped", key}` 或 `{status:"success", result:{key,publicUrl,renamed}}`。同名检查和自动改名可能多次列举。开启或暂停版本控制的桶会忽略防覆盖头，并发写入时请使用唯一 Key。取消可能留下远端分片。
- API 不提供签名下载、删除、枚举所有桶或读取本地路径的能力。仅使用调用方提供的权限，公网使用短期 STS。本机长效 AccessKey 仅供可信环境兼容使用。

## 子进程协议

以标准输入管道启动 `node cli.mjs`，一次进程处理一个请求。写入 UTF-8 单行 JSON（上限 64 KiB），接 LF，再写可选上传原始字节并关闭输入。不要将凭据作为参数传递。标准输出是一行 JSON。SDK 提示可能出现在标准错误流，请分开接收。

```json
{"version":1,"method":"publicUrl","config":{"bucket":"example-bucket","region":"oss-cn-hangzhou"},"key":"images/cover.png"}
```

```json
{"version":1,"ok":true,"data":{"publicUrl":"https://example-bucket.oss-cn-hangzhou.aliyuncs.com/images/cover.png"}}
```

其他方法的 `config` 与浏览器相同。以下 Python 示例假设 `session` 已包含目标和会话凭据，上传会实际写入 OSS。

```python
from example import call

page = call("list", session, prefix="images/")
if page["isTruncated"]:
    more = call("list", session, prefix="images/", continuationToken=page["nextContinuationToken"])
result = call("upload", session, name="hello.txt", prefix="docs/", conflict="skip", content=b"hello")
```

`upload` 必填 `name` 和 `size`，size 须等于 LF 后的字节数，含空文件。示例函数自动填 size。CLI 在内存接收数据，单次最多 64 MiB，大文件请用浏览器 SDK 或桌面版。list 和 publicUrl 不接受二进制内容。只传可信数据，勿转发不受信任的完整请求。

退出码 0 表示成功或同名跳过。协议或参数错误退出 2，其他失败退出 1。错误格式为 `{"version":1,"ok":false,"error":{"code":"INVALID_INPUT"}}`。SDK 抛出 `ApiError`，code 还可能为 LIST_FAILED、UPLOAD_FAILED、CREDENTIALS（上传凭据失效）、BUSY 或 CANCELLED。失败后先核实目标状态，避免重复上传。

桌面版多选后可复制 JSON 清单，格式为 `{version:1,bucket,prefix,files:[{key,name,size,publicUrl}]}`。清单不带凭据或签名。公共链接是否可读取决于 Bucket 或 CDN 的访问策略。
