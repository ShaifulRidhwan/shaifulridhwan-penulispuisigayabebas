#!/bin/bash
# Aksara Agent Bootstrap V1: two explicitly launched agents.
set -euo pipefail
umask 077
export PATH="/usr/local/bin:/root/.local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin"
export HERMES_HOME=/root/.hermes
state=/root/.local/state/aksara-agents
mkdir -p "$state" /workspace/agents/{opencode,hermes}
hermes_commit=8fc0374447313e276f6b9a2764bfc750190c966a
step(){ printf '\n[AKSARA] %s\n' "$*"; }
valid(){ case "$1" in opencode|hermes) return 0;; *) return 2;; esac; }
consent(){
  printf '%s [SETUJU/BATAL]: ' "$1"
  local reply
  IFS= read -r reply || return 1
  [[ "$reply" =~ ^[Ss][Ee][Tt][Uu][Jj][Uu]$ ]]
}
install_opencode() (
  command -v opencode >/dev/null && exit 0
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  curl -fL --retry 3 --connect-timeout 20 --max-time 600 https://github.com/anomalyco/opencode/releases/download/v2.4.0/opencode-linux-arm64.tar.gz -o "$tmp/opencode.tar.gz"
  printf '%s  %s\n' fed468566215fd38b26abab99018240c0d30772d3f45aee25621664ceff7e360 "$tmp/opencode.tar.gz" | sha256sum -c -
  member=$(tar -tzf "$tmp/opencode.tar.gz" | awk '/(^|\/)opencode$/ {print}')
  test -n "$member"; test "$(printf '%s\n' "$member" | wc -l)" -eq 1
  case "$member" in /*|*..*) exit 1;; esac
  tar -xOzf "$tmp/opencode.tar.gz" "$member" > "$tmp/opencode"
  install -m 755 "$tmp/opencode" /usr/local/bin/opencode
  timeout 45 opencode --version
)

install_hermes() (
  if command -v hermes >/dev/null; then
    step "Existing Hermes detected; preserving configuration, memory and skills."
    timeout 90 hermes --version
    exit
  fi
  step "Checking ARM64 prerequisites"
  test "$(uname -m)" = aarch64
  for cmd in git curl python3 timeout; do command -v "$cmd" >/dev/null; done
  step "Checking GitHub connectivity"
  curl -fsIL --retry 2 --connect-timeout 15 --max-time 45 https://github.com >/dev/null
  cache="$state/cache"
  mkdir -p "$cache"
  installer="$cache/hermes-install-$hermes_commit.sh"
  step "Downloading pinned official installer (no initial full repository clone)"
  if [ ! -s "$installer" ]; then
    curl -fL --retry 4 --retry-delay 3 --connect-timeout 20 --max-time 180 \
      "https://raw.githubusercontent.com/NousResearch/hermes-agent/$hermes_commit/scripts/install.sh" -o "$installer.part"
    bash -n "$installer.part"
    mv "$installer.part" "$installer"
  fi
  step "Preparing source and dependencies; official installer output follows"
  export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.version GIT_CONFIG_VALUE_0=HTTP/1.1
  export GIT_TERMINAL_PROMPT=0
  export UV_CACHE_DIR="$cache/uv" PIP_CACHE_DIR="$cache/pip"
  bash "$installer" --commit "$hermes_commit" --non-interactive --skip-browser --skip-computer-use &
  child=$!
  trap 'kill "$child" 2>/dev/null || :; wait "$child" 2>/dev/null || :' EXIT
  while kill -0 "$child" 2>/dev/null; do
    sleep 15
    if kill -0 "$child" 2>/dev/null; then step "Installer still active; Ctrl+C to cancel."; fi
  done
  wait "$child"
  trap - EXIT
  command -v hermes >/dev/null
  timeout 90 hermes --version
)
install_agent(){
  valid "$1"
  step "Installing/verifying $1"
  if ! flock -x -o "$state/install.lock" /usr/local/bin/aksara-agents install "$1"; then
    step "Installation failed. Retry with aksara-agents run $1; cache and existing profile retained."
    return 1
  fi
}
configure_hermes(){
  step "Recommended provider: NVIDIA NIM"
  printf '%s\n' 'Base URL: https://integrate.api.nvidia.com/v1' \
    'Recommended model: nvidia/nemotron-3.5-lightning-30b-a3b (subject to availability)' \
    'Enter your own API key in the official Hermes model wizard. No key is stored by Aksara.'
  hermes model || return 1
  step "Diagnostic check (optional tool API keys may be reported)"
  timeout 120 hermes doctor || step "Doctor returned warnings; inspect output."
}
test_hermes(){
  step "Testing inference (one short request, timeout 120s)"
  rm -f "$state/ready-hermes"
  local result
  if result=$(timeout 120 hermes -z "Reply only with AKSARA_OK. Do not use tools." </dev/null) &&
      [[ "$(printf '%s' "$result" | tr -d '\r\n ')" = AKSARA_OK ]]; then
    touch "$state/ready-hermes"
    step "HERMES AGENT READY · inference verified"
  else
    step "Inference not verified. Check provider/API quota or run aksara-agents setup hermes."
    return 1
  fi
}
run_agent(){
  local agent="$1" fresh=0
  valid "$agent"
  if ! command -v "$agent" >/dev/null; then
    consent "Install $agent now?" || return 0
    if [ "$agent" = hermes ]; then touch "$state/setup-pending-hermes"; fi
    install_agent "$agent" || return 1
    fresh=1
  else
    step "$agent already installed; no reinstall."
  fi
  cd "/workspace/agents/$agent"
  if [ "$agent" = hermes ]; then
    if [ "$fresh" = 1 ] || [ -f "$state/setup-pending-hermes" ] || [ ! -f "$HERMES_HOME/config.yaml" ]; then
      configure_hermes || return 1
      rm -f "$state/setup-pending-hermes"
      if consent "Run one inference test now?"; then test_hermes || :; fi
    fi
    step "Starting Hermes. Initial startup can take time; Ctrl+C cancels."
    exec hermes
  else
    step "Starting OpenCode. Configure its provider in the CLI if required."
    exec opencode
  fi
}
case "${1:-status}" in
  auto) : ;;
  start|attach) printf '%s\n' 'Launch one agent: aksara-agents run opencode | hermes' ;;
  status)
    for agent in opencode hermes; do
      if command -v "$agent" >/dev/null; then printf '%s: installed (provider not implied)\n' "$agent"; else printf '%s: not installed\n' "$agent"; fi
    done
    [ ! -f "$state/ready-hermes" ] || printf '%s\n' 'Hermes: last explicit inference test passed'
    ;;
  run|restart) run_agent "${2:?agent required}" ;;
  install)
    agent="${2:?agent required}"; valid "$agent"
    "install_$agent"
    timeout 90 "$agent" --version
    touch "$state/installed-$agent"
    ;;
  setup)
    [ "${2:-}" = hermes ] || exit 2
    command -v hermes >/dev/null
    rm -f "$state/ready-hermes"
    configure_hermes
    rm -f "$state/setup-pending-hermes"
    if consent "Run one inference test now?"; then test_hermes; fi
    ;;
  test) [ "${2:-}" = hermes ] || exit 2; test_hermes ;;
  doctor) timeout 120 hermes doctor ;;
  repair)
    [ "${2:-}" = hermes ] || exit 2
    if command -v hermes >/dev/null; then
      step "Existing launcher retained; checking runtime without reinstall."
      timeout 90 hermes --version && timeout 120 hermes doctor
    else
      consent "Retry Hermes installation without deleting your profile?" && install_agent hermes
    fi
    ;;
  update)
    [ "${2:-}" = hermes ] || exit 2
    consent "Update Hermes using its official updater?" || exit 0
    rm -f "$state/ready-hermes"
    hermes update
    ;;
  backup)
    [ "${2:-}" = hermes ] || exit 2
    step "Close Hermes sessions before backup. Archive contains private API keys and memory."
    consent "Create private profile backup?" || exit 0
    mkdir -p "$state/backups"
    out="$state/backups/hermes-$(date +%Y%m%d-%H%M%S).tar.gz"
    tar -czf "$out.part" --exclude=./hermes-agent --exclude=./logs -C "$HERMES_HOME" .
    mv "$out.part" "$out"
    chmod 600 "$out"
    step "Backup saved: $out"
    ;;
  stop) tmux -L aksara-agents kill-session -t '=agents' 2>/dev/null || : ;;
  *) printf '%s\n' 'aksara-agents {run AGENT|status|setup hermes|test hermes|doctor|repair hermes|update hermes|backup hermes|stop}'; exit 2 ;;
esac
