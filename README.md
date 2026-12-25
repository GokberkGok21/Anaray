# Anaray

Türkiye haritasında oynanan, 2–5 kişilik, sıra tabanlı demir yolu strateji oyunu. Tarayıcıda çalışır, kurulum ve üyelik istemez.

**Oyna:** https://anaray.dstation.workers.dev

Vagon kartları topla, şehirler arasında hat kur, biletlerindeki şehirleri birbirine bağla. Aynı ekranda, bilgisayara karşı ya da oda koduyla çevrimiçi oynanır. Demir yolu temalı masa oyunlarından esinlenmiştir.

## Çalıştırma

Node.js gerekir.

```
npm install
npm run dev
```

Oyun `http://localhost:8787` adresinde açılır. Yalnız aynı ekranda oynamak için `node build.js` yeterlidir; çıkan `anaray.html` dosyasını tarayıcıda aç.

| Komut | Ne yapar |
|---|---|
| `npm run build` | `src/` içindekileri tek dosyalık oyuna birleştirir |
| `npm test` | Kural testlerini ve botlarla deneme maçlarını çalıştırır |
| `node test-online.js http://localhost:8787` | Çalışan sunucuda çevrimiçi oyunu dener |
| `npm run deploy` | Cloudflare hesabına yayınlar |

Kendi hesabında yayınlıyorsan `wrangler.jsonc` içindeki adı ve `server/adres.txt` içindeki adresi değiştir.

## Yapı

- `src/engine.js`: oyun kuralları. Ekrandan bağımsızdır, tarayıcıda ve sunucuda aynı dosya çalışır.
- `src/map-data.js`: şehirler, hatlar, biletler ve ekspresler.
- `src/bot.js`: bilgisayar oyuncuları.
- `src/ui.js`, `src/scene.js`, `src/kart.js`, `src/manzara.js`: ekran ve çizimler.
- `src/audio.js`: tarayıcıda üretilen müzik ve sesler.
- `server/worker.js`: çevrimiçi odalar (Cloudflare Workers ve Durable Objects).

## Veriler

Oyunda reklam, çerez ve kullanıcı takibi yoktur. Aynı ekranda oynanan oyun yalnız kullanıcının tarayıcısında tutulur. Çevrimiçi odada takma ad, oda kodu, rastgele bir bağlantı anahtarı ve oyunun durumu saklanır; bunlar son hareketten 24 saat sonra ya da tüm oyuncular odadan ayrıldığında silinir.

## Lisans

Kod [MIT lisansı](LICENSE) ile sunulur. Harita verilerinin kaynakları ve lisansları [server/lisanslar.txt](server/lisanslar.txt) dosyasındadır.
