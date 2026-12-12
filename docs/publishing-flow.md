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

- 确认预览与公开范围后，只暂存所需文章、图片和相关修改。检查 `git diff --cached --stat` 与 `git diff --cached --check`，复核实际差异。
- 推送到 `astro-migration` 即触发发布。Actions 按锁文件构建，用 `node scripts/check-site.mjs` 校验重复路径、草稿、文章、RSS、站点地图和资源。通过后才更新 `site-artifacts`。
- 独立部署端定时读取产物，核对源版本、文件摘要和本机 HTTPS 响应，主站通过后同步镜像。节点清单、凭证、备份与恢复命令保存在私有运维环境中。公开仓库不再存放直连服务器的脚本或通知对象。
- 发布成功后在正式域名复查首页、文章、图片和 RSS。Actions 成功仅表明产物生成成功，仍需确认服务器的部署结果。

## 失败处理

构建失败时修正源文件重新提交。单台部署检查失败会恢复原目录，下轮重试。需要撤下内容时，先联系维护人暂停部署，在源分支提交更正并复核新版，不直接修改产物分支或在线目录。删除文件并不能清除公开 Git 历史，若泄露了密钥应立即撤销并轮换。
