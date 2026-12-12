---
name: tingxueren-blog
description: 维护 tingxueren.com 的 Astro 个人博客。用于本仓库的文章撰写与迁移、水墨题图生成与换图、截图脱敏复核、主题设计与视觉验收、正式版预览、发布、上线验收和故障处理。仅在涉及此博客时使用。
---

# 维护 tingxueren.com

先判断用户需要草稿、预览、发布还是只读排查。沿用已经明确授权的范围。请求预览时交付可访问的预览和待确认项，在推送前停下。

## 1. 找到正确的源码

在仓库根目录运行 `git status --short --branch`、`git branch -vv` 和 `git ls-remote --heads origin`。先检查未提交文件和待推送提交，保留已有工作。

| 分支 | 用途 |
| --- | --- |
| `astro-migration` | Astro 源码、文章、主题、流程和本 Skill。推送一次，同时触发个人域名和 GitHub Pages 发布 |
| `site-artifacts` | 供 VPS 同步的静态文件，只读核验 |
| `hexo`、`master` | 旧源码和旧静态站。不要依据默认分支猜测正式站版本 |

首次获取仓库时用 `git clone --branch astro-migration https://github.com/tingxueren/tingxueren.github.io.git`。已有工作区分支不符或有无关修改时，另建干净副本。不要重置现有工作区。两个入口使用同一份构建。页面和资源用根相对路径，保留个人域名作为规范网址。

## 2. 写作与维护

- 按 [写作示例](../../docs/publishing-flow.md) 和 [内容定义](../../src/content.config.js) 在 `src/content/blog/` 编辑 Markdown。记录问题、可复现步骤、验证结果和适用边界。保留作者的语气，区分实测与推测。
- 新文章填写标题、带时区的日期、简述、标签和唯一的 `legacyPath`，例如 `2026/12/12/example`。正文从二级标题开始。修改旧文章时保留永久链接、原发布日期和仍在使用的图片路径。
- 每篇新文章默认配一张独立的水墨题图。新写、补图或换图时读[题图指南](references/covers.md)，按正文选景、生成并导出成图，填写 `coverImage` 和 `coverAlt`。只改文字时沿用现有题图。
- 先在私有目录处理图片。逐张放大检查地址栏、账号、设备编号、二维码、角落和文件元数据。敏感区域使用不可逆的遮盖。只把审核过的导出件放入 `public/assets/blog/<slug>/`，补充有意义的替代文字。
- 草稿显式写 `draft: true`。公开仓库的所有已推送分支和历史都能被读取，`public/` 下的文件即使未被引用也会被复制。原图、私人草稿、部署和通知配置留在仓库外。
- 调整主题、设计新页面或检查视觉一致性时，先读[水墨主题设计规范](references/design-system.md)，按改动范围核对配色、字体、留白、代码可读性和窄屏交互。保留旧链接，检查分页和归档。只改文案时保持主题、依赖锁和部署流程不变。

## 3. 按需预览

在私有隔离副本中仅把要展示的文章设为 `draft: false`。使用 Node.js 22，按锁文件安装。老文章有些日期缺少时区，构建统一指定 UTC 以复现 CI 的结果。预览脚本在 Linux 上构建并检查正式静态站，只监听回环地址，最多运行三小时。远程访问走[预览说明](../../docs/publishing-flow.md)中的 SSH 隧道。

```sh
npm ci
TZ=UTC bash scripts/preview.sh
```

打开 `http://127.0.0.1:14627/<legacyPath>/`。检查桌面和手机宽度、首屏、图注、图像原图和链接。给用户预览地址、变更摘要与拟公开的文件范围。结束预览时关闭本次进程和隧道。

只做构建检查时运行以下命令，最后一行换成目标文章的路径。无需网络验收时省略 `--public`。

```sh
TZ=UTC KEYSTATIC_ENABLE=false npm run build
node scripts/check-site.mjs
node skills/tingxueren-blog/scripts/check-post.mjs 2026/12/12/hangzhou-telecom-iptv
```

全站检查会核对已发布文章的题图、替代文字和分享信息，并报告疑似遗留的封面文件。按[题图指南](references/covers.md)处理提示。

## 4. 发布与验收

执行发布、核对任一入口的线上状态或处理异常时，读[发布检查单](references/release.md)。只读排查不触发部署。区分源码已推送、构建完成、各端已部署和公网已核验。分别报告 VPS 与 GitHub Pages 的进度及未验证项。更新流程时同步校对本说明与仓库脚本，保持项目内一份 Skill。
