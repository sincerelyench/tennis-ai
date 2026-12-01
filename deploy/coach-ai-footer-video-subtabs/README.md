# ZQ-179 · 教练页：AI 标识底部 + 视频指导双子项

## 产品

1. **「AI生成」** 移到教练页**整页最底部**，小号展示；不要放在头部。
2. 去掉教练页单独大入口「全场视频分析」。
3. **「视频指导」** 内两个子项：
   - **动作指导**：现有挥拍短片上传/结果（`CoachVideoUpload` 保持挂载）
   - **全场视频指导**：进入 `/analysis/match`（比赛录制，含 Ground Mode 等；文案不提 SwingVision）

四端：网页/APK/IPA 同源 H5；小程序仍是 web-view → 同源 H5，同步 NOTE 清缓存即可。

## 改动

| 文件 | 说明 |
|------|------|
| `opt-patch/components/coach-view.tsx` | footer AI notice；视频子 tab；去掉顶栏全场大卡与头部 AI 条 |

标记：`data-ai-notice-placement="footer"` · `data-coach-video-subtabs` · `data-zq="179"`

## Apply

```bash
bash deploy/coach-ai-footer-video-subtabs/scripts/apply-on-server.sh /opt/tennis-ai
```

脚本会：备份 `coach-view.tsx` → 覆盖 → **先备份 `.next`** → atomic rebuild。无 DB 写入。

## 验证

1. `/tennis/coach`：页底有小号「AI生成 · …」；头部无 AI 条；无顶栏「全场视频分析」大卡。
2. 视频指导 → 「动作指导」仍可上传；「全场视频指导」→ `/tennis/analysis/match`。
3. 文案无 SwingVision。
