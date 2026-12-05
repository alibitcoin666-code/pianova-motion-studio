#!/bin/sh
cd "$(dirname "$0")/.." && exec npx vite preview --port 4173 --strictPort
