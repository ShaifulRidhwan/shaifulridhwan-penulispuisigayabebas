# Aksara Agentic Suite starts only inside an interactive Kali login shell.
case "$-" in *i*) ;; *) return 0 ;; esac
[ -z "${TMUX:-}" ] || return 0
[ "${AKSARA_AGENT_AUTOSTART:-}" != 1 ] || return 0
export AKSARA_AGENT_AUTOSTART=1
if command -v aksara-agents >/dev/null 2>&1; then
    aksara-agents auto || printf '%s\n' 'Agentic AI startup failed; use aksara-agents status.'
fi
