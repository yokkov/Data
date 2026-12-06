#!/usr/bin/env bash
# Install Wan2GP (https://github.com/deepbeepmeep/Wan2GP) in its own Python venv.
#
# Usage: scripts/install_wan2gp.sh [--dir PATH] [--torch VARIANT] [--ref REF]
#   --dir PATH       install directory (default: ./Wan2GP)
#   --torch VARIANT  cu130 (RTX 20XX+, default), cu128, cu126 (GTX 10XX), pypi
#   --ref REF        git branch or tag to check out (default: main)
#
# Requires git and Python 3.11 (or uv, which downloads Python 3.11 itself).

set -euo pipefail

readonly REPO_URL="https://github.com/deepbeepmeep/Wan2GP.git"
readonly PYTHON_VERSION="3.11"
readonly TORCH_INDEX_BASE="https://download.pytorch.org/whl"

install_dir="./Wan2GP"
torch_variant="cu130"
git_ref="main"

die() { echo "Error: $*" >&2; exit 1; }

usage() { sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; }

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --dir) install_dir="${2:?--dir needs a value}"; shift 2 ;;
      --torch) torch_variant="${2:?--torch needs a value}"; shift 2 ;;
      --ref) git_ref="${2:?--ref needs a value}"; shift 2 ;;
      -h|--help) usage; exit 0 ;;
      *) die "unknown option: $1 (see --help)" ;;
    esac
  done
}

# Prints "torch torchvision torchaudio" pins for the chosen variant.
torch_packages() {
  case "$torch_variant" in
    cu130|cu128|pypi) echo "torch==2.10.0 torchvision==0.25.0 torchaudio==2.10.0" ;;
    cu126) echo "torch==2.7.1 torchvision==0.22.1 torchaudio==2.7.1" ;;
    *) die "unknown torch variant: $torch_variant (cu130, cu128, cu126, pypi)" ;;
  esac
}

fetch_sources() {
  if [[ -d "$install_dir/.git" ]]; then
    echo "==> Updating existing clone in $install_dir"
    git -C "$install_dir" fetch --depth 1 origin "$git_ref"
    git -C "$install_dir" checkout --quiet FETCH_HEAD
  else
    echo "==> Cloning Wan2GP ($git_ref) into $install_dir"
    git clone --depth 1 --branch "$git_ref" "$REPO_URL" "$install_dir"
  fi
}

create_venv() {
  echo "==> Creating Python $PYTHON_VERSION virtual environment"
  if command -v uv >/dev/null 2>&1; then
    uv venv --allow-existing --python "$PYTHON_VERSION" "$install_dir/.venv"
  elif command -v "python$PYTHON_VERSION" >/dev/null 2>&1; then
    "python$PYTHON_VERSION" -m venv "$install_dir/.venv"
  else
    die "need uv or python$PYTHON_VERSION on PATH"
  fi
}

# pip_install ARGS... : installs into the venv with uv if present, else pip.
pip_install() {
  local python="$install_dir/.venv/bin/python"
  if command -v uv >/dev/null 2>&1; then
    uv pip install --python "$python" "$@"
  else
    "$python" -m pip install "$@"
  fi
}

install_dependencies() {
  local -a torch_args
  read -r -a torch_args <<< "$(torch_packages)"
  echo "==> Installing PyTorch (${torch_variant})"
  if [[ "$torch_variant" == "pypi" ]]; then
    pip_install "${torch_args[@]}"
  else
    pip_install "${torch_args[@]}" --index-url "$TORCH_INDEX_BASE/$torch_variant"
  fi
  echo "==> Installing Wan2GP requirements"
  # Re-pin torch so requirements.txt cannot pull a different version.
  pip_install -r "$install_dir/requirements.txt" "${torch_args[@]}"
}

verify_install() {
  echo "==> Verifying installation"
  "$install_dir/.venv/bin/python" -c \
    "import torch; print('torch', torch.__version__, '| CUDA available:', torch.cuda.is_available())"
}

main() {
  parse_args "$@"
  command -v git >/dev/null 2>&1 || die "git is required"
  torch_packages >/dev/null
  fetch_sources
  create_venv
  install_dependencies
  verify_install
  echo
  echo "Done. Launch with:"
  echo "  cd $install_dir && .venv/bin/python wgp.py"
}

main "$@"
