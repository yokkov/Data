#!/usr/bin/env bash
# Install CLI-Anything harnesses (https://github.com/HKUDS/CLI-Anything) in their own venv.
#
# Usage: scripts/install_cli_anything.sh --apps APP[,APP...] [--dir PATH] [--ref REF]
#        scripts/install_cli_anything.sh --list [--dir PATH]
#   --apps LIST  comma-separated harnesses to install, e.g. blender,gimp,libreoffice
#   --list       list the harnesses available in the checkout and exit
#   --dir PATH   install directory (default: ./CLI-Anything)
#   --ref REF    git branch or tag to check out (default: main)
#
# Each harness gets a `cli-anything-<app>` command in PATH-DIR/.venv/bin.
# The real application must be installed separately (e.g. `blender` for the Blender
# harness): the CLI drives it. Requires git and Python 3.10+ (or uv).

set -euo pipefail

readonly REPO_URL="https://github.com/HKUDS/CLI-Anything.git"
readonly PYTHON_VERSION="3.11"
readonly HARNESS_SUBDIR="agent-harness"

install_dir="./CLI-Anything"
git_ref="main"
apps=""
list_only=false

die() { echo "Error: $*" >&2; exit 1; }

usage() { sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; }

parse_args() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --apps) apps="${2:?--apps needs a value}"; shift 2 ;;
      --list) list_only=true; shift ;;
      --dir) install_dir="${2:?--dir needs a value}"; shift 2 ;;
      --ref) git_ref="${2:?--ref needs a value}"; shift 2 ;;
      -h|--help) usage; exit 0 ;;
      *) die "unknown option: $1 (see --help)" ;;
    esac
  done
  [[ "$list_only" == true || -n "$apps" ]] || die "pass --apps APP[,APP...] or --list"
}

fetch_sources() {
  if [[ -d "$install_dir/.git" ]]; then
    echo "==> Updating existing clone in $install_dir"
    git -C "$install_dir" fetch --depth 1 origin "$git_ref"
    git -C "$install_dir" checkout --quiet FETCH_HEAD
  else
    echo "==> Cloning CLI-Anything ($git_ref) into $install_dir"
    git clone --depth 1 --branch "$git_ref" "$REPO_URL" "$install_dir"
  fi
}

# Prints the app names that ship an installable harness.
available_apps() {
  local setup
  for setup in "$install_dir"/*/"$HARNESS_SUBDIR"/setup.py; do
    [[ -f "$setup" ]] || continue
    basename "$(dirname "$(dirname "$setup")")"
  done
}

create_venv() {
  local venv="$install_dir/.venv"
  [[ -x "$venv/bin/python" ]] && return 0
  echo "==> Creating virtual environment"
  if command -v uv >/dev/null 2>&1; then
    uv venv --python "$PYTHON_VERSION" "$venv"
  elif command -v "python$PYTHON_VERSION" >/dev/null 2>&1; then
    "python$PYTHON_VERSION" -m venv "$venv"
  else
    python3 -m venv "$venv"
  fi
}

pip_install() {
  local python="$install_dir/.venv/bin/python"
  if command -v uv >/dev/null 2>&1; then
    uv pip install --python "$python" "$@"
  else
    "$python" -m pip install "$@"
  fi
}

install_apps() {
  local -a requested
  local app harness
  IFS=',' read -r -a requested <<< "$apps"
  # Validate every name before installing anything.
  for app in "${requested[@]}"; do
    [[ "$app" =~ ^[A-Za-z0-9_-]+$ ]] || die "invalid app name: '$app'"
    [[ -f "$install_dir/$app/$HARNESS_SUBDIR/setup.py" ]] \
      || die "no harness for '$app' (run with --list to see available apps)"
  done
  for app in "${requested[@]}"; do
    harness="$install_dir/$app/$HARNESS_SUBDIR"
    echo "==> Installing cli-anything-$app"
    pip_install -e "$harness"
  done
}

verify_apps() {
  local -a requested
  local app cmd
  IFS=',' read -r -a requested <<< "$apps"
  echo "==> Verifying installed commands"
  for app in "${requested[@]}"; do
    cmd="$install_dir/.venv/bin/cli-anything-$app"
    if [[ -x "$cmd" ]] && "$cmd" --help >/dev/null 2>&1; then
      echo "  ok   cli-anything-$app"
    else
      die "cli-anything-$app did not install correctly"
    fi
  done
}

main() {
  parse_args "$@"
  command -v git >/dev/null 2>&1 || die "git is required"
  fetch_sources
  if [[ "$list_only" == true ]]; then
    available_apps
    exit 0
  fi
  create_venv
  install_apps
  verify_apps
  echo
  echo "Done. Add the commands to your PATH:"
  echo "  export PATH=\"$(cd "$install_dir" && pwd)/.venv/bin:\$PATH\""
  echo "Then try: cli-anything-${apps%%,*} --help"
}

main "$@"
