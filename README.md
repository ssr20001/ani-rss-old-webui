<div align="center">
  <img alt="ANI-RSS" height="80" src="public/icon-512.png" width="80"/>
  <h1>ANI-RSS Old WebUI</h1>
  <p>独立维护的 ANI-RSS 旧版 WebUI，支持切换到新版界面。</p>
</div>

## 使用

从 Releases 下载 `ani-rss-old-webui.jar`，在 **ANI-RSS 4.0.0+ 的“设置 / 插件”**中上传，然后重启 ANI-RSS。
也可将 JAR 放到配置目录的 `plugins/` 下后重启。安装、在线更新、卸载统一在插件页管理；卸载并重启后恢复内置界面。
WebUI 插件互斥，安装或上传另一套 WebUI 会替换已安装的 WebUI。旧版 ZIP 和 `api/webui/*` 安装机制已在 4.0.0 移除，原有 ZIP 不能直接改扩展名使用；3.x 后端请继续使用旧版发布包。

在线更新依赖后端插件源 `plugins.json` 收录该插件及最新版本；未收录时可在插件页上传新版 JAR 手动更新，不能仅凭包内 GitHub 信息自动检测最新版。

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

构建完整 WebUI 插件需要一份原版 ANI-RSS 源码。默认读取同级 `../ani-rss/ani-rss-ui`，也可以用 `ANI_RSS_UI_DIR` 指定其他目录。
打包另需 JDK 的 `jar` 工具（建议与主程序一致使用 JDK 25+），通过 `JAVA_HOME` 或 `PATH` 定位；纯静态 WebUI 无需 Maven、Java 实现类或主程序 lib 依赖。
请选用与部署后端一致的原版版本，并按各自锁文件安装依赖：

```bash
pnpm install --frozen-lockfile
pnpm --dir "${ANI_RSS_UI_DIR:-../ani-rss/ani-rss-ui}" install --frozen-lockfile
pnpm package
```

`pnpm dev` 仅运行旧版；使用 `pnpm build` 后的 `pnpm preview` 或上传 JAR 体验双向切换。

构建把原版入口和资源放在 `dist/original.html`、`dist/original/`，只在构建时适配原版返回菜单、接口路径和切换时的请求处理，不修改上游源码。
`pnpm package` 构建两套界面、校验资源和清单，输出 `dist/ani-rss-old-webui.jar`。仅需静态产物时可执行 `pnpm build` 和 `pnpm verify`；已有 `dist` 时可运行 `node scripts/package-webui.mjs` 重新打包。

Release 工作流默认拉取原版最新正式发布，也可通过 `ani_rss_ref` 指定原版标签或提交；它与本地使用同一个 `pnpm package` 入口。插件版本来自 `package.json`，Release 附件名与清单 `filename` 保持一致。
仅升级后端不会替换已安装 JAR 内的界面；要同步新版界面，需重新构建、更新插件并重启。若上游导航或接口有不兼容变化，构建适配会报错，而不是静默发布失效的切换入口。

## 插件规范对照

依据 [ANI-RSS WebUI 插件开发规范](https://docs.wushuo.top/dev/plugin#webui-plugin)：

- JAR 根目录放 `plugin.json`，声明 `type: webui`、名称、简介、GitHub 仓库、语义版本、产物文件名和最低 ANI-RSS 版本；`id`、作者、主页和标签作为附加元信息保留。
- `index.html`、`original.html`、OAuth 回调页及全部静态资源放在 `META-INF/resources/`，按原始字节复制，不做 Maven 资源过滤。
- Vite 使用 `base: './'`，页面资源、PWA 图标和 API 请求采用相对路径，兼容反向代理子路径。旧版通过组件切换页面，新版保留上游 Hash 路由，不使用需要服务器回退的 History 路由。
- API 请求头为 `Authorization: <Token>`，不加 `Bearer`；配置先读取后保存，并保留后端返回的未知字段。
- WebUI 插件互斥，安装/替换/卸载后重启生效；发布 JAR 后，还需将元信息提交至官方插件源，才能在线搜索安装和检测更新。

## 来源与许可

旧版界面最初基于 [wushuo894/ani-rss](https://github.com/wushuo894/ani-rss) 的 `207831dd` 提交，之后独立维护并按需适配上游更新。

项目沿用原仓库的 GNU GPL v2 许可。
