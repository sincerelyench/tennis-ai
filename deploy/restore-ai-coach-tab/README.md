# ZQ-175：恢复底栏「教练」+ 露出对话/视频指导

## 问题

现网球员底栏只有 **约球 · 排行榜 · 我的**（`/coach` 从 `playerNav` 丢失）。  
教练页本身已有 **对话指导 / 视频指导**，但无底栏入口。

## 改动

1. `components/app-shell.tsx`：`playerNav` 恢复 `/coach`（顺序：约球 · 排行榜 · 教练 · 我的）
2. `components/coach-view.tsx`：确保 **对话指导 + 视频指导**、显示名「AI 教练」、**AI生成** 标识
3. **不**改 `SHOW_ANALYSIS_TAB`（独立「分析」tab 仍可隐藏）

网页 / 安卓 APK / iOS IPA 共用同一 H5，apply 后三端一起生效。小程序若 web-view 同源，同步生效；一般无需改本地 `mp-weixin`。

## Apply（生产）

```bash
cd /path/to/tennis-ai   # 含本 deploy 目录的仓库
bash deploy/restore-ai-coach-tab/scripts/apply-on-server.sh /opt/tennis-ai
```

记下输出的 `BUILD_ID=...`。

## 验证

### 网页
1. 打开 https://yqchen.blog/tennis 用**学员**账号登录  
2. 底栏应见：**约球 · 排行榜 · 教练 · 我的**  
3. 点「教练」→ 顶部有「AI 教练」与 **AI生成** 提示  
4. 子 tab：**对话指导**、**视频指导** 都可点；视频指导可上传

### 安卓 / iOS
1. 打开已指向现网的 APK / IPA（WebView）  
2. 强刷或清 WebView 缓存后重复上述检查  
3. 若打包内嵌旧离线资源才需重打包并 **resign APK**；纯 WebView 拉现网则只需 H5 apply

## 回滚

备份在 `/opt/tennis-ai/.restore-ai-coach-tab-backup-<stamp>/`，拷回后 rebuild。
