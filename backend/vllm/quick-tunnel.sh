#!/usr/bin/env bash
# MSA-VTC Interview Prep - quick tunnel that survives reboots.
#
# Starts a Cloudflare quick tunnel to vLLM, and every time it gets an address
# (a new one on each start) points the interview-judge Worker's VLLM_URL
# secret at it through Cloudflare's API. Run by vtc-quick-tunnel.service;
# when cloudflared stops, this script ends and systemd starts it again.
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
: "${CF_API_TOKEN:?CF_API_TOKEN missing - see /etc/vtc-tunnel.env}"
: "${CF_ACCOUNT_ID:?CF_ACCOUNT_ID missing - see /etc/vtc-tunnel.env}"

# The address in cloudflared's banner, e.g. https://four-random-words.trycloudflare.com
url_in() { grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' <<<"$1" | grep -v '^https://api\.' | head -1; }

set_worker_url() {
  local url="$1" code i
  # Wait until the address answers. vLLM refuses a request without its key,
  # so 401 means: tunnel up, vLLM behind it. A new address can take a minute
  # to appear in DNS.
  for i in $(seq 1 45); do
    code=$(curl -s -m 10 -o /dev/null -w '%{http_code}' "$url/v1/models")
    [ "$code" = "401" ] && break
    sleep 4
  done
  echo "vtc-tunnel: $url answers $code"
  if curl -s -m 30 -X PUT \
      "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/workers/scripts/$WORKER/secrets" \
      -H "Authorization: Bearer $CF_API_TOKEN" -H "Content-Type: application/json" \
      --data "{\"name\":\"VLLM_URL\",\"text\":\"$url\",\"type\":\"secret_text\"}" \
      | grep -q '"success": *true'; then
    echo "vtc-tunnel: Worker $WORKER now uses $url"
  else
    echo "vtc-tunnel: FAILED to update VLLM_URL on $WORKER - check CF_API_TOKEN and CF_ACCOUNT_ID"
  fi
}

seen=""
cloudflared tunnel --no-autoupdate --url "$VLLM_LOCAL" 2>&1 | while IFS= read -r line; do
  echo "$line"
  url=$(url_in "$line")
  if [ -n "$url" ] && [ "$url" != "$seen" ]; then
    seen="$url"
    set_worker_url "$url" &
  fi
done
echo "vtc-tunnel: cloudflared stopped - systemd will start a new tunnel"
exit 1
