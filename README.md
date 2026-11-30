# GalScale

> 轻量级、无后端、纯静态部署的 **Galgame 固定权重结构化评分工具（v2.0 三站对齐标尺）**。

[![Deploy to GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages%20%7C%20Cloudflare%20Pages-1c212b)](./.github/workflows/deploy.yml)

## 核心特性

- **三站对齐评分阈值（Template v2.0）**：参考 **批评空间（0–100 中央值）**、**Bangumi（1–10）** 与 **VNDB（1–10）** 真实口碑分布校准，`6.8–7.4` 对应商业平均及格线，`8.0+` 进入名作档，`9.0+` 为传世神作；同步显示十分制、百分制与三站同档对照。
- **S / A / B / C / D / F 六档明确判定**：告别盲拖 0–10 连续滑块。六大核心维（剧本 35 · 角色 20 · 作画 15 · 音乐 10 · 演出 10 · 系统 10，合计 100）+ 两大条件维（玩法 H / 成人场景 S），每个子项内置 6 档具体 Galgame 场景判据卡片，一键点选并支持 ±0.2 微调。
- **作品级事实开关与自动封顶**：按语音、歌曲、多线、额外内容、玩法等级、成人场景动态生成评分表；硬伤封顶（烂尾 ≤7.8、严重技术问题 ≤7.4、注水/抄袭/玩法割裂及任一大项低于 5.0 短板封顶）自动执行。
- **多源作品检索**：浏览器直连 **VNDB API v2** 与 **Bangumi API v0** 搜索建档，VNDB 自动推断事实开关并关联 **批评空间（ErogameScape）** 外链；支持粘贴链接与手动建档。
- **个人视角「我的分」、双作对比、PNG 评分卡与 URL 分享**：纯静态离线完成，无需后端服务器。

## 本地开发

```bash
npm install
npm run dev
```

运行评分引擎单元测试与生产构建：

```bash
npm test
npm run build
```

## 自动部署到 GitHub Pages

项目已内置 `.github/workflows/deploy.yml`：

1. 将本仓库推送到 GitHub。
2. 打开仓库 **Settings → Pages → Build and deployment**，将 Source 设为 **GitHub Actions**。
3. 推送到 `main` 分支后自动执行测试、构建并上线。

同样可直接部署至 **Cloudflare Pages**（Build command: `npm run build`，Output directory: `dist`）。

## 设计文档

完整 v2.0 重构说明见 [docs/DESIGN.md](./docs/DESIGN.md)。
