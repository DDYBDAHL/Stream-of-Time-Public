export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  arabicName: string;
  ayahs: number;
  revelation: "Meccan" | "Medinan";
}

export const SURAHS: SurahMeta[] = [
  {
    "number": 1,
    "name": "Al-Fatihah",
    "englishName": "The Opening",
    "arabicName": "الفَاتِحَة",
    "ayahs": 7,
    "revelation": "Meccan"
  },
  {
    "number": 2,
    "name": "Al-Baqarah",
    "englishName": "The Cow",
    "arabicName": "البَقَرَة",
    "ayahs": 286,
    "revelation": "Medinan"
  },
  {
    "number": 3,
    "name": "Al-Imran",
    "englishName": "The Family of Imran",
    "arabicName": "آلِ عِمْرَان",
    "ayahs": 200,
    "revelation": "Medinan"
  },
  {
    "number": 4,
    "name": "An-Nisa’",
    "englishName": "The Women",
    "arabicName": "النِّسَاء",
    "ayahs": 176,
    "revelation": "Medinan"
  },
  {
    "number": 5,
    "name": "Al-Ma’idah",
    "englishName": "The Table",
    "arabicName": "المَائِدَة",
    "ayahs": 120,
    "revelation": "Medinan"
  },
  {
    "number": 6,
    "name": "Al-An’am",
    "englishName": "The Cattle",
    "arabicName": "الأَنْعَام",
    "ayahs": 165,
    "revelation": "Meccan"
  },
  {
    "number": 7,
    "name": "Al-A’raf",
    "englishName": "The Heights",
    "arabicName": "الأَعْرَاف",
    "ayahs": 206,
    "revelation": "Meccan"
  },
  {
    "number": 8,
    "name": "Al-Anfal",
    "englishName": "The Spoils of War",
    "arabicName": "الأَنْفَال",
    "ayahs": 75,
    "revelation": "Medinan"
  },
  {
    "number": 9,
    "name": "At-Taubah",
    "englishName": "The Repentance",
    "arabicName": "التَّوْبَة",
    "ayahs": 129,
    "revelation": "Medinan"
  },
  {
    "number": 10,
    "name": "Yunus",
    "englishName": "Jonah",
    "arabicName": "يُونُس",
    "ayahs": 109,
    "revelation": "Meccan"
  },
  {
    "number": 11,
    "name": "Hud",
    "englishName": "Hud",
    "arabicName": "هُود",
    "ayahs": 123,
    "revelation": "Meccan"
  },
  {
    "number": 12,
    "name": "Yusuf",
    "englishName": "Joseph",
    "arabicName": "يُوسُف",
    "ayahs": 111,
    "revelation": "Meccan"
  },
  {
    "number": 13,
    "name": "Ar-Ra’d",
    "englishName": "The Thunder",
    "arabicName": "الرَّعْد",
    "ayahs": 43,
    "revelation": "Medinan"
  },
  {
    "number": 14,
    "name": "Ibrahim",
    "englishName": "Abraham",
    "arabicName": "إِبْرَاهِيم",
    "ayahs": 52,
    "revelation": "Meccan"
  },
  {
    "number": 15,
    "name": "Al-Hijr",
    "englishName": "The Rock",
    "arabicName": "الحِجْر",
    "ayahs": 99,
    "revelation": "Meccan"
  },
  {
    "number": 16,
    "name": "An-Nahl",
    "englishName": "The Bee",
    "arabicName": "النَّحْل",
    "ayahs": 128,
    "revelation": "Meccan"
  },
  {
    "number": 17,
    "name": "Al-Isra’",
    "englishName": "The Night Journey",
    "arabicName": "الإِسْرَاء",
    "ayahs": 111,
    "revelation": "Meccan"
  },
  {
    "number": 18,
    "name": "Al-Kahf",
    "englishName": "The Cave",
    "arabicName": "الكَهْف",
    "ayahs": 110,
    "revelation": "Meccan"
  },
  {
    "number": 19,
    "name": "Maryam",
    "englishName": "Mary",
    "arabicName": "مَرْيَم",
    "ayahs": 98,
    "revelation": "Meccan"
  },
  {
    "number": 20,
    "name": "Ta Ha",
    "englishName": "Taa-Haa",
    "arabicName": "طٰهٰ",
    "ayahs": 135,
    "revelation": "Meccan"
  },
  {
    "number": 21,
    "name": "Al-Anbiya’",
    "englishName": "The Prophets",
    "arabicName": "الأَنْبِيَاء",
    "ayahs": 112,
    "revelation": "Meccan"
  },
  {
    "number": 22,
    "name": "Al-Hajj",
    "englishName": "The Pilgrimage",
    "arabicName": "الحَجّ",
    "ayahs": 78,
    "revelation": "Medinan"
  },
  {
    "number": 23,
    "name": "Al-Mu’minun",
    "englishName": "The Believers",
    "arabicName": "المُؤْمِنُون",
    "ayahs": 118,
    "revelation": "Meccan"
  },
  {
    "number": 24,
    "name": "An-Nur",
    "englishName": "The Light",
    "arabicName": "النُّور",
    "ayahs": 64,
    "revelation": "Medinan"
  },
  {
    "number": 25,
    "name": "Al-Furqan",
    "englishName": "The Criterion",
    "arabicName": "الفُرْقَان",
    "ayahs": 77,
    "revelation": "Meccan"
  },
  {
    "number": 26,
    "name": "Ash-Shu’ara’",
    "englishName": "The Poets",
    "arabicName": "الشُّعَرَاء",
    "ayahs": 227,
    "revelation": "Meccan"
  },
  {
    "number": 27,
    "name": "An-Naml",
    "englishName": "The Ant",
    "arabicName": "النَّمْل",
    "ayahs": 93,
    "revelation": "Meccan"
  },
  {
    "number": 28,
    "name": "Al-Qasas",
    "englishName": "The Stories",
    "arabicName": "القَصَص",
    "ayahs": 88,
    "revelation": "Meccan"
  },
  {
    "number": 29,
    "name": "Al-’Ankabut",
    "englishName": "The Spider",
    "arabicName": "العَنْكَبُوت",
    "ayahs": 69,
    "revelation": "Meccan"
  },
  {
    "number": 30,
    "name": "Ar-Rum",
    "englishName": "The Romans",
    "arabicName": "الرُّوم",
    "ayahs": 60,
    "revelation": "Meccan"
  },
  {
    "number": 31,
    "name": "Luqman",
    "englishName": "Luqman",
    "arabicName": "لُقْمَان",
    "ayahs": 34,
    "revelation": "Meccan"
  },
  {
    "number": 32,
    "name": "As-Sajdah",
    "englishName": "The Prostration",
    "arabicName": "السَّجْدَة",
    "ayahs": 30,
    "revelation": "Meccan"
  },
  {
    "number": 33,
    "name": "Al-Ahzab",
    "englishName": "The Clans",
    "arabicName": "الأَحْزَاب",
    "ayahs": 73,
    "revelation": "Medinan"
  },
  {
    "number": 34,
    "name": "Saba’",
    "englishName": "Sheba",
    "arabicName": "سَبَأ",
    "ayahs": 54,
    "revelation": "Meccan"
  },
  {
    "number": 35,
    "name": "Fatir",
    "englishName": "The Originator",
    "arabicName": "فَاطِر",
    "ayahs": 45,
    "revelation": "Meccan"
  },
  {
    "number": 36,
    "name": "Ya Sin",
    "englishName": "Yaseen",
    "arabicName": "يٰس",
    "ayahs": 83,
    "revelation": "Meccan"
  },
  {
    "number": 37,
    "name": "As-Saffat",
    "englishName": "Those drawn up in Ranks",
    "arabicName": "الصَّافَّات",
    "ayahs": 182,
    "revelation": "Meccan"
  },
  {
    "number": 38,
    "name": "Sad",
    "englishName": "The Letter Sad",
    "arabicName": "ص",
    "ayahs": 88,
    "revelation": "Meccan"
  },
  {
    "number": 39,
    "name": "Az-Zumar",
    "englishName": "The Groups",
    "arabicName": "الزُّمَر",
    "ayahs": 75,
    "revelation": "Meccan"
  },
  {
    "number": 40,
    "name": "Ghafir",
    "englishName": "The Forgiver",
    "arabicName": "غَافِر",
    "ayahs": 85,
    "revelation": "Meccan"
  },
  {
    "number": 41,
    "name": "Fussilat",
    "englishName": "Explained in detail",
    "arabicName": "فُصِّلَت",
    "ayahs": 54,
    "revelation": "Meccan"
  },
  {
    "number": 42,
    "name": "Ash-Shura",
    "englishName": "Consultation",
    "arabicName": "الشُّورىٰ",
    "ayahs": 53,
    "revelation": "Meccan"
  },
  {
    "number": 43,
    "name": "Az-Zukhruf",
    "englishName": "Ornaments of gold",
    "arabicName": "الزُّخْرُف",
    "ayahs": 89,
    "revelation": "Meccan"
  },
  {
    "number": 44,
    "name": "Ad-Dukhan",
    "englishName": "The Smoke",
    "arabicName": "الدُّخَان",
    "ayahs": 59,
    "revelation": "Meccan"
  },
  {
    "number": 45,
    "name": "Al-Jathiyah",
    "englishName": "Crouching",
    "arabicName": "الجَاثِيَة",
    "ayahs": 37,
    "revelation": "Meccan"
  },
  {
    "number": 46,
    "name": "Al-Ahqaf",
    "englishName": "The Dunes",
    "arabicName": "الأَحْقَاف",
    "ayahs": 35,
    "revelation": "Meccan"
  },
  {
    "number": 47,
    "name": "Muhammad",
    "englishName": "Muhammad",
    "arabicName": "مُحَمَّد",
    "ayahs": 38,
    "revelation": "Medinan"
  },
  {
    "number": 48,
    "name": "Al-Fath",
    "englishName": "The Victory",
    "arabicName": "الفَتْح",
    "ayahs": 29,
    "revelation": "Medinan"
  },
  {
    "number": 49,
    "name": "Al-Hujurat",
    "englishName": "The Inner Apartments",
    "arabicName": "الحُجُرَات",
    "ayahs": 18,
    "revelation": "Medinan"
  },
  {
    "number": 50,
    "name": "Qaf",
    "englishName": "The Letter Qaf",
    "arabicName": "ق",
    "ayahs": 45,
    "revelation": "Meccan"
  },
  {
    "number": 51,
    "name": "Adh-Dhariyat",
    "englishName": "The Winnowing Winds",
    "arabicName": "الذَّارِيَات",
    "ayahs": 60,
    "revelation": "Meccan"
  },
  {
    "number": 52,
    "name": "At-Tur",
    "englishName": "The Mount",
    "arabicName": "الطُّور",
    "ayahs": 49,
    "revelation": "Meccan"
  },
  {
    "number": 53,
    "name": "An-Najm",
    "englishName": "The Star",
    "arabicName": "النَّجْم",
    "ayahs": 62,
    "revelation": "Meccan"
  },
  {
    "number": 54,
    "name": "Al-Qamar",
    "englishName": "The Moon",
    "arabicName": "القَمَر",
    "ayahs": 55,
    "revelation": "Meccan"
  },
  {
    "number": 55,
    "name": "Ar-Rahman",
    "englishName": "The Beneficent",
    "arabicName": "الرَّحْمَٰن",
    "ayahs": 78,
    "revelation": "Medinan"
  },
  {
    "number": 56,
    "name": "Al-Waqi’ah",
    "englishName": "The Inevitable",
    "arabicName": "الوَاقِعَة",
    "ayahs": 96,
    "revelation": "Meccan"
  },
  {
    "number": 57,
    "name": "Al-Hadid",
    "englishName": "The Iron",
    "arabicName": "الحَدِيد",
    "ayahs": 29,
    "revelation": "Medinan"
  },
  {
    "number": 58,
    "name": "Al-Mujadilah",
    "englishName": "The Pleading Woman",
    "arabicName": "المُجَادِلَة",
    "ayahs": 22,
    "revelation": "Medinan"
  },
  {
    "number": 59,
    "name": "Al-Hashr",
    "englishName": "The Exile",
    "arabicName": "الحَشْر",
    "ayahs": 24,
    "revelation": "Medinan"
  },
  {
    "number": 60,
    "name": "Al-Mumtahinah",
    "englishName": "She that is to be examined",
    "arabicName": "المُمْتَحَنَة",
    "ayahs": 13,
    "revelation": "Medinan"
  },
  {
    "number": 61,
    "name": "As-Saff",
    "englishName": "The Ranks",
    "arabicName": "الصَّفّ",
    "ayahs": 14,
    "revelation": "Medinan"
  },
  {
    "number": 62,
    "name": "Al-Jumu’ah",
    "englishName": "Friday",
    "arabicName": "الجُمُعَة",
    "ayahs": 11,
    "revelation": "Medinan"
  },
  {
    "number": 63,
    "name": "Al-Munafiqun",
    "englishName": "The Hypocrites",
    "arabicName": "المُنَافِقُون",
    "ayahs": 11,
    "revelation": "Medinan"
  },
  {
    "number": 64,
    "name": "At-Taghabun",
    "englishName": "Mutual Disillusion",
    "arabicName": "التَّغَابُن",
    "ayahs": 18,
    "revelation": "Medinan"
  },
  {
    "number": 65,
    "name": "At-Talaq",
    "englishName": "Divorce",
    "arabicName": "الطَّلَاق",
    "ayahs": 12,
    "revelation": "Medinan"
  },
  {
    "number": 66,
    "name": "At-Tahrim",
    "englishName": "The Prohibition",
    "arabicName": "التَّحْرِيم",
    "ayahs": 12,
    "revelation": "Medinan"
  },
  {
    "number": 67,
    "name": "Al-Mulk",
    "englishName": "The Sovereignty",
    "arabicName": "المُلْك",
    "ayahs": 30,
    "revelation": "Meccan"
  },
  {
    "number": 68,
    "name": "Al-Qalam",
    "englishName": "The Pen",
    "arabicName": "القَلَم",
    "ayahs": 52,
    "revelation": "Meccan"
  },
  {
    "number": 69,
    "name": "Al-Haqqah",
    "englishName": "The Reality",
    "arabicName": "الحَاقَّة",
    "ayahs": 52,
    "revelation": "Meccan"
  },
  {
    "number": 70,
    "name": "Al-Ma’arij",
    "englishName": "The Ascending Stairways",
    "arabicName": "المَعَارِج",
    "ayahs": 44,
    "revelation": "Meccan"
  },
  {
    "number": 71,
    "name": "Nuh",
    "englishName": "Noah",
    "arabicName": "نُوح",
    "ayahs": 28,
    "revelation": "Meccan"
  },
  {
    "number": 72,
    "name": "Al-Jinn",
    "englishName": "The Jinn",
    "arabicName": "الجِنّ",
    "ayahs": 28,
    "revelation": "Meccan"
  },
  {
    "number": 73,
    "name": "Al-Muzammil",
    "englishName": "The Enshrouded One",
    "arabicName": "المُزَّمِّل",
    "ayahs": 20,
    "revelation": "Meccan"
  },
  {
    "number": 74,
    "name": "Al-Mudathir",
    "englishName": "The Cloaked One",
    "arabicName": "المُدَّثِّر",
    "ayahs": 56,
    "revelation": "Meccan"
  },
  {
    "number": 75,
    "name": "Al-Qiyamah",
    "englishName": "The Resurrection",
    "arabicName": "القِيَامَة",
    "ayahs": 40,
    "revelation": "Meccan"
  },
  {
    "number": 76,
    "name": "Al-Insan",
    "englishName": "Man",
    "arabicName": "الإِنْسَان",
    "ayahs": 31,
    "revelation": "Medinan"
  },
  {
    "number": 77,
    "name": "Al-Mursalat",
    "englishName": "The Emissaries",
    "arabicName": "المُرْسَلَات",
    "ayahs": 50,
    "revelation": "Meccan"
  },
  {
    "number": 78,
    "name": "An-Naba’",
    "englishName": "The Announcement",
    "arabicName": "النَّبَأ",
    "ayahs": 40,
    "revelation": "Meccan"
  },
  {
    "number": 79,
    "name": "An-Nazi’at",
    "englishName": "Those who drag forth",
    "arabicName": "النَّازِعَات",
    "ayahs": 46,
    "revelation": "Meccan"
  },
  {
    "number": 80,
    "name": "’Abasa",
    "englishName": "He frowned",
    "arabicName": "عَبَسَ",
    "ayahs": 42,
    "revelation": "Meccan"
  },
  {
    "number": 81,
    "name": "At-Takwir",
    "englishName": "The Overthrowing",
    "arabicName": "التَّكْوِير",
    "ayahs": 29,
    "revelation": "Meccan"
  },
  {
    "number": 82,
    "name": "Al-Infitar",
    "englishName": "The Cleaving",
    "arabicName": "الإِنْفِطَار",
    "ayahs": 19,
    "revelation": "Meccan"
  },
  {
    "number": 83,
    "name": "Al-Mutaffifin",
    "englishName": "Defrauding",
    "arabicName": "المُطَفِّفِين",
    "ayahs": 36,
    "revelation": "Meccan"
  },
  {
    "number": 84,
    "name": "Al-Inshiqaq",
    "englishName": "The Splitting Open",
    "arabicName": "الإِنْشِقَاق",
    "ayahs": 25,
    "revelation": "Meccan"
  },
  {
    "number": 85,
    "name": "Al-Buruj",
    "englishName": "The Constellations",
    "arabicName": "البُرُوج",
    "ayahs": 22,
    "revelation": "Meccan"
  },
  {
    "number": 86,
    "name": "At-Tariq",
    "englishName": "The Morning Star",
    "arabicName": "الطَّارِق",
    "ayahs": 17,
    "revelation": "Meccan"
  },
  {
    "number": 87,
    "name": "Al-A’la",
    "englishName": "The Most High",
    "arabicName": "الأَعْلَىٰ",
    "ayahs": 19,
    "revelation": "Meccan"
  },
  {
    "number": 88,
    "name": "Al-Ghashiyah",
    "englishName": "The Overwhelming",
    "arabicName": "الغَاشِيَة",
    "ayahs": 26,
    "revelation": "Meccan"
  },
  {
    "number": 89,
    "name": "Al-Fajr",
    "englishName": "The Dawn",
    "arabicName": "الفَجْر",
    "ayahs": 30,
    "revelation": "Meccan"
  },
  {
    "number": 90,
    "name": "Al-Balad",
    "englishName": "The City",
    "arabicName": "البَلَد",
    "ayahs": 20,
    "revelation": "Meccan"
  },
  {
    "number": 91,
    "name": "Ash-Shams",
    "englishName": "The Sun",
    "arabicName": "الشَّمْس",
    "ayahs": 15,
    "revelation": "Meccan"
  },
  {
    "number": 92,
    "name": "Al-Layl",
    "englishName": "The Night",
    "arabicName": "اللَّيْل",
    "ayahs": 21,
    "revelation": "Meccan"
  },
  {
    "number": 93,
    "name": "Ad-Dhuha",
    "englishName": "The Morning Hours",
    "arabicName": "الضُّحَىٰ",
    "ayahs": 11,
    "revelation": "Meccan"
  },
  {
    "number": 94,
    "name": "Al-Inshirah",
    "englishName": "The Consolation",
    "arabicName": "الشَّرْح",
    "ayahs": 8,
    "revelation": "Meccan"
  },
  {
    "number": 95,
    "name": "At-Tin",
    "englishName": "The Fig",
    "arabicName": "التِّين",
    "ayahs": 8,
    "revelation": "Meccan"
  },
  {
    "number": 96,
    "name": "Al-’Alaq",
    "englishName": "The Clot",
    "arabicName": "العَلَق",
    "ayahs": 19,
    "revelation": "Meccan"
  },
  {
    "number": 97,
    "name": "Al-Qadr",
    "englishName": "The Power, Fate",
    "arabicName": "القَدْر",
    "ayahs": 5,
    "revelation": "Meccan"
  },
  {
    "number": 98,
    "name": "Al-Baiyinah",
    "englishName": "The Evidence",
    "arabicName": "البَيِّنَة",
    "ayahs": 8,
    "revelation": "Medinan"
  },
  {
    "number": 99,
    "name": "Az-Zalzalah",
    "englishName": "The Earthquake",
    "arabicName": "الزَّلْزَلَة",
    "ayahs": 8,
    "revelation": "Medinan"
  },
  {
    "number": 100,
    "name": "Al-’Adiyat",
    "englishName": "The Chargers",
    "arabicName": "العَادِيَات",
    "ayahs": 11,
    "revelation": "Meccan"
  },
  {
    "number": 101,
    "name": "Al-Qari’ah",
    "englishName": "The Calamity",
    "arabicName": "القَارِعَة",
    "ayahs": 11,
    "revelation": "Meccan"
  },
  {
    "number": 102,
    "name": "At-Takathur",
    "englishName": "Competition",
    "arabicName": "التَّكَاثُر",
    "ayahs": 8,
    "revelation": "Meccan"
  },
  {
    "number": 103,
    "name": "Al-’Asr",
    "englishName": "The Declining Day, Epoch",
    "arabicName": "العَصْر",
    "ayahs": 3,
    "revelation": "Meccan"
  },
  {
    "number": 104,
    "name": "Al-Humazah",
    "englishName": "The Traducer",
    "arabicName": "الهُمَزَة",
    "ayahs": 9,
    "revelation": "Meccan"
  },
  {
    "number": 105,
    "name": "Al-Fil",
    "englishName": "The Elephant",
    "arabicName": "الفِيل",
    "ayahs": 5,
    "revelation": "Meccan"
  },
  {
    "number": 106,
    "name": "Quraysh",
    "englishName": "Quraysh",
    "arabicName": "قُرَيْش",
    "ayahs": 4,
    "revelation": "Meccan"
  },
  {
    "number": 107,
    "name": "Al-Ma’un",
    "englishName": "Almsgiving",
    "arabicName": "المَاعُون",
    "ayahs": 7,
    "revelation": "Meccan"
  },
  {
    "number": 108,
    "name": "Al-Kauthar",
    "englishName": "Abundance",
    "arabicName": "الكَوْثَر",
    "ayahs": 3,
    "revelation": "Meccan"
  },
  {
    "number": 109,
    "name": "Al-Kafirun",
    "englishName": "The Disbelievers",
    "arabicName": "الكَافِرُون",
    "ayahs": 6,
    "revelation": "Meccan"
  },
  {
    "number": 110,
    "name": "An-Nasr",
    "englishName": "Divine Support",
    "arabicName": "النَّصْر",
    "ayahs": 3,
    "revelation": "Medinan"
  },
  {
    "number": 111,
    "name": "Al-Masad",
    "englishName": "The Palm Fiber",
    "arabicName": "المَسَد",
    "ayahs": 5,
    "revelation": "Meccan"
  },
  {
    "number": 112,
    "name": "Al-Ikhlas",
    "englishName": "Sincerity",
    "arabicName": "الإِخْلَاص",
    "ayahs": 4,
    "revelation": "Meccan"
  },
  {
    "number": 113,
    "name": "Al-Falaq",
    "englishName": "The Dawn",
    "arabicName": "الفَلَق",
    "ayahs": 5,
    "revelation": "Meccan"
  },
  {
    "number": 114,
    "name": "An-Nas",
    "englishName": "Mankind",
    "arabicName": "النَّاس",
    "ayahs": 6,
    "revelation": "Meccan"
  }
];

