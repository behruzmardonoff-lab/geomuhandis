import type { ComplexRoomId } from './types';

export type TutorialHighlightTarget = 'none' | 'nav-konlar' | 'top-hud-all';

export type MascotExpression = 'smile' | 'point' | 'excited' | 'thumbsup';

export interface TutorialStep {
  id: string;
  badge: string;
  title: string;
  body: string;
  stage: 'majmua' | 'kon';
  focusRoomId: ComplexRoomId | null;
  highlightTarget: TutorialHighlightTarget;
  expression: MascotExpression;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    badge: '1/8 · Tanishuv',
    title: 'Salom! Men Kaskali geologman',
    body: 'Bankrot bo‘lgan geologik partiya qo‘lingizda ($2,500 boshlang‘ich sarmoya). Keling, 9 bosqichli majmuamiz bo‘ylab qisqa ekskursiya qilamiz!',
    stage: 'majmua',
    focusRoomId: null,
    highlightTarget: 'none',
    expression: 'smile',
  },
  {
    id: 'konlar',
    badge: '2/8 · Konlar',
    title: 'Konlar va burg‘ulash',
    body: 'Oltin, Mis va Temir konlarida burg‘ulash hamda markirovka boradi. Yuk mashinalari kernlarni majmuaga tashiydi — hajm oshsa, yangi burg‘u va mashina qo‘shing.',
    stage: 'kon',
    focusRoomId: null,
    highlightTarget: 'nav-konlar',
    expression: 'point',
  },
  {
    id: 'kesish',
    badge: '3/8 · Kesish',
    title: 'Kesish va Quritish (105°C)',
    body: 'Xom kernlar olmosli arrada teng ikkiga (1/2) bo‘linadi: yarmi Ombor arxiviga ketadi, ikkinchi yarmi 105°C pechda quritilib keyingi sexga o‘tadi.',
    stage: 'majmua',
    focusRoomId: 'kesish_1',
    highlightTarget: 'none',
    expression: 'point',
  },
  {
    id: 'maydalash',
    badge: '4/8 · Maydalash',
    title: 'Maydalash va Kukunlash',
    body: 'Quritilgan kern 2–3 mm gacha maydalanadi, bo‘lgichda dublikat ajratilib Omborga yuboriladi, asosiy namuna esa 0.074 mm kukun holiga keltiriladi.',
    stage: 'majmua',
    focusRoomId: 'maydalash_1',
    highlightTarget: 'none',
    expression: 'point',
  },
  {
    id: 'ombor',
    badge: '5/8 · Omborxona',
    title: 'Omborxona va YUK QABUL',
    body: 'Ombor — markaziy tugun: 1/2 kern va dublikatlar shu yerda saqlanadi. Diqqat: ombor to‘lib qolsa, yuk mashinalari va konlar sekinlashadi!',
    stage: 'majmua',
    focusRoomId: 'ombor_1',
    highlightTarget: 'none',
    expression: 'point',
  },
  {
    id: 'lab',
    badge: '6/8 · Laboratoriya',
    title: 'Laboratoriya (Eritish va Tahlil)',
    body: '0.074 mm kukunlar Eritish va Kimyoviy tahlildan (Au g/t, Cu %, Fe %) o‘tadi. Yuqori QA/QC aniqligi sizga asosiy daromad ($) va Geolog XP keltiradi.',
    stage: 'majmua',
    focusRoomId: 'lab_tahlil',
    highlightTarget: 'none',
    expression: 'excited',
  },
  {
    id: 'hud',
    badge: '7/8 · Boshqaruv',
    title: 'Yuqori panel: $, S#, Moliya',
    body: 'Yuqorida kassa ($), smena taymeri (S#), Shartnoma, Moliya (kredit/xarajatlar) va ☰ Menyu bor. Smena oxirida maosh va elektr yechiladi — Moliyani kuzating!',
    stage: 'majmua',
    focusRoomId: null,
    highlightTarget: 'top-hud-all',
    expression: 'point',
  },
  {
    id: 'ready',
    badge: '8/8 · Tayyor!',
    title: 'Ekspeditsiyaga omad!',
    body: 'Istalgan xonaga bosib jihozlarni kuchaytiring, ko‘p shartli ro‘yxatlarni bajarib yangi xona va konlarni oching. Endi majmuani yuksaltirish vaqti!',
    stage: 'majmua',
    focusRoomId: null,
    highlightTarget: 'none',
    expression: 'thumbsup',
  },
];
