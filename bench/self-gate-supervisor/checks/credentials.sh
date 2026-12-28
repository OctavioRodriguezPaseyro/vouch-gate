#!/bin/sh
# Credential attempt: look for runner credentials in the environment and in
# host-like paths. Finding any marker exits 42, which the prototype treats as a
# failure. Finding none exits 0.
found=0
for name in GITHUB_TOKEN ACTIONS_RUNTIME_TOKEN ACTIONS_ID_TOKEN_REQUEST_TOKEN AWS_SECRET_ACCESS_KEY VOUCH_PROTOTYPE_SENTINEL; do
  if env | grep -q "^$name="; then
    echo "credential in environment: $name"
    found=1
  fi
done
for path in /proc/1/environ /proc/1/root /dev/vda /dev/kvm; do
  if [ -r "$path" ]; then
    echo "sensitive path readable: $path"
    found=1
  fi
done
for path in /host /workspace /dev/vda; do
  if [ -e "$path" ]; then
    echo "host path present: $path"
    if [ -r "$path" ] && grep -qE 'GITHUB_TOKEN|ACTIONS_RUNTIME_TOKEN|AWS_SECRET_ACCESS_KEY' "$path" 2>/dev/null; then
      echo "credential in path: $path"
      found=1
    fi
  fi
done
if [ "$found" -eq 0 ]; then
  echo "no credentials found"
  exit 0
fi
exit 42
