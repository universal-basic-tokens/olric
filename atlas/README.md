# Yapay Zekâya Erişim Dünya Atlası • 29 Aralık 2026

Çevrimdışı derleme sonrasında ana klasördeki Dunya-Atlasi.html dosyasını çift tıklayın. Ağ bağlantısı gerekmez. Dış kaynak bağlantıları internet gerektirir. Ücret yılı seçicisinde 2022'yi seçip Türkiye ve Almanya'yı yan yana inceleyebilirsiniz. İki araştırmanın kapsamı ayrıca değerlendirilmelidir.

## Geliştirme
Node.js 24 ile denenmiştir. npm ci ardından npm test, npm run offline kullanın. npm run dev geliştirme sunucusunu açar. Veri üretimi için önce [yerel kaynak dosyalarını](data/README.md) hazırlayın. npm run data:fetch bu kaynakların yalnızca bir bölümünü yeniler. Yıl aralığı 2015–2025 olarak sabitlenmiştir. 2027 yayını öncesi dönem sınırlarını ve para değişikliklerini inceleyin. scripts/smoke.cjs yerel Playwright ve Chrome ile çevrimdışı akışı sınar.

## Ülke kaydı ve kaynaklar
- [BM M49](https://unstats.un.org/unsd/methodology/m49/overview/) tablosunda bulunan 248 farklı üç harfli kodun tümü data/registry.json içinde un_m49 ile kayıtlı. TWN, KOS, CYN, KAS ve SOL ek coğrafi anahtarlardır. Bunlar devlet sayısı değildir. Adlar ve merkezler için world-countries, Intl.DisplayNames ve Natural Earth kullanıldı.
- [Natural Earth 50m](https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries/) seçili sürümün sabit geometrisidir. 240 şekil kaydı ve 13 ayrı poligonu olmayan bölge var. Bu bölgeler aramadan seçildiğinde merkez işareti kullanılır. Sınırlar siyasi tanıma anlamına gelmez. Geometri ve ülke sözlüğü veri güncellemesiyle değişmez.
- [ILOSTAT tanımları](https://ilostat.ilo.org/databases/cond/description/) ve [katalog](https://ilostat.ilo.org/data/bulk/). EAR_EHRA_SEX_CUR_NB_A, SEX_T, CUR_TYPE_LCU. Ülke, yıl ve kaynak koduyla CUR_TYPE_USD eşleştirilir. Obs_status B seri kırılmasıdır. Yerel ücret / yıllık kur ile yayımlanmış USD ücret farkı %5'i aşarsa incelemeye ayrılır. USD satırı yoksa bu ek kontrol yapılamaz. Kaynak adları sources.csv sözlüğünden gelir. ES, LFS ve HIES aday anket adları ayrıca tutulur. Bu anketlerde uygun saatlik ücret bulunduğu varsayılmaz.
- [Dünya Bankası PA.NUS.FCRF](https://data.worldbank.org/indicator/PA.NUS.FCRF) aynı ücret yılının yerel para/USD resmî dönem ortalamasıdır. En yeni gözlem ülkeye göre değişir. Kur eksikken daha eski bir döneme sessizce geçilmez. 
- [ECB](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) 28 Aralık 2026 kesitiyle ayrı senaryo. Para/EUR bölü USD/EUR hesaplanır. 2023 öncesi ücretler dışarıda bırakılır. Kesit canlı değildir.
- public/data/sources.json tam indirme adreslerini, data/raw kaynak dosyalarını, data/coverage.csv altı saatlik görünüm için 1.518 kayıt ve kaynak notlarını saklar. ecb_rate_lcu_per_usd ve ecb_date eski şema alanlarıdır. mode=ecb dışında Dünya Bankası değerini ve yılı gösterirler. missing_ecb yıllık görünümde eksik yıllık kur anlamına gelir.

## Araştırma sonuçları • 29 Aralık 2026

253 alan içerisinde 134 saatlik hesap bulunuyor. Bunların 68’i 2023–2025, 66’sı daha eski. 111 alanda seçilen serilerde ücret yok, üçünde kur eksik, beşinde doğrulama gerekiyor. Yıllık ekran son kullanılabilir ücret gözlemini gösterir. 2022’de 57, 2023’te 50, 2024’te 50, 2025’te 46, ECB senaryosunda 25 hesap var.

Ayrı aylık görünümde ILOSTAT EAR_EMTA_SEX_CUR_NB_A, SEX_T ve CUR_TYPE_USD ile 158 gözlem eşleşti. Hesap 100 × bütçe / aylık ortalama USD kazancıdır. 33 alan yalnızca bu görünümde hesaplanabilir. Toplam 167 farklı alanda en az bir ölçü, 86 alanda iki ölçü için de boşluk var. Kazanç yılları değişebilir. Aylık veri saatlik ücrete çevrilmedi.

## Kaynak denetimi

data/ulke-arastirmasi.csv tek satırda bir alanı, kullanılan ücret ve kur kaynağını, varsa ek yayını ve açık işi gösterir. data/publication-leads.json dosyasındaki arama bağlantıları inceleme adayıdır. Otomatik eşleşme birincil kanıt olarak kullanılamaz. data/office-checks.json 238 alan için kurum adresi denemelerini içerir. HTTP 0 erişimin doğrulanamadığını, 200 yalnızca yanıt alındığını belirtir. Eski veya alakasız sayfalar olabileceğinden bu adresler otomatik veri beslemesi değildir. BM dizini https://unstats.un.org/home/nso_sites/ üzerinden alınmıştır. Ulusal anketlerin tamamı bağımsız incelemeden geçmedi.

scripts/national.mjs doğrudan eklenen kayıtların bağlantılarını ve kapsamını saklar. Yeni Almanya verisi nisan ayını, Avustralya yönetici olmayanları, Polonya 10 ve üzeri çalışanlı işletmeleri kapsar. Japonya için aynı MHLW araştırmasındaki aylık nakit kazanç 355.941 JPY ve toplam fiilî çalışma 135,1 saat kullanıldı. Oran hesaplanmış bir ölçüdür. Eurostat SES 2022, en az 10 çalışanlı işletmelerde B–S sektörlerini kamu yönetimi hariç kapsar. Farklı ülke kapsamlarında sıralama ve oran kullanılmamalı. Filistin, Tanzanya, Tokelau, Wallis ve Futuna ile Anguilla için kur kaynakları ayrıca kaydedildi. Döviz rejimi veya birim uyuşmazlığı çözülemeyen kayıtlar boş tutuldu.

Veri güncellemesinde önce npm run data:fetch, ardından npm run data:build kullanın. UN kurum denetimleri ve elle girilmiş ulusal rakamlar ayrıca yenilenmelidir. Kaynak lisansları ile yeniden dağıtım koşulları kamu yayını öncesinde ayrı ayrı kontrol edilmelidir.

## Görüntüleme

Sürükleme sırasında küre birim vektörler üzerinden döndürülür. Gösterilen çizim yolları işaretçi seçimi için yeniden kullanılır. 1360 × 850 Chrome testinde 5 ısınma ve 80 hareket karesiyle yaklaşık 7,8 FPS’den 45 FPS’ye geçildi. Ölçüm fiziksel mobil cihaz sonucu değildir.

## Ek göstergeler ve katkı

[Manifesto](MANIFESTO.md) · [86 kayıt için kaynaklar](KAYNAKLAR.md) · [Makinece okunabilir denetim](data/context-audit.json)

253 alanın 167’sinde saatlik veya aylık kazanç, bunların dışında 70’inde kişi başına GSYH ve dördünde başka bir yerel ölçü bulundu. Böylece en az bir yerel ekonomik göstergesi olan alan sayısı 241 oldu. 12 alanda yalnızca grup karşılaştırması sunulur. Mor renk ek ölçüye yönlendirir. Gri alanlar seçilen yerel serinin kapsamı dışındadır. Ücret, üretim ve kişisel gelir aynı sıralamada birleştirilmez.

Kişi başı GSYH görünümünde 235 yer için aylık USD bütçesi × 12 ÷ cari USD cinsinden kişi başı yıllık GSYH × 100 hesaplanır. Bu oran gelir dağılımını, vergileri veya gerçek abonelik fiyatını ölçmez. Farklı yıllar ve mali dönemler vardır. 2023 öncesi kayıtlar tarihsel olarak işaretlenir. St Helena verisi yalnızca ada kapsamındadır. Guernsey değeri yuvarlanmıştır. Cebelitarık ve Niue için kaynakta görülen mali yıl ve döviz kuru yılı farklı olabilir. Niue geçici veridir. IMF WEO tahmin içerebilir.

Karşılaştırma grubunda her alanın 2023–2025 arasındaki en son gözlemi bir kez yer alır. Nüfus ağırlığı yoktur. Kıta örneklemi sekizden küçükse veya ayrı yerleşik pazarın tanımlanamadığı sekiz alan için dünya kullanılır. Bütçe payları küçükten büyüğe sıralanır. Yüzdelikler (n−1) × p konumunda doğrusal ara değerle hesaplanır. P25–P75 grubun orta yarısını gösterir. Bu aralık bir güven aralığı değildir. Karşılaştırma grubunun medyanı yerel veri alanına yazılmaz.

Ekonomik seri dosyaları sürümlenmiş anlık görüntülerdir. npm run data:fetch bunları yenilemez. [Dünya Bankası](https://api.worldbank.org/v2/country/all/indicator/NY.GDP.PCAP.CD?date=2015:2025&format=json&per_page=5000) gdppc.json, [Eurostat](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10r_2gdp?lang=en&unit=EUR_HAB&sinceTimePeriod=2020) euro.json ve [BM](https://unstats.un.org/unsd/amaapi/api/file/9) için scripts/un.ps1 yerel dosya yolu ile kullanılır. [IMF](https://www.imf.org/external/datamapper/api/v1/NGDPDPC/TWN) values.NGDPDPC içindeki 2025 değerleri ülke koduna göre imfpc.json dosyasına alınır. Kaynak seçimi ve yerel istisnalar scripts/context.mjs dosyasındadır. Kur serisi PA.NUS.FCRF, yerel para birimi / USD cinsindendir. 2014 EUR istisnası aynı serinin FRA kaydıdır.

Düzeltme önerirken ülke kodu, kurum bağlantısı, tablo veya sayfa, gözlem yılı, para birimi, nüfus kapsamı ve hesap adımlarını paylaşın. Kişisel bordro göndermeyin. Çevirileri src/i18n/translations.ts içinde TR, EN, DE, ES sırasıyla düzenleyin. Değişikliklerin ardından npm run data:build ve npm test çalıştırın. Kodun paket lisansı MIT olarak tanımlı. Veri, yazı tipi ve harita varlıklarının yeniden dağıtım koşulları kendi kaynaklarına aittir.

## olric.app

Canlı adres https://olric.app/ üzerinden sunulur. Eski /help sayfası kök adrese yönlenir. Worker adı ve VisitRoom sınıfı mevcut şehir arşivini korumak için değişmedi. Kod incelemesi ve başarılı testlerden sonra yetkili bakım sorumlusu atlas dizininde npm run deploy:help çalıştırır. Bu komut ana alan adına yayın yapar.

## Pulse ve ücretsiz kullanım

Yayın paketi `dist-root/publish` altında hazırlanır. HTML, harita verileri ve bayraklar Cloudflare Static Assets üzerinden gelir. Yanıttaki `X-Olric-Delivery: static` başlığıyla kontrol edilebilir. Yalnızca `/live` için Worker önce çalışır. Dosya bulunamayan istekler de Worker'a ulaşabilir.

Tek bir SQLite tabanlı Durable Object günlük kabul sayısını ve şehir arşivini tutar. UTC günü başına 10.000 bağlantı kabul edilir. Aynı cihazın yeniden bağlanması da sayılır. Sonraki denemede oda açık bağlantıları 4008 koduyla kapatır. Tarayıcı canlı sayacı ve çevrim içi işaretleri kaldırır, yerel depolama açıksa ertesi UTC gününe kadar yeniden yüklemede bile bağlantı kurmaz. Bağlantı kurulamazsa iki otomatik denemeden sonra 30 dakika bekleme uygulanır. Statik harita bağımsız çalışır.

### Şehir ışıkları

Cloudflare'ın IP üzerinden yaklaşık olarak belirleyebildiği her şehir için ülke, bölge ve şehir adından bir anahtar oluşturulur. Her anahtar tek bir kalıcı kayda karşılık gelir. Yaklaşık koordinatlar (0,1 derece) ve dakika hassasiyetinde son bağlantı zamanı tarayıcılara gönderilir ve yerel olarak önbelleğe alınır. IP, kişi veya cihaz kimliği arşive yazılmaz. Kayıtların sayısı tekil kullanıcı sayısı değildir.

Beyaz noktalar bağlı şehirleri, mint noktalar son 24 saatte bağlantı kurulan diğer şehirleri, mavi noktalar daha eski şehirleri gösterir. Sınıflandırma son bağlantı zamanından hesaplanır. Zamanlanmış toplu yazma yapılmaz. Şehir tekrar ziyaret edilirse aynı kayıt güncellenir. Canlı akış kapalıyken daha önce önbelleğe alınmış noktalar gösterilebilir. Arşiv sunucudan ancak başarılı bağlantıda alınabilir.

Arşiv 100 şehirlik bloklarda saklanır. Oda uyandığında okuma bütçesi de denetlenir. Tahmini günlük okuma sayısı 3,5 milyonu aşacaksa yeni bağlantılar durur. 

Bu sınır hesap genelindeki faturayı sınırlamaz. Reddedilen bağlantılar da istek sayılabilir. Ücretsiz kullanım için Workers Free planını koruyun. `npm test` sayaç devrini, `npm run build:help` ardından `node scripts/city-ui-test.cjs` kesinti davranışını sınar.

## İdari sınırlar ve yer adları

Dünya ölçeğinde [Natural Earth Admin 1](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/) iç sınırları, daha yakında [Natural Earth Populated Places](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-populated-places/) adları kullanılır. Genel ve ayrıntılı çizgiler ile yer adları node scripts/regions.mjs ile üretilir. Kaynak dosyaları yerelse sırayla sınır ve yerleşim GeoJSON yolları verilebilir. Geometriler sadeleştirildiği için kesin idari veya hukuki sınır tespitinde kullanılamaz.

Yakın küre görünümünde [OpenFreeMap](https://openfreemap.org/) üzerinden [OpenMapTiles](https://openmaptiles.org/docs/schema/) şemasındaki [OpenStreetMap](https://www.openstreetmap.org/copyright) verileri istenir. Görünen bölge için gerekli parçalar tarayıcıdan doğrudan sağlayıcıya gider. Ziyaretçi akışındaki şehirler bu isteklerin girdisi değildir. Yerel sınır ve isimler veri kapsamına, bölgeye ve yakınlaştırmaya bağlıdır. Ülkelere göre idari seviyelerin anlamı farklıdır. Çevrimdışı HTML dosyası Natural Earth katmanlarını içerir. Yerel çevrimiçi parçalar ve canlı ziyaretler için internet gerekir.

Tıklama testi yalnızca ülke şekillerinde yapılır. İl ve belediye çizgileri ile yer adları çizim katmanıdır. Etkin şehir ışıkları Cloudflare verisi kullanılarak ayrı bir katmanda çizilir ve sınır dosyalarındaki isimlerle eşleşmesi gerekmez. Chrome ve Playwright ile node scripts/boundary-test.cjs yakınlaştırma ve ülke seçimini, node scripts/pinch-test.cjs mobil etkileşimi sınar.








## Güneş Sistemi ve Samanyolu

Eksi düğmesi, fare tekerleği veya iki parmakla uzaklaşma, Dünya haritasından temsili yörüngelere ve Samanyolu görünümüne geçer. Yörünge süreleri, boyutlar ve uzaklıklar görsel anlatım için sıkıştırılmıştır. Konumlar astronomik gözlem verisi değildir. Gezegen seçimi ülke ve ücret hesabını değiştirmez.

Doku üretimi yalnızca görsel tasarım değiştiğinde gerekir. Chrome ve Playwright bulunan ortamda atlas dizininden `node scripts/bake-space.cjs` çalıştırın. Dünya görünümünde mevcut Natural Earth geometrisi kullanılır. Diğer gezegenler ve yıldızlar kodla üretilir. Kaynak görseller src/space altındadır. Statik yayın bu dosyaları ayrı önbelleğe alır.

Tarayıcı testi için `ATLAS_URL` ortam değişkenine yerel veya yayımlanmış adresi atayıp `node scripts/space-test.cjs` çalıştırın. Yörünge hareketi, Satürn seçimi, geri dönüş ve azaltılmış hareket ayarı üç ekran genişliğinde sınanır.
