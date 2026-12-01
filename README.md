<div align="center">
  <img alt="ANI-RSS" height="80" src="public/icon-512.png" width="80"/>
  <h1>ANI-RSS Old WebUI</h1>
  <p>独立维护的 ANI-RSS 旧版 WebUI，支持切换到新版界面。</p>
</div>

## 使用

从 Releases 下载 `ani-rss-old-webui.zip`，在 ANI-RSS 的“设置 / 基本设置 / 页面设置 / WebUI”中上传。发布包根目录包含
`webui.json`，上传后可直接使用 `WebUIController` 检查更新、在线更新或删除并恢复内置界面。

首页默认使用旧版，左上角下拉框可选“新版”；新版导航栏的第一项“旧版”可以切回。两套界面使用同一后端和登录状态，切换不会修改订阅或 WebUI 安装配置。
切换前会等当前页面已发出的 API 请求读完响应；等待超过 5 秒会留在当前页面，可以稍后重试。

## 开发

需要 Node.js 24+ 与 pnpm 11。

```bash
pnpm install
pnpm dev
```

默认将 `/api` 代理到 `http://127.0.0.1:7789`，也可以通过 `SERVER_HOST` 指定 ANI-RSS 后端地址。

```bash
SERVER_HOST=http://192.168.1.10:7789 pnpm dev
```

## 构建

构建完整 ZIP 需要一份原版 ANI-RSS 源码。默认读取同级 `../ani-rss/ani-rss-ui`，也可以用 `ANI_RSS_UI_DIR` 指定其他目录。
请选用与部署后端一致的原版版本，并按各自锁文件安装依赖：

```bash
pnpm install --frozen-lockfile
pnpm --dir "${ANI_RSS_UI_DIR:-../ani-rss/ani-rss-ui}" install --frozen-lockfile
pnpm test
pnpm build
pnpm verify
```

`pnpm dev` 仅运行旧版；使用 `pnpm build` 后的 `pnpm preview` 或上传 ZIP 体验双向切换。

构建把原版入口和资源放在 `dist/original.html`、`dist/original/`，只在构建时适配原版返回菜单、接口路径和切换时的请求处理，不修改上游源码。
Release 工作流默认同步原版最新正式发布，也可通过 `ani_rss_ref` 指定原版标签或提交。它从 `package.json` 读取版本、写入 `dist/webui.json`，并把 `dist` 内容压缩到 ZIP 根目录。
仅升级后端不会替换已安装 ZIP 内的界面；要同步新版界面，需重新构建并更新 WebUI。若上游导航或接口有不兼容变化，需调整构建适配后再发布。

## 来源与许可

旧版界面最初基于 [wushuo894/ani-rss](https://github.com/wushuo894/ani-rss) 的 `207831dd` 提交，之后独立维护并按需适配上游更新。

项目沿用原仓库的 GNU GPL v2 许可。
