## Nekox OSS Tool 1.0.0

**Windows 用户**下载 `Nekox-OSS-Tool-1.0.0-windows-x64-setup.exe`。**软件开发者**下载 `Nekox-OSS-Tool-1.0.0-api.zip`，含浏览器 SDK、类型声明、Node.js 22+ 命令行及 Python 示例。两个文件均可用 `SHA256SUMS.txt` 校验。

- 同一账号可添加多个 Bucket，单独配置地域、Endpoint 和公共域名。侧栏切换账号或桶，失败保留原连接。不会请求列举所有桶。
- 工作台支持列表和网格视图、页内筛选与排序、上一页、目录直达、会话收藏和最近访问。勾选文件可复制链接、Key 或 JSON 清单。
- 上传可暂停、恢复本次弹窗中的分片进度，也可一次复制成功链接。Windows 下载先选择新文件，再流式写入，支持取消。
- [API v1 调用说明](https://github.com/qhqj/nekox-oss-tool/blob/v1.0.0/api/README.md)涵盖生成公共链接、分页列举和上传。由调用方提供凭据，不开放本机端口，不读取桌面账号库。

**升级注意** 兼容读取原账号配置。Secret 和 STS Token 只在会话中保留，重启后需重新填写。保存多桶配置后旧版本无法读取，请避免降级覆盖。安装包未签名，Windows 可能提示未知发布者。缺少 WebView2 时安装器需要联网。

## English

Download the unsigned Windows x64 installer for the Chinese-language desktop UI, or the separate API zip for the browser SDK, Node.js 22+ CLI and Python example. Checksums cover both. This release adds per-account bucket switching, page-local filtering, selection and JSON manifests, session bookmarks, in-dialog multipart recovery and streaming downloads. Secrets and STS tokens are session-only. Older versions cannot read new multi-bucket profiles.
