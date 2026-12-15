#!/usr/bin/env bash
# MSA-VTC Interview Prep - quick tunnel that survives reboots.
#
# Starts a Cloudflare quick tunnel to vLLM, and every time it gets an address
# (a new one on each start) points the interview-judge Worker's VLLM_URL
# secret at it through Cloudflare's API. Run by vtc-quick-tunnel.service;
# when cloudflared stops, this script ends and systemd starts it again.
#
#   - A failed update is tried again every RETRY_EVERY seconds until it works
#     (or a newer address replaces it), and the log shows the real error.
#   - Every CHECK_EVERY seconds the address is checked. If vLLM answers here
#     but not through the tunnel FAILS_BEFORE_RESTART times running, the
#     tunnel is dead (sleep, lost connection): cloudflared is stopped so
#     systemd starts a new one with a new address.
#
# Needs /etc/vtc-tunnel.env (root-only):
#   CF_API_TOKEN=...   a token that may edit Workers scripts on this account
#   CF_ACCOUNT_ID=...
#   WORKER=interview-judge          (optional)
#   VLLM_LOCAL=http://127.0.0.1:8000 (optional)
#
# Stop-gap until the named tunnel vtc-llm has a domain: then VLLM_URL is set
# once, and this service is disabled.

set -u
WORKER="${WORKER:-interview-judge}"
VLLM_LOCAL="${VLLM_LOCAL:-http://127.0.0.1:8000}"
WAIT_TRIES="${WAIT_TRIES:-45}"                   # new address: tries, WAIT_STEP s apart
WAIT_STEP="${WAIT_STEP:-4}"
RETRY_EVERY="${RETRY_EVERY:-60}"                 # failed VLLM_URL update: try again after
CHECK_EVERY="${CHECK_EVERY:-300}"                # dead-tunnel check
FAILS_BEFORE_RESTART="${FAILS_BEFORE_RESTART:-3}"
: "${CF_API_TOKEN:?CF_API_TOKEN missing - see /etc/vtc-tunnel.env}"
: "${CF_ACCOUNT_ID:?CF_ACCOUNT_ID missing - see /etc/vtc-tunnel.env}"

log() { echo "vtc-tunnel: $*"; }

# Shared between the background jobs: the address in use now, and a mark that
# it answered from this machine (so the dead-tunnel check can trust its result)
RUN=$(mktemp -d /tmp/vtc-tunnel.XXXXXX)
: > "$RUN/url"
current_url() { cat "$RUN/url" 2>/dev/null; }
cleanup() { kill $(jobs -p) 2>/dev/null; rm -rf "$RUN"; }
trap cleanup EXIT

# The address in cloudflared's banner, e.g. https://four-random-words.trycloudflare.com
url_in() { grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' <<<"$1" | grep -v '^https://api\.' | head -1; }

# vLLM refuses a request without its key, so 401 means: vLLM is answering
status_of() { curl -s -m "${2:-10}" -o /dev/null -w '%{http_code}' "$1/v1/models"; }

# Cloudflare's API refuses a connection from a clock that is far off
if command -v timedatectl >/dev/null 2>&1 \
    && [ "$(timedatectl show -p NTPSynchronized --value 2>/dev/null)" = "no" ]; then
  log "WARNING the clock is not synced (timedatectl) - Cloudflare may refuse the update"
fi

set_worker_url() {
  local url="$1" code="" i out rc attempt=1
  # Wait until the address answers. A new address can take a minute to
  # appear in DNS.
  for i in $(seq 1 "$WAIT_TRIES"); do
    [ "$(current_url)" = "$url" ] || return 0
    code=$(status_of "$url")
    [ "$code" = "401" ] && break
    sleep "$WAIT_STEP"
  done
  if [ "$code" = "401" ]; then
    [ "$(current_url)" = "$url" ] && touch "$RUN/checkable"
    log "$url answers 401 - vLLM is behind it"
  else
    log "$url answers $code from here - setting it anyway (this network may block" \
        "trycloudflare.com, or vLLM is still loading); the dead-tunnel check" \
        "starts once it answers 401"
  fi

  while [ "$(current_url)" = "$url" ]; do
    out=$(curl -sS -m 30 -X PUT \
      "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/workers/scripts/$WORKER/secrets" \
      -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json" \
      --data "{\"name\":\"VLLM_URL\",\"text\":\"$url\",\"type\":\"secret_text\"}" 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ] && grep -q '"success": *true' <<<"$out"; then
      log "Worker $WORKER now uses $url"
      return 0
    fi
    log "FAILED to update VLLM_URL on $WORKER (try $attempt, curl exit $rc):" \
        "$(tr -s '\r\n' ' ' <<<"$out" | head -c 300)"
    case "$out" in
      *"not yet valid"*|*"expired"*)
        log "hint: the clock looks wrong - check: timedatectl" ;;
      *"Authentication error"*|*'"code":10000'*|*'"code": 10000'*)
        log "hint: CF_API_TOKEN needs Account > Workers Scripts > Edit, and CF_ACCOUNT_ID must be this account" ;;
      *"Could not resolve"*|*"Failed to connect"*|*"timed out"*)
        log "hint: no internet from this machine just now" ;;
    esac
    attempt=$((attempt + 1))
    log "trying again in ${RETRY_EVERY}s"
    sleep "$RETRY_EVERY"
  done
  log "$url was replaced by a newer address - stopped updating it"
}

# Stops cloudflared when the tunnel is dead but vLLM is fine, so systemd
# starts a new tunnel. Restarting would not help when vLLM itself is down,
# and nothing can be judged until the address has answered from here once.
watchdog() {
  local cf_pid="$1" fails=0 url code local_code
  while sleep "$CHECK_EVERY"; do
    url=$(current_url)
    if [ -z "$url" ]; then fails=0; continue; fi
    if [ ! -e "$RUN/checkable" ]; then
      # Not seen through the tunnel yet - often vLLM still loading the model
      # after a reboot. Once it answers, this address is checked too.
      fails=0
      if [ "$(status_of "$url" 15)" = "401" ] && [ "$(current_url)" = "$url" ]; then
        touch "$RUN/checkable"
        log "$url answers 401 now - the dead-tunnel check is on for it"
      fi
      continue
    fi
    code=$(status_of "$url" 15)
    if [ "$code" = "401" ]; then fails=0; continue; fi
    local_code=$(status_of "$VLLM_LOCAL")
    if [ "$local_code" != "401" ]; then
      log "vLLM itself is not answering ($local_code) - leaving the tunnel alone"
      fails=0; continue
    fi
    fails=$((fails + 1))
    log "$url answers $code, vLLM answers here ($fails/$FAILS_BEFORE_RESTART)"
    if [ "$fails" -ge "$FAILS_BEFORE_RESTART" ]; then
      log "the tunnel is dead - stopping cloudflared for a new address"
      pkill -TERM -P "$cf_pid" 2>/dev/null
      kill -TERM "$cf_pid" 2>/dev/null
      return 0
    fi
  done
}

exec 3< <(exec cloudflared tunnel --no-autoupdate --url "$VLLM_LOCAL" 2>&1)
CF_PID=$!
watchdog "$CF_PID" &

seen=""
while IFS= read -r line <&3; do
  echo "$line"
  url=$(url_in "$line")
  if [ -n "$url" ] && [ "$url" != "$seen" ]; then
    seen="$url"
    rm -f "$RUN/checkable"
    printf '%s\n' "$url" > "$RUN/url"
    set_worker_url "$url" &
  fi
done
log "cloudflared stopped - systemd will start a new tunnel"
exit 1
