# GeoMuhandis — To'liq o'yin rejasi (Blueprint)

> **Syujet:** Bankrot bo'lgan geologik partiya qo'lingizga o'tadi. Boshlang'ich sarmoya atigi **`$2,500`**. Eski uskunalar, cheklangan kern zaxirasi va qarz bosimi ostida 9 bosqichli zamonaviy tahlil majmuasini tiklab, yangi konlarni ochishingiz va partiyani eng yirik geologiya korporatsiyasiga aylantirishingiz kerak.

---

## 1. 9 bosqichli ishlab chiqarish zanjiri

```text
[Kon] ──► [Kesish] ──► [Ombor (markaziy tugun)] ◄──► [Maydalash] ──► [Lab]
```

| Bosqich | Nomi (O'zbekcha) | Vazifasi | Chiqish / Qiymat |
| :---: | :--- | :--- | :--- |
| 1 | **Razvedka va Burg'ulash (`Kon`)** | Yangi hududlarda burg'ulash uskunalari (rigs) yordamida kern namunalarini qazib olish | Butun kern ustunlari |
| 2 | **Tashish va Qabul (`Kon → Kesish`)** | Yuk mashinalari (haul trucks) va yuklagichlar kern qutilarini sexga yetkazadi | Kirish palletlaridagi xom kern |
| 3 | **Arralash (`Kesish`)** | Olmosli arra butun kernni teng ikki yarimga (`1/2`) ajratadi | `1/2` arxiv kern + `1/2` ishchi kern |
| 4 | **Quritish (`105°C Pech`)** | Namlikni yo'qotish uchun `105°C` pechda quritish va jo'natishga tayyorlash | Quritilgan kern (`+$45` bazaviy daromad) |
| 5 | **Markaziy Ombor (`Ombor`)** | `1/2` arxiv kernlarini saqlash va barcha sexlar o'rtasidagi markaziy bufer | Qayta tahlil va buyurtmalar zaxirasi |
| 6 | **Dastlabki Maydalash (`Maydalash`)** | Quritilgan kernni jag'li maydalagichda yirik fraksiyalarga bo'lish | Mayda shag'al fraksiya |
| 7 | **Kukunlash (`Tegirmon`)** | Halqali tegirmonda bir xil tahlil kukuniga aylantirish | Analitik kukun (pulpa) |
| 8 | **Kimyoviy va Rentgen Tahlil (`Lab`)** | Metall/mineral tarkibini aniqlash (XRF, probir tahlil, namlik nazorati) | Sertifikatlangan geologik hisobot |
| 9 | **Sotuv va Shartnomalar (`Bozor`)** | Tayyor tahlil paketlari va zaxira bahosini investorlarga sotish | Yirik shartnoma daromadi + obro' |

> **1-bosqich (Hozirgi MVP):** 3- va 4-bosqichlar — **`Kesish va Quritish sexi`** to'liq 3D Low-Poly jonli animatsiyada quriladi (`Arralash` → `1/2 Ombor` + `105°C Pech` → `Mini Forklift` → `+$45`).

---

## 2. Cheksiz yangilanishlar (Endless Upgrades)

1. **Mashinalar:**
   - `Arra +` — olmosli arra tezligi va aniqligi (har darajada kamroq chiqindi, yuqori unum).
   - `Pech +` — `105°C` quritish kamerasi quvvati va issiqlik samaradorligi.
   - `Maydalagich / Tegirmon` — fraksiya o'tkazuvchanligi.
   - `Lab asboblari` — tahlil sifati va daromad koeffitsiyenti.
2. **Burg'ulash qurilmalari (Rigs):** Chuqurlik, kern sifati va ruda boyligi darajasi.
3. **Mutaxassislar va ishchilar:**
   - `Ishchi +` — qo'shimcha jonli 3D ishchilar (paletdan olib arralash konveyeriga tashish).
   - Malakali geologlar va laborantlar (ko'p bosqichli bonus).
4. **Ta'mirlash mexaniklari:** Uskunalar eskirishini sekinlashtirish va avtomatik ta'mir.
5. **Yuk mashinalari (Haul trucks):** Kon, ombor va bozor o'rtasidagi qatnov tezligi hamda sig'imi.

---

## 3. Razvedka (Exploration) va Konlar

- **Hudud xaritasi:** Cho'l, tog'oldi, daryo vodiysi, baland tog' qatlamlari va chuqur anomal zonalar.
- **Sifat sinflari:** Oddiy granit/ohaktosh → Mis → Oltin/Kvars → Noyob yer elementlari.
- Har bir yangi kon **qattiqroq jins**, **uzoqroq logistika**, ammo **yuqori shartnoma narxi** beradi.

---

## 4. Iqtisodiyot: Bank krediti va Bankrotlik

- **Boshlang'ich holat:** `$2,500` naqd pul, minimal jihozlar, barqaror kichik buyurtmalar.
- **Bank krediti:** Qimmat uskuna yoki yangi razvedka uchun kredit olish imkoniyati (foiz va muddatli to'lov bilan).
- **Bankrotlik xavfi:** Agar naqd pul manfiyga tushib, qarz va operatsion xarajatlar qoplanmasa:
  - Ogohlantirish bosqichi (`Qarz muddati yaqinlashmoqda`).
  - Qutqaruv rejimi (uskunani garovga qo'yish / shoshilinch kredit).
  - Yakuniy bankrotlik — partiyani qayta ishga tushirish (prestige / yangi urinish).

---

## 5. Kuchayib boruvchi qarshilik (Escalating Resistance)

- **Jins qattiqligi:** Chuqurroq kernlar arralash va maydalash vaqtini oshiradi, ko'proq suv va eskirish keltirib chiqaradi.
- **Buzilishlar:** Uzoq ishlagan arra yoki pech qizib to'xtaydi (mexanik yoki tezkor bosish bilan ta'mir).
- **Elektr va texnik xarajatlar:** Yirik zavod ko'proq operatsion xarajat talab qiladi.
- **Bozor talabi:** Investorlar aniq muddat va yuqori sifatli `1/2` arxiv saqlanishini talab qiladi.

---

## 6. Modulli fayl tuzilmasi (Multi-agent friendly)

```text
GAME_PLAN.md              # Umumiy o'yin arxitekturasi va yo'l xaritasi
src/
  game/
    types.ts              # Umumiy TypeScript tiplari va interfeyslar
    state.ts              # Boshlang'ich holat, narx formulalari, localStorage saqlash
    audio.ts              # Web Audio API sintez qilingan tovush effektlari
  scenes/
    KesishScene.tsx       # 3–4 bosqichlar: 3D Low-Poly "Kesish va Quritish sexi"
    # Keyingi agentlar qo'shishi mumkin:
    # KonScene.tsx, OmborScene.tsx, MaydalashScene.tsx, LabScene.tsx
  components/
    TopHud.tsx            # Yuqori shaffof qahrabo-qora HUD paneli
    BottomBar.tsx         # Pastki tezkor boshqaruv va upgrade paneli
  App.tsx                 # Holat, 3D sahna va HUD bog'lanishi
```
