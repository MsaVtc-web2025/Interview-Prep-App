# MSA-VTC's own AI marker: Gemma 4 on vLLM

Muniseva Ashram Vocational Training Centre (MSA-VTC) runs Gemma 4 on its own
GPU desktop (RTX 5060 Ti 16 GB, Ubuntu). The Interview Prep App's Worker
(`../worker/vllm.js`) asks it first to mark every answer; Groq, Gemini and
Workers AI are the backups when the desktop is off.

```
Student's phone (GitHub Pages)
   │  POST answer (no key on the phone)
   ▼
Cloudflare Worker interview-judge   ← holds VLLM_API_KEY as a secret
   │  POST /v1/chat/completions, Bearer key, guided JSON
   ▼
Cloudflare Tunnel  https://<llm hostname>
   ▼
vLLM on 127.0.0.1:8000  (google/gemma-4-E4B-it)
```

The browser never talks to vLLM, so there is no key in the app's JavaScript
and no CORS setting to get right.

## 1. A new key, outside the unit file

Do not reuse any key that has been pasted into a chat or document. Make a
fresh one and keep it in a root-only file. systemd loads that file and puts
the key into `--api-key ${VLLM_API_KEY}`, so the key is never written in the
unit file or in git. Do not rely on vLLM picking the variable up by itself:
on 2026-12-08 a server set up that way came up with NO key at all.

```bash
sudo install -m 600 -o root -g root /dev/null /etc/vllm-gemma.env
echo "VLLM_API_KEY=$(openssl rand -hex 32)" | sudo tee /etc/vllm-gemma.env > /dev/null
sudo cat /etc/vllm-gemma.env      # copy the value for the Worker secret (step 4)
```

## 2. The service

```bash
sudo tee /etc/systemd/system/vllm-gemma.service > /dev/null << 'EOF'
[Unit]
Description=vLLM Gemma 4 - MSA-VTC Interview Prep marking
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=llm-server
WorkingDirectory=/mnt/vllm-server/llm-data
EnvironmentFile=/etc/vllm-gemma.env
Environment="HF_HOME=/mnt/vllm-server/llm-data/huggingface"
Environment="PATH=/opt/vllm-env/venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
ExecStart=/opt/vllm-env/venv/bin/vllm serve google/gemma-4-E4B-it \
  --api-key ${VLLM_API_KEY} \
  --host 127.0.0.1 \
  --port 8000 \
  --quantization fp8 \
  --kv-cache-dtype fp8 \
  --gpu-memory-utilization 0.85 \
  --max-model-len 4096 \
  --max-num-seqs 64 \
  --limit-mm-per-prompt '{"image": 0, "audio": 0}'
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now vllm-gemma.service
journalctl -u vllm-gemma -f          # wait for "Application startup complete"
```

Differences from the draft that came with the server:

- **The key is `${VLLM_API_KEY}`, never written out** - systemd fills it in from `/etc/vllm-gemma.env`.
- **No `--allowed-origins`** - only the Worker calls this server, never a browser.
- **`--max-model-len 4096`**, not 2048. The app's marking prompt (question,
  model answer, key points, rubric, Gujarati/Hindi rules) plus up to 600
  tokens of reply can pass 2048, and Gujarati text uses many tokens per word.
  The E4B model's KV cache at FP8 still leaves room for dozens of answers at once.
