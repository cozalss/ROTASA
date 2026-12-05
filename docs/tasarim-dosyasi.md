# Kampüsya Assessment Desk: Tasarım Dosyası

**Takım:** G11 (Cem Özal, Sertaç Ataç)
**Co grubu:** CO8 (diğer takım: G15)
**Kapsam birimleri:** K1, K2, K3
**Materyal türü:** Dallanan simülasyon
**Link:** https://rotasa-simulation.vercel.app/
**Kaynak kod:** https://github.com/cozalss/ROTASA

## 1. Materyalin amacı

Materyal, TMMi Seviye 2'yi bilmeyen birine altı süreç alanını öğretir. Oyuncu tanımları ezberlemek yerine bir şirketi değerlendirir: kanıt toplar, hedefleri derecelendirir, kararının sonucunu görür ve uzmanla karşılaştırır.

**Hedef kitle:** SENG440 öğrencileri ve TMMi'ye yeni başlayan yazılım test uzmanları. Ön bilgi gerekmez.

## 2. Öğrenme hedefleri

| Birim | Süreç alanları | Oyuncu oyun sonunda şunu yapabilir |
|---|---|---|
| K1 Politika ve kurumsallaşma | TPS (2.1), IH (2.6) | Test politikasının, test stratejisinin ve test performans göstergelerinin ne işe yaradığını, bir test sürecinin kalıcı olması için neden alışkanlığa dönüşmesi gerektiğini açıklar. |
| K2 Planlama ve izleme | TPL (2.2), TMC (2.3) | Ürün risklerinin test planını nasıl yönlendirdiğini açıklar; ilerlemenin, kalitenin ve düzeltici eylemlerin gerçekten yönetilip yönetilmediğini değerlendirir. |
| K3 Tasarım, yürütme ve ortam | TDE (2.4), TEV (2.5) | Test koşullarının nasıl teste dönüştüğünü, olayların nasıl kapatıldığını ve yeterli bir test ortamının nelere ihtiyaç duyduğunu açıklar. |

## 3. Birimler oyunda nerede öğretiliyor?

Doküman harfleri oyundaki kanıt kodlarıdır. D numaraları [karar haritasındaki](decision-map.md) kararlardır.

| Birim | Süreç alanı | Oyuncunun incelediği kanıt | Karar | Geri bildirim |
|---|---|---|---|---|
| K1 | TPS | A taslak politika ve test yaklaşımı, E metrikler, G sürüm e-postası | D6 hedef derecelendirme, D13 iyileştirme eylemleri | Uzman derecelendirmesi ve gerekçesi; altı ay sonraki sonuçlar |
| K1 | IH | J süreç sahipliği, araçlar ve konfigürasyon; H1 CTO görüşmesi | D6, D13, D14 ilk eylem (süreç sahibi atamak) | Süreç sahibi erken atanmazsa plan tıkanır |
| K2 | TPL | B test planı, H2 QA lideri, H4 ürün sahibi | D3 görüşme planı, D6 | Ürün sahibiyle görüşülmezse taahhüt kanıtı oluşmaz |
| K2 | TMC | E metrikler, G sürüm e-postası, D hata kayıtları | D6, D7 (TMC G3 yazılı gerekçe), D10 otomasyon itirazı | Yazılı gerekçe uzmanın yanıtıyla karşılaştırılır |
| K3 | TDE | C zaman penceresi test senaryoları, D hata kayıtları, F CI notları | D6, D8 (TDE G1 yazılı gerekçe) | Gece yarısı durumunun neden test koşuluna dönüşmediği gösterilir |
| K3 | TEV | F test ortamı notları, staging kesintisi gözlemi | D5 kesinti, D6, D12 üretim verisi kopyası | Maskelenmemiş veri bulgusunun altı ay sonraki sonucu |

## 4. Neden dallanan simülasyon?

TMMi değerlendirmesi bir yargı işidir. Aynı kanıta bakan iki kişi farklı derecelendirme yapabilir ve bir karar sonraki adımları etkiler. Dallanan yapı bunu doğrudan yaşatır:

- Kanıt toplama süresi sınırlıdır, atlanan kanıt sonraki adımlarda eksik kalır.
- Oyuncu önce kendi kararını verir, sonra uzmanın kararını görür.
- Son ekran kararların sonuçlarını altı ay sonrasının olayları olarak anlatır.

K6 seçmedik. Formdaki kurala göre K6 seçen takımlar dallanan simülasyon yapamaz.

**K6 ile sınır.** Oyunun çerçevesi bir değerlendirmedir: oyuncu hedefleri TAMAR kurallarıyla derecelendirir ve sonunda bir iyileştirme planı yapar. Bu kurallar oyunun aracıdır, öğretilen konu değildir. Kazanımlar, rehber, ders kutuları ve ölçüm soruları yalnızca K1–K3'ün altı süreç alanını kapsar. TAMAR, değerlendirme türleri ve iyileştirme yöntemi K6'nın konusudur ve bu materyalde öğretilmez.

## 5. Dallanma yapısı

Oyunda 14 karar noktası vardır. Sonraki adımları değiştiren başlıca kararlar:

| Karar | Sonraki etkisi |
|---|---|
| D1 Kapsam | Yalnızca otomasyon seçilirse süreç alanları 4. adımda Not Rated olur; Seviye 3 eklenirse sahadaki süre 60 dakika azalır. |
| D2 Değerlendirme çıktısı | Sertifika sözü verilirse CTO 5. adımda bunu ister ve 7. adımda ters teper. |
| D3 Görüşmeler | 2. adımda yalnızca randevu verilen kişilerle görüşülür. |
| D4 Kanıt | 3. adımda yalnızca toplanan kanıt görünür. E, 5. adımdaki veri argümanını açar. |
| D5 Kesinti | Gözlem yapılırsa TEV G3 ve IH G3 için kanıt olur. |
| D12, D13 | Test verisi bulgusu ve seçilen eylemler altı ay sonraki sonuçları belirler. |

