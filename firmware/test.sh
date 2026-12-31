#!/bin/sh
# Собирает и прогоняет симуляцию логики полива. Нужен esphome (pip install esphome).
cd "$(dirname "$0")" || exit 1
"${ESPHOME:-esphome}" compile test_host.yaml > /tmp/ferma-build.log 2>&1 || { tail -40 /tmp/ferma-build.log; exit 1; }
P=.esphome/build/ferma-test/.pioenvs/ferma-test/program
PART=1 "$P" > /tmp/ferma-1.log 2>&1 & a=$!
PART=2 "$P" > /tmp/ferma-2.log 2>&1 & b=$!
wait $a; ra=$?
wait $b; rb=$?
grep -hE '^(OK  |FAIL|ПРО|ВСЕ)' /tmp/ferma-1.log /tmp/ferma-2.log
[ $ra -eq 0 ] && [ $rb -eq 0 ]