function normalizeSurahKey(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/['’‘`ʼ-]/g, "")
    .replace(/\s+/g, "");
}

const EXTRA_ALIASES: Record<number, string[]> = {
  "1": [
    "Al-Faatiha"
  ],
  "2": [
    "Al-Baqara"
  ],
  "3": [
    "Aal-i-Imraan",
    "The Family of Imraan",
    "The House of Imran"
  ],
  "4": [
    "An-Nisaa",
    "Women"
  ],
  "5": [
    "Al-Maaida",
    "The Table Spread"
  ],
  "6": [
    "Al-An'aam",
    "Cattle",
    "Livestock"
  ],
  "7": [
    "Al-A'raaf",
    "The Elevated Places"
  ],
  "8": [
    "Al-Anfaal"
  ],
  "9": [
    "At-Tawba",
    "Repentance"
  ],
  "10": [
    "Jonas"
  ],
  "13": [
    "Ar-Ra'd"
  ],
  "15": [
    "Stoneland",
    "Rock City"
  ],
  "17": [
    "Al-Israa",
    "Children of Israel",
    "The Israelites"
  ],
  "21": [
    "Al-Anbiyaa"
  ],
  "23": [
    "Al-Muminoon"
  ],
  "24": [
    "An-Noor"
  ],
  "25": [
    "Al-Furqaan",
    "The Standard"
  ],
  "26": [
    "Ash-Shu'araa"
  ],
  "27": [
    "The Ants"
  ],
  "28": [
    "The Story",
    "Stories",
    "The Narrative"
  ],
  "29": [
    "Al-Ankaboot"
  ],
  "30": [
    "Ar-Room",
    "The Byzantines"
  ],
  "31": [
    "Lukman"
  ],
  "32": [
    "As-Sajda",
    "Worship",
    "Adoration",
    "The Adoration"
  ],
  "33": [
    "Al-Ahzaab",
    "The Coalition",
    "The Combined Forces",
    "The Allies"
  ],
  "34": [
    "Saba"
  ],
  "35": [
    "Faatir",
    "The Angels",
    "Originator",
    "The Creator"
  ],
  "36": [
    "Ya-Seen"
  ],
  "37": [
    "As-Saaffaat",
    "Those Who Set The Ranks",
    "Drawn up in Ranks",
    "The Rangers"
  ],
  "38": [
    "Saad",
    "The letter Saad"
  ],
  "39": [
    "The Troops",
    "Throngs",
    "The Companies"
  ],
  "40": [
    "The Forgiving One"
  ],
  "41": [
    "Explained in Detail",
    "Revelations Well Expounded"
  ],
  "42": [
    "Council",
    "The Counsel"
  ],
  "43": [
    "Ornaments of Gold",
    "Luxury",
    "The Embellishment"
  ],
  "44": [
    "Ad-Dukhaan",
    "Smoke",
    "The Evident Smoke"
  ],
  "45": [
    "Al-Jaathiya",
    "The Kneeling"
  ],
  "46": [
    "The Wind-curved Sandhills",
    "The Sandhills"
  ],
  "48": [
    "Victory",
    "Conquest"
  ],
  "49": [
    "Al-Hujuraat",
    "The Private Apartments",
    "The Chambers"
  ],
  "50": [
    "Qaaf",
    "The letter Qaaf"
  ],
  "51": [
    "Adh-Dhaariyat",
    "The Scatterers"
  ],
  "52": [
    "The Mountain"
  ],
  "55": [
    "Ar-Rahmaan",
    "The Mercy Giving",
    "The Merciful"
  ],
  "56": [
    "Al-Waaqia",
    "The Event",
    "That Which is Coming"
  ],
  "58": [
    "Al-Mujaadila",
    "She That Disputeth",
    "She Who Pleaded"
  ],
  "59": [
    "Exile",
    "Banishment"
  ],
  "60": [
    "Al-Mumtahana",
    "She That is to be Examined",
    "Examining her",
    "She Who is Tested"
  ],
  "61": [
    "Battle Array"
  ],
  "62": [
    "Al-Jumu'a",
    "The Congregation",
    "The Day of Congregation"
  ],
  "63": [
    "Al-Munaafiqoon"
  ],
  "64": [
    "At-Taghaabun",
    "Haggling",
    "The Cheating"
  ],
  "65": [
    "At-Talaaq"
  ],
  "66": [
    "Banning",
    "Prohibition"
  ],
  "67": [
    "Control",
    "The Kingdom"
  ],
  "69": [
    "Al-Haaqqa",
    "The Inevitable"
  ],
  "70": [
    "Al-Ma'aarij",
    "The Ladders"
  ],
  "71": [
    "Nooh"
  ],
  "73": [
    "Al-Muzzammil",
    "Bundled Up",
    "The Mantled One"
  ],
  "74": [
    "Al-Muddaththir",
    "The Man Wearing a Cloak",
    "The Clothed One"
  ],
  "75": [
    "Al-Qiyaama",
    "The Rising of the Dead",
    "Resurrection"
  ],
  "76": [
    "Al-Insaan"
  ],
  "77": [
    "Al-Mursalaat",
    "Winds Sent Forth"
  ],
  "78": [
    "An-Naba",
    "The Tidings"
  ],
  "79": [
    "An-Naazi'aat",
    "Those Who Drag Forth",
    "Soul-snatchers",
    "Those Who Pulled Out"
  ],
  "80": [
    "Abasa",
    "He Frowned"
  ],
  "81": [
    "The Cessation"
  ],
  "82": [
    "Al-Infitaar",
    "The Cleaving Asunder",
    "Bursting Apart"
  ],
  "83": [
    "The Defrauders",
    "The Cheats",
    "Cheating"
  ],
  "84": [
    "Al-Inshiqaaq",
    "The Sundering",
    "Splitting Open"
  ],
  "85": [
    "Al-Burooj",
    "The Mansions of the Stars"
  ],
  "86": [
    "At-Taariq",
    "The Nightcomer"
  ],
  "87": [
    "Al-A'laa",
    "Glory to your Lord in the Highest"
  ],
  "88": [
    "Al-Ghaashiya",
    "The Overwhelming Calamity",
    "The Pall"
  ],
  "89": [
    "Daybreak"
  ],
  "90": [
    "This Countryside"
  ],
  "92": [
    "Al-Lail"
  ],
  "93": [
    "Ad-Dhuhaa",
    "The Early Hours",
    "Morning Bright"
  ],
  "94": [
    "Ash-Sharh",
    "Solace",
    "Consolation",
    "Relief",
    "The Expansion"
  ],
  "95": [
    "The Figtree"
  ],
  "96": [
    "Al-Alaq",
    "Read"
  ],
  "97": [
    "Power",
    "Fate",
    "The Majesty"
  ],
  "98": [
    "Al-Bayyina",
    "The Clear Proof",
    "Evidence",
    "The Proof"
  ],
  "99": [
    "Az-Zalzala",
    "The Shaking"
  ],
  "100": [
    "Al-Aadiyaat",
    "The Courser",
    "The Assulters"
  ],
  "101": [
    "Al-Qaari'a",
    "The Stunning Blow",
    "The Disaster",
    "The Terrible Calamity"
  ],
  "102": [
    "At-Takaathur",
    "Rivalry in World Increase",
    "Worldly Gain"
  ],
  "103": [
    "Al-Asr",
    "The Declining Day",
    "Eventide",
    "The Epoch",
    "Time"
  ],
  "104": [
    "Al-Humaza",
    "The Gossipmonger",
    "The Slanderer"
  ],
  "106": [
    "Quraish"
  ],
  "107": [
    "Al-Maa'un",
    "Small Kindnesses",
    "Have you Seen",
    "The Daily Necessaries"
  ],
  "108": [
    "Al-Kawthar",
    "Plenty"
  ],
  "109": [
    "Al-Kaafiroon",
    "Atheists",
    "The Unbelievers"
  ],
  "110": [
    "Succour",
    "The Help"
  ],
  "111": [
    "The Palm Fibre"
  ],
  "112": [
    "Al-Ikhlaas",
    "Tawhid",
    "The Unity"
  ],
  "113": [
    "The Daybreak",
    "Dawn"
  ],
  "114": [
    "An-Naas"
  ]
};

const translitIndex = new Map<string, number>();
const fullIndex = new Map<string, number>();

for (const surah of SURAHS) {
  const normName = normalizeSurahKey(surah.name);
  translitIndex.set(normName, surah.number);
  fullIndex.set(normName, surah.number);

  const strippedPrefix = normName.replace(/^(?:al|an|as|at|ar|az|ash|ad|adh)/, "");
  if (strippedPrefix && strippedPrefix.length >= 3 && !translitIndex.has(strippedPrefix)) {
    translitIndex.set(strippedPrefix, surah.number);
  }
  if (strippedPrefix && strippedPrefix.length >= 3 && !fullIndex.has(strippedPrefix)) {
    fullIndex.set(strippedPrefix, surah.number);
  }

  const normEnglish = normalizeSurahKey(surah.englishName);
  if (normEnglish && !fullIndex.has(normEnglish)) fullIndex.set(normEnglish, surah.number);

  const normEnglishNoThe = normalizeSurahKey(surah.englishName.replace(/^the\s+/i, ""));
  if (normEnglishNoThe && !fullIndex.has(normEnglishNoThe)) {
    fullIndex.set(normEnglishNoThe, surah.number);
  }

  for (const alias of EXTRA_ALIASES[surah.number] ?? []) {
    const normAlias = normalizeSurahKey(alias);
    if (normAlias && !fullIndex.has(normAlias)) fullIndex.set(normAlias, surah.number);
    const aliasNoPrefix = normAlias.replace(/^(?:al|an|as|at|ar|az|ash|ad|adh)/, "");
    if (aliasNoPrefix && aliasNoPrefix.length >= 3 && !fullIndex.has(aliasNoPrefix)) {
      fullIndex.set(aliasNoPrefix, surah.number);
    }
  }
}

export function surahNumberFromKey(key: string, opts?: { transliteratedOnly?: boolean }): number | null {
  const norm = normalizeSurahKey(key);
  if (!norm) return null;
  const map = opts?.transliteratedOnly ? translitIndex : fullIndex;
  const direct = map.get(norm);
  if (direct != null) return direct;
  const withoutPrefix = norm.replace(/^(?:al|an|as|at|ar|az|ash|ad|adh)/, "");
  if (withoutPrefix.length < 3) return null;
  return map.get(withoutPrefix) ?? null;
}
