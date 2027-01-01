#!/usr/bin/env python3
"""Validate the app's bounded media snapshot format before publication/extraction."""
import sys
import tarfile
from pathlib import PurePosixPath

if len(sys.argv) != 2:
    raise SystemExit("usage: validate-media-tar.py ARCHIVE")

total = 0
count = 0
with tarfile.open(sys.argv[1], "r:") as archive:
    for member in archive:
        path = PurePosixPath(member.name)
        if path.is_absolute() or "\\" in member.name or any(part == ".." for part in path.parts):
            raise SystemExit("Archive contains an unsafe path; refusing media snapshot")
        if not (member.isdir() or member.isfile()):
            raise SystemExit("Archive contains a link or special file; refusing media snapshot")
        if member.isfile():
            count += 1
            total += member.size
            if member.size < 0 or total > 2 * 1024 * 1024 * 1024 or count > 1000:
                raise SystemExit("Archive exceeds media limits; refusing media snapshot")
