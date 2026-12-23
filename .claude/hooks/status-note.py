#!/usr/bin/env python3
"""Stop hook: if this session committed something and hasn't said what became of
the Status note, send it back once to write the note (see "Status note" in the
agent instructions)."""

import json
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

event = json.load(sys.stdin)
checked = Path(tempfile.gettempdir()) / f"status-note-{event['session_id']}"
if event.get("stop_hook_active"):
    checked.write_text(str(time.time()))
    sys.exit()

entries = [json.loads(line) for line in open(event["transcript_path"]) if line.strip()]
if checked.exists():
    since = float(checked.read_text())
else:
    first = next(e["timestamp"] for e in entries if e.get("timestamp"))
    since = datetime.fromisoformat(first.replace("Z", "+00:00")).timestamp()

reflog = subprocess.run(
    ["git", "log", "-g", "--format=%gd %gs", "--date=unix"],
    cwd=event["cwd"], capture_output=True, text=True).stdout
committed = any(
    subject.startswith("commit") and int(ref.split("@{")[1].rstrip("}")) > since
    for ref, _, subject in (line.partition(" ") for line in reflog.splitlines()))
if not committed:
    sys.exit()

checked.write_text(str(time.time()))
if "Status note:" not in event.get("last_assistant_message", ""):
    print("You committed work here, so write the Status note now, as the agent "
          "instructions say, and end with its `Status note:` line. Repeat anything "
          "from your last message that the owner still needs.", file=sys.stderr)
    sys.exit(2)
