# ZQ-178 · 底栏 Tab 切换慢（网页 + 小程序 web-view）

## 现象

点底栏（约球 / 排行榜 / 教练 / 我的）要等很久才切换。小程序里尤其明显。

## 实测（cloud → yqchen.blog，Asia/Shanghai 会话）

| 路径 | 硬跳 HTML | 软跳 RSC |
|------|-----------|----------|
| `/tennis/friends` | ~1.4s | ~1.1–2.0s |
| `/tennis/ladder` | ~1.5s | ~1.1–1.7s |
| `/tennis/coach` | ~0.7s | ~1.1s |
| `/tennis/` | ~1.3s | ~1.6s |

单接口也偏慢：`session` ~0.78s · `geo/city` ~0.65s · `intros` ~0.6s · `ladder` ~0.98s。

## 根因（代码）

1. **微信 UA 每次 Tab 都 `window.location.assign`（ZQ-164c）**  
   小程序 web-view 每次切换 = 整页 HTML + JS 解析 + 全部 mount effect。这是小程序体感慢的主因。  
   `error.tsx`「再试一次」已有硬刷新，不必每个 Tab 都硬跳。

2. **约球/排行榜 SSR seed**  
   每次软跳仍跑 `loadFriendsSsrSeed`（loopback ladder ≈1s）。两页共用同一 seed，却没有短缓存。

3. **AppShell 依赖 `pathname`**  
   每次切 Tab 重绑 badge / jobWatch → 再打一遍 `/api/friends/intros`。

4. **`friends-view` `refreshLadder` 依赖 `directoryCount`**  
   directory 返回后会再拉一次榜，叠在 SSR/首屏之后。

## 本热修

| 改动 | 文件 |
|------|------|
| 微信改为 Next soft-nav；`prefetch`；`data-nav-mode="soft"` | `components/app-shell.tsx` |
| badge / jobWatch 不再绑 pathname；挂载时 `router.prefetch` 各 Tab | 同上 |
| ladder SSR 进程内 20s TTL 缓存；intros 仍按会话现拉 | `lib/friends-ssr-seed.ts` |
| `(main)/loading.tsx` 骨架，软跳立刻有反馈 | `app/(main)/loading.tsx` |
| 去掉 `directoryCount` → ladder 重拉 | surgical `friends-view.tsx` |

## Apply（现网机）

```bash
bash deploy/tab-switch-perf/scripts/apply-on-server.sh /opt/tennis-ai
```

Mac/SSH 与以往 kit 相同；云端无 key 时由燕青执行。

## 验证

1. HTML 底栏：`data-nav-mode="soft"`，微信 UA 下点击 Tab **不应**整页 reload（Network 里应是 RSC/`_next` 而非整文档）。
2. 约球↔排行榜连点：第二次 TTFB 应明显低于第一次（ladder cache）。
3. 软跳过程可见 `data-tab-loading="true"` 骨架。
4. 回归：error 页「再试一次」仍硬刷新；游客点约球/我的仍进登录。

## 小程序

排行榜/约球仍是 `pages/web` web-view → 同源 H5，**无原生 Tab 页可改**。同步本 NOTE 即可；清缓存后重进 web-view。
