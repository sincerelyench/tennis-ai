# Legacy apply kits that still mention on-box build

These live on historical feature branches (not all present on `main`). They typically end with `atomic-next-rebuild.sh` / `sudo -u tennis npm run build` and often `cp -a .next .next.bak-*`.

**Do not re-run them as-is on `8.216.53.29`.** Either:

1. Install `deploy/prod-offbox-build` hygiene first (refuse-by-default `atomic-next-rebuild.sh`), then supply `OFFBOX_NEXT_ARTIFACT` via `deploy/scripts/forbid-onbox-build.sh`, or
2. Rewrite the kit's rebuild section before the next apply.

## Known offenders (branch-local kits)

- `deploy/xu-shudong-network-coach/scripts/apply-on-server.sh` (`cursor/xu-shudong-network-coach-47fb`) — bak + atomic/on-box build
- `deploy/coach-ai-footer-video-subtabs/scripts/apply-on-server.sh`
- `deploy/guest-browse-perf-login/scripts/apply-on-server.sh`
- `deploy/web-coach-fullmatch-analysis/scripts/apply-on-server.sh`
- `deploy/zhangqiule-rename/scripts/apply-on-server.sh`
- `deploy/wechat-autofill-wechatid/scripts/apply-on-server.sh`
- `deploy/*/scripts/apply-on-server.sh` pattern across coach / ladder / friends / analyze kits
- Older `scripts/atomic-next-rebuild.sh` on `cursor/ladder-chunkload-rebuild-5127` (`rm -rf .next/* && npm run build`) — **superseded** by repo-root `scripts/atomic-next-rebuild.sh` in this PR

This PR from `main` ships the canonical off-box kit + shared refuse/sync helpers; it does **not** rewrite every historical kit tree (those files are not on `main`). Residual risk: Mac workers still carrying old kit checkouts.
