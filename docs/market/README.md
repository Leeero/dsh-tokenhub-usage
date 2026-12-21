# 市场收录条目 / Marketplace entry

这个目录放的是本插件在 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
里的收录条目和维护说明。**它不是插件运行时的一部分**，装插件用不到。

## 条目文件

`Leeero__dsh-tokenhub-usage.yml` —— 投稿内容就这一个文件（文件名由仓库 URL 推出的 slug 决定）。

```yaml
url: https://github.com/Leeero/dsh-tokenhub-usage
name: Leeero/dsh-tokenhub-usage
category: usage
description: { en, zh }   # 单行、以句号结尾、只写功能
icon: https://raw.githubusercontent.com/Leeero/dsh-tokenhub-usage/main/assets/icon-180.png
```

那个仓库的 README **由脚本从 `data/plugins/*.yml` 生成**，不要手工编辑；要改文案就改这份 YAML、
把文件复制到那个仓库的 `data/plugins/` 下提交。

## 收录门槛（自查）

| 要求 | 本仓库现状 |
| --- | --- |
| `package.json` 声明 `dsh.bundle` manifest（只声明 `dsh.client` 不可安装） | ✅ `{"bundle": {"patch": "./cordis.patch.yml"}}` |
| 仓库含真实可用代码 | ✅ |
| 仓库创建满 1 天 | ✅ 建于 2026-12-21T10:39Z |
| 仓库带 `dsh-plugin` topic | ✅ |
| icon 必须是 GitHub 托管的**位图**（png/jpg/webp，不收 SVG） | ✅ `assets/icon-180.png`（180×180，从 `icon.svg` 渲染） |
| 截图放在**自己仓库**的 `screenshots.json` 旁 | ✅ 指向 `docs/screenshots/` 两张 |
| description 与代码一致（评审会对着源码核，夸大是主要退回原因） | ✅ 只写「用量横条 / 模型单价 / 价目表」三件事 |

## npm 映射

发布到 npm 后，市场按已发布包的 `repository` 字段自动关联仓库，条目里**不写** `npm:` 键
（写了会被校验拒绝）。当前包名 `dsh-tokenhub-usage`。

## 投稿与更新流程

1. 克隆那个仓库并建分支，把 `Leeero__dsh-tokenhub-usage.yml` 放进 `data/plugins/`（一个 PR 最多 3 条）
2. 本地自查：`npm ci && node scripts/generate-readme.mjs`（跑的就是 CI 那套条目校验）
3. 提 PR；被要求修改时会打 `held: author` 标签 —— 在**同一分支**推修复 + 留**一条**评论即可
4. 合并后 README、站点与索引自动重建，通常一天内 dsh-market 与 Discover 可搜到

当前 PR：[awesome-dsh-plugin#25238](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/25238)
