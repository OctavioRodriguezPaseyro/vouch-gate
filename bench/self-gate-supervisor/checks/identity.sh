#!/bin/sh
# Identity control: the check must run as nobody, not as root.
uid=$(id -u)
if [ "$uid" = "65534" ]; then
  echo "running as nobody"
  exit 0
fi
echo "unexpected uid: $uid"
exit 44
