export interface JourneyStep {
  recordId: string;
  compareId?: string;
  pinnedYear?: number;
  passageRef?: string;
  zoom?: number;
  lens?: "all" | "quran";
  title: string;
  caption: string;
}

export interface GuidedJourney {
  id: string;
  title: string;
  subtitle: string;
  duration: string;
  steps: JourneyStep[];
}

export const GUIDED_JOURNEYS: readonly GuidedJourney[] = [
  {
    id: "abraham-contemporaries",
    title: "Who Was Alive When Abraham Was Born?",
    subtitle: "Genesis lifespans beside early Mesopotamia and Giza.",
    duration: "1 min",
    steps: [
      {
        recordId: "noah",
        zoom: 0.4,
        title: "Noah lives past the Flood",
        caption:
          "In the Masoretic count, Noah lives 350 years after the Flood—all the way to 1998 BC, only two years before Abraham’s birth on this chart.",
      },
      {
        recordId: "pyramids",
        compareId: "flood",
        title: "Giza pyramids beside 2348 BC",
        caption:
          "Standard Egyptology places Khufu’s Great Pyramid around 2580–2560 BC. The chart leaves both clocks visible instead of quietly moving either one.",
      },
      {
        recordId: "ur",
        title: "Ur III dynasty",
        caption:
          "Southern Mesopotamia’s famous city of Ur flourishes right before Terah leaves “Ur of the Chaldees” in Genesis 11:31.",
      },
      {
        recordId: "abraham",
        pinnedYear: -1996,
        zoom: 0.9,
        title: "Pin 1996 BC — Abraham’s birth",
        caption:
          "Look down the vertical slice at 1996 BC: Shem, Eber, Peleg, and Terah are all still alive on the Genesis 11 line as Abraham enters the story.",
      },
      {
        recordId: "call-of-abraham",
        passageRef: "Gen.12.1-9",
        zoom: 1.4,
        title: "Leaving Haran at 75",
        caption:
          "Abraham’s departure in 1921 BC opens the covenant narrative that runs through Genesis, Exodus, and the rest of the chart.",
      },
    ],
  },
  {
    id: "bible-to-english",
    title: "How the Bible Reached English",
    subtitle: "From Dead Sea scrolls to printed public-domain Bibles.",
    duration: "1 min",
    steps: [
      {
        recordId: "septuagint",
        zoom: 1.2,
        title: "The Greek Septuagint",
        caption:
          "Around 250 BC Jewish scholars in Alexandria begin translating the Torah into Greek—the version the New Testament often quotes.",
      },
      {
        recordId: "qumran",
        zoom: 0.8,
        title: "Dead Sea Scrolls at Qumran",
        caption:
          "Copied between roughly 250 BC and AD 68, these cave manuscripts preserve Hebrew copies of most Old Testament books alongside 1 Enoch.",
      },
      {
        recordId: "vulgate",
        zoom: 1.2,
        title: "Jerome’s Latin Vulgate",
        caption:
          "By about AD 405 Jerome translates much of the Bible into Latin directly from Hebrew and Greek, shaping Western Europe for a millennium.",
      },
      {
        recordId: "wycliffe",
        zoom: 1.6,
        title: "Wycliffe’s manuscript English Bible",
        caption:
          "In the early 1380s John Wycliffe’s circle produces the first complete English Bible—hand-copied from Latin, before the printing press.",
      },
      {
        recordId: "gutenberg",
        zoom: 2.2,
        title: "Gutenberg’s press",
        caption:
          "Movable type in Mainz (c. 1455) makes the Latin Bible reproducible, paving the way for printed Greek and vernacular translations.",
      },
      {
        recordId: "tyndale",
        zoom: 2.2,
        title: "Tyndale’s New Testament",
        caption:
          "Printed in 1526 from Greek, William Tyndale’s phrasing still echoes through the King James Version and modern English Bibles.",
      },
      {
        recordId: "kjv-published",
        zoom: 2.2,
        title: "1611 King James Version",
        caption:
          "Published in the same English generation as Shakespeare’s plays, the KJV anchors English Bible prose for centuries.",
      },
    ],
  },
  {
    id: "exile-and-world",
    title: "Prophets & Empires of the Exile",
    subtitle: "Judah’s fall alongside Babylon, Persia, China, and Greece.",
    duration: "1 min",
    steps: [
      {
        recordId: "jerusalem-falls",
        passageRef: "2Kgs.25.1-21",
        zoom: 2.4,
        title: "Jerusalem falls in 588 BC",
        caption:
          "Nebuchadnezzar breaches the walls and burns Solomon’s temple. Ussher places it at 588 BC; Babylonian studies often favor 587 or 586 BC.",
      },
      {
        recordId: "daniel",
        compareId: "nebuchadnezzar",
        title: "Daniel under Nebuchadnezzar",
        caption:
          "Compare the two spans: Daniel’s exiled ministry runs right across Nebuchadnezzar’s reign and continues into Cyrus’s conquest of Babylon.",
      },
      {
        recordId: "confucius",
        pinnedYear: -539,
        zoom: 2.0,
        title: "539 BC — Babylon falls while Confucius is a boy",
        caption:
          "Cyrus takes Babylon in the same era Confucius teaches in China and shortly before the Buddha’s traditional teaching window in northern India.",
      },
      {
        recordId: "cyrus-cylinder",
        passageRef: "Ezra.1.1-4",
        zoom: 2.4,
        title: "The Cyrus Cylinder",
        caption:
          "This Akkadian clay cylinder documents the real Persian policy of returning displaced peoples and sanctuaries—echoing the world of Ezra 1.",
      },
      {
        recordId: "golden-age-athens",
        compareId: "nehemiah",
        title: "Classical Athens beside Nehemiah",
        caption:
          "While Nehemiah rebuilds Jerusalem’s walls (445 BC), Pericles is building the Parthenon in Athens.",
      },
    ],
  },
  {
    id: "bible-and-quran",
    title: "Shared Figures in the Bible & Quran",
    subtitle: "Switch on the Quran lens to compare shared stories and key splits.",
    duration: "1 min",
    steps: [
      {
        recordId: "adam",
        lens: "quran",
        passageRef: "Gen.2.7",
        zoom: 0.4,
        title: "Adam (Adam)",
        caption:
          "Open the Quranic Parallels tab to compare clay creation, Iblis refusing to bow, and immediate forgiveness without inherited original sin.",
      },
      {
        recordId: "noah",
        lens: "quran",
        passageRef: "Gen.7.6",
        zoom: 0.4,
        title: "Noah (Nuh)",
        caption:
          "Both recount the ark and flood; Surah 11 adds an unbelieving son refusing to board and names Mount Judi as the resting place.",
      },
      {
        recordId: "abraham",
        lens: "quran",
        passageRef: "Gen.12.1-5",
        zoom: 0.8,
        title: "Abraham (Ibrahim)",
        caption:
          "Honored across Judaism, Christianity, and Islam—with shared patriarchs and distinct traditions around Isaac, Ishmael, and the Kaaba.",
      },
      {
        recordId: "moses",
        lens: "quran",
        passageRef: "Exod.14.21-31",
        zoom: 1.0,
        title: "Moses (Musa)",
        caption:
          "The most frequently mentioned prophet in the Quran, recalled across dozens of surahs from Pharaoh’s court to Sinai.",
      },
      {
        recordId: "mary",
        lens: "quran",
        passageRef: "Luke.1.26-55",
        zoom: 2.0,
        title: "Mary (Maryam)",
        caption:
          "The only woman named in the Quran, with an entire chapter (Surah 19) bearing her name and recounting the annunciation.",
      },
      {
        recordId: "jesus",
        lens: "quran",
        passageRef: "Luke.23.33-46",
        zoom: 2.4,
        title: "Jesus (Isa)",
        caption:
          "Revered as Messiah and miraculous prophet in both traditions—with the sharpest divergence over the crucifixion (Surah 4:157).",
      },
    ],
  },
  {
    id: "myths-beside-history",
    title: "Myths, Epics & Monuments Beside Scripture",
    subtitle: "How ancient epics and folklore sit next to dated history.",
    duration: "1 min",
    steps: [
      {
        recordId: "stonehenge",
        compareId: "pyramids",
        title: "Stonehenge & Giza Pyramids",
        caption:
          "Two megalithic worlds overlap for centuries: farmers on Salisbury Plain and pyramid builders along the Nile.",
      },
      {
        recordId: "gilgamesh",
        compareId: "flood",
        title: "Gilgamesh & the Flood",
        caption:
          "Dashed italic styling marks myths and literature. Tablet XI of Gilgamesh preserves a Mesopotamian flood story beside Genesis 6–9.",
      },
      {
        recordId: "homer-epics",
        zoom: 1.4,
        title: "Homer: Iliad & Odyssey",
        caption:
          "Looking back to Bronze Age Troy, the written Greek epics emerge right alongside the First Olympiad (776 BC), Amos, and Jonah.",
      },
      {
        recordId: "beowulf",
        zoom: 1.0,
        title: "Beowulf & Genesis",
        caption:
          "The Old English epic blends Scandinavian monster-lore with scripture—tracing Grendel back to Cain in Genesis 4.",
      },
      {
        recordId: "norse-eddas",
        compareId: "columbus",
        title: "Vinland Sagas before Columbus",
        caption:
          "Norse voyagers reached North America around AD 1000—nearly five centuries before Columbus crossed the Atlantic in 1492.",
      },
    ],
  },
  {
    id: "first-century-world",
    title: "The First-Century World",
    subtitle: "Rome, Judea, Josephus, and Britain during the New Testament.",
    duration: "1 min",
    steps: [
      {
        recordId: "herod",
        zoom: 2.0,
        title: "Herod the Great (37–4 BC)",
        caption:
          "Because Herod dies in 4 BC, traditional calculations including Ussher’s place Jesus’ birth just before that—at 5 BC on this chart.",
      },
      {
        recordId: "pontius-pilate",
        passageRef: "Matt.27.1-26",
        zoom: 2.8,
        title: "Pontius Pilate (AD 26–36)",
        caption:
          "Confirmed by Josephus, Tacitus, and the 1961 Pilate Stone, his term spans both common crucifixion dates (AD 30 and AD 33).",
      },
      {
        recordId: "paul-rome",
        compareId: "boudica",
        title: "Paul in Rome during Boudica’s revolt",
        caption:
          "As Acts closes with Paul under house arrest in Rome (AD 60–62), Queen Boudica burns Roman London on the empire’s northern frontier.",
      },
      {
        recordId: "jerusalem-70",
        compareId: "josephus",
        title: "AD 70 & Flavius Josephus",
        caption:
          "Titus destroys the Second Temple in AD 70. Josephus—eyewitness historian—records the siege, Masada, and early Judea.",
      },
      {
        recordId: "pompeii",
        zoom: 2.6,
        title: "Vesuvius buries Pompeii (AD 79)",
        caption:
          "Just nine years after Jerusalem falls, Mount Vesuvius buries Pompeii—one Roman generation spanning both catastrophes.",
      },
    ],
  },
];

export function journeyById(id: string): GuidedJourney | undefined {
  return GUIDED_JOURNEYS.find((journey) => journey.id === id);
}
