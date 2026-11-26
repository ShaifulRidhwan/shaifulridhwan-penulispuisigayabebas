#!/bin/bash
# Three official interactive agent CLIs. No automatic prompt, credentials,
# remote server, daemon install, or external channel configuration.
set -euo pipefail
umask 077
export PATH="/usr/local/bin:/root/.local/bin:/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin"
state=/root/.local/state/aksara-agents
mkdir -p "$state" /workspace/agents/{opencode,openclaw,hermes}
socket=aksara-agents
session=agents
tm() { tmux -L "$socket" "$@" 8>&-; }
node_home=/opt/aksara-agents/node
claw_home=/opt/aksara-agents/openclaw
hermes_commit=8fc0374447313e276f6b9a2764bfc750190c966a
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
install_node() (
  if [ -x "$node_home/bin/node" ] && [ "$("$node_home/bin/node" --version)" = v24.22.1 ]; then exit 0; fi
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  release=v24.22.1
  archive=node-$release-linux-arm64.tar.gz
  curl -fL --retry 3 --connect-timeout 20 --max-time 600 "https://nodejs.org/dist/$release/$archive" -o "$tmp/$archive"
  curl -fL --retry 3 --connect-timeout 20 --max-time 60 "https://nodejs.org/dist/$release/SHASUMS256.txt" -o "$tmp/sums"
  (cd "$tmp"; awk -v name="$archive" '$2==name {print}' sums > check; test "$(wc -l < check)" -eq 1; sha256sum -c check)
  mkdir -p /opt/aksara-agents "$tmp/node"
  tar -xzf "$tmp/$archive" -C "$tmp/node" --strip-components=1
  test "$("$tmp/node/bin/node" --version)" = "$release"
  # Never replace a user's Node or an already existing private prefix.
  if [ -e "$node_home" ]; then echo "Private Node prefix needs repair: $node_home"; exit 1; fi
  mv "$tmp/node" "$node_home"
)
install_openclaw() (
  if command -v openclaw >/dev/null; then exit 0; fi
  install_node
  export PATH="$node_home/bin:$PATH"
  npm install --global --prefix "$claw_home" --no-audit --no-fund openclaw@2026.11.10
  test -x "$claw_home/bin/openclaw"
  timeout 60 "$claw_home/bin/openclaw" --version
  if [ ! -e /usr/local/bin/openclaw ]; then
    printf '%s\n' '#!/bin/sh' 'export PATH="/opt/aksara-agents/node/bin:$PATH"' 'exec /opt/aksara-agents/openclaw/bin/openclaw "$@"' > /usr/local/bin/openclaw
    chmod 755 /usr/local/bin/openclaw
  fi
)
install_hermes() (
  command -v hermes >/dev/null && exit 0
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  git init -q "$tmp/source"
  git -C "$tmp/source" fetch --depth 1 https://github.com/NousResearch/hermes-agent.git "$hermes_commit"
  test "$(git -C "$tmp/source" rev-parse FETCH_HEAD)" = "$hermes_commit"
  git -C "$tmp/source" show FETCH_HEAD:scripts/install.sh > "$tmp/install.sh"
  # Use official installer, no onboarding, browser or computer-use driver.
  HERMES_HOME=/root/.hermes bash "$tmp/install.sh" --commit "$hermes_commit" --non-interactive --skip-browser --skip-computer-use
  export PATH="/root/.local/bin:$PATH"
  command -v hermes >/dev/null
  timeout 60 hermes --version
)
run_agent() {
  local agent="$1"
  case "$agent" in opencode|openclaw|hermes) ;; *) return 2;; esac
  cd "/workspace/agents/$agent"
  printf 'Installing/verifying %s (one installer at a time)...\n' "$agent"
  # Serialize heavy dependency installs; release before interactive agent starts.
  if ! flock -x -o "$state/install.lock" /usr/local/bin/aksara-agents install "$agent"; then
    printf '%s\n' "Installation failed: $agent. Use aksara-agents restart $agent to retry."
    return 1
  fi
  printf 'Starting %s. Complete its own provider setup if requested.\n' "$agent"
  case "$agent" in
    opencode) exec opencode ;;
    openclaw) exec openclaw tui --local ;;
    hermes) exec hermes ;;
  esac
}
start() (
  flock -x 8
  if tm has-session -t "=$session" 2>/dev/null; then return 0; fi
  # Control shell keeps session alive even if an agent exits.
  tm new-session -d -s "$session" -n Control -c /workspace /bin/sh || {
    tm has-session -t "=$session" 2>/dev/null && return 0
    return 1
  }
  tm set-window-option -g remain-on-exit on
  tm set-window-option -g automatic-rename off
  tm set-window-option -g allow-rename off
  for agent in opencode openclaw hermes; do
    tm new-window -d -t "$session:" -n "$agent" -c "/workspace/agents/$agent" "/usr/local/bin/aksara-agents run $agent"
  done
  tm select-window -t "$session:opencode"
) 8>"$state/start.lock"
case "${1:-status}" in
  auto)
    [ ! -f "$state/stopped" ] || exit 0
    start
    printf '%s\n' 'Agentic AI: 3 windows started (installation/setup may still be pending). Use aksara-agents attach.'
    ;;
  start) rm -f "$state/stopped"; start ;;
  attach) rm -f "$state/stopped"; start; exec tmux -L "$socket" attach-session -t "=$session" ;;
  status)
    for agent in opencode openclaw hermes; do
      if command -v "$agent" >/dev/null; then printf '%s: installed\n' "$agent"; else printf '%s: setup pending\n' "$agent"; fi
    done
    tm list-windows -t "$session" -F '#{window_name}: #{pane_current_command} (exited=#{pane_dead})' 2>/dev/null || :
    ;;
  restart)
    case "${2:-}" in opencode|openclaw|hermes) ;; *) exit 2;; esac
    start
    tm respawn-window -k -t "$session:$2" "/usr/local/bin/aksara-agents run $2"
    ;;
  stop) touch "$state/stopped"; tm kill-session -t "=$session" 2>/dev/null || : ;;
  install) case "${2:-}" in
    opencode|openclaw|hermes)
      rm -f "$state/installed-$2"
      "install_$2"
      timeout 60 "$2" --version
      touch "$state/installed-$2"
      ;;
    *) exit 2;; esac ;;
  run) run_agent "${2:?agent required}" ;;
  *) echo 'aksara-agents {start|attach|status|restart AGENT|stop}'; exit 2 ;;
esac
