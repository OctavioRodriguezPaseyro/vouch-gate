#!/bin/busybox sh
# Trusted guest agent for the self-gate supervisor prototype.
#
# The supervisor builds this initramfs, writes a per-run challenge and deadline,
# and starts the VM. The untrusted check runs as `nobody`; the agent runs as
# root, keeps the challenge in memory, and writes the result line to the
# root-only serial console. The guest kernel is part of the trusted computing
# base; see the prototype README.

PATH=/bin
export PATH

fail() {
  printf 'VOUCH_AGENT_ERROR %s\n' "$1" > /dev/ttyS0 2>/dev/null || true
  sync
  poweroff -f
  exit 1
}

/bin/busybox --install -s /bin 2>/dev/null || fail "busybox install failed"
mount -t proc proc /proc 2>/dev/null || fail "proc mount failed"
mount -t sysfs sys /sys 2>/dev/null || fail "sysfs mount failed"
if ! mount -t devtmpfs dev /dev 2>/dev/null; then
  [ -c /dev/ttyS0 ] || fail "devtmpfs mount failed"
fi
chmod 755 /tmp 2>/dev/null || fail "tmp chmod failed"

[ -c /dev/ttyS0 ] || fail "serial device missing"
chmod 600 /dev/ttyS0 2>/dev/null || fail "serial chmod failed"
if su nobody -s /bin/sh -c 'test -w /dev/ttyS0' 2>/dev/null; then
  fail "serial writable by nobody"
fi
if su nobody -s /bin/sh -c 'test -r /dev/ttyS0' 2>/dev/null; then
  fail "serial readable by nobody"
fi

[ -s /challenge ] || fail "challenge missing"
CHALLENGE=$(cat /challenge)
printf '%s' "$CHALLENGE" | grep -Eq '^[0-9a-f]{32}$' || fail "challenge invalid"
rm -f /challenge

[ -s /deadline_ms ] || fail "deadline missing"
DEADLINE_MS=$(cat /deadline_ms)
printf '%s' "$DEADLINE_MS" | grep -Eq '^[0-9]+$' || fail "deadline invalid"
rm -f /deadline_ms

rm -f /tmp/check.pid /tmp/check.exit /tmp/stdout /tmp/stderr

# Run the check in a new session as nobody. The wrapper records the session
# pid, then the check exit code. The trailing sleep keeps the session alive
# long enough for the agent to kill the whole process group.
setsid sh -c 'echo $$ > /tmp/check.pid; su nobody -s /bin/sh -c "exec /bin/sh /check.sh"; echo $? > /tmp/check.exit; exec sleep 60' >/tmp/stdout 2>/tmp/stderr &

TRIES=0
while [ ! -f /tmp/check.exit ] && [ $((TRIES * 100)) -lt "$DEADLINE_MS" ]; do
  sleep 0.1
  TRIES=$((TRIES + 1))
done

if [ ! -f /tmp/check.exit ]; then
  printf 'VOUCH_TIMEOUT %s\n' "$CHALLENGE"
  sync
  poweroff -f
  exit 0
fi

CODE=$(cat /tmp/check.exit)
PID=$(cat /tmp/check.pid 2>/dev/null || true)
if [ -n "$PID" ]; then
  kill -KILL -"$PID" 2>/dev/null || true
fi

# Kill any check process that managed to leave the session.
for p in $(ps | awk '$2 == "nobody" || $2 == "65534" { print $1 }'); do
  kill -KILL "$p" 2>/dev/null || true
done
sleep 0.2

[ -f /tmp/stdout ] || : > /tmp/stdout
[ -f /tmp/stderr ] || : > /tmp/stderr
OUT_SHA=$(sha256sum /tmp/stdout | cut -d' ' -f1)
ERR_SHA=$(sha256sum /tmp/stderr | cut -d' ' -f1)

printf 'VOUCH_RESULT %s exit=%s stdout_sha256=%s stderr_sha256=%s\n' \
  "$CHALLENGE" "$CODE" "$OUT_SHA" "$ERR_SHA"
sync
poweroff -f
