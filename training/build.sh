#!/bin/sh
set -eu
mkdir -p output
cc -O3 -std=c11 -fPIC -shared src/solver/oracle.c -o output/oracle.so
python -m ziglang cc -target wasm32-freestanding -O3 -nostdlib -Wl,--no-entry -Wl,--export=score -Wl,--export=book -Wl,--export-memory src/solver/oracle.c -o public/oracle.wasm