Tüm harita: [decision-map.md](decision-map.md).

## 6. Öğrenmeyi destekleyen ögeler

| Öge | Nerede | Amaç |
|---|---|---|
| TMMi rehberi | Ana menü, duraklatma menüsü | Altı süreç alanının sade anlatımı |
| Kısa ders | Derecelendirme ekranı, süreç alanı başına | Terimi kullanıldığı yerde öğretmek |
| Sözlük ve kavram kutuları | *Nasıl oynanır*, dosya ekranları | Yeni terimleri açıklamak |
| Mentor Selin | Bölüm başları | Sıradaki işi söylemek |
| Uzman karşılaştırması | Kilitlenen her karardan sonra | Anında geri bildirim |
| Altı ay sonrası ve yol karşılaştırması | 7. adım | Sonuçtan öğrenmek |
| Önce/sonra ölçümü | Oyun başı ve sonu | Öğrenmeyi görünür kılmak |

## 7. Öğrenmenin ölçülmesi

Oyuncu aynı on iki soruyu oyundan önce ve sonra yanıtlar. Her süreç alanından iki soru, her birimden dört soru vardır. Her alanda bir soru kavramı, biri de kısa bir durumu (senaryo) sorar. Sonuç birim birim gösterilir ve **Sonucu kopyala** düğmesiyle pilot formuna yapıştırılabilir.

| Soru | Süreç alanı | Birim | Kaynak |
|---|---|---|---|
| Test politikası bir kuruma ne kazandırır? | TPS | K1 | TMMi v2.0 s.27 |
| TMMi Seviye 2 neden Implementation and Habit içerir? | IH | K1 | TMMi v2.0 s.66 |
| Başarılı test planlamanın anahtarı nedir? | TPL | K2 | TMMi v2.0 s.33 |
| "Kalan testleri sonra bitirme" kararı takip edilmezse hangi hedef ihlal edilir? | TMC | K2 | TMMi v2.0 s.51 |
| Test prosedürleri ve betikleri neye dayanarak geliştirilir? | TDE | K3 | TMMi v2.0 s.52 |
| Genel test verisi TMMi'de nerede ele alınır? | TEV | K3 | TMMi v2.0 s.60 |
| Hataları sayıp hedef koymayan ve yönetime göstermeyen ekipte hangi hedef zayıf? | TPS | K1 | TMMi v2.0 s.31 |
| Test planı ve betiklerin güncel sürümünü kimse bilmiyorsa hangi hedef ilgilidir? | IH | K1 | TMMi v2.0 s.67 |
| Plan yalnızca "QA ekibi yeterlidir" diyorsa hangi hedef eksik? | TPL | K2 | TMMi v2.0 s.34 |
| Test izlemede ürün kalitesini ne gösterir? | TMC | K2 | TMMi v2.0 s.44 |
| Olay yeniden test edilmeden kapatılıyorsa hangi hedef zayıf? | TDE | K3 | TMMi v2.0 s.59 |
| Test ortamında gerçek müşteri verisi varsa TMMi ne ister? | TEV | K3 | TMMi v2.0 s.63 |

**Ölçümün sınırları:**

- On iki soru (birim başına dört) kesin bir başarı ölçüsü değildir, yalnızca gösterge verir.
- Aynı sorular tekrarlandığı için artışın bir kısmı soruları hatırlamaktan kaynaklanabilir.
- Oyuncu ilk ölçümü atlayabilir; bu durumda karşılaştırma gösterilmez.
- Sonuçlar oyuncunun tarayıcısında kalır, pilotta **Sonucu kopyala** ile [pilot formuna](pilot-formu.md) aktarılır.

## 8. Görsel ve teknik tasarım

- Sunucu tarafı olmayan statik site. Kurulum gerekmez, link ile açılır.
- 3D ofis Three.js ile çizilir. WebGL yoksa oyun aynı içerikle 3D olmadan oynanır.
- Türkçe ve İngilizce. Resmi TMMi adları İngilizce kalır.
- Klavye ile oynanır, azaltılmış hareket ayarına uyar, telefonda çalışır.
- Kayıt yalnızca tarayıcıda tutulur, hiçbir veri gönderilmez.
- Oyun mantığı birim testleriyle korunur (`simulation/tests/`).

## 9. Kaynaklar

- TMMi Foundation. *Test Maturity Model integration (TMMi), Framework Release 2.0.*
- TMMi Foundation. *TMMi Assessment Method Application Requirements (TAMAR), Release 1.3.*
- SENG440 ders notları.
- Kampüsya vakası, takımın yazdığı kurgusal vaka ([case-bible.md](case-bible.md)). Rotaşa artık ders etkinliği ve sınav konusu olduğu için materyalde kullanılmadı. Değerlendirme akışı ve kanıt yapısı Rotaşa vakasındaki yapıdan esinlenmiştir.

## 10. Pilot (G15 ile)

> Bu bölüm pilot yapıldıktan sonra doldurulacak. Sonuçlar gerçek oyunculardan gelmeden yazılmamalı. Veriler [pilot formundan](pilot-formu.md) aktarılır.

- **Tarih:** ___
- **Pilot uygulayanlar (G15):** ___
- **Kullanılan cihazlar:** ___

| Oyuncu | Süre (dk) | K1 önce → sonra | K2 önce → sonra | K3 önce → sonra | Takıldığı yer |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

**Gelen geri bildirimler:**

- ___

**Pilot sonrası yaptığımız değişiklikler:**

| Sorun | Değişiklik |
|---|---|
| ___ | ___ |
