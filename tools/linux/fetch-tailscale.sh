#!/usr/bin/env bash
# Puts Tailscale's own Linux build (BSD-3-Clause) in the Linux app (resources/tailscale), so a Deck
# can join the pilot's tailnet from AnthroDeck's Settings with nothing installed and no root: it runs
# as the user, without a network interface of its own (src/main/tailscale.ts). Pinned to a checksum.
#
#   tools/linux/fetch-tailscale.sh [out-dir]     (default: build/tailscale)
set -euo pipefail

VERSION=1.106.5
SHA256=260dac5f494b7cac5f15afcf52231295e225d7d4200d3cee5af8ba53bc6ccf60

root="$(cd "$(dirname "$0")/../.." && pwd)"
out="$(mkdir -p "${1:-$root/build/tailscale}" && cd "${1:-$root/build/tailscale}" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl -fsSL -o "$work/ts.tgz" "https://pkgs.tailscale.com/stable/tailscale_${VERSION}_amd64.tgz"
echo "$SHA256  $work/ts.tgz" | sha256sum -c --quiet
tar -xzf "$work/ts.tgz" -C "$work" --strip-components=1
install -m 755 "$work/tailscale" "$work/tailscaled" "$out/"
curl -fsSL -o "$out/LICENSE" "https://raw.githubusercontent.com/tailscale/tailscale/v${VERSION}/LICENSE"
"$out/tailscale" version

# It starts the way AnthroDeck starts it, as a plain user, and waits to be signed in.
"$out/tailscaled" --tun=userspace-networking --statedir="$work/s" --state="$work/s/tailscaled.state" --socket="$work/ts.sock" --port=0 >/dev/null 2>&1 &
pid=$!
state=
for _ in $(seq 40); do
  state="$("$out/tailscale" --socket="$work/ts.sock" status --json 2>/dev/null | grep -o '"BackendState": *"[A-Za-z]*"' || true)"
  case "$state" in *NeedsLogin*) break ;; esac
  sleep 0.5
done
kill "$pid"
echo "$state"
case "$state" in *NeedsLogin*) ;; *) echo "tailscaled didn't come up" >&2; exit 1 ;; esac
ls -la "$out"
