# GalScale

> 轻量级、无后端、纯静态部署的 **Galgame 独立固定权重结构化评分工具（Standard v3.0）**。

[![Deploy to GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages%20%7C%20Cloudflare%20Pages-1c212b)](./.github/workflows/deploy.yml)

## 核心特性

- **GalScale v3.0 独立标尺（拒绝扎堆高分，突出长短板）**：
  - 彻底与批评空间 / Bangumi / VNDB 的分档解耦，外站分数仅按各自最权威指标独立展示（ES 中央值 `median` + `count2`、Bangumi `score` + `rank`、VNDB 贝叶斯 `rating`），不做强行等价换算。
  - **宽刻度 S–F 六档判据**：`S 9.5 / A 8.2 / B 7.0 / C 5.8（商业合格线）/ D 4.2 / F 2.0`，在作画 / 演出 / 系统加入客观检查点，遏制「喜欢剧情就全项顺手给高分」的光环效应。
  - **长板加成（Peak Bonus）**：超过 `7.5` 的优势大项提供最高 `+0.8` 溢价，让偏科神作即使如实给古董 UI/系统打 5.0–5.8，总分依然能高于平庸水桶作。
  - **双模式雷达图**：支持一键切换「**绝对分**」与「**长短板视图**」（以本作均分为中心圆 `±0.0`），并自动提炼相对长板与短板。
- **实时拉取的 PC 优先预设作品库（20 部经典）**：
  - 基于 **VNDB PC 日产 Top 30**（`votecount ≥ 500`）与 **Bangumi Galgame Top 30** 实时拉取的交集与核心共识作品构建，多版本统一以 **PC 原版** 优先（例如《白色相簿2 终章》对应 2011-12-22 PC R18 版及批评空间 `#13255`，不混用 PS3 版）。
  - 内置 `scripts/sync-presets.mjs`，可随时从三站源站重新核验最新数据。
- **多源检索 + Bangumi R18 Token 鉴权**：
  - 浏览器直连 **VNDB API v2** 与 **Bangumi API v0**；因 Bangumi 匿名 API 默认隐藏 R18（NSFW）条目（返回 404），内置可选的 **Bangumi Personal Access Token** 配置（仅存于本机 `localStorage`），填入后可完整检索全年龄与 R18 条目。
  - 支持 **批评空间（ErogameScape）** 链接/ID 解析、原页外链直达、可选自定义跨域代理接口（例如将 GitHub Pages 指向你部署在 Cloudflare Pages/Worker 上的 `/api/egs`）以及 Cloudflare Pages 内置边缘代理 `functions/api/egs.ts`。
- **简中 / 日语 / 英文三语切换、本地存储、双作对比、2x PNG 评测卡与离线 URL 分享**。

## 本地开发

```bash
npm install
npm run dev
```

若本机需要通过本地 HTTP 代理访问批评空间进行 `npm run dev` 实时调试（Node 24+）：

```bash
NODE_USE_ENV_PROXY=1 HTTPS_PROXY=http://127.0.0.1:7897 npm run dev
```

运行评分引擎单元测试与生产构建：

```bash
npm test
npm run build
```

刷新三站最新数据检查（可选传入 `BGM_TOKEN` 以包含 Bangumi R18 条目）：

```bash
node scripts/sync-presets.mjs
```

## 自动部署到 GitHub Pages / Cloudflare Pages

项目已内置 `.github/workflows/deploy.yml`：

1. 将本仓库推送到 GitHub。
2. 打开仓库 **Settings → Pages → Build and deployment**，将 Source 设为 **GitHub Actions**。
3. 推送到 `main` 分支后自动执行测试、构建并上线。

同样可直接部署至 **Cloudflare Pages**（Build command: `npm run build`，Output directory: `dist`，并自动启用 `functions/api/egs.ts` 批评空间边缘代理）。

## 设计文档

完整 v3.0 评分机制、长板加成公式与三站口径说明见 [docs/DESIGN.md](./docs/DESIGN.md)。
