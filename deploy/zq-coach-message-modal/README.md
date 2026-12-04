# ZQ-186 · 教练履历折叠 + 留言弹窗

## Product (Yanqing 2026-12-04)

1. **真实网络教练卡片**：未展开只显示教练名字；点「展开履历」后才显示认证 / 成绩 / 回复时间。
2. **留言 / 发视频**：入口按钮打开弹窗（视频选择与预览、问题/内容、发送），不再在页面内联表单。
3. **发送路径**：仍走既有 `appendNetworkBoard` → `POST /tennis/api/coach/messages`（及视频 `…/messages/upload`），教练后台/inbox 可见；不另开平行系统。

AI 教练路径不变（即时问答）。

## Kit layout

| Path | Role |
|------|------|
| `opt-patch/components/coach-chat-personas.tsx` | 「我的教练」网络卡折叠 / 展开 |
| `opt-patch/components/player-coach-picker.tsx` | 真实教练列表卡折叠 / 展开 |
| `opt-patch/components/coach-view.tsx` | 留言入口 → modal；发送仍走留言板 API |
| `mp-patch/ZQ-COACH-MESSAGE-MODAL-NOTE.txt` | 四端同步说明 |
| `scripts/apply-on-server.sh` | 只覆盖上述 3 个组件（依赖 ZQ-182 已落地的 messages API） |

## Prod apply

**Do not** run `next build` on `8.216.53.29`. Prefer off-box build then sync `.next` (see `deploy/prod-offbox-build`). Source patch only:

```bash
bash deploy/zq-coach-message-modal/scripts/apply-on-server.sh /opt/tennis-ai
# then off-box next build + sync .next + restart tennis-ai
```

## Four-surface

H5 / APK / IPA / 小程序（web-view）同源：清缓存或随壳更新即可；无独立原生页。见 `mp-patch/ZQ-COACH-MESSAGE-MODAL-NOTE.txt`。

## Markers

- `data-zq="186"`
- `data-coach-card-expanded` / `data-action="toggle-coach-bio"`
- `data-action="open-coach-message-modal"` / `data-coach-message-modal-dialog`
