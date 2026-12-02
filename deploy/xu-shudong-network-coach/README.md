# ZQ-182 · 真实网络教练 许曙东 + 视频/文字离线留言

## Product

1. 「真实网络教练」列表增加 **许曙东**（`coachId=xu_shudong`）。
2. 名称下展示 **特长** + **过往成绩**；燕青文案未到前用「特长待补充 / 过往成绩待补充」占位，**不编造成绩**。
3. 打开该教练：球员可发 **文字 + 附视频**；教练账号 **离线回复**（异步留言，非 AI）。AI 教练路径保持分离。

## Kit layout

| Path | Role |
|------|------|
| `opt-patch/components/coach-view.tsx` | 网络留言附视频 + 教练离线回复 |
| `opt-patch/components/coach-chat-personas.tsx` | 我的教练：特长/成绩块 |
| `opt-patch/components/player-coach-picker.tsx` | 真实教练列表 + bio 块 |
| `opt-patch/lib/coach-publish.ts` | `specialty` / `achievements` / `ownerPhone` |
| `opt-patch/lib/coach-selection.ts` | 卡片字段 + 过滤假教练 |
| `opt-patch/lib/network-coach-board.ts` | 客户端留言板 + `videoUrl` |
| `opt-patch/lib/network-coach-messages.ts` | 服务端留言 + 推送 |
| `opt-patch/app/api/coaches/route.ts` | 列表返回 specialty/achievements；过滤林凯等 |
| `opt-patch/app/api/coach/messages/route.ts` | 留言 API 支持视频字段 |
| `opt-patch/app/api/coach/messages/upload/route.ts` | 视频上传 → `/tennis/network-coach-media/` |
| `scripts/seed-xu-shudong.cjs` | 仅播种许曙东账号 + 发布档案 |
| `scripts/fill-xu-shudong-bio.cjs` | 燕青文案到位后填特长/成绩 |
| `scripts/apply-on-server.sh` | `.next` bak + 原子重建 + seed |

## Prod apply

```bash
# on root@8.216.53.29
bash /path/to/deploy/xu-shudong-network-coach/scripts/apply-on-server.sh /opt/tennis-ai
```

- Backup: `/opt/tennis-ai/.xu-shudong-network-coach-backup-<stamp>/`
- `.next` bak: `/opt/tennis-ai/.next.bak-zq182-<stamp>`
- Credentials: `…/xu-shudong-creds.json`（chmod 600，仅交燕青；**勿贴聊天**）

## Fill bio later

```bash
cd /opt/tennis-ai
node scripts/fill-xu-shudong-bio.cjs --specialty='…' --achievements='…'
# then atomic rebuild if SSR/API cache must refresh — usually file read is enough
```

## Constraints honored

- 不编造其他用户 / 假比赛 / 排行榜数据
- 不删除其他用户
- 中文 UI；无 SwingVision / Watch 文案
- 四端：网页同源；APK/IPA/小程序清缓存或随壳更新
