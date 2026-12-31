#!/bin/sh
# Собирает и прогоняет симуляцию логики полива. Нужен esphome (pip install esphome).
cd "$(dirname "$0")" || exit 1
"${ESPHOME:-esphome}" compile test_host.yaml > /tmp/ferma-build.log 2>&1 || { tail -40 /tmp/ferma-build.log; exit 1; }
P=.esphome/build/ferma-test/.pioenvs/ferma-test/program
for n in 1 2 3 4 5; do PART=$n "$P" > /tmp/ferma-$n.log 2>&1 & eval "p$n=$!"; done
rc=0
wait "$p1" || rc=1
wait "$p2" || rc=1
wait "$p3" || rc=1
wait "$p4" || rc=1
wait "$p5" || rc=1
grep -hE '^(OK  |FAIL|ПРО|ВСЕ)' /tmp/ferma-1.log /tmp/ferma-2.log /tmp/ferma-3.log /tmp/ferma-4.log /tmp/ferma-5.log
exit $rc
