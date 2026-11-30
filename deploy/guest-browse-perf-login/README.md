# ZQ-176 · 访客浏览 + 登录修复 + 排行榜/约球加速

## 诊断摘要（云端探针 → yqchen.blog，2026-12-01）

| 路径 | 中位耗时 | 备注 |
|------|---------|------|
| `GET /api/auth/session` (159B) | ~730ms | 基线偏高（含跨境 RTT≈TLS 350ms） |
| `GET /api/friends/ladder` | ~920ms | 比 session 多 ~190ms（DB/评级） |
| `GET /api/friends/intros` | ~550–780ms | |
| 已登录 `/ladder` HTML | TTFB ~0.94–1.1s / total ~1.3s | SSR 串行 ladder→intros 叠加 |
| 已登录 `/friends` HTML | TTFB ~0.90–0.95s / total ~1.1s | 同上 |
| 访客 `/ladder` | **307 → /login** | middleware 未放行（#169 未 apply） |
| 访客 `GET /api/friends/ladder` | **401** | route 强制登录 |

**登录：** API `POST /api/auth/login`（Coach/1122、新注册）正常且 Set-Cookie 正常。  
现网登录页 JS **仍含「账号密码 / 手机」切换与微信登录文案**（password-only 补丁未上生产）。手机模式易失败（仅 phone 字段 → `Enter a username or phone number`），体感「登不进去」。

**慢的主因（可热修）：**
1. SSR `friends-ssr-seed` **串行** await ladder 再 await intros（TTFB 叠加）。
2. 客户端空城回退最多 **3 次** ladder 请求（city→wuxi→unscoped）。
3. 基线每个 API ~0.7s+（网络+进程）；ladder 额外 ~0.2s。

## 热修内容

1. **访客**：middleware 放行 `/ladder` `/coach` `/api/friends/ladder`；AppShell 游客可点排行榜/教练，约球/我的 → 登录。
2. **ladder API**：GET 允许无 session（坏 token 仍 401）。
3. **登录页**：password-only（去掉手机/微信 UI）。
4. **SSR**：ladder + intros `Promise.all` 并行。
5. **底栏**：恢复「教练」Tab。

## Apply

```bash
bash deploy/guest-browse-perf-login/scripts/apply-on-server.sh /opt/tennis-ai
```

记下 `BUILD_ID=...`。云端无 SSH，需燕青在服务器执行。

## 验证

1. **无登录**打开 https://yqchen.blog/tennis/ladder → 能看榜，不跳登录。
2. 点 **约球** / **我的** → 进登录；登录页只有账号密码注册/登录。
3. 登录后底栏：**约球 · 排行榜 · 教练 · 我的**。
4. 排行榜首屏应比 apply 前更轻快（SSR 不再串行叠两刀）。
