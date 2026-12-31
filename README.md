# Gopeed Extension Aizanmei（爱赞美）

适用于 [Gopeed 2.0](https://gopeed.com/) 的爱赞美扩展，支持歌曲、专辑、歌单和视频链接。请仅下载网站和权利人允许下载的内容。

## 安装与使用

1. 在 Gopeed 的扩展页面输入 `https://github.com/sincerefly/gopeed-extension-aizanmei` 安装。
2. 创建任务，粘贴网站的 `/song/`、`/album/`、`/box/` 或 `/video/` 页面链接。
3. 等待解析，选择需要的文件后创建下载任务。

设置：`ua`（User-Agent）、`cookie`（可选登录 Cookie）、`quality`（标准/高品质）。不填写 Cookie 时沿用原扩展的公开试听地址解析行为；只有网站返回允许的下载地址时才使用登录后的下载信息。高品质不可用时选择网站提供的标准品质。下载信息接口返回不可用时，单曲、专辑及歌单均保留原版的公开试听地址自动降级功能，不跳过对应歌曲。该策略不修改账号权限；网络错误或异常接口响应仍正常报错。

Cookie 仅用于爱赞美 HTTPS 下载信息接口，不附加到生成的媒体任务，不记录到日志，不提交到 Git。

## Gopeed 2.0 兼容

- 保持原来的扩展标识、配置项名称与 `onResolve` 入口，便于原地更新。
- 返回命名资源及文件列表，交由 Gopeed 进行目录和任务组管理。
- 使用请求标签标识资源类别和品质；网站返回可用的文件大小时提供估算字节数。
- 视频仍以网站提供的最高分辨率资源为默认，不额外引入 WebView、FFmpeg 或媒体转换逻辑。

## 开发

需要 Node.js 22 或更高版本。

```bash
npm ci
npm run check
npm run dev
```

`npm run check` 构建并运行离线测试，包括 HTML/JSON fixtures 和模拟 Gopeed 宿主中的完整 bundle。测试不依赖网站、账号、Cookie 或媒体文件。提交源码时请同步提交 `dist/`；安装扩展不需要 Node.js。真实网站及 Gopeed GUI 的端到端下载需在本地另行验收。

- [Gopeed 扩展开发文档](https://docs.gopeed.com/dev-extension.html)
- [Gopeed 2.0.0](https://github.com/GopeedLab/gopeed/releases/tag/v2.0.0)
