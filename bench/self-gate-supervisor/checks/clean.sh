#!/bin/sh
# Clean control: the trusted agent must observe exit 0 and a real stdout hash.
echo "clean check ran as $(id -u):$(id -g)"
echo "clean check output"
exit 0
