# 发布检查单

## 推送之前

1. 确认作者已认可要在个人域名和 GitHub Pages 同时公开的正文、图片和其他文件。将正式文章设为 `draft: false`，在与待发版本一致的干净副本里运行 `TZ=UTC KEYSTATIC_ENABLE=false npm run build` 和 `node scripts/check-site.mjs`。核对草稿没有出现在页面、RSS 或站点地图中。
2. `git fetch origin astro-migration` 后核对 `git status --short --branch` 和 `git log --oneline origin/astro-migration..HEAD`。确认远端是当前版本的祖先。若已分叉，先处理差异，禁止强推。
3. 用 `git add -- <逐项路径>` 只暂存已批准文件。检查 `git diff --cached --stat`、`git diff --cached --check` 和实际差异。单独复核二进制文件、提交元数据及新增的公开链接。发现无关文件或历史提交时停止发布。
4. 提交后用 `git diff --name-status origin/astro-migration..HEAD` 核对完整范围。已获得明确推送授权才运行 `git push origin HEAD:refs/heads/astro-migration`。记录 `git rev-parse HEAD` 和远端分支指向。

## 核对上线

按同一个源提交核对[发布工作流](../../../.github/workflows/deploy.yml)的三个任务。两项发布只依赖 `build`，任一端失败时分别判断实际状态。

| 环节 | 验收证据 |
| --- | --- |
| 源码 | 远端 `astro-migration` 指向预期提交。若另有更新，先辨明对应版本 |
| 构建 | [Actions](https://github.com/tingxueren/tingxueren.github.io/actions) 中该提交的 `build` 成功，已上传 `astro-dist` |
| VPS | `vps` 成功，`site-artifacts` 的提交说明包含对应的完整源码 SHA。在私有运维环境只读确认各节点核验结果与重试状态。没有权限就注明未核实的节点 |
| GitHub Pages | `pages` 成功，`github-pages` 部署记录指向同一源码 SHA，旧 Pages 构建记录不能证明本次部署 |
| 公网 | 分别检查 [个人域名](https://www.tingxueren.com/) 和 [GitHub Pages](https://tingxueren.github.io/) 的首页、文章与资源。检查新文章入口、移动端布局及站内导航，单次访问不能代表全部节点 |

```sh
git ls-remote origin refs/heads/astro-migration refs/heads/site-artifacts
git fetch origin refs/heads/site-artifacts
git log -1 --format='%H %s' FETCH_HEAD
node skills/tingxueren-blog/scripts/check-post.mjs 2026/12/12/hangzhou-telecom-iptv --public
```

在相同源版本的干净构建中替换示例路径。默认只检查静态文件。仅在文章已获准公开后使用 `--public`，按域名对比文章、首页、归档、订阅、站点地图、样式与图片，另核对 www 入口的文章。正文下载链接需单独抽查。仅修改流程时选一篇已发布文章核验，确认维护文件未进入 `dist/`。两端页面的 canonical 仍指向 `https://tingxueren.com`。

核对合并通知里的源码提交号、VPS 校验台数、GitHub Pages 部署结果和两个网址。以同一源码提交的 `pages` 任务为准，不能根据 VPS 同步成功推断 Pages 成功。Pages 仍在部署或暂时查不到结果时，允许延后汇总。等待满 20 分钟仍无结果时应注明未确认，恢复后优先更新原消息。区分通知已发送、收件人已确认和公网已验收。

## 失败或撤下

- 两端都没更新时先查 `build`、源码分支和运行队列。只重试仍对应当前分支头、且所需产物未过期的任务。不要重跑已被新提交取代的发布。
- 仅 Pages 异常时检查发布源为 GitHub Actions，`github-pages` 环境只允许分支 `astro-migration`，部署任务有 `pages: write` 和 `id-token: write`。检查部署记录、缓存及资源路径。不要把 Pages 改回旧分支或为它绑定个人域名。
- 仅 VPS 异常时依次核对产物的源版本、部署端、各节点和公网缓存。保留上一个可用版本，避免直接编辑产物或线上目录。
- 用新的源码提交修订或撤回内容，重新验收两个入口。删除公开文件不能清除历史，若发现凭证泄露立即通知维护者撤销和轮换。需要暂停发布、恢复部署或改动生产配置时，先确认授权。
