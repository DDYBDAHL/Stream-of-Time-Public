export interface ParallelBeat {
  label: string;
  bibleRef: string;
  quranRef: string;
  note: string;
}

export interface QuranParallel {
  quranicName: string;
  arabicName?: string;
  surahRefs: string[];
  sharedTeachings: string[];
  distinctions: string[];
  beats?: ParallelBeat[];
}

export const QURAN_PARALLELS: Record<string, QuranParallel> = {
  adam: {
    quranicName: "Adam",
    arabicName: "آدم",
    surahRefs: ["2:30–39", "7:11–25", "15:26–44", "20:115–123"],
    sharedTeachings: [
      "Created directly by God from clay/earth, animated with God’s breath, and honored as humanity’s first ancestor.",
      "Placed with his wife in a garden with permission to enjoy everything except one forbidden tree.",
      "Both eat from the tree after temptation, recognize their nakedness, and are sent out to live on the earth.",
    ],
    distinctions: [
      "God commands the angels to prostrate before Adam; Iblis (Satan) refuses out of pride and becomes humanity’s adversary (2:34; 7:11–18).",
      "Adam and Eve repent and receive immediate forgiveness (2:37; 7:23); Islam does not teach inherited original sin.",
      "The Quran teaches that God instructed Adam in the names of all things (2:31), does not recount Eve’s creation from a rib in those words, and assigns Adam no 930-year lifespan or 4004 BC date.",
    ],
    beats: [
      {
        label: "Created from clay",
        bibleRef: "Gen.2.7",
        quranRef: "15:26–29",
        note: "Both recount God forming Adam from earth/clay and breathing life into him; Surah 15:29 adds the command for angels to prostrate.",
      },
      {
        label: "Naming creation in the garden",
        bibleRef: "Gen.2.15-20",
        quranRef: "2:30–33",
        note: "Adam names the creatures in Genesis 2 and is taught the names of all things directly by God in Surah 2:31.",
      },
      {
        label: "The forbidden tree",
        bibleRef: "Gen.3.1-7",
        quranRef: "7:19–22",
        note: "Both couples are deceived regarding one tree and immediately become aware of their nakedness.",
      },
      {
        label: "Repentance & earthly dwelling",
        bibleRef: "Gen.3.17-24",
        quranRef: "2:36–38",
        note: "Genesis pronounces toil and exile from Eden; the Quran emphasizes mutual repentance, immediate forgiveness (2:37), and ongoing guidance.",
      },
    ],
  },
  fall: {
    quranicName: "Descent from the Garden",
    arabicName: "الهبوط من الجنة",
    surahRefs: ["2:35–39", "7:19–25", "20:117–123"],
    sharedTeachings: [
      "An adversary deceives the first couple into approaching the forbidden tree, leading to their loss of the garden.",
      "Immediately after eating, their nakedness becomes apparent to them and they cover themselves with leaves.",
      "God sends humanity down to dwell on the earth for an appointed term amid hardship and moral struggle.",
    ],
    distinctions: [
      "The tempter is explicitly identified as Iblis/Shaytan whispering directly to both Adam and his wife (7:20; 20:120), rather than an unnamed serpent speaking only to Eve.",
      "Both share responsibility and both pray for mercy (“Our Lord, we have wronged ourselves,” 7:23), rather than shifting blame onto the woman alone.",
      "Earthly life is framed as a purposeful test paired with ongoing divine guidance (2:38) rather than a permanent curse awaiting a Genesis 3:15 redeemer.",
    ],
  },
  noah: {
    quranicName: "Nuh",
    arabicName: "نوح",
    surahRefs: ["11:25–49", "71:1–28", "29:14–15", "23:23–30"],
    sharedTeachings: [
      "Preaches righteousness to a corrupt, idolatrous generation and is mocked while building the ark under God’s instruction.",
      "Preserves his believing household and pairs of creatures through the deluge until the ark comes to rest on high ground.",
      "Presented as a patient messenger whose endurance across generations serves as an example for believers.",
    ],
    distinctions: [
      "Surah 71 is devoted entirely to Nuh’s centuries-long preaching, giving sustained dialogue between prophet, elders, and God.",
      "One of Nuh’s sons refuses to board, trusting a mountain for refuge, and drowns despite Nuh’s plea (11:42–46); his wife is also counted among disbelievers (66:10).",
      "Surah 29:14 notes Nuh stayed among his people “a thousand years less fifty” (950 years) before the flood, rather than living 950 years total (Gen 9:29), and names no 2348 BC date or Mount Ararat (naming Mount Judi, 11:44).",
    ],
    beats: [
      {
        label: "Preaching to a corrupt age",
        bibleRef: "Gen.6.5-13",
        quranRef: "71:1–10",
        note: "Noah/Nuh calls a violent, idolatrous world to turn back; Surah 71 records his persistent public and private appeals.",
      },
      {
        label: "Building the ark",
        bibleRef: "Gen.6.14-22",
        quranRef: "11:37–40",
        note: "Mocked by onlookers, he constructs the vessel under divine instruction and boards believing household members and animal pairs.",
      },
      {
        label: "The deluge & a son’s refusal",
        bibleRef: "Gen.7.11-24",
        quranRef: "11:42–46",
        note: "Floodwaters rise from sky and earth; unique to Surah 11, an unbelieving son trusts a mountain peak and drowns despite Nuh’s plea.",
      },
      {
        label: "The ark comes to rest",
        bibleRef: "Gen.8.4-19",
        quranRef: "11:44",
        note: "Waters recede and the ark settles—on the mountains of Ararat in Genesis 8:4, on Mount Judi in Surah 11:44.",
      },
    ],
  },
  flood: {
    quranicName: "Tufan Nuh (Nuh’s Flood)",
    arabicName: "طوفان نوح",
    surahRefs: ["11:36–48", "54:9–16", "23:27–29"],
    sharedTeachings: [
      "Catastrophic waters burst forth from above and below to judge a violent, unrepentant generation.",
      "God commands the construction of a planked vessel to carry believers and pairs of animals safely through the storm.",
      "The waters recede by divine command, the vessel settles on a mountain, and life begins anew under God’s blessing.",
    ],
    distinctions: [
      "The ark’s resting place is named al-Judi (11:44) rather than the mountains of Ararat (Gen 8:4).",
      "Only believers from Nuh’s community—not exclusively his immediate biological family—board the ark, while an unbelieving son perishes (11:40, 42–46).",
      "The Quran offers no calendar year, 40-day rain count, or ark cubit measurements, and does not corroborate Ussher’s 2348 BC date.",
    ],
  },
  abraham: {
    quranicName: "Ibrahim",
    arabicName: "إبراهيم",
    surahRefs: ["2:124–129", "6:74–83", "14:35–41", "21:51–70", "37:99–113"],
    sharedTeachings: [
      "Honored as the foundational monotheist and friend of God (Khalilullah; cf. Isa 41:8, Jas 2:23) who breaks with ancestral idolatry.",
      "Receives a divine covenant promising righteous leadership and descendants blessed across generations.",
      "Passes the supreme test of willingness to sacrifice his son in obedience, until God ransoms the boy with a great sacrifice.",
    ],
    distinctions: [
      "Early narratives emphasize Ibrahim’s youth in Ur/Mesopotamia: reasoning from the stars (6:76–79), smashing his father Azar’s idols (21:57–67), and surviving Nimrod’s furnace cooled by God (21:68–69).",
      "Together with his elder son Ismail, Ibrahim raises the foundations of the Kaaba in Mecca and prays for a messenger from among their offspring (2:125–129; 14:37).",
      "Surah 37:101–112 does not name the boy of the sacrifice (most Islamic interpreters identify Ismail, while Genesis 22 names Isaac), and the Quran gives no Ussher lifespan dates (1996–1821 BC).",
    ],
    beats: [
      {
        label: "Breaking with idols & departure",
        bibleRef: "Gen.12.1-5",
        quranRef: "21:51–70",
        note: "Genesis begins with Abram’s call out of Haran; the Quran highlights Ibrahim smashing his father’s idols and surviving Nimrod’s furnace.",
      },
      {
        label: "Heavenly guests & promise of a son",
        bibleRef: "Gen.18.1-15",
        quranRef: "11:69–74",
        note: "Messengers bring news of a son in old age, prompting Sarah’s startled laughter in both narratives.",
      },
      {
        label: "Wilderness prayer & Sacred House",
        bibleRef: "Gen.21.14-21",
        quranRef: "2:125–129",
        note: "God hears Ishmael in the wilderness in Genesis 21; Surah 2 depicts Ibrahim and Ismail together raising the Kaaba’s foundations.",
      },
      {
        label: "The supreme test of sacrifice",
        bibleRef: "Gen.22.1-14",
        quranRef: "37:102–107",
        note: "Passing total obedience before God ransoms the son—named Isaac in Genesis 22, unnamed (commonly identified as Ismail) in Surah 37.",
      },
    ],
  },
  sarah: {
    quranicName: "Sarah (Wife of Ibrahim)",
    arabicName: "سارة",
    surahRefs: ["11:69–74", "51:24–30"],
    sharedTeachings: [
      "Receives angelic guests alongside Abraham who bring good news of a son in their advanced old age.",
      "Responds with astonishment and laughter at the impossibility of conceiving when she is barren and elderly.",
      "Reassured by the messengers that nothing is beyond God’s decree, becoming the mother of Isaac.",
    ],
    distinctions: [
      "The Quran never records her personal name “Sarah” (nor “Sarai”) or her ages of 90 and 127 (Gen 17:17; 23:1).",
      "The angelic annunciation explicitly includes the promise of Jacob (Yaqub) as a grandson right after Isaac (11:71).",
      "Events surrounding Hagar and Ismail in the desert valley of Mecca are developed in Hadith and Surah 14:37 rather than the Genesis 16 and 21 household conflicts.",
    ],
  },
  ishmael: {
    quranicName: "Ismail",
    arabicName: "إسماعيل",
    surahRefs: ["2:125–129", "14:37–39", "19:54–55", "37:100–107"],
    sharedTeachings: [
      "Born to Abraham in his old age as an answered prayer and ancestor of a great community.",
      "Protected by God in the wilderness and blessed as part of Abraham’s enduring prophetic lineage.",
      "Honored for faithfulness, devotion to prayer, and upright leadership over his household.",
    ],
    distinctions: [
      "Counted directly among the prophets and messengers (“true to his promise, and he was a messenger and a prophet,” 19:54).",
      "Collaborates with Ibrahim to purify and raise the foundations of the Sacred House (Kaaba) in Mecca (2:125–127), becoming the prophetic forebear of Muhammad.",
      "Classical Islamic exegesis largely identifies Ismail as the patient “forbearing son” of Surah 37:101–107, whereas Genesis 22 explicitly names Isaac; the Quran gives no 137-year lifespan.",
    ],
  },
  isaac: {
    quranicName: "Ishaq",
    arabicName: "إسحاق",
    surahRefs: ["11:71–73", "19:49", "21:72–73", "37:112–113"],
    sharedTeachings: [
      "Miraculously promised to Abraham and his elderly barren wife by heavenly messengers.",
      "Blessed as a righteous heir through whom Jacob and the Israelite prophetic line continue.",
      "Remembered among the faithful patriarchs who taught prayer, charity, and devotion to the One God.",
    ],
    distinctions: [
      "Explicitly named a righteous prophet (“glad tidings of Isaac, a prophet from among the righteous,” 37:112), whereas Genesis portrays him primarily as a patriarch.",
      "In Surah 37, the announcement of Ishaq’s prophethood follows the unnamed sacrifice episode, reinforcing the common Islamic view that Ismail—not Ishaq—was the son offered.",
      "The Quran does not narrate Rebekah’s marriage, Esau and Jacob’s birthright rivalry, or the 180-year lifespan counted on this chart.",
    ],
  },
  jacob: {
    quranicName: "Yaqub",
    arabicName: "يعقوب",
    surahRefs: ["2:132–133", "12:4–101", "19:49", "21:72"],
    sharedTeachings: [
      "Son of Isaac and father of twelve sons (including Joseph), grieving deeply when Joseph disappears and joyfully reunited in Egypt.",
      "Guides his sons toward faithful worship of the God of Abraham, Isaac, and Jacob before his death.",
      "Named as a chosen prophet and bearer of divine guidance across the generations.",
    ],
    distinctions: [
      "Surah 12 emphasizes Yaqub’s patience and spiritual discernment: he immediately suspects his sons’ bloodstained shirt story and senses Joseph’s scent from afar before the caravan arrives (12:18, 83, 94).",
      "His blindness from grief is miraculously healed when Joseph’s shirt is cast over his face (12:93, 96), an episode absent from Genesis.",
      "The Quran does not recount his wrestling at the Jabbok, the renaming to “Israel” at Peniel (though “Israel” appears as his title in 3:93), or his 147-year lifespan.",
    ],
  },
  joseph: {
    quranicName: "Yusuf",
    arabicName: "يوسف",
    surahRefs: ["12:4–20", "12:23–42", "12:43–57", "12:89–101"],
    sharedTeachings: [
      "Has prophetic dreams of bowing stars, sun, and moon; thrown into a pit by jealous brothers and sold into Egypt.",
      "Resists his Egyptian master’s wife, is imprisoned unjustly, interprets the prisoners’ and king’s dreams of seven fat and seven lean cows, and rises to govern Egypt’s grain.",
      "Forgives his brothers without vengeance when famine brings them to Egypt, reuniting his entire family.",
    ],
    distinctions: [
      "Surah 12 forms a single continuous, self-contained chapter (“the best of stories,” 12:3), unique in Quranic narrative structure.",
      "Includes distinct narrative details: a witness points out Yusuf’s shirt torn from behind to prove his innocence (12:26–28), town women cut their hands in awe of his beauty (12:31), and Yusuf refuses release until the king clears his name (12:50).",
      "Calls the Egyptian ruler “the King” (Malik) rather than “Pharaoh,” omits the individual names of the eleven brothers, and gives no 110-year lifespan or 1745–1635 BC date.",
    ],
    beats: [
      {
        label: "Prophetic dream & the pit",
        bibleRef: "Gen.37.5-28",
        quranRef: "12:4–20",
        note: "Jealous brothers cast him into a well over dreams of bowing stars, sun, and moon, and sell him to a caravan bound for Egypt.",
      },
      {
        label: "Resisting temptation in Egypt",
        bibleRef: "Gen.39.7-20",
        quranRef: "12:23–34",
        note: "Falsely accused by his master’s wife; Surah 12 adds a witness examining the shirt torn from behind and town women slicing their hands.",
      },
      {
        label: "Prison & royal dream interpretation",
        bibleRef: "Gen.41.14-41",
        quranRef: "12:43–57",
        note: "Interprets the ruler’s vision of seven fat and seven lean cows, rising to govern Egypt’s grain reserves during the famine.",
      },
      {
        label: "Forgiveness & family reunion",
        bibleRef: "Gen.45.1-15",
        quranRef: "12:89–101",
        note: "Reveals his identity, forgives his brothers freely, and reunites Jacob’s household—while Yusuf’s shirt heals Yaqub’s blindness in 12:96.",
      },
    ],
  },
  aaron: {
    quranicName: "Harun",
    arabicName: "هارون",
    surahRefs: ["7:142", "19:53", "20:29–36", "20:90–94", "28:34–35"],
    sharedTeachings: [
      "Brother of Moses appointed by God as Moses’ eloquent partner and spokesperson before Pharaoh.",
      "Stands beside Moses during the signs in Egypt, the deliverance at the sea, and the leadership of Israel.",
      "Left in charge when Moses ascends the mountain and caught up in the crisis of the golden calf.",
    ],
    distinctions: [
      "Granted prophethood directly as an act of divine mercy at Musa’s request (19:53; 20:29–36), rather than serving chiefly as Israel’s hereditary high priest.",
      "Exonerated of fashioning the golden calf: the Quran attributes the calf to “as-Samiri,” while Harun warns the people against idolatry and begs Musa not to let their enemies rejoice (7:150; 20:85–94).",
      "The Quran gives no 123-year lifespan or account of his death on Mount Hor.",
    ],
  },
  moses: {
    quranicName: "Musa",
    arabicName: "موسى",
    surahRefs: ["28:3–43", "20:9–98", "7:103–155", "26:10–68", "18:60–82"],
    sharedTeachings: [
      "Cast into the river as an infant in a basket, raised in Pharaoh’s palace, flees to Midian after killing an Egyptian, and marries after aiding the daughters at a well.",
      "Called at the burning bush with signs of the staff-serpent and glowing hand, confronts Pharaoh alongside Aaron, parts the sea, and receives the Torah/tablets at the mountain.",
      "Leads Israel through the wilderness, contending with murmuring, manna and quails, water from the rock, and the golden calf.",
    ],
    distinctions: [
      "Musa is the most frequently named prophet in the Quran (over 130 times); Surah 10:92 adds that Pharaoh’s drowning body is preserved as a sign for later generations.",
      "Includes non-biblical episodes such as Pharaoh’s magicians immediately believing and facing martyrdom (7:120–126), Pharaoh’s believer in court (40:28), and Musa’s mystical journey with a wise servant (al-Khidr, 18:60–82).",
      "Does not record Musa’s death on Mount Nebo, his 120-year lifespan, or any chronological link to 1491 BC.",
    ],
    beats: [
      {
        label: "Nile basket & flight to Midian",
        bibleRef: "Exod.2.1-21",
        quranRef: "28:7–28",
        note: "Rescued from the river as an infant, grows up in Pharaoh’s house, flees after killing an Egyptian, and aids sisters at a Midianite well.",
      },
      {
        label: "The burning bush & signs",
        bibleRef: "Exod.3.1-14",
        quranRef: "20:9–36",
        note: "Commissioned at the sacred fire with staff-to-serpent and glowing hand signs, paired with Aaron/Harun as eloquent partner.",
      },
      {
        label: "Confronting Pharaoh & crossing the sea",
        bibleRef: "Exod.14.21-31",
        quranRef: "26:52–68",
        note: "God parts the waters for Israel’s crossing and drowns Pharaoh’s pursuing host; Surah 10:92 adds his body’s preservation as a sign.",
      },
      {
        label: "Commandments & the golden calf",
        bibleRef: "Exod.32.1-24",
        quranRef: "7:142–154",
        note: "Israel turns to a molten calf while Musa receives the tablets; Surah 20 attributes the calf to as-Samiri rather than Harun.",
      },
    ],
  },
  exodus: {
    quranicName: "Deliverance from Pharaoh",
    arabicName: "النجاة من فرعون",
    surahRefs: ["7:130–137", "10:90–92", "20:77–82", "26:52–68"],
    sharedTeachings: [
      "Plagues (flood, locusts, lice, frogs, blood) strike Egypt while Pharaoh’s heart hardens against releasing Israel.",
      "Israel departs by night, pursued by Pharaoh’s army; God parts the sea into dry paths so Israel crosses safely while the pursuers drown.",
      "Remembered across scripture as the defining act of divine rescue and covenant formation.",
    ],
    distinctions: [
      "Highlights Pharaoh’s drowning deathbed declaration of faith—which comes too late—and the preservation of his corpse as a warning sign (10:90–92).",
      "Does not institutionalize the Passover lamb ritual or mention the death of Egypt’s firstborn in the plague lists (7:133; 17:101).",
      "Places no 480-year temple arithmetic or 1491 BC calendar date on the crossing.",
    ],
  },
  david: {
    quranicName: "Dawud",
    arabicName: "داود",
    surahRefs: ["2:251", "21:78–80", "34:10–11", "38:17–26", "4:163"],
    sharedTeachings: [
      "Slays the giant Jalut (Goliath) as a young warrior and receives kingship and wisdom from God.",
      "Given the Psalms (Zabur), celebrates God’s glory in song, and renders penitent prayer when confronted over a moral test.",
      "Serves as both Israel’s great ruler and a model of heartfelt repentance and devotion.",
    ],
    distinctions: [
      "Revered explicitly as a sinless-minded prophet and recipient of revealed scripture (the Zabur, 4:163; 17:55); the Quran rejects any narrative of adultery with Bathsheba or murdering Uriah.",
      "Surah 38:21–25 tells of two disputants climbing into Dawud’s sanctuary over ninety-nine ewes versus one ewe—portrayed as a quick test of judicial patience rather than Nathan’s rebuke over murder.",
      "God makes iron pliable in Dawud’s hands to craft chainmail armor and commands mountains and birds to echo his hymns (21:79–80; 34:10–11); no 40-year reign (1055–1015 BC) is stated.",
    ],
    beats: [
      {
        label: "Facing Goliath (Jalut)",
        bibleRef: "1Sam.17.45-51",
        quranRef: "2:249–251",
        note: "Young David slays the champion Jalut before Saul’s (Talut’s) army and receives kingship and wisdom.",
      },
      {
        label: "Psalms (Zabur) & cosmic praise",
        bibleRef: "2Sam.23.1-5",
        quranRef: "21:78–80",
        note: "Remembered as Israel’s sweet psalmist and recipient of the Zabur; Surah 21:79–80 adds mountains and birds echoing his hymns and iron made pliable.",
      },
      {
        label: "Moral test & heartfelt repentance",
        bibleRef: "2Sam.12.1-13",
        quranRef: "38:21–25",
        note: "Confronted with a parable of ewes: 2 Samuel 12 tells Nathan’s rebuke over Bathsheba, while Surah 38 portrays a swift test of judicial patience.",
      },
    ],
  },
  solomon: {
    quranicName: "Sulayman",
    arabicName: "سليمان",
    surahRefs: ["27:15–44", "21:81–82", "34:12–14", "38:30–40", "2:102"],
    sharedTeachings: [
      "Inherits David’s throne and prays for unmatched wisdom and a kingdom unlike any after him.",
      "Famous for judicial discernment, vast building projects, and receiving the Queen of Sheba (Saba), who marvels at his wisdom and wealth.",
      "Honored as a wise sovereign whose court drew awe across surrounding nations.",
    ],
    distinctions: [
      "Exonerated of idolatry in old age: Surah 2:102 explicitly rejects the charge that Sulayman practiced sorcery or fell into unbelief (unlike 1 Kings 11).",
      "Granted supernatural command over the wind, jinn, and the speech of birds and ants (27:16–22; 34:12–13), and the Queen of Sheba submits with Sulayman “to God, Lord of the worlds” (27:44).",
      "Dies peacefully leaning upon his staff until a termite/earth-creature gnaws through it, revealing his death to the jinn (34:14); the Quran gives no 40-year reign or temple founding date (1012 BC).",
    ],
    beats: [
      {
        label: "Prayer for wisdom & discernment",
        bibleRef: "1Kgs.3.5-28",
        quranRef: "21:78–82",
        note: "Granted extraordinary judicial wisdom—1 Kings recounts two mothers before his throne, while Surah 21 notes his judgment on a trampled crop field.",
      },
      {
        label: "Wonders of kingdom & command",
        bibleRef: "1Kgs.4.29-34",
        quranRef: "27:15–19",
        note: "Renowned for royal breadth and natural wisdom; Surah 27 portrays him understanding birds and smiling at an ant’s warning.",
      },
      {
        label: "Visit of the Queen of Sheba",
        bibleRef: "1Kgs.10.1-13",
        quranRef: "27:22–44",
        note: "The Queen of Sheba marvels at his court’s splendor; in Surah 27:44 she steps into his crystal pavilion and submits to God alongside him.",
      },
    ],
  },
  jonah: {
    quranicName: "Yunus (Dhu’n-Nun)",
    arabicName: "يونس",
    surahRefs: ["37:139–148", "21:87–88", "10:98", "68:48–50"],
    sharedTeachings: [
      "Flees his prophetic assignment aboard a crowded ship, is cast into the sea after lots are drawn, and is swallowed by a great fish.",
      "Prays from the depths of darkness in repentance; God rescues him onto a barren shore and shelters him beneath a spreading gourd/vine.",
      "His people repent sincerely when warned, turning away God’s impending judgment.",
    ],
    distinctions: [
      "Surah 10 is named “Yunus,” and 10:98 highlights his community as the sole ancient nation whose collective repentance averted punishment before it fell.",
      "Yunus’s famous prayer inside the fish—“There is no deity except You; exalted are You! Indeed, I have been of the wrongdoers” (21:87)—becomes a model supplication in distress.",
      "Focuses on patience and repentance rather than the Book of Jonah’s closing anger over the withered plant, and gives no 8th-century Jeroboam II date (770–750 BC).",
    ],
    beats: [
      {
        label: "Fleeing & the storm at sea",
        bibleRef: "Jonah.1.1-17",
        quranRef: "37:139–144",
        note: "Boards a loaded ship fleeing his assignment, is cast overboard when lots fall on him, and is swallowed by a great fish.",
      },
      {
        label: "Prayer from the depths & rescue",
        bibleRef: "Jonah.2.1-10",
        quranRef: "21:87–88",
        note: "Cries out in darkness and is cast onto shore under a spreading gourd/vine (37:145–146; cf. Jonah 4:6).",
      },
      {
        label: "Nineveh’s repentance",
        bibleRef: "Jonah.3.1-10",
        quranRef: "10:98",
        note: "His city turns to God at his preaching, sparing them judgment—singled out in Surah 10:98 as a model of timely belief.",
      },
    ],
  },
  "john-baptist": {
    quranicName: "Yahya",
    arabicName: "يحيى",
    surahRefs: ["3:38–41", "19:2–15", "21:89–90"],
    sharedTeachings: [
      "Miraculously promised to the elderly priest Zechariah and his barren wife in the sanctuary, accompanied by Zechariah’s temporary inability to speak.",
      "Given an unprecedented name and filled with wisdom, devotion, and prophetic calling from youth.",
      "Confirms the coming Word from God (Jesus) as a pure, compassionate witness to righteousness.",
    ],
    distinctions: [
      "Surah 19:7 states his name “Yahya” had never been given to anyone before, and 3:39–40 links Zechariah’s silence specifically to three days of praising God by gesture.",
      "Honored as a major prophet granted scripture/wisdom in childhood (“O Yahya, take the Scripture with determination,” 19:12), without recounting Jordan River baptisms.",
      "The Quran does not narrate his imprisonment or beheading under Herod Antipas, nor any 6 BC–AD 29 dates.",
    ],
  },
  mary: {
    quranicName: "Maryam",
    arabicName: "مريم",
    surahRefs: ["3:35–47", "19:16–34", "21:91", "66:12"],
    sharedTeachings: [
      "Devoted to God in youth, visited by the angel Gabriel (Jibril) announcing the virgin conception of Jesus by God’s Spirit/command.",
      "Questions how she can bear a child since no man has touched her, then submits faithfully to God’s word.",
      "Celebrated as uniquely favored among women and a righteous model of chastity and trust.",
    ],
    distinctions: [
      "Surah 19 is named “Maryam” (the only surah named after a woman), and Maryam is the only woman named by personal name in the Quran (3:42 calls her chosen above the women of all worlds).",
      "Does not feature Joseph of Nazareth or a Bethlehem census journey; instead, Maryam withdraws alone to a palm tree where a stream flows beneath her and fresh dates drop during labor (19:22–26).",
      "Explicitly honored as a truthful woman (siddiqah, 5:75), never as “Mother of God,” since Islamic theology rejects divine sonship.",
    ],
    beats: [
      {
        label: "Chosen & sheltered in youth",
        bibleRef: "Luke.1.26-29",
        quranRef: "3:35–42",
        note: "Honored as favored among women before the annunciation; Surah 3 recalls her youth nourished in the sanctuary.",
      },
      {
        label: "Gabriel’s announcement",
        bibleRef: "Luke.1.30-38",
        quranRef: "19:16–21",
        note: "Maryam asks how she can conceive having known no man, and submits faithfully to God’s creative command.",
      },
      {
        label: "Birth under the palm vs. Bethlehem",
        bibleRef: "Luke.2.1-20",
        quranRef: "19:22–34",
        note: "Luke recounts Bethlehem’s manger and shepherds; Surah 19 depicts Maryam under a desert palm with a spring and fresh dates.",
      },
    ],
  },
  jesus: {
    quranicName: "Isa (al-Masih)",
    arabicName: "عيسى",
    surahRefs: ["3:45–59", "19:16–36", "4:157–159", "4:171–172", "5:110–118"],
    sharedTeachings: [
      "Born of the virgin Mary (Maryam) by God’s direct creative command and titled “the Messiah” (al-Masih) and “a Word from God.”",
      "Performs extraordinary healing miracles—giving sight to the blind, cleansing lepers, and raising the dead by God’s permission.",
      "Calls Israel to worship God alone, teaches compassion and purity, and gathers faithful disciples (al-Hawariyyun).",
    ],
    distinctions: [
      "Core theological divergence: the Quran affirms Isa as a mighty human messenger and prophet, explicitly rejecting his divinity, Trinity doctrines, and status as Son of God (4:171; 5:72–75; 5:116).",
      "Crucifixion and resurrection: Surah 4:157–158 states he was neither killed nor crucified (“it was made to appear so to them”), and instead God raised him up to Himself—directly contrasting with the four Gospels’ Good Friday and Easter narratives.",
      "Includes unique miracles—speaking from the cradle to defend his mother (19:29–33) and breathing life into a clay bird by God’s leave (3:49; 5:110)—and gives no 5 BC or AD 33 dates.",
    ],
    beats: [
      {
        label: "Virgin birth & cradle defense",
        bibleRef: "Matt.1.18-25",
        quranRef: "19:27–34",
        note: "Conceived without a human father by God’s command; Surah 19:30 adds infant Isa speaking from the cradle to vindicate his mother.",
      },
      {
        label: "Miracles of healing by God’s leave",
        bibleRef: "Matt.9.27-35",
        quranRef: "5:110",
        note: "Heals the blind and lepers and raises the dead—proclaimed as divine glory in the Gospels, expressly “by God’s permission” in Surah 5:110.",
      },
      {
        label: "Disciples & the Table Spread",
        bibleRef: "Luke.22.14-20",
        quranRef: "5:111–115",
        note: "Gathers faithful disciples (al-Hawariyyun); Surah 5 recounts their request for a table spread (al-Ma’idah) sent down from heaven.",
      },
      {
        label: "Passion vs. Raising of Isa (Rafa’)",
        bibleRef: "Matt.27.45-54",
        quranRef: "4:157–158",
        note: "Key divergence: the Gospels proclaim crucifixion and tomb resurrection, whereas Surah 4:157–158 states he was not crucified but raised directly to God.",
      },
    ],
  },
  crucifixion: {
    quranicName: "Raising of Isa (Rafa’)",
    arabicName: "رفع عيسى",
    surahRefs: ["4:157–159", "3:55"],
    sharedTeachings: [
      "Both traditions recall conspiracies by opponents in Jerusalem to put Jesus to death.",
      "Both hold that death did not hold the final victory over him and that God vindicated him.",
      "Both look forward to his ultimate eschatological role before the Day of Judgment (4:159).",
    ],
    distinctions: [
      "Surah 4:157 explicitly denies the crucifixion: “They did not kill him, nor did they crucify him, but it was made to appear so to them,” whereas all four Gospels center on Jesus’ death under Pontius Pilate.",
      "Surah 3:55 and 4:158 teach that God rescued Isa and raised him directly into God’s presence without an atoning sacrificial death or three-day tomb resurrection.",
      "The AD 33 (or AD 30) Ussher marker rests on Gospel and Roman chronology; the Quran neither dates the event nor treats it as a substitutionary atonement.",
    ],
  },
  "cain-and-abel": {
    quranicName: "Sons of Adam (Qabil & Habil)",
    arabicName: "ابني آدم",
    surahRefs: ["5:27–31"],
    sharedTeachings: [
      "Two sons of Adam each present a sacrifice to God; one offering is accepted while the other is rejected.",
      "The rejected brother kills the other out of jealousy and resentment, marking humanity’s first murder.",
      "Both texts draw a severe moral lesson about guilt and accountability for innocent blood.",
    ],
    distinctions: [
      "The Quran leaves the two brothers unnamed (later Islamic tradition names them Qabil and Habil) and gives dialogue in which the righteous brother refuses to strike back (5:28).",
      "After the killing, God sends a raven to scratch the earth and show the murderer how to bury his brother’s body (5:31), a detail absent from Genesis 4.",
      "The Quran moves directly to the universal maxim that killing one innocent soul is like killing all humanity (5:32).",
    ],
    beats: [
      {
        label: "Two offerings presented",
        bibleRef: "Gen.4.3-5",
        quranRef: "5:27",
        note: "Both accounts present two brothers bringing offerings, one accepted and one refused, stirring fatal envy.",
      },
      {
        label: "The first murder",
        bibleRef: "Gen.4.8-10",
        quranRef: "5:28–30",
        note: "Genesis moves swiftly to the field and Abel’s blood crying out; Surah 5 records the righteous brother’s refusal to raise his hand in return.",
      },
      {
        label: "Aftermath & burial",
        bibleRef: "Gen.4.11-16",
        quranRef: "5:31",
        note: "Genesis focuses on Cain’s exile and mark; Surah 5 describes a raven teaching him to bury his brother, bringing deep remorse.",
      },
    ],
  },
  "job-person": {
    quranicName: "Ayyub",
    arabicName: "أيوب",
    surahRefs: ["21:83–84", "38:41–44"],
    sharedTeachings: [
      "Remembered as a righteous, deeply patient servant who endures severe physical suffering and family loss without abandoning God.",
      "Calls on God in distress and is graciously restored in health, family, and mercy.",
      "Held up as a model of steadfast endurance under trial.",
    ],
    distinctions: [
      "The Quran recounts Job’s story briefly as a hymn of patience and mercy rather than the long poetic debates with Eliphaz, Bildad, and Zophar found in the biblical book.",
      "Surah 38:42 adds a spring of cool water to bathe in and drink for Ayyub’s healing, and 38:44 mentions an oath resolved mercifully with a bundle of grass.",
      "Neither text attaches a calendar year; the chart’s patriarchal placement around 1900 BC is purely traditional.",
    ],
    beats: [
      {
        label: "Suffering & cry for mercy",
        bibleRef: "Job.2.7-10",
        quranRef: "21:83",
        note: "Both depict Ayyub/Job afflicted yet refusing to curse God, pleading in humility for mercy.",
      },
      {
        label: "Healing & restoration",
        bibleRef: "Job.42.10-17",
        quranRef: "38:42–43",
        note: "God restores Job’s fortunes and household in both accounts; Surah 38:42 describes a miraculous spring bringing relief.",
      },
    ],
  },
  lot: {
    quranicName: "Lut",
    arabicName: "لوط",
    surahRefs: ["7:80–84", "11:77–83", "26:160–175"],
    sharedTeachings: [
      "A contemporary of Abraham who warns a wicked city against immorality and injustice and is rejected by the townspeople.",
      "Angelic messengers visit Abraham and then come to warn and rescue Lot and his household before judgment falls.",
      "The cities are overthrown by fire and stones while Lot’s wife fails to escape and looks/lingers behind.",
    ],
    distinctions: [
      "The Quran explicitly names Lut a prophet and messenger sent to his people with repeated preaching calls (e.g. 26:161–166), whereas Genesis focuses mainly on his kinship with Abraham and his hospitality.",
      "The Quran does not include the Genesis 19:30–38 cave narrative involving Lot’s daughters, upholding prophet-integrity.",
      "Neither account names the year 1897 BC; that marker follows Ussher’s link to the announcement of Isaac.",
    ],
    beats: [
      {
        label: "Angelic visitors & threat",
        bibleRef: "Gen.19.1-11",
        quranRef: "11:77–80",
        note: "Messengers arrive as guests and are threatened by the townspeople; Lut/Lot despairs until the angels reveal their mission.",
      },
      {
        label: "Rescue & overthrow",
        bibleRef: "Gen.19.15-26",
        quranRef: "11:81–83",
        note: "Lot departs at night with his believing household while his wife stays behind and the cities are turned upside down under a rain of stones.",
      },
    ],
  },
  "david-goliath": {
    quranicName: "Dawud & Jalut",
    arabicName: "داوود وجالوت",
    surahRefs: ["2:249–251"],
    sharedTeachings: [
      "A smaller, faithful Israelite force confronts an intimidating champion and army under a king (Saul/Talut).",
      "Against military odds, the young David (Dawud) kills Goliath (Jalut) and God grants victory.",
      "The victory opens the way for David’s kingship and wisdom.",
    ],
    distinctions: [
      "Surah 2:249–251 weaves Saul’s army testing (resembling Gideon’s river test in Judges 7:5–7) directly before the clash with Jalut.",
      "The Quran summarizes David’s victory in a single concise verse (2:251) without the sling, five smooth stones, or Philistine dialogue of 1 Samuel 17.",
      "No calendar year is stated in either text; the 1063 BC pin sits inside Saul’s Ussher reign.",
    ],
    beats: [
      {
        label: "Facing the giant champion",
        bibleRef: "1Sam.17.32-51",
        quranRef: "2:250–251",
        note: "Believers pray for steadiness before confronting Jalut/Goliath, and Dawud/David kills him before receiving kingdom and wisdom.",
      },
    ],
  },
};

