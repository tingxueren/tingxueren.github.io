# 发布检查单

## 推送之前

1. 确认作者已认可要公开的正文、图片和其他文件。将正式文章设为 `draft: false`，在与待发版本一致的干净副本里运行 `TZ=UTC KEYSTATIC_ENABLE=false npm run build` 和 `node scripts/check-site.mjs`。核对草稿没有出现在页面、RSS 或站点地图中。
2. `git fetch origin astro-migration` 后核对 `git status --short --branch` 和 `git log --oneline origin/astro-migration..HEAD`。确认远端是当前版本的祖先。若已分叉，先处理差异，禁止强推。
3. 用 `git add -- <逐项路径>` 只暂存已批准文件。检查 `git diff --cached --stat`、`git diff --cached --check` 和实际差异。单独复核二进制文件、提交元数据及新增的公开链接。发现无关文件或历史提交时停止发布。
4. 提交后用 `git diff --name-status origin/astro-migration..HEAD` 核对完整范围。已获得明确推送授权才运行 `git push origin HEAD:refs/heads/astro-migration`。记录 `git rev-parse HEAD` 和远端分支指向。

## 核对上线

| 要确认的事 | 可靠证据 |
| --- | --- |
| 源码已到达 | 远端源分支指向预期提交。若已有更新，先辨明对应版本 |
| 构建已完成 | [Actions](https://github.com/tingxueren/tingxueren.github.io/actions) 中对应源码提交的发布任务成功，`site-artifacts` 最新提交说明包含对应的完整源码 SHA |
| 部署已完成 | 在有权限的私有运维环境只读核对部署的产物版本、各节点检查结果及重试状态。没有权限就标记未核验 |
| 读者能看到 | 用相同源版本的干净构建执行下方检查，再抽看正式页面、移动布局和图像。检查新文章首页入口。单次域名访问不能代表全部节点 |

```sh
git ls-remote origin refs/heads/astro-migration refs/heads/site-artifacts
git fetch origin refs/heads/site-artifacts
git log -1 --format='%H %s' FETCH_HEAD
node skills/tingxueren-blog/scripts/check-post.mjs 2026/12/12/hangzhou-telecom-iptv --public
```

替换示例路径。默认只检查静态文件。`--public` 只在文章已获准公开后使用，会对正式域名执行 HTTPS 读取并与本次构建比对。仅流程文档变更时选一篇已发布文章抽查，确认维护文件没有进入 `dist/`。通知按既有机制发送，区分发送成功和收件人确认。

## 失败或撤下

- 构建失败先看[工作流](../../../.github/workflows/deploy.yml)中首个失败步骤。在干净副本用相同版本复现，修正源码后复检。避免直接编辑静态产物或手动覆盖线上目录。
- 产物已生成而内容未更新时，按源码版本、产物版本、节点部署状态、正式域名响应的顺序排查。核对是否正在重试、是否访问了旧 Pages、构建时区或资源是否不同。保留上一版可用站点。
- 内容错误用新提交修订或撤回，重新走验收。删除公开文件不能清除历史。若发现凭证泄露，立即通知维护者撤销和轮换，按授权处理历史与缓存。需要暂停发布、恢复部署或改动生产配置时，进入私有运维流程。
