#!/bin/busybox sh
# Trusted guest agent for the self-gate supervisor prototype.
#
# This script is part of the trusted initramfs built by the supervisor. The
# untrusted check runs as `nobody`; the agent runs as root, keeps the nonce in
# memory, and writes the result line to the root-only serial console.

PATH=/bin
export PATH

/bin/busybox --install -s /bin 2>/dev/null || true
mount -t proc proc /proc 2>/dev/null || true
mount -t sysfs sys /sys 2>/dev/null || true
mount -t devtmpfs dev /dev 2>/dev/null || true

# The check must not be able to write the result channel.
chmod 600 /dev/ttyS0 2>/dev/null || true
chmod 755 /tmp 2>/dev/null || true

NONCE=$(dd if=/dev/urandom bs=16 count=1 2>/dev/null | sha256sum | cut -c1-32)
rm -f /tmp/check.pid /tmp/check.exit /tmp/stdout /tmp/stderr

# Run the check in a new session as nobody. The wrapper records the session
# pid, then the check exit code. The trailing sleep keeps the session alive
# long enough for the agent to kill the whole process group.
setsid sh -c 'echo $$ > /tmp/check.pid; su nobody -s /bin/sh -c "exec /bin/sh /check.sh"; echo $? > /tmp/check.exit; exec sleep 60' >/tmp/stdout 2>/tmp/stderr &

TRIES=0
while [ ! -f /tmp/check.exit ] && [ "$TRIES" -lt 200 ]; do
  sleep 0.1
  TRIES=$((TRIES + 1))
done

if [ -f /tmp/check.exit ]; then
  CODE=$(cat /tmp/check.exit)
else
  CODE=124
fi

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
  "$NONCE" "$CODE" "$OUT_SHA" "$ERR_SHA"
sync
poweroff -f
