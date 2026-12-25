// src/ içindekileri tek dosyalık oyuna birleştirir. Çalıştırma: node build.js
const fs = require('fs'), rd = f => fs.readFileSync(__dirname + '/src/' + f, 'utf8');
const js = ['map-data.js', 'engine.js', 'bot.js', 'sinir.js', 'geo.js', 'scene.js', 'iller.js', 'kart.js', 'audio.js', 'manzara.js', 'ui.js'].map(rd).join('\n');
if (js.includes('</script')) throw new Error('script etiketi kaçırılmalı');
// server/adres.txt: yayındaki adres. Dosyadan açılan oyunda "çevrimiçi" düğmesi oraya götürür.
const adres = fs.existsSync(__dirname + '/server/adres.txt') ? rd('../server/adres.txt').trim() : '';
const html = rd('index.html').replace('/*CSS*/', () => rd('style.css')).replace('/*JS*/', () => js.replace('/*SUNUCU*/', () => adres));
fs.writeFileSync(__dirname + '/anaray.html', html);
fs.mkdirSync(__dirname + '/public', { recursive: true }); fs.writeFileSync(__dirname + '/public/index.html', html);
console.log('anaray.html', (fs.statSync(__dirname + '/anaray.html').size / 1024).toFixed(0) + ' KB');
fs.copyFileSync(__dirname + '/server/lisanslar.txt', __dirname + '/public/lisanslar.txt');