export interface ParallelBeatStory {
  id: string;
  title: string;
  quranicName: string;
  beats: ParallelBeat[];
}

const BEAT_STORY_META: readonly { id: string; title: string }[] = [
  { id: "adam", title: "Adam" },
  { id: "noah", title: "Noah" },
  { id: "abraham", title: "Abraham" },
  { id: "joseph", title: "Joseph" },
  { id: "moses", title: "Moses" },
  { id: "david", title: "David" },
  { id: "solomon", title: "Solomon" },
  { id: "jonah", title: "Jonah" },
  { id: "mary", title: "Mary" },
  { id: "jesus", title: "Jesus" },
];

export const PARALLEL_BEAT_STORIES: readonly ParallelBeatStory[] = BEAT_STORY_META.flatMap(
  ({ id, title }) => {
    const entry = QURAN_PARALLELS[id];
    if (!entry?.beats?.length) return [];
    return [{ id, title, quranicName: entry.quranicName, beats: entry.beats }];
  },
);

export function quranParallel(id: string): QuranParallel | undefined {
  return QURAN_PARALLELS[id];
}

export function quranNote(id: string): string | undefined {
  const entry = QURAN_PARALLELS[id];
  if (!entry) return undefined;
  return `${entry.quranicName}: ${entry.sharedTeachings[0]} ${entry.distinctions[0]}`;
}