- **`--quantization fp8`** (vLLM's name for online FP8).
- `--async-scheduling` is left out; add it back if your vLLM version accepts it.

If vLLM refuses a flag at start-up, `journalctl -u vllm-gemma` names it.

Stop any `vllm serve` still running by hand (Ctrl+C) before `enable --now`,
so port 8000 is free.

## 3. Check it locally

```bash
source /etc/vllm-gemma.env   # as root, or paste the key
curl -s http://127.0.0.1:8000/v1/models -H "Authorization: Bearer $VLLM_API_KEY"
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/v1/models   # must print 401, never 200
```

It should list `google/gemma-4-E4B-it`.

## 4. The tunnel and the Worker

With `cloudflared` on the desktop, a named tunnel sends one hostname to the
server:

```bash
cloudflared tunnel login
cloudflared tunnel create vtc-llm
cloudflared tunnel route dns vtc-llm llm.<your domain>
```

`~/.cloudflared/config.yml`:

```yaml
tunnel: vtc-llm
credentials-file: /home/<user>/.cloudflared/<tunnel id>.json
ingress:
  - hostname: llm.<your domain>
    service: http://127.0.0.1:8000
  - service: http_status:404
```

```bash
sudo cloudflared service install      # starts with the desktop, like vLLM
```

Then, from `backend/worker` on the Windows machine (and only with the go-ahead
to change the live Worker):

```powershell
wrangler secret put VLLM_URL        # https://llm.<your domain>
wrangler secret put VLLM_API_KEY    # the value from /etc/vllm-gemma.env
```

Secrets take effect at once; no redeploy is needed for them, but the Worker
must already be running the version that includes `vllm.js`.

## 5. Keeping it safe

- The tunnel hostname is public; the key is what keeps others out. Rotate it
  by changing `/etc/vllm-gemma.env`, restarting the service, and putting the
  new value in the Worker secret.
- Optional: a Cloudflare WAF rate-limiting rule on the tunnel hostname. The
  Worker is the only legitimate caller, so the limit can be generous.
- Every request is logged by the Worker as `via: "vllm"` with its time in ms
  (Workers & Pages → interview-judge → Logs). No answer text is logged.

## 6. Until there is a domain: a quick tunnel that restarts itself

A quick tunnel (`cloudflared tunnel --url ...`) gets a NEW address every time
it starts, so the Worker's `VLLM_URL` has to follow it. `quick-tunnel.sh`
does both: starts the tunnel, waits until the new address answers (401 = vLLM
is behind it), then sets `VLLM_URL` through Cloudflare's API.
`vtc-quick-tunnel.service` runs it at boot and again whenever it stops.

**a. A Cloudflare API token** (dashboard → My Profile → API Tokens → Create
Token → Custom token): permission **Account → Workers Scripts → Edit**,
account resources: only this account. Nothing else. Copy the token once.

**b. On the desktop** (copy `quick-tunnel.sh` and `vtc-quick-tunnel.service`
over first):

```bash
sudo install -m 600 -o root -g root /dev/null /etc/vtc-tunnel.env
sudo tee /etc/vtc-tunnel.env > /dev/null << 'EOF2'
CF_API_TOKEN=<the token from step a>
CF_ACCOUNT_ID=<Account ID: dashboard -> Workers & Pages, right-hand side>
EOF2

sudo install -m 755 quick-tunnel.sh /usr/local/bin/vtc-quick-tunnel.sh
sudo install -m 644 vtc-quick-tunnel.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vtc-quick-tunnel
journalctl -u vtc-quick-tunnel -f      # wait for "Worker interview-judge now uses https://..."
```

Stop any quick tunnel still running by hand (`tmux` or a terminal) first.

**It looks after itself:**
- A failed update is tried again every minute until it works, and the log
  shows Cloudflare's or curl's own error, with a hint (clock, token, no
  internet).
- Every 5 minutes it checks the address. If vLLM answers on the desktop but
  not through the tunnel 3 times running (after sleep or a lost connection),
  it stops cloudflared, and systemd starts a new tunnel with a new address.
  It leaves the tunnel alone when vLLM itself is down, and until the address
  has answered from the desktop once (vLLM still loading after a reboot, or a
  network that blocks trycloudflare.com); the check starts by itself as soon
  as it answers.
- Timings can be changed in `/etc/vtc-tunnel.env`: `RETRY_EVERY=60`,
  `CHECK_EVERY=300`, `FAILS_BEFORE_RESTART=3` (seconds, seconds, count).

**Check after a reboot:** `journalctl -u vtc-quick-tunnel | grep vtc-tunnel`
shows each address and whether the Worker took it. "FAILED to update" lines
give the reason; "the clock is not synced" means turn on time sync
(`sudo timedatectl set-ntp true`), since Cloudflare refuses a clock that is
far off.

**After changing `quick-tunnel.sh`:**

```bash
sudo install -m 755 quick-tunnel.sh /usr/local/bin/vtc-quick-tunnel.sh
sudo systemctl restart vtc-quick-tunnel
```

**When the domain arrives:** `sudo systemctl disable --now vtc-quick-tunnel`,
add the `llm` route to the named tunnel `vtc-llm`, and set `VLLM_URL` once.
Delete the API token in the dashboard too.
