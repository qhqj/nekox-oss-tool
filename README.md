<p align="center"><img src="public/app-icon.svg" width="96" alt="Nekox OSS Tool" /></p>
<h1 align="center">Nekox OSS Tool</h1>
<p align="center">一个轻巧、专注的阿里云 OSS 个人桌面文件工具。</p>
<p align="center">中文 · <a href="README.en.md">English</a> · <a href="https://github.com/qhqj/nekox-oss-tool/releases/latest">下载安装包</a></p>

## 安装

在 [Releases](https://github.com/qhqj/nekox-oss-tool/releases) 下载 `Nekox-OSS-Tool-版本-windows-x64-setup.exe`，双击安装。安装向导支持简体中文和英文，可选择安装位置，按当前用户安装。

- 面向 Windows 10 / 11 x64，依赖 Microsoft Edge WebView2；缺失时安装程序会联网下载运行环境。
- 当前安装包没有代码签名证书，Windows 可能显示未知发布者提示。
- 软件界面为中文；英文 README 和英文安装向导不代表软件已提供英文界面。

## 1.0.0 使用指南

- **切账号或存储桶**。打开“账号”，填好当前桶后点“添加 Bucket”，设置第二个桶的地域、Endpoint 和公共域名。通过“编辑 Bucket”下拉框选择目标，点“保存并连接”。侧栏可独立切账号、切桶。每个账号最多 100 个桶，同一账号共用会话凭据。只有目标桶根目录首屏与本机保存都成功才切换。切换后从根目录开始，不自动枚举阿里云账号下的桶。
- **查找与导航**。点击路径旁的铅笔输入目录，例如 `images/2026/`。路径旁的星标可收藏目录，收藏按目标隔离，最近访问在切换目标后清空，两者都不写磁盘。可用上一页、下一页和目录面包屑。筛选、类型、排序和统计都只针对当前页。网格只显示类型图标。
- **批量复制**。勾选可见文件后，按显示顺序复制公共链接、Object Key 或 JSON 清单。切换筛选条件、目录或页码会清空选择。上传弹窗也可以一次复制本轮已成功的链接。
- **其他软件接入**。下载 [接口包](https://github.com/qhqj/nekox-oss-tool/releases/download/v1.0.0/Nekox-OSS-Tool-1.0.0-api.zip)，浏览器直接导入 ESM，其他程序通过 Node.js 22+ 子进程的标准输入输出调用。支持公开链接生成、分页列举和上传，默认同名跳过。详见 [接口协议与 Python 示例](api/README.md)。接口不使用桌面凭据，不监听端口。
- **从旧版升级**。原桶继续保留，重启需重新填写 Secret 和临时 Token。旧版程序无法读取带有多桶字段的新账号库，请在升级前保留原有非敏感配置，避免降级覆盖。

## 功能

- 连接 OSS：支持 Region、Bucket、AccessKey、STS Token、自定义 Endpoint 与公共域名，粘贴 OSS 域名可识别 Bucket 和地域。
- 按目录 Prefix 浏览，使用 `delimiter=/`，每页最多 300 项；只读取文件名和大小元数据。
- 多账号列表：每个账号可保存名称、备注、Bucket 与 AccessKey ID；Secret / STS Token 仅保留在本次会话。侧栏一键切换，连接失败保留原连接。
- 批量上传文件，或选择文件夹自动递归，保留根文件夹及子目录结构，上传到当前 Prefix；空文件夹不会生成 OSS 对象。
- 上传队列显示每个文件的进度、成功、失败与跳过状态，可移除待上传项、重试失败项、立即暂停当前传输；大文件支持本次弹窗内的分片恢复。
- 发现同名文件弹窗选择“覆盖 / 不上传 / 自动重命名”，可应用到本轮后续冲突；改名按 `name (n).ext` 递增。成功项显示最终 Object Key 与公共链接。
- 8 MiB 及以上文件使用分片上传，显示进度与结果。
- 复制公共 URL，主动点击才预览图片或下载文件；Windows 桌面下载先选新文件位置，再流式写入，显示已接收字节数并可取消。
- Windows 使用当前用户的 DPAPI 加密保存账号资料，重启后需重新输入 Secret / STS Token。深色导航、浅色文件区与原生窗口控制。
- 无业务后端，无自动缩略图，无删除功能。

## 首次使用

1. 打开“账号”，新增账号，填写名称、备注、Region、Bucket、AccessKey ID / Secret；使用临时凭证时同时填写 STS Token。
2. 保存并连接，进入目标目录，点击“上传文件 / 文件夹”，选择文件后确认开始上传。文件夹会保留自己的根目录，例如 `photos/2026/a.jpg`。
3. 需要公共链接时，对象必须能够匿名访问，或填写可公开访问的 CDN 基础地址。私有对象的下载使用短期签名 URL。

Windows 桌面端将非敏感账号资料通过 **DPAPI 加密**保存到应用本地数据目录的 `accounts-v1.dpapi`，解密绑定当前 Windows 用户。Secret / STS Token 仅在当前会话中保留，保存到账号库时对应字段为空。旧加密库中的凭据不会恢复使用，单纯读取账号列表不会改写旧库；下次成功保存账号时会清除库中的旧凭据。旧版 WebView 单账号配置在升级后运行时迁移：凭据迁入当次会话，账号资料成功写入加密库后才清理旧配置。账号库不是跨用户可恢复的备份；重启或 STS 过期后需重新填写凭据。

Web 开发预览仅保存账号名称、备注及非敏感连接元数据，Secret 与 STS Token 仅在当前页面会话中保留，刷新页面后需要重新填写。长期 AccessKey 直连适用于可信本机/内网使用；正式公网部署应使用 STS。

Endpoint 和公共访问基础地址仅接受 HTTPS；省略协议的域名会规范为 HTTPS。Endpoint 不能带路径，公共地址允许 CDN 路径前缀；两者均拒绝用户名、密码、查询参数与片段。不自动更改 Bucket 的 CORS 或 RAM 权限。

上传弹窗打开期间锁定账号、桶和目录。下载时锁定账号和桶，仍可浏览目录。移除账号只删除本机配置，不会删除 Bucket 中的对象。

弹窗打开后焦点进入弹窗，Tab / Shift+Tab 在最上层弹窗内循环，退出后回到入口。Escape 关闭空闲弹窗；上传中或同名确认时先暂停并保留队列，重新按一次才关闭；长按不会连续关闭。账号连接处理中不能退出。同名确认默认聚焦“自动重命名”，不会因打开弹窗而默认选择覆盖。

桌面端仍通过 WebView 直接请求 OSS，因此 Bucket 可能需要配置 CORS。发生跨域错误时，按应用错误提示中的实际 Origin 设置允许来源；允许所需 GET / PUT / POST / HEAD、请求头，以及暴露 `ETag`、`x-oss-request-id` 等响应头。按实际上传方式为专用 RAM 身份配置目标 Bucket 的列表、读取、写入及所需分片操作权限。

同名检测仅使用 ListObjectsV2，不额外读取对象内容。未选择覆盖时上传附带 `x-oss-forbid-overwrite`；普通 Bucket 可借此拒绝检测后的并发覆盖。**OSS 在已开启或暂停版本控制的 Bucket 中会忽略此请求头**，因此这些 Bucket 的并发同名保护仍有局限。参见 [阿里云同名覆盖说明](https://help.aliyun.com/zh/oss/developer-reference/prevent-objects-from-being-overwritten-by-objects-with-the-same-names)。选择覆盖会写入用户确认的同名 Key。

防覆盖头同时传到普通 PUT、分片初始化和分片完成请求。发生服务端同名冲突时最多尝试 5 次写入；自动重命名会排除此前被服务端拒绝的 Key，避免列表暂未更新时反复尝试同名。不会对未知网络错误自动重传整个文件。

批量上传逐文件进行，大文件内部最多并行 4 个分片。“暂停当前上传”通过独立 SDK 客户端和 AbortSignal 中断本轮请求，不启动下一文件；忽略取消后的晚响应。恢复仍先用 ListObjectsV2 检查同名，不查询远端分片，不额外读取文件内容。任务绑定账号、Bucket、Region、Endpoint、Prefix、最终 Key 和同一个 File 对象；更换文件或目标不能复用分片记录。已尝试上传的文件名如需修改，请移除后重新选择。文件夹中空目录不会上传；文件名按相对路径校验。

checkpoint 仅留在本次弹窗内存中，不含凭据、不写磁盘或浏览器存储；关闭弹窗、刷新或重启均丢失。已有 checkpoint 的分片超时只自动重试一次，且与同名冲突共用最多 5 次写入预算；普通文件和无 checkpoint 的失败不自动重传。凭据过期或验证失败会暂停后续队列，可在上传弹窗内手动替换同账号凭据再重试；Secret / STS 使用 password 输入框，不请求 STS 刷新服务、不立即联机验证、不保存凭据、不改 Bucket 或目标。失效分片记录会清除，下一次手动重试从头上传。

上传客户端关闭 SDK 通用网络重试；SDK 对同一个请求的时钟偏差递归校准最多重试一次，仍失败则提示校准系统时间后手动重试。

取消不能撤回已经被 OSS 接受的 PUT/分片完成请求，也不会删除成功对象或远端未完成分片；继续时若已出现同名对象仍按原冲突选择处理。没有调用 AbortMultipartUpload/DELETE 或增加 RAM 权限。未完成分片可能产生存储成本，关闭弹窗不代表服务器端清理完成；由用户按现有 OSS 策略自行处理。SDK 取消/续传流程已在真实 Tauri WebView 中用合成传输验证，真实 Bucket/CORS 与物理网络中断仍待验收。参见 [ali-oss 取消与断点续传](https://github.com/ali-sdk/ali-oss#multipartuploadname-file-options)。

Windows 下载先打开原生保存对话框；取消选择不会生成签名或发送 GET。请使用新文件名，即使系统对话框询问替换，应用也不会覆盖已有本地文件；下载期间出现同名目标时同样拒绝提交。选择成功后才生成 5 分钟签名 URL，通过 WebView 流式 GET 下载；每次最多 128 KiB 二进制 IPC，等磁盘写入后再继续读取，不调用完整 `arrayBuffer` 或创建整文件 Blob。网络/WebView 自身仍可能有缓冲；不宣称总进程内存固定。下载期间锁定账号，允许浏览目录，进度与取消按钮始终显示在列表上方。

原生命令自己打开保存对话框，前端只接收任务编号，不能指定写入/删除路径。临时文件在选定目录独占创建，失败或取消按自己的文件句柄清理，完成后以禁止替换的重命名提交；不扫描或删除其他 `.part` 文件。目录及祖先仅以零访问权限句柄保持名称稳定，下载期间不能移动这些目录，完成/取消即释放。普通传输阶段标记临时文件为关闭时删除；提交需短暂取消此标记，若恰在这一窗口强制结束进程，可能留下本次 `.nekox-download-*.part`，请在关闭应用后自行检查，不会启动自动清理。目录锁定或文件系统不支持所需语义时明确失败，不申请管理员权限或改用任意路径写入。本实现面向 Windows 10/11；网络盘、其他文件系统及非 Windows 桌面未实测。

浏览器直接使用短期签名附件 URL，下载由浏览器管理位置、进度和取消；提示“已交给浏览器下载”不表示保存成功。签名 URL 要求 HTTPS，不记录到日志/存储；桌面拒绝重定向，浏览器链接使用 `noopener noreferrer`。不新增 HEAD、自动 GET、后端、原生网络依赖或 RAM 权限，移除了上一里程碑临时使用的通用 `fs:allow-write-file` 权限。参考 [Tauri 原始二进制 IPC](https://v2.tauri.app/develop/calling-rust/#accessing-raw-request)、[Windows 按句柄重命名](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_rename_info)与[关闭时删除](https://learn.microsoft.com/en-us/windows/win32/api/winbase/ns-winbase-file_disposition_info)。

## 本地开发与打包

需要 Node.js 22+、Rust stable MSVC、Visual Studio C++ Build Tools 和 WebView2。项目使用 Vue 3、Vite、TypeScript、ali-oss Browser SDK 和 Tauri 2。

```bash
npm ci
npm run dev:desktop
```

```bash
npm run typecheck
npm test
npm run build
npm run build:api
node tests/api-package.mjs
npm run build:desktop
```

NSIS 安装包位于 `src-tauri/target/release/bundle/nsis/`。接口产物位于 `install/api/`。运行下方打包脚本生成完整交付副本与 SHA-256，位于 `install/`；此目录不提交 Git。`npm run dev` 仅用于前端开发预览。自动化测试使用模拟 OSS 请求及合成凭证，不代表真实 Bucket 联调。

仅验证构建、避免读取本机 `.env` 时，运行 `npm run build -- --config tests/build.config.ts`。Vitest 也禁用 `.env` 加载。

使用现有 Windows 工具链，可在 D 盘仓库运行 `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-desktop.ps1`，执行隔离的真实 Tauri/WebView 离线验收。合成账号库、浏览器配置、下载及临时文件均位于独立的 `test-results/desktop-<guid>`；不读取用户账号存储、不连接 OSS、不安装或发布程序。覆盖上传取消/恢复、晚回调隔离、会话凭据、原生保存取消零请求、分块下载、防覆盖及失败清理。仅操作测试进程自己的原生对话框，通常需在普通 Windows 用户桌面运行；不会修改持久系统策略。详见 [测试说明](tests/desktop/README.md)。

Windows 也可运行 `powershell -ExecutionPolicy Bypass -File scripts/package-desktop.ps1`：自动发现项目本地 Rust（如存在）及已安装的 C++ 工具链，执行加密账号库测试、构建安装包并生成校验文件，不修改系统环境变量。仅验证原生账号库可追加 `-NativeTestsOnly`。

图标源文件为 `public/app-icon.svg`，重新生成各尺寸图标：

```bash
npx tauri icon public/app-icon.svg
```

## 发布

`.github/workflows/release.yml` 在推送 `v*` 标签时执行 Windows 类型检查、前端与 NSIS 构建，上传安装包、API 压缩包和 SHA-256 校验文件到 GitHub Release。发布前保持 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml`、`src-tauri/Cargo.lock` 和 `src-tauri/tauri.conf.json` 的应用版本一致。

```bash
git push origin main
git tag v1.0.0
git push origin v1.0.0
```

后续版本使用新的版本号与标签；发布记录不提供应用内自动更新。
