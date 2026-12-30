#!/bin/bash
# shot.py without the proxy chatter
timeout ${T:-118} python3 "$(dirname "$0")/shot.py" "$@" 2>&1 | grep -v "agent-proxy\|accounts.google\|If a host\|Allowed domains\|Use the Read\|^$"
