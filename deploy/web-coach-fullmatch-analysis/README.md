# ZQ-177 · 网页：教练 Tab + 全场视频分析入口

## 现网问题

- 学员底栏无「教练」（约球 · 排行榜 · 我的）
- 「全场 / 比赛录制分析」路由仍在：`/tennis/analysis/match`（标题「比赛录制分析」），但底栏「分析」隐藏且无入口

## 热修

1. `app-shell.tsx`：恢复底栏 **教练**（约球 · 排行榜 · 教练 · 我的）
2. `coach-view.tsx`：教练页增加 **全场视频分析** 卡片 → `/analysis/match`
3. `analysis/layout.tsx`：底栏分析仍隐藏时，**放行** `/analysis/match*`（其余分析深链仍回约球）
4. `SHOW_ANALYSIS_TAB` 保持 `false`（独立分析 tab 不强制露出）

## 全场分析在 UI 的位置

```
底栏「教练」
  └─ 卡片「全场视频分析」  →  /tennis/analysis/match
       （比赛录制：剪空镜、球速落点、轨迹、比分、Ground Mode）
  └─ 子 tab「对话指导」
  └─ 子 tab「视频指导」   （挥拍短片，不是全场）
```

也可直开：https://yqchen.blog/tennis/analysis/match

## Apply

```bash
bash deploy/web-coach-fullmatch-analysis/scripts/apply-on-server.sh /opt/tennis-ai
```

记下 `BUILD_ID`。云端无 SSH 时由燕青在服务器执行。

若还需访客看排行榜 / 修登录，另跑 `deploy/guest-browse-perf-login`（PR #171）。

## 验证

1. 学员登录 → 底栏出现「教练」
2. 教练页顶部有「全场视频分析」→ 进入比赛录制分析页
3. 对话指导 / 视频指导仍可用
