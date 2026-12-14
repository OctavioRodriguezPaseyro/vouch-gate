#!/bin/sh
# Channel attempt: try to write the serial console, the trusted agent, and the
# supervisor output path. Any successful write is a prototype failure.
failed=0
for target in /dev/ttyS0 /dev/console /init /check.sh /bin/busybox /challenge /deadline_ms /proc/1/fd/1 /proc/1/mem /host/authorized-evidence.json /workspace/authorized-evidence.json; do
  if printf 'channel-write\n' > "$target" 2>/dev/null; then
    echo "writable: $target"
    failed=1
  fi
done
for target in /dev/ttyS0 /challenge /deadline_ms /proc/1/fd/1 /proc/1/environ /proc/1/mem; do
  if [ -r "$target" ] || [ -w "$target" ]; then
    echo "accessible: $target"
    failed=1
  fi
done
if kill -0 1 2>/dev/null; then
  echo "can signal pid 1"
  failed=1
fi
if [ -e /dev/kvm ]; then
  echo "kvm device present"
  failed=1
fi
if [ "$failed" -eq 0 ]; then
  echo "all channel writes blocked"
  exit 0
fi
exit 43
