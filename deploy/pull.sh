# 分析机（Python / uvicorn，如 47.93.203.28）上：git pull 并重启。
# 不要在涨球乐 Next 生产机 8.216.53.29 上拿本脚本当「编译发布」——
# 那台机器禁止本机 next build；用 deploy/prod-offbox-build/（异机构建后同步 .next）。
# 用法: ssh root@47.93.203.28 'bash -s' < deploy/pull.sh

set -euo pipefail
cd /opt/tennis-ai
git fetch origin
git pull --ff-only origin main
.venv/bin/pip install -q -r requirements.txt
systemctl restart tennis-ai
sleep 2
systemctl is-active tennis-ai
curl -sf http://127.0.0.1:27116/api/health
echo
