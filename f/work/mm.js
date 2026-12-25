const m=JSON.parse(require('fs').readFileSync('map.json'));console.log(process.argv.slice(2).map(k=>k+'→'+(m[k]||'??')).join(' '))
