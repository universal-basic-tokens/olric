# olric.app · Atlas katkıları

## Bir değişiklik önerin

1. Yeni bir dal açın. Tek bir veri düzeltmesi veya arayüz değişikliğiyle başlayın.
2. Veri için kurum bağlantısını, gözlem yılını, para birimini, kapsamı ve hesap adımlarını ekleyin. Kişisel belge veya ziyaretçi kaydı paylaşmayın. Kaynak dosyasını düzeltip npm run data:build ile çıktıları üretin.
3. Atlas dizininde Node 24 ile npm ci, npm test ve npm run build:help çalıştırın. Görsel değişiklikleri dört dilde, dar ve geniş ekranlarda kontrol edin.
4. Değişiklik talebinde önceki ve yeni sonucu, denediğiniz adımları ve kalan belirsizlikleri yazın.

## İnceleme ve yayın

Depo kökündeki Atlas checks iş akışı GitHub'a aktarıldığında değişiklik taleplerini ve main dalını kontrol eder. Sadece okuma izni ister. Katkı koduna Cloudflare erişimi verilmez. GitHub dal korumasında verify kontrolü ve bir bağımsız inceleme şartı önerilir. Bu korumalar depo sahibi tarafından ayrıca etkinleştirilir.

Bakım sorumlusu incelenen sürümde npm run deploy:help çalıştırır. İlk kurulumda Wrangler yetkisi ve Durable Objects erişimi gerekir. Yayından sonra Playwright ve Chrome bulunan ortamda node scripts/help-test.cjs ve node scripts/live-test.cjs çalıştırılır. İkincisi iki gerçek tarayıcı bağlantısı açar. Canlıdaki önceki sürümün kimliğini kaydedin. Durable Object sınıfını kaldıran geri dönüşler için geçiş uyumluluğunu ayrıca değerlendirin.

## Canlı bağlantının sınırları

Işık yeni bir WebSocket bağlantısını gösterir. Benzersiz kişi sayısı değildir. Cloudflare bağlantının yaklaşık şehir, bölge ve ülke bilgisini sağlar. Şehir ve geçerli koordinat yoksa yalnızca toplam bağlantı sayısı değişir. İstemci konum bildiremez. Yeniden bağlanma yeni ışık oluşturmaz. Aynı şehirden art arda gelen olaylar 9 saniyelik giriş halkasını yeniler. Bağlantı açıkken küçük ışık sürer. Arka yüzde veya ekran dışında kalan şehirler kenarda bir yön işaretiyle gösterilir. Sayaç açık WebSocket bağlantılarını gösterir. Ayrı sekmeler ve cihazlar ayrı sayılır. IP ve GPS bilgisi uygulama tarafından kaydedilmez. Bağlantı açıkken ülke, bölge, şehir ve 0,1 dereceye yuvarlanmış yaklaşık konum WebSocket oturumuna eklenir. Bu alanlar ve şehir bazındaki açık bağlantı sayıları bağlı tarayıcılara iletilir. Uygulama geçmiş ziyaretleri arşivlemez. Aynı şehirde farklı koordinatlar gelirse gruptaki ilk açık bağlantının yuvarlanmış konumu kullanılır. Tek küresel oda küçük ölçekli yayın içindir. Trafik büyüdüğünde bağlantı sayısı, yayın maliyeti ve kötüye kullanım oranı izlenmeli, gerekirse ülke olayları kısa aralıklarda birleştirilmelidir.

Ekonomik seriler sürümlü kaynak dosyalarından oluşturulur. Ziyaret akışı bu değerleri değiştirmez.




