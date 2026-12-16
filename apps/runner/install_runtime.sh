#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
wheel_dir="$(mktemp -d)"
trap 'rm -rf "$wheel_dir"' EXIT

python -m pip install --disable-pip-version-check --upgrade 'pip==26.3.1'
python "$repo_root/apps/runner/patch_openminion_wheel.py" "$wheel_dir"
python -m pip install --no-cache-dir --force-reinstall --no-deps "$wheel_dir/openminion-0.1.27-py3-none-any.whl"
python -m pip install --no-cache-dir -r "$repo_root/apps/runner/requirements.lock"
python -m pip check
