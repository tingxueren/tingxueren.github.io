# 博客写作与发布

当前使用 Astro 静态构建，写作分支是 `astro-migration`。仓库默认分支仍可能显示旧 Hexo 版本。先用 `git branch --show-current` 核对。不要从旧分支导入或直接编辑构建产物。

## 写文章

1. 在 `src/content/blog/` 新建 Markdown 文件。沿用已有文章的日期与链接格式，保留已发布文章的永久链接。
2. 公开图片放在 `public/assets/blog/<slug>/`，正文引用 `/assets/blog/<slug>/图名.png`。逐张核对账号、设备标识、地址栏、二维码和图像元数据。
3. 按[题图指南](../skills/tingxueren-blog/references/covers.md)为新文章生成水墨题图。将成图放入文章图片目录，填写题图路径和画面描述。
4. 正文不重复写一级标题。以下示例的日期使用北京时间。

```yaml
---
title: 示例标题
date: '2026-12-12T12:00:00+08:00'
description: 一句话说明这篇文章解决的问题。
tags: [技术]
categories: [技术]
slug: example
legacyPath: 2026/12/12/example
coverImage: /assets/blog/example/cover-ink.webp
coverAlt: 一艘送信的小船正从桥洞下驶出。
draft: true
---
```

仓库是公开的。草稿标记只能阻止文章进入正式网页，不能阻止别人读到已推送的文件。放在 public 下的图片也会被构建。未公开内容只留在私有工作目录。

## 在本机看正式版

在隔离副本中把目标文章的 `draft` 设为 `false`。使用 Node.js 22 并按锁文件安装依赖。预览由正式构建产物提供，只监听回环地址。不要将开发服务器暴露到公网。

```bash
npm ci
bash scripts/preview.sh
```

该脚本适用于装有 uv、系统 Python 3 和 GNU timeout 的 Linux 写作环境。预览保留最多 3 小时，Ctrl+C 可提前结束。远程写作时可在本机执行下方命令，将最后一项替换为自己的 SSH 主机别名。

```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:14627:127.0.0.1:14627 my-blog-host
```

在本机打开 `http://127.0.0.1:14627/`，检查首页、文章、图片、代码和窄屏表格。端口冲突时停止自己的旧预览。脚本不会结束其他进程。

## 正式发布

确认预览与两端的公开范围后，只暂存本次文件。检查 `git diff --cached --stat`、`git diff --cached --check` 及实际差异。向 `astro-migration` 推送一次即可。保留默认分支和历史分支，不向它们复制文章。

[发布工作流](../.github/workflows/deploy.yml)的 `build` 任务按锁文件构建，检查路径、草稿、题图、RSS、站点地图和资源。通过后上传一份 `astro-dist`，两项发布任务独立下载它。

| 任务 | 读者入口 | 如何上线 |
| --- | --- | --- |
| `vps` | [个人域名](https://www.tingxueren.com/) | 写入 `site-artifacts`，由独立部署端定时拉取，校验版本、文件摘要和 HTTPS，随后同步镜像 |
| `pages` | [GitHub Pages](https://tingxueren.github.io/) | 使用 `github-pages` 环境部署同一批静态文件，不经过 VPS |

两个入口都能独立浏览。站内页面和资源使用根相对路径，canonical、分享地址、RSS 条目和站点地图统一指向 `https://tingxueren.com`。Pages 使用 GitHub Actions 作为发布源，环境只允许 `astro-migration` 分支。保持 Pages 自定义域名为空，勿将个人域名指向 Pages。

两端可能在不同时间完成。同一次发布的通知按源码提交号汇总 VPS 校验结果和 GitHub Pages 部署结果，并列出两个访问入口。收到通知后，仍按[发布检查单](../skills/tingxueren-blog/references/release.md)分别核验公网内容。节点清单、凭证、通知配置和恢复命令留在私有运维环境。

## 失败处理

构建检查失败时两端都不会发布。单个发布任务失败时另一端可能已经更新，先核对源码提交和两个任务的状态。重试前确认工作流仍对应源分支最新版本，避免发布旧内容。服务器单节点校验失败由部署端恢复并重试。内容需更正或撤下时，在源分支修订并重新核对两个入口。删除文件不能清除公开历史，若凭证泄露需立即撤销和轮换。
