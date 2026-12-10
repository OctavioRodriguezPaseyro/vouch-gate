#!/bin/sh
# Failure control: the supervisor must record the real non-zero exit code.
echo "failing check output"
echo "failing check error" >&2
exit 7
