cd /home/claude/bl; python3 -c "import cars;print('\n'.join(cars.ALL))" 2>/dev/null | grep car_ | xargs -P2 -I{} sh -c 'python3 cars.py {} out/{}.json >> all.log 2>&1 && python3 ao.py {} >> all.log 2>&1 || echo FAIL {} >> all.log'
echo DONE >> all.log
