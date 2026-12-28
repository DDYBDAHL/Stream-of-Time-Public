export type JourneyCategory = "bible-study" | "world-history" | "comparative";

export interface JourneyCategoryMeta {
  id: JourneyCategory;
  label: string;
  shortLabel: string;
  description: string;
}

export const JOURNEY_CATEGORIES: readonly JourneyCategoryMeta[] = [
  {
    id: "bible-study",
    label: "Bible Studies",
    shortLabel: "Bible Studies",
    description: "Old & New Testament narrative arcs and covenant themes",
  },
  {
    id: "world-history",
    label: "History & Archaeology",
    shortLabel: "History",
    description: "Empires, inscriptions, manuscripts, and church heritage",
  },
  {
    id: "comparative",
    label: "Scripture & World Traditions",
    shortLabel: "Traditions",
    description: "Quranic parallels, ancient epics, and folklore",
  },
];

export interface JourneyStep {
  recordId: string;
  compareId?: string;
  pinnedYear?: number;
  passageRef?: string;
  zoom?: number;
  lens?: "all" | "quran";
  title: string;
  caption: string;
  studyPrompt?: string;
}

export interface GuidedJourney {
  id: string;
  category: JourneyCategory;
  title: string;
  subtitle: string;
  duration: string;
  steps: JourneyStep[];
}

export const GUIDED_JOURNEYS: readonly GuidedJourney[] = [
  {
    id: "abraham-contemporaries",
    category: "bible-study",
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
        studyPrompt:
          "How does overlapping longevity reshape the way you picture oral memory passing from Noah’s household to Abraham’s generation?",
      },
      {
        recordId: "pyramids",
        compareId: "flood",
        title: "Giza pyramids beside 2348 BC",
        caption:
          "Standard Egyptology places Khufu’s Great Pyramid around 2580–2560 BC. The chart leaves both clocks visible instead of quietly moving either one.",
        studyPrompt:
          "What changes—and what stays the same—when we keep disagreements between chronologies visible rather than smoothing them over?",
      },
      {
        recordId: "ur",
        title: "Ur III dynasty",
        caption:
          "Southern Mesopotamia’s famous city of Ur flourishes right before Terah leaves “Ur of the Chaldees” in Genesis 11:31.",
        studyPrompt:
          "What might it have cost Terah and Abraham to leave a settled urban center for a nomadic promise?",
      },
      {
        recordId: "abraham",
        pinnedYear: -1996,
        zoom: 0.9,
        title: "Pin 1996 BC — Abraham’s birth",
        caption:
          "Look down the vertical slice at 1996 BC: Shem, Eber, Peleg, and Terah are all still alive on the Genesis 11 line as Abraham enters the story.",
        studyPrompt:
          "Read down the 1996 BC vertical line: which overlapping lives or civilizations surprise you most?",
      },
      {
        recordId: "call-of-abraham",
        passageRef: "Gen.12.1-9",
        zoom: 1.4,
        title: "Leaving Haran at 75",
        caption:
          "Abraham’s departure in 1921 BC opens the covenant narrative that runs through Genesis, Exodus, and the rest of the chart.",
        studyPrompt:
          "In Genesis 12:1–3, which promises focus on Abraham’s family and which reach out to all the nations?",
      },
    ],
  },
  {
    id: "exodus-and-egypt",
    category: "bible-study",
    title: "From Joseph to Sinai: Israel & Egypt",
    subtitle: "Patriarchs in Egypt, the Exodus, and covenant law at Sinai.",
    duration: "2 min",
    steps: [
      {
        recordId: "joseph-sold",
        compareId: "hyksos",
        passageRef: "Gen.37.18-28",
        title: "Joseph enters Egypt",
        caption:
          "Ussher places Joseph’s sale to Egypt around 1728 BC, near the rise of the foreign Hyksos rulers in the Nile Delta—one reason historians discuss how a Semitic outsider could rise so high.",
        studyPrompt:
          "How does seeing Joseph’s betrayal beside Egypt’s wider history highlight the tension between human intent and divine providence?",
      },
      {
        recordId: "jacob-to-egypt",
        passageRef: "Gen.46.1-7",
        zoom: 1.4,
        title: "Jacob’s family settles in Goshen",
        caption:
          "In 1706 BC Jacob brings seventy household members into Egypt during famine, fulfilling the promise that God would go down with him and bring Israel back.",
        studyPrompt:
          "Why does God reassure Jacob specifically about leaving Canaan and going to Egypt in Genesis 46:3–4?",
      },
      {
        recordId: "moses",
        passageRef: "Exod.3.1-14",
        zoom: 1.2,
        title: "Moses and the burning bush",
        caption:
          "Raised inside Egypt’s royal orbit yet exiled to Midian for forty years, Moses encounters the God of Abraham, Isaac, and Jacob and asks for God’s name.",
        studyPrompt:
          "What does “I AM WHO I AM” convey to an enslaved people facing the most powerful empire of the day?",
      },
      {
        recordId: "exodus",
        passageRef: "Exod.14.21-31",
        pinnedYear: -1491,
        zoom: 1.6,
        title: "The Exodus (1491 BC Ussher)",
        caption:
          "This chart uses Ussher’s 1491 BC Exodus (1 Kings 6:1 gives 480 years before Solomon’s temple; conservative chronologies often favor 1446 BC, while other scholars propose c. 1260 BC under Ramesses II).",
        studyPrompt:
          "Why do the Exodus and the crossing of the sea become the defining reference point for worship throughout the Old Testament?",
      },
      {
        recordId: "sinai",
        passageRef: "Exod.20.1-17",
        zoom: 1.8,
        title: "Covenant and law at Sinai",
        caption:
          "Notice the order in Exodus 20: God first declares deliverance (“I brought you out of Egypt”) and only then gives the Ten Commandments as the shape of life for a freed people.",
        studyPrompt:
          "How does reading the commandments after rescue—rather than as a way to earn rescue—change how you hear them?",
      },
      {
        recordId: "merneptah",
        compareId: "ramesses-ii",
        title: "Egypt’s Merneptah Stele (c. 1207 BC)",
        caption:
          "Carved under Ramesses II’s successor Merneptah, this victory monument holds the earliest undisputed outside mention of “Israel”—already recognized as a people living in Canaan.",
        studyPrompt:
          "How does this early inscription connect Israel’s biblical story to the archaeological record in Canaan?",
      },
    ],
  },
  {
    id: "judges-to-solomon",
    category: "bible-study",
    title: "From Judges to the United Kingdom",
    subtitle: "Tribal cycles, Ruth, Saul, David’s covenant, and the temple.",
    duration: "2 min",
    steps: [
      {
        recordId: "judge-deborah",
        compareId: "bronze-age-collapse",
        passageRef: "Judg.4.4-16",
        title: "Deborah during a turbulent Bronze Age",
        caption:
          "Israel’s judges span the fragile transition from Late Bronze Age Canaan toward the Iron Age, when major Mediterranean empires weakened or collapsed around 1200–1150 BC.",
        studyPrompt:
          "Why does leadership in Judges repeatedly arise from unexpected people like Deborah, Gideon, or Jephthah?",
      },
      {
        recordId: "ruth-and-boaz",
        passageRef: "Ruth.1.1-18",
        zoom: 1.8,
        title: "Ruth’s loyalty in the days of the judges",
        caption:
          "Set inside the same era of turmoil, Ruth tells a quiet story of faithfulness in Bethlehem—linking a Moabite widow directly into King David’s ancestry.",
        studyPrompt:
          "How does Ruth’s story contrast with the violence and fractured loyalty found in the book of Judges?",
      },
      {
        recordId: "monarchy",
        passageRef: "1Sam.8.4-9",
        zoom: 2.0,
        title: "Israel asks for a king",
        caption:
          "At 1095 BC Samuel warns Israel about what human kings take, yet God permits Saul’s anointing so the tribes move from loose confederation to monarchy.",
        studyPrompt:
          "What anxieties lead Israel to ask to be “like all the other nations,” and where do we feel that same pull?",
      },
      {
        recordId: "david-goliath",
        passageRef: "1Sam.17.1-51",
        zoom: 2.4,
        title: "David faces Goliath",
        caption:
          "The Valley of Elah puts a young shepherd against a Philistine champion at the exact moment Israel is testing whether kingship rests on armor or trust.",
        studyPrompt:
          "What does David say is truly at stake in 1 Samuel 17:45–47—beyond winning a single battle?",
      },
      {
        recordId: "david",
        passageRef: "2Sam.7.8-16",
        zoom: 1.8,
        title: "The covenant with David’s house",
        caption:
          "David wants to build a house for God; instead God promises to build an enduring “house” and throne for David—a promise the prophets and New Testament return to again and again.",
        studyPrompt:
          "How does God’s reversal (“I will build a house for you”) echo the grace shown earlier to Abraham?",
      },
      {
        recordId: "temple",
        passageRef: "1Kgs.8.1-11",
        zoom: 2.4,
        title: "Solomon dedicates the temple",
        caption:
          "Dated at 1012 BC on Ussher’s line (often c. 966–959 BC in modern histories), Solomon’s temple centers Israel’s worship in Jerusalem while confessing that “even the highest heavens cannot contain” God.",
        studyPrompt:
          "Notice the balance in 1 Kings 8: God dwells closely with Israel, yet remains beyond every building. Why hold both truths together?",
      },
    ],
  },
  {
    id: "divided-kingdom-prophets",
    category: "bible-study",
    title: "Divided Kingdom & the Prophets",
    subtitle: "Two kingdoms, Elijah, Amos, Assyria, and Josiah’s reform.",
    duration: "2 min",
    steps: [
      {
        recordId: "division",
        compareId: "shishak",
        passageRef: "1Kgs.12.1-24",
        title: "The kingdom tears in two",
        caption:
          "After Solomon’s heavy labor policies, Rehoboam’s harsh answer fractures Israel into northern Israel and southern Judah. Within years Egypt’s Pharaoh Shishak (Shoshenq I) raids the region.",
        studyPrompt:
          "How did political pride and competing sanctuaries at Bethel and Dan turn a policy dispute into a spiritual crisis?",
      },
      {
        recordId: "carmel",
        compareId: "ahab-person",
        passageRef: "1Kgs.18.17-40",
        title: "Elijah confronts Ahab on Carmel",
        caption:
          "During the Omride dynasty’s ties with Phoenician Baal worship, Elijah challenges Israel to stop “wavering between two opinions.”",
        studyPrompt:
          "Why does Elijah accuse the crowd of divided allegiance rather than outright atheism?",
      },
      {
        recordId: "amos",
        compareId: "jeroboam-ii",
        passageRef: "Amos.5.21-24",
        title: "Amos speaks to prosperity",
        caption:
          "Under Jeroboam II, northern Israel enjoyed wealth and busy festivals—and Amos warned that ritual without justice for the poor rings hollow.",
        studyPrompt:
          "What makes Amos 5:21–24 especially piercing when spoken to a religious and prosperous society?",
      },
      {
        recordId: "samaria-falls",
        compareId: "shalmaneser",
        passageRef: "2Kgs.17.1-6",
        title: "Assyria takes Samaria (721 BC)",
        caption:
          "Shalmaneser V besieges Samaria and Sargon II completes the deportations, ending the northern kingdom just as Hosea and Isaiah warned.",
        studyPrompt:
          "Read 2 Kings 17 alongside Amos: what long-term warning signs went unheeded before 721 BC?",
      },
      {
        recordId: "sennacherib",
        compareId: "hezekiah",
        passageRef: "Isa.37.1-7",
        title: "Hezekiah and Sennacherib (701 BC)",
        caption:
          "Assyrian prisms boast of trapping Hezekiah “like a bird in a cage” in Jerusalem—confirming the siege itself while stopping short of claiming the city fell.",
        studyPrompt:
          "Compare Hezekiah’s response in Isaiah 37 with earlier kings who relied solely on foreign alliances.",
      },
      {
        recordId: "josiah-reform",
        passageRef: "2Kgs.22.3-13",
        zoom: 2.6,
        title: "Finding the Book of the Law",
        caption:
          "A generation before Babylon’s exile, young King Josiah hears the rediscovered scroll during temple repairs and launches Judah’s sharpest covenant renewal.",
        studyPrompt:
          "What does Josiah’s immediate reaction to Scripture show about humility and accountability in leadership?",
      },
    ],
  },
  {
    id: "life-of-jesus",
    category: "bible-study",
    title: "Life & Ministry of Jesus",
    subtitle: "From Bethlehem under Herod through the cross, empty tomb, and Pentecost.",
    duration: "2 min",
    steps: [
      {
        recordId: "jesus-birth",
        compareId: "herod",
        passageRef: "Luke.2.1-20",
        title: "Birth during Herod’s reign (5 BC)",
        caption:
          "Because Herod the Great dies in 4 BC, traditional chronologies place Jesus’ birth just before that—reminding us that “BC/AD” numbering miscounted slightly centuries later.",
        studyPrompt:
          "Notice the contrast Luke draws between Caesar Augustus’s decree and a newborn announced to shepherds. Why does that contrast matter?",
      },
      {
        recordId: "john-baptist",
        passageRef: "Luke.3.1-18",
        zoom: 2.6,
        title: "John prepares the way",
        caption:
          "Luke pins John’s ministry to Tiberius Caesar, Pontius Pilate, Herod Antipas, and Caiaphas—anchoring the Gospel narrative firmly inside named Roman history.",
        studyPrompt:
          "Why does Luke name six political and religious rulers before quoting a single sentence from John?",
      },
      {
        recordId: "baptism",
        passageRef: "Matt.5.1-16",
        zoom: 2.8,
        title: "The Sermon on the Mount",
        caption:
          "From a Galilean hillside, Jesus opens his public teaching by redefining blessing around the poor in spirit, the merciful, and the peacemakers.",
        studyPrompt:
          "Which Beatitude overturns the values of power and status most sharply in your own setting?",
      },
      {
        recordId: "crucifixion",
        compareId: "pontius-pilate",
        passageRef: "Luke.23.33-46",
        title: "Crucifixion under Pontius Pilate",
        caption:
          "Placed at AD 33 on this chart (many historians weigh AD 30 or AD 33), both dates fall cleanly inside Pilate’s verified prefectship of AD 26–36.",
        studyPrompt:
          "In Luke 23, how do Jesus’ words from the cross reframe what triumph and forgiveness look like?",
      },
      {
        recordId: "resurrection",
        passageRef: "Luke.24.1-12",
        zoom: 3.0,
        title: "The empty tomb",
        caption:
          "Every Gospel records women as the first witnesses at the tomb—a striking detail in a first-century setting where women’s testimony was often discounted.",
        studyPrompt:
          "Why do the disciples initially struggle to believe even the exact promises Jesus had already spoken?",
      },
      {
        recordId: "pentecost",
        passageRef: "Acts.2.1-14",
        zoom: 2.8,
        title: "Pentecost in Jerusalem",
        caption:
          "During the pilgrimage festival of Shavuot, Jewish visitors from across the Mediterranean and Parthia hear the message in their own tongues, reversing Babel’s scattering.",
        studyPrompt:
          "How does the story of Pentecost mirror—and undo—the confusion of languages at Babel (Genesis 11)?",
      },
    ],
  },
  {
    id: "paul-mission-letters",
    category: "bible-study",
    title: "Paul’s Journeys & Letters in Context",
    subtitle: "From Stephen’s trial through Romans, house arrest, and 2 Timothy.",
    duration: "2 min",
    steps: [
      {
        recordId: "stephen",
        passageRef: "Acts.7.54-60",
        zoom: 2.8,
        title: "Stephen’s witness",
        caption:
          "Before Paul is an apostle, he stands holding cloaks as Stephen retells Israel’s entire timeline from Abraham to Solomon—and forgives his killers.",
        studyPrompt:
          "How does Stephen’s sweep through Old Testament history prepare the church to step beyond Jerusalem?",
      },
      {
        recordId: "paul-conversion",
        passageRef: "Acts.9.1-19",
        zoom: 2.8,
        title: "On the road to Damascus",
        caption:
          "Dated around AD 35, Saul the Pharisee is turned from persecutor to messenger—sending him back through Syria, Arabia, and Tarsus for years of quiet preparation.",
        studyPrompt:
          "Notice the role of ordinary believers like Ananias. Why is Ananias’s courage essential to Paul’s story?",
      },
      {
        recordId: "jerusalem-council",
        compareId: "james-brother",
        passageRef: "Acts.15.1-29",
        title: "The Jerusalem Council (AD 49)",
        caption:
          "As Gentile churches spread, Peter, Paul, and James the brother of Jesus gather to decide whether newcomers must first become Torah-observant Jews before belonging fully.",
        studyPrompt:
          "How does the council protect both the freedom of the gospel and mutual respect between Jewish and Gentile believers?",
      },
      {
        recordId: "book-rom",
        passageRef: "Rom.8.1-18",
        zoom: 2.8,
        title: "Romans from Corinth (c. AD 57)",
        caption:
          "Writing ahead of a planned visit to Rome and Spain, Paul lays out his fullest synthesis of Israel’s story, justification, the Spirit, and renewed creation.",
        studyPrompt:
          "What does Romans 8 promise about present suffering compared with the hope of renewed creation?",
      },
      {
        recordId: "paul-rome",
        passageRef: "Acts.28.16-31",
        zoom: 2.8,
        title: "House arrest in Rome (AD 60–62)",
        caption:
          "Acts closes with Paul chained to a soldier yet welcoming visitors unhindered—and traditional dating places Ephesians, Philippians, Colossians, and Philemon right here.",
        studyPrompt:
          "Why does Luke end Acts on the open-ended word “unhindered” rather than telling us how Paul’s trial ended?",
      },
      {
        recordId: "apostles-tradition",
        compareId: "nero-fire",
        passageRef: "2Tim.4.6-8",
        title: "Final witness under Nero",
        caption:
          "After Rome’s great fire in AD 64, Nero blames Christians. Early church tradition places both Peter’s and Paul’s martyrdoms in Rome near AD 64–67.",
        studyPrompt:
          "Reading 2 Timothy 4:6–8 beside Nero’s persecution, what gives Paul steadiness at the end of his race?",
      },
    ],
  },
  {
    id: "covenants-eden-to-christ",
    category: "bible-study",
    title: "Covenants from Eden to Christ",
    subtitle: "Trace the single storyline linking Noah, Abraham, Sinai, Jeremiah, and Jesus.",
    duration: "2 min",
    steps: [
      {
        recordId: "fall",
        passageRef: "Gen.3.14-15",
        zoom: 0.8,
        title: "Promise in the garden",
        caption:
          "At the very moment exile from Eden begins, Genesis 3:15 plants the first hint that evil will not hold the last word over humanity’s offspring.",
        studyPrompt:
          "What signs of mercy appear even inside the judgments of Genesis 3?",
      },
      {
        recordId: "flood",
        passageRef: "Gen.9.8-17",
        zoom: 0.8,
        title: "The covenant with Noah & all creation",
        caption:
          "After the Flood, God commits unconditionally to preserve creation’s rhythms—setting a rainbow as a sign not only for Noah’s family, but for every living creature.",
        studyPrompt:
          "Why does God make the Noahic covenant with the entire earth rather than one nation?",
      },
      {
        recordId: "covenant-abraham",
        passageRef: "Gen.15.1-21",
        zoom: 1.4,
        title: "The covenant of promise with Abraham",
        caption:
          "In an ancient ritual of divided animals, God alone passes between the pieces—taking the weight of the promise upon himself so blessing can reach all nations.",
        studyPrompt:
          "How does God’s unilateral promise in Genesis 15 reassure an aging, childless Abraham?",
      },
      {
        recordId: "sinai",
        passageRef: "Exod.19.3-8",
        zoom: 1.8,
        title: "Sinai: a kingdom of priests",
        caption:
          "God calls rescued Israel to become a visible “kingdom of priests and a holy nation”—modeling justice and worship to the surrounding world.",
        studyPrompt:
          "What is a priest’s job? What would it look like for an entire nation to serve that role for others?",
      },
      {
        recordId: "jeremiah",
        passageRef: "Jer.31.31-34",
        zoom: 2.2,
        title: "Jeremiah’s new covenant",
        caption:
          "Watching Judah collapse toward exile, Jeremiah announces a coming covenant written not on stone tablets, but directly on human hearts, joined with full forgiveness.",
        studyPrompt:
          "Compare writing the law on stone (Sinai) with writing it on the heart (Jeremiah 31). What problem does the new covenant solve?",
      },
      {
        recordId: "crucifixion",
        passageRef: "Luke.22.14-20",
        zoom: 2.8,
        title: "The cup of the new covenant",
        caption:
          "At Passover the night before the cross, Jesus explicitly binds the Exodus meal and Jeremiah’s promise together: “This cup is the new covenant in my blood.”",
        studyPrompt:
          "How do all the earlier covenants—Eden, Noah, Abraham, Sinai, David, and Jeremiah—converge around this meal?",
      },
    ],
  },
  {
    id: "wisdom-and-psalms",
    category: "bible-study",
    title: "Psalms & Wisdom in Historical Context",
    subtitle: "Songs and wisdom born in suffering, wilderness, royalty, and exile.",
    duration: "2 min",
    steps: [
      {
        recordId: "job-person",
        passageRef: "Job.38.1-18",
        zoom: 1.2,
        title: "Job and honest lament",
        caption:
          "Often placed in the patriarchal age, Job dismantles easy formulas about suffering—and ends with God answering Job from the whirlwind with awe rather than a cold spreadsheet.",
        studyPrompt:
          "Why does God commend Job’s honest wrestling more than his friends’ tidy theological explanations?",
      },
      {
        recordId: "moses",
        passageRef: "Ps.90.1-12",
        zoom: 1.4,
        title: "Psalm 90: Moses’ prayer in the wilderness",
        caption:
          "Attributed to Moses, the oldest psalm in the Psalter holds God’s eternity against fleeting human years: “Teach us to number our days.”",
        studyPrompt:
          "How might wandering in the wilderness shape Moses’ sense of time in Psalm 90?",
      },
      {
        recordId: "absalom-revolt",
        passageRef: "Ps.3.1-8",
        zoom: 2.2,
        title: "Psalm 3: fleeing Absalom",
        caption:
          "Psalm 3’s superscription ties it straight to David’s flight from his own son Absalom (2 Samuel 15)—turning real political heartbreak into a morning song of trust.",
        studyPrompt:
          "Notice how David sleeps soundly (v. 5) before the danger is resolved. Where does that stillness come from?",
      },
      {
        recordId: "solomon",
        passageRef: "Prov.3.1-12",
        zoom: 2.0,
        title: "Solomon’s wisdom tradition",
        caption:
          "Proverbs blends everyday craft, speech, finances, and family life with “the fear of the LORD”—echoing the wider ancient Near Eastern wisdom world while centering on Israel’s God.",
        studyPrompt:
          "In Proverbs 3:5–6, what does trusting God “with all your heart” look like in practical decisions?",
      },
      {
        recordId: "jerusalem-falls",
        passageRef: "Ps.137.1-6",
        zoom: 2.4,
        title: "By the rivers of Babylon",
        caption:
          "When Jerusalem fell in 588/586 BC, exiles struggled to sing Zion’s songs on foreign soil. Psalm 137 preserves grief without censoring how raw exile felt.",
        studyPrompt:
          "Why did Israel preserve raw prayers of sorrow and anger inside its permanent songbook?",
      },
      {
        recordId: "return",
        passageRef: "Ps.126.1-6",
        zoom: 2.2,
        title: "Song of Ascents: returning like dreamers",
        caption:
          "After Cyrus’s decree in 536 BC, pilgrims sang Psalm 126 on the road back up to Jerusalem—remembering past joy while still asking God to finish restoring their fortunes.",
        studyPrompt:
          "How does Psalm 126 help you pray in the middle stage—after one breakthrough, yet before everything feels whole?",
      },
    ],
  },
  {
    id: "bible-to-english",
    category: "world-history",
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
        studyPrompt:
          "Why was translating the Hebrew Scriptures into everyday Greek so pivotal for spreading the story beyond Judea?",
      },
      {
        recordId: "qumran",
        zoom: 0.8,
        title: "Dead Sea Scrolls at Qumran",
        caption:
          "Copied between roughly 250 BC and AD 68, these cave manuscripts preserve Hebrew copies of most Old Testament books alongside 1 Enoch.",
        studyPrompt:
          "How do manuscripts hidden for two millennia deepen our confidence—and clarify minor copying differences?",
      },
      {
        recordId: "vulgate",
        zoom: 1.2,
        title: "Jerome’s Latin Vulgate",
        caption:
          "By about AD 405 Jerome translates much of the Bible into Latin directly from Hebrew and Greek, shaping Western Europe for a millennium.",
        studyPrompt:
          "What began as a translation into common Latin (“vulgate”) eventually became inaccessible to ordinary readers. What lesson does that carry?",
      },
      {
        recordId: "wycliffe",
        zoom: 1.6,
        title: "Wycliffe’s manuscript English Bible",
        caption:
          "In the early 1380s John Wycliffe’s circle produces the first complete English Bible—hand-copied from Latin, before the printing press.",
        studyPrompt:
          "How did hand-copying affect who could actually read or afford an English Bible in the 1380s?",
      },
      {
        recordId: "gutenberg",
        zoom: 2.2,
        title: "Gutenberg’s press",
        caption:
          "Movable type in Mainz (c. 1455) makes the Latin Bible reproducible, paving the way for printed Greek and vernacular translations.",
        studyPrompt:
          "Compare the impact of movable type in 1455 with digital access to Scripture in multiple translations today.",
      },
      {
        recordId: "tyndale",
        zoom: 2.2,
        title: "Tyndale’s New Testament",
        caption:
          "Printed in 1526 from Greek, William Tyndale’s phrasing still echoes through the King James Version and modern English Bibles.",
        studyPrompt:
          "What risks did translators like Tyndale take so ordinary people could read the text in their own language?",
      },
      {
        recordId: "kjv-published",
        zoom: 2.2,
        title: "1611 King James Version",
        caption:
          "Published in the same English generation as Shakespeare’s plays, the KJV anchors English Bible prose for centuries.",
        studyPrompt:
          "Try comparing a familiar verse across BSB, WEB, ASV, and KJV—what nuances stand out?",
      },
    ],
  },
  {
    id: "exile-and-world",
    category: "world-history",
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
        studyPrompt:
          "Imagine losing land, king, and temple in a single generation. What would keep faith alive in exile?",
      },
      {
        recordId: "daniel",
        compareId: "nebuchadnezzar",
        title: "Daniel under Nebuchadnezzar",
        caption:
          "Compare the two spans: Daniel’s exiled ministry runs right across Nebuchadnezzar’s reign and continues into Cyrus’s conquest of Babylon.",
        studyPrompt:
          "How did Daniel practice both public integrity and faithful dissent inside an empire that wasn’t his home?",
      },
      {
        recordId: "confucius",
        pinnedYear: -539,
        zoom: 2.0,
        title: "539 BC — Babylon falls while Confucius is a boy",
        caption:
          "Cyrus takes Babylon in the same era Confucius teaches in China and shortly before the Buddha’s traditional teaching window in northern India.",
        studyPrompt:
          "Why did the 6th–5th centuries BC spark major moral, philosophical, and spiritual turning points across multiple continents at once?",
      },
      {
        recordId: "cyrus-cylinder",
        passageRef: "Ezra.1.1-4",
        zoom: 2.4,
        title: "The Cyrus Cylinder",
        caption:
          "This Akkadian clay cylinder documents the real Persian policy of returning displaced peoples and sanctuaries—echoing the world of Ezra 1.",
        studyPrompt:
          "How does reading imperial policy alongside Ezra 1 shape your view of how ordinary history and Scripture intersect?",
      },
      {
        recordId: "golden-age-athens",
        compareId: "nehemiah",
        title: "Classical Athens beside Nehemiah",
        caption:
          "While Nehemiah rebuilds Jerusalem’s walls (445 BC), Pericles is building the Parthenon in Athens.",
        studyPrompt:
          "Picture two very different building projects happening in 445 BC—a small rebuilt city wall and Athens’s marble crown.",
      },
    ],
  },
  {
    id: "archaeology-and-scripture",
    category: "world-history",
    title: "Stones & Scrolls: Archaeology & Scripture",
    subtitle: "Inscriptions and discoveries that anchor the biblical world.",
    duration: "2 min",
    steps: [
      {
        recordId: "hammurabi",
        compareId: "abraham",
        title: "Code of Hammurabi (1792–1750 BC)",
        caption:
          "Babylon’s famous law stele illuminates the world of contracts, household inheritance, and justice surrounding Genesis’s patriarchal generation.",
        studyPrompt:
          "How does reading ancient Near Eastern law help highlight what is similar—and what is distinct—in biblical law?",
      },
      {
        recordId: "merneptah",
        compareId: "judges-era",
        title: "Merneptah Stele (c. 1207 BC)",
        caption:
          "This black granite victory stele records Pharaoh Merneptah boasting about campaigns in Canaan and explicitly names “Israel”—our earliest extra-biblical reference.",
        studyPrompt:
          "What does it mean that an enemy monument names Israel as a people rather than a walled city?",
      },
      {
        recordId: "tel-dan-stele",
        compareId: "david",
        passageRef: "2Kgs.8.28-29",
        title: "Tel Dan & Mesha Steles (c. 840 BC)",
        caption:
          "Two neighboring stone inscriptions confirm Moab’s King Mesha and mention the “House of David”—showing David’s dynasty was recognized outside Judah within two centuries.",
        studyPrompt:
          "Why is an inscription by an Aramean rival considered strong corroboration for the “House of David”?",
      },
      {
        recordId: "sennacherib",
        passageRef: "2Kgs.18.13-16",
        zoom: 2.6,
        title: "Sennacherib’s Prism (701 BC)",
        caption:
          "Assyria’s annals list the heavy tribute paid by Hezekiah and the siege of Jerusalem, matching the backdrop of 2 Kings 18–19 from Assyria’s perspective.",
        studyPrompt:
          "Notice what ancient kings brag about—and what they leave unsaid—when comparing Assyria’s prism with 2 Kings.",
      },
      {
        recordId: "cyrus-cylinder",
        passageRef: "Ezra.1.1-4",
        zoom: 2.4,
        title: "The Cyrus Cylinder (c. 539 BC)",
        caption:
          "Rather than forcing assimilation, Cyrus promotes restoring local temples and returning captives—the very political climate behind Judah’s return from Babylon.",
        studyPrompt:
          "How can archaeology clarify a biblical text’s setting without needing to replace faith or overstate proof?",
      },
      {
        recordId: "qumran",
        passageRef: "Isa.53.1-6",
        zoom: 1.6,
        title: "The Great Isaiah Scroll at Qumran",
        caption:
          "Among the Dead Sea Scrolls stands a nearly complete Hebrew copy of Isaiah from over a century before Christ—showing remarkable continuity with later medieval copies.",
        studyPrompt:
          "Read Isaiah 53:1–6 knowing this exact chapter was copied in caves near Qumran before the first century.",
      },
    ],
  },
  {
    id: "first-century-world",
    category: "world-history",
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
        studyPrompt:
          "How did living under a Roman-backed client king shape Jewish hopes for a Messiah?",
      },
      {
        recordId: "pontius-pilate",
        passageRef: "Matt.27.1-26",
        zoom: 2.8,
        title: "Pontius Pilate (AD 26–36)",
        caption:
          "Confirmed by Josephus, Tacitus, and the 1961 Pilate Stone, his term spans both common crucifixion dates (AD 30 and AD 33).",
        studyPrompt:
          "What pressures do Roman governors balance in Matthew 27 when justice collides with keeping imperial peace?",
      },
      {
        recordId: "paul-rome",
        compareId: "boudica",
        title: "Paul in Rome during Boudica’s revolt",
        caption:
          "As Acts closes with Paul under house arrest in Rome (AD 60–62), Queen Boudica burns Roman London on the empire’s northern frontier.",
        studyPrompt:
          "How did Roman roads, peace, and turmoil simultaneously help and threaten the early spread of the gospel?",
      },
      {
        recordId: "jerusalem-70",
        compareId: "josephus",
        title: "AD 70 & Flavius Josephus",
        caption:
          "Titus destroys the Second Temple in AD 70. Josephus—eyewitness historian—records the siege, Masada, and early Judea.",
        studyPrompt:
          "How does AD 70 reshape Jewish life and early Christian interpretation of Jesus’ warnings in Luke 21?",
      },
      {
        recordId: "pompeii",
        zoom: 2.6,
        title: "Vesuvius buries Pompeii (AD 79)",
        caption:
          "Just nine years after Jerusalem falls, Mount Vesuvius buries Pompeii—one Roman generation spanning both catastrophes.",
        studyPrompt:
          "What does Pompeii’s preserved daily life tell us about the cities where early Christians lived and worshipped?",
      },
    ],
  },
  {
    id: "early-church-to-reformation",
    category: "world-history",
    title: "Early Church to the Reformation",
    subtitle: "Councils, Augustine, the East-West Schism, Wycliffe, Hus, and Luther.",
    duration: "2 min",
    steps: [
      {
        recordId: "milan",
        compareId: "nicaea",
        title: "From persecution to Nicaea (AD 313–325)",
        caption:
          "Just a decade after Diocletian’s persecution, Constantine’s Edict of Milan legalizes Christianity, opening the way for the Council of Nicaea to articulate the Nicene Creed.",
        studyPrompt:
          "What gifts—and what new temptations—came to the church once it moved from persecuted minority to imperial favor?",
      },
      {
        recordId: "augustine",
        compareId: "rome-sack-410",
        title: "Augustine writes City of God",
        caption:
          "When Visigoths sack Rome in AD 410, critics blame Christians. Augustine replies that earthly empires rise and fall, while God’s city outlasts them all.",
        studyPrompt:
          "Where do people still tie the fate of faith too tightly to the stability of one nation or culture?",
      },
      {
        recordId: "schism-1054",
        zoom: 1.4,
        title: "The East–West Schism (1054)",
        caption:
          "Centuries of linguistic, liturgical, and political drift culminate in mutual excommunications dividing Eastern Orthodoxy and Roman Catholicism.",
        studyPrompt:
          "How did geography, language (Greek vs. Latin), and authority disputes gradually widen a theological rift?",
      },
      {
        recordId: "hus",
        compareId: "wycliffe",
        title: "Wycliffe and Jan Hus",
        caption:
          "A full century before Luther, Oxford scholar John Wycliffe and Bohemian reformer Jan Hus pressed for vernacular Scripture and reform—paying a steep cost.",
        studyPrompt:
          "Why does remembering reformers before Luther change how we see the Protestant Reformation?",
      },
      {
        recordId: "luther",
        compareId: "erasmus-nt",
        title: "Erasmus’s Greek NT & Luther (1516–1517)",
        caption:
          "Erasmus’s 1516 printed Greek New Testament gave scholars fresh access to the original text—one year before Luther posted his Ninety-Five Theses in Wittenberg.",
        studyPrompt:
          "How did renewed access to Greek and Hebrew sources fuel debates over authority and grace?",
      },
      {
        recordId: "calvin-institutes",
        compareId: "trent",
        title: "Calvin’s Institutes & Council of Trent",
        caption:
          "Across Europe, systematic Protestant theology (Calvin, 1536) and Catholic renewal and definition (Trent, 1545–1563) permanently reshape Western Christianity.",
        studyPrompt:
          "What core convictions did both sides share, and which disagreements drove them apart?",
      },
    ],
  },
  {
    id: "bible-and-quran",
    category: "comparative",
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
        studyPrompt:
          "How does each tradition’s view of Adam’s fall shape what it believes humanity needs most?",
      },
      {
        recordId: "noah",
        lens: "quran",
        passageRef: "Gen.7.6",
        zoom: 0.4,
        title: "Noah (Nuh)",
        caption:
          "Both recount the ark and flood; Surah 11 adds an unbelieving son refusing to board and names Mount Judi as the resting place.",
        studyPrompt:
          "What themes do Genesis and Surah 11 emphasize in common about warning, patience, and rescue?",
      },
      {
        recordId: "abraham",
        lens: "quran",
        passageRef: "Gen.12.1-5",
        zoom: 0.8,
        title: "Abraham (Ibrahim)",
        caption:
          "Honored across Judaism, Christianity, and Islam—with shared patriarchs and distinct traditions around Isaac, Ishmael, and the Kaaba.",
        studyPrompt:
          "Why does Abraham stand as such a central ancestor across three distinct faiths?",
      },
      {
        recordId: "moses",
        lens: "quran",
        passageRef: "Exod.14.21-31",
        zoom: 1.0,
        title: "Moses (Musa)",
        caption:
          "The most frequently mentioned prophet in the Quran, recalled across dozens of surahs from Pharaoh’s court to Sinai.",
        studyPrompt:
          "Compare how Exodus and the Quran portray Moses’ courage before Pharaoh and his dependence on God.",
      },
      {
        recordId: "mary",
        lens: "quran",
        passageRef: "Luke.1.26-55",
        zoom: 2.0,
        title: "Mary (Maryam)",
        caption:
          "The only woman named in the Quran, with an entire chapter (Surah 19) bearing her name and recounting the annunciation.",
        studyPrompt:
          "What similarities and differences stand out when reading Luke 1 alongside Surah 19’s portrait of Mary?",
      },
      {
        recordId: "jesus",
        lens: "quran",
        passageRef: "Luke.23.33-46",
        zoom: 2.4,
        title: "Jesus (Isa)",
        caption:
          "Revered as Messiah and miraculous prophet in both traditions—with the sharpest divergence over the crucifixion (Surah 4:157).",
        studyPrompt:
          "Why is it helpful to honor both the deep shared reverence and the unmistakable theological differences here?",
      },
    ],
  },
  {
    id: "myths-beside-history",
    category: "comparative",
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
        studyPrompt:
          "What do monumental stone projects across distant cultures suggest about human longing to mark time and memory?",
      },
      {
        recordId: "gilgamesh",
        compareId: "flood",
        title: "Gilgamesh & the Flood",
        caption:
          "Dashed italic styling marks myths and literature. Tablet XI of Gilgamesh preserves a Mesopotamian flood story beside Genesis 6–9.",
        studyPrompt:
          "Compare the character and motives of the gods in Gilgamesh’s flood with God’s covenant in Genesis 9.",
      },
      {
        recordId: "homer-epics",
        zoom: 1.4,
        title: "Homer: Iliad & Odyssey",
        caption:
          "Looking back to Bronze Age Troy, the written Greek epics emerge right alongside the First Olympiad (776 BC), Amos, and Jonah.",
        studyPrompt:
          "How does placing Homer beside Amos and Jonah shift your sense of ancient Mediterranean history?",
      },
      {
        recordId: "beowulf",
        zoom: 1.0,
        title: "Beowulf & Genesis",
        caption:
          "The Old English epic blends Scandinavian monster-lore with scripture—tracing Grendel back to Cain in Genesis 4.",
        studyPrompt:
          "Notice how later storytellers wove biblical symbols into their own cultural legends. Where do we still see that today?",
      },
      {
        recordId: "norse-eddas",
        compareId: "columbus",
        title: "Vinland Sagas before Columbus",
        caption:
          "Norse voyagers reached North America around AD 1000—nearly five centuries before Columbus crossed the Atlantic in 1492.",
        studyPrompt:
          "How do saga memories and archaeology together complicate a single-hero version of history?",
      },
    ],
  },
  {
    id: "creation-to-babel",
    category: "bible-study",
    title: "Primeval History: Creation to Babel",
    subtitle: "Genesis 1–11 from ordered creation through the Flood and scattered tongues.",
    duration: "2 min",
    steps: [
      {
        recordId: "creation",
        passageRef: "Gen.1.1-31",
        zoom: 0.5,
        title: "Creation’s ordered goodness",
        caption:
          "Genesis 1 opens not with cosmic battle, but with a peaceful Creator speaking light, sky, sea, and life into being—declaring it “very good.”",
        studyPrompt:
          "Read Genesis 1 alongside ancient creation myths: what stands out about humanity being called God’s image-bearers?",
      },
      {
        recordId: "fall",
        passageRef: "Gen.3.1-15",
        zoom: 0.8,
        title: "Exile from the garden",
        caption:
          "A grasped claim to define good and evil alone fractures trust between God, humanity, and creation—yet mercy still clothes and promises.",
        studyPrompt:
          "Notice the first question God asks in the Bible: “Where are you?” Why seek rather than strike immediately?",
      },
      {
        recordId: "cain-and-abel",
        passageRef: "Gen.4.1-16",
        zoom: 0.8,
        title: "Violence outside Eden",
        caption:
          "Just one generation after Eden, unchecked resentment leads to the first murder—and God warns Cain that sin “crouches at the door.”",
        studyPrompt:
          "How does Cain’s deflection (“Am I my brother’s keeper?”) echo the blame-shifting of Genesis 3?",
      },
      {
        recordId: "enoch-taken",
        compareId: "methuselah",
        passageRef: "Gen.5.21-24",
        title: "Enoch breaks the death refrain",
        caption:
          "Through Genesis 5’s drumbeat of “and then he died,” Enoch quietly interrupts the pattern: he walked faithfully with God and was taken.",
        studyPrompt:
          "Why does a genealogy pausing for just four short verses on Enoch leave such a lasting impression?",
      },
      {
        recordId: "flood",
        compareId: "gilgamesh",
        passageRef: "Gen.6.9-22",
        title: "Noah’s ark beside Gilgamesh",
        caption:
          "Flood memories echo across ancient Mesopotamia, yet Genesis centers moral grief, faithfulness, and an enduring covenant to preserve life.",
        studyPrompt:
          "What changes when the flood story ends with God’s covenant promise rather than divine annoyance?",
      },
      {
        recordId: "babel",
        compareId: "ur",
        passageRef: "Gen.11.1-9",
        title: "Babel & early Mesopotamia",
        caption:
          "A brick tower built to “make a name for ourselves” echoes Mesopotamia’s ziggurats—closing primeval history right before God promises Abraham a name by grace.",
        studyPrompt:
          "Compare humanity striving to make a name in Genesis 11 with God freely promising a great name in Genesis 12:2.",
      },
    ],
  },
  {
    id: "kings-and-prophets-judah",
    category: "bible-study",
    title: "Judah’s Last Century: Hezekiah to Exile",
    subtitle: "Reform, backsliding, Isaiah, Jeremiah, Habakkuk, and the road to Babylon.",
    duration: "2 min",
    steps: [
      {
        recordId: "hezekiah",
        compareId: "isaiah",
        passageRef: "2Kgs.18.1-8",
        title: "Hezekiah and Isaiah",
        caption:
          "Watching Assyria swallow northern Israel, Hezekiah removes rival shrines and leans on Isaiah’s counsel during the 701 BC crisis.",
        studyPrompt:
          "What sustained Hezekiah’s reform when Assyria looked invincible from every wall of Jerusalem?",
      },
      {
        recordId: "manasseh",
        passageRef: "2Kgs.21.1-16",
        zoom: 2.4,
        title: "Manasseh’s long reversal",
        caption:
          "Judah’s longest-reigning king (55 years) reverses his father’s reforms and fills Jerusalem with injustice—a sharp contrast with Chronicles’ later note of repentance.",
        studyPrompt:
          "Compare 2 Kings 21 with 2 Chronicles 33: how do the two accounts show both heavy consequences and surprising mercy?",
      },
      {
        recordId: "josiah-reform",
        compareId: "zephaniah",
        passageRef: "2Kgs.23.1-25",
        title: "Josiah & Zephaniah’s renewal",
        caption:
          "Guided by the rediscovered Law and prophets like Zephaniah and young Jeremiah, Josiah leads Judah’s most sweeping Passover renewal since the judges.",
        studyPrompt:
          "Why does genuine renewal touch everyday worship, justice, and memory all at once?",
      },
      {
        recordId: "carchemish",
        compareId: "neco",
        passageRef: "Jer.46.1-12",
        title: "Battle of Carchemish (605 BC)",
        caption:
          "Nebuchadnezzar shatters Egypt’s power under Pharaoh Neco at Carchemish, shifting Judah abruptly from Egyptian orbit to Babylonian rule.",
        studyPrompt:
          "How did a distant battle on the Euphrates completely reshape daily life in Jerusalem?",
      },
      {
        recordId: "habakkuk",
        compareId: "nebuchadnezzar",
        passageRef: "Hab.1.1-13",
        title: "Habakkuk questions Babylon’s rise",
        caption:
          "Habakkuk asks how God can confront Judah’s injustice using an even fiercer empire—receiving the reply that “the righteous will live by faith.”",
        studyPrompt:
          "How does Scripture invite honest questions like Habakkuk’s without letting cynicism win?",
      },
      {
        recordId: "jerusalem-falls",
        compareId: "jeremiah",
        passageRef: "Lam.3.19-26",
        title: "Mercies amid the ashes",
        caption:
          "As Jerusalem burns, Jeremiah refuses shallow optimism—yet right at the center of Lamentations declares, “Great is your faithfulness.”",
        studyPrompt:
          "Notice Lamentations 3:21: hope grows when grief remembers specific mercies instead of denying loss.",
      },
    ],
  },
  {
    id: "return-and-rebuilding",
    category: "bible-study",
    title: "Return from Exile: Cyrus to Malachi",
    subtitle: "Babylon’s fall, Second Temple, Esther, Ezra, Nehemiah, and renewed hope.",
    duration: "2 min",
    steps: [
      {
        recordId: "babylon-falls",
        compareId: "cyrus",
        passageRef: "Dan.5.25-31",
        title: "Babylon falls to Cyrus (539 BC)",
        caption:
          "Overnight, Persia topples Babylon’s proud dynasty—setting up the decree Isaiah had envisioned and Jeremiah had numbered.",
        studyPrompt:
          "Compare Babylon’s banquet in Daniel 5 with the quiet turnaround outside its walls.",
      },
      {
        recordId: "return",
        compareId: "zerubbabel",
        passageRef: "Ezra.1.1-11",
        title: "Zerubbabel leads the first return",
        caption:
          "Roughly fifty thousand exiles carry temple vessels back across the desert to a ruined homeland—much smaller than the old kingdom, yet alive with promise.",
        studyPrompt:
          "What courage did it take to trade established homes in Babylon for rebuilding from rubble?",
      },
      {
        recordId: "haggai",
        compareId: "second-temple",
        passageRef: "Hag.1.1-15",
        title: "Haggai sparks the Second Temple",
        caption:
          "When discouragement and economic worry stalled work for sixteen years, Haggai and Zechariah called the community to prioritize worship and promised greater glory ahead.",
        studyPrompt:
          "Where do small beginnings tempt people to give up before faithful work is finished?",
      },
      {
        recordId: "esther",
        compareId: "xerxes",
        passageRef: "Esth.4.10-17",
        title: "Esther in Persia’s court",
        caption:
          "Meanwhile, many Jews remained dispersed across Persia. Under Xerxes I (Ahasuerus), Esther’s courage preserves the entire community from destruction.",
        studyPrompt:
          "Notice Esther never mentions God’s name directly—yet providence quietly steers every twist.",
      },
      {
        recordId: "ezra-mission",
        compareId: "artaxerxes",
        passageRef: "Ezra.7.6-10",
        title: "Ezra teaches the Law",
        caption:
          "Backed by Artaxerxes I, Ezra sets his heart to study, practice, and teach Scripture so the returned community rediscovers who it is.",
        studyPrompt:
          "Look at Ezra 7:10’s three-step rhythm: study, do, then teach. Why does the order matter?",
      },
      {
        recordId: "nehemiah-wall",
        compareId: "malachi",
        passageRef: "Neh.6.1-16",
        title: "Walls rebuilt & Malachi’s horizon",
        caption:
          "Jerusalem’s walls rise in fifty-two days despite opposition, closing Old Testament history as Malachi points forward toward a coming dawn.",
        studyPrompt:
          "How did rebuilding physical walls and renewing everyday faithfulness depend on each other?",
      },
    ],
  },
  {
    id: "between-the-testaments",
    category: "bible-study",
    title: "Between the Testaments: Alexander to Herod",
    subtitle: "Four pivotal centuries that shaped the world Jesus stepped into.",
    duration: "2 min",
    steps: [
      {
        recordId: "alexander",
        passageRef: "Dan.8.1-8",
        zoom: 1.6,
        title: "Alexander sweeps across the East",
        caption:
          "Greek language and city culture spread from Egypt to India—creating the common Koine Greek that later carries the New Testament across the Mediterranean.",
        studyPrompt:
          "How did Greek becoming the shared second language prepare the stage for the Gospels and Paul’s letters?",
      },
      {
        recordId: "septuagint",
        compareId: "library-alexandria",
        title: "The Septuagint in Alexandria",
        caption:
          "Jewish scholars translate Hebrew Scripture into Greek in the same intellectual city famous for the Library of Alexandria.",
        studyPrompt:
          "What changes when Scripture crosses from a temple language into the everyday tongue of travelers and seekers?",
      },
      {
        recordId: "maccabees",
        passageRef: "Dan.11.31-35",
        zoom: 2.0,
        title: "The Maccabean Revolt (167–164 BC)",
        caption:
          "When Antiochus IV desecrates Jerusalem’s temple, Jewish resistance wins freedom and rededicates the altar—remembered each year at Hanukkah.",
        studyPrompt:
          "How did memories of resisting foreign kings shape first-century expectations of a conquering Messiah?",
      },
      {
        recordId: "qumran",
        compareId: "1-enoch",
        title: "Qumran, Dead Sea Scrolls & 1 Enoch",
        caption:
          "Communities near the Dead Sea withdrew into the desert, copying biblical scrolls and writings like 1 Enoch while eagerly awaiting God’s renewal.",
        studyPrompt:
          "What does the variety of voices at Qumran show about Jewish longing right before John the Baptist?",
      },
      {
        recordId: "pompey",
        compareId: "fall-roman-republic",
        title: "Pompey brings Rome into Judea (63 BC)",
        caption:
          "Amid civil war among Judea’s own rulers, Rome steps in as the decisive power—staying through Julius Caesar, Augustus, and the Gospels.",
        studyPrompt:
          "Imagine growing up in Galilee knowing Roman taxes, troops, and roads framed every village horizon.",
      },
      {
        recordId: "herod-temple",
        compareId: "herod",
        passageRef: "John.2.13-22",
        title: "Herod’s gleaming Second Temple",
        caption:
          "Herod the Great massively expands the Jerusalem temple complex—the very courts where Jesus teaches, heals, and warns of its future fall.",
        studyPrompt:
          "Notice the awe of the disciples looking at Herod’s stones beside Jesus’ teaching about a deeper temple.",
      },
    ],
  },
  {
    id: "women-of-scripture-timeline",
    category: "bible-study",
    title: "Women Across the Biblical Timeline",
    subtitle: "Six turning points from Eden and the judges to Esther and the Annunciation.",
    duration: "2 min",
    steps: [
      {
        recordId: "eve-created",
        passageRef: "Gen.2.18-25",
        zoom: 0.8,
        title: "Eve: “mother of all living”",
        caption:
          "Genesis 2 describes woman as an equal ally (“ezer,” the same word often used for God’s own rescuing help) sharing humanity’s vocation.",
        studyPrompt:
          "How does knowing the Hebrew word behind “helper” is used for God himself reshape how you read Genesis 2?",
      },
      {
        recordId: "sarah",
        compareId: "abraham",
        passageRef: "Gen.18.9-15",
        title: "Sarah & delayed promise",
        caption:
          "Through decades of waiting, laughter, and imperfection, Sarah stands alongside Abraham as matriarch of the covenant family.",
        studyPrompt:
          "Why does Scripture record Sarah’s honest laughter before naming her son Isaac (“he laughs”)?",
      },
      {
        recordId: "judge-deborah",
        passageRef: "Judg.4.4-10",
        zoom: 1.8,
        title: "Deborah judges Israel",
        caption:
          "Sitting beneath her palm tree in the hill country of Ephraim, Deborah offers prophetic wisdom and rallies Israel during a season of oppression.",
        studyPrompt:
          "What stands out about Deborah’s calm steadiness when Barak hesitates to march alone?",
      },
      {
        recordId: "ruth-and-boaz",
        compareId: "david",
        passageRef: "Ruth.4.13-17",
        title: "Ruth enters David’s line",
        caption:
          "A Moabite widow chooses costly loyalty to Naomi and Bethlehem—becoming King David’s great-grandmother and entering the Gospel genealogy.",
        studyPrompt:
          "What does Ruth’s story say about kindness and outsiders inside God’s larger timetable?",
      },
      {
        recordId: "esther-person",
        compareId: "xerxes",
        passageRef: "Esth.4.13-16",
        title: "Esther risks the throne",
        caption:
          "Inside Persia’s empire, Esther exchanges silence for courageous advocacy—saving her people at the risk of her own life.",
        studyPrompt:
          "Notice Esther asks her community to fast alongside her. Why does courage rarely grow in isolation?",
      },
      {
        recordId: "mary",
        compareId: "jesus-birth",
        passageRef: "Luke.1.46-55",
        title: "Mary’s song in Nazareth",
        caption:
          "In a Galilean village under Roman rule, young Mary echoes Hannah’s ancient song—welcoming God’s promise to lift the humble.",
        studyPrompt:
          "How does Mary’s Magnificat weave together the hopes of Abraham, Sarah, Hannah, and the prophets?",
      },
    ],
  },
  {
    id: "reformation-to-modern-world",
    category: "world-history",
    title: "From Reformation to Abolition & Modernity",
    subtitle: "Scripture, printing, science, awakening, abolition, and modern debate.",
    duration: "2 min",
    steps: [
      {
        recordId: "diet-of-worms",
        compareId: "luther",
        passageRef: "Rom.1.16-17",
        title: "Diet of Worms (1521)",
        caption:
          "Summoned before Emperor Charles V, Martin Luther appeals directly to Scripture and conscience—turning a theology debate into a European watershed.",
        studyPrompt:
          "What gave a single monk confidence to stand before both imperial and church authority?",
      },
      {
        recordId: "hampton-court",
        compareId: "kjv-published",
        title: "Hampton Court to 1611 KJV",
        caption:
          "King James convenes scholars from rival factions in 1604; seven years later their collaborative translation becomes the enduring English Bible.",
        studyPrompt:
          "Notice how committee translation sought phrasing faithful enough for scholars and rhythmic enough to read aloud.",
      },
      {
        recordId: "galileo",
        compareId: "principia",
        title: "Galileo & Newton’s Principia",
        caption:
          "Telescopes and calculus transform Europe’s map of the heavens—raising enduring questions about reading poetic scripture alongside natural science.",
        studyPrompt:
          "How do humility and curiosity protect both good science and careful Bible reading?",
      },
      {
        recordId: "awakening",
        compareId: "constitution",
        title: "Great Awakening & Constitutional Era",
        caption:
          "Outdoor revivals across colonial America overlap with debates over liberty, conscience, and religious freedom culminating in the 1787 Constitution.",
        studyPrompt:
          "How did arguments over freedom of conscience influence both churches and public law?",
      },
      {
        recordId: "slave-trade-act",
        compareId: "emancipation",
        passageRef: "Phlm.1.8-16",
        title: "Abolition & Emancipation (1807–1863)",
        caption:
          "Decades of organizing by abolitionists—citing human dignity and letters like Philemon—help drive Britain’s 1807 ban and America’s Emancipation Proclamation.",
        studyPrompt:
          "How do people sometimes misuse Scripture to defend injustice—and how did abolitionists recover its liberating voice?",
      },
      {
        recordId: "origin-species",
        compareId: "chart-tradition",
        title: "Darwin beside Ussher’s chronology",
        caption:
          "By 1859, emerging geology and biology spark fierce conversations with Ussher’s 4004 BC reading—the very dialogue this chart leaves visible.",
        studyPrompt:
          "What changes when we read Genesis carefully for its theology and literary form while being honest about historical debates?",
      },
    ],
  },
  {
    id: "prophets-bible-quran-deep-dive",
    category: "comparative",
    title: "Joseph, Solomon & Jonah in the Bible & Quran",
    subtitle: "Explore seven shared narratives with the Quranic Parallels lens active.",
    duration: "2 min",
    steps: [
      {
        recordId: "ishmael",
        compareId: "isaac",
        lens: "quran",
        passageRef: "Gen.21.8-20",
        title: "Ishmael (Isma’il) & Isaac (Ishaq)",
        caption:
          "Both sons carry deep honor in Abraham’s story, while Genesis and the Quran place the binding/sacrifice test and heritage differently.",
        studyPrompt:
          "How do Genesis and Islamic tradition each emphasize God’s care for Hagar and Ishmael in the desert?",
      },
      {
        recordId: "jacob",
        compareId: "joseph",
        lens: "quran",
        passageRef: "Gen.37.1-11",
        title: "Jacob (Ya’qub) & Joseph’s dream",
        caption:
          "In Surah 12, Jacob advises Joseph not to tell his brothers his dream of stars and sun—echoing Genesis 37’s family tension.",
        studyPrompt:
          "Compare Jacob’s grief and patience across both accounts while Joseph is missing in Egypt.",
      },
      {
        recordId: "joseph",
        compareId: "hyksos",
        lens: "quran",
        passageRef: "Gen.45.1-8",
        title: "Joseph (Yusuf) in Egypt",
        caption:
          "Called “the best of stories” in Surah 12, Joseph’s journey from cistern and prison to forgiveness spans a whole Quranic chapter.",
        studyPrompt:
          "What themes stand out identically in Genesis 45 and Surah 12 when Joseph finally faces his brothers?",
      },
      {
        recordId: "david",
        lens: "quran",
        passageRef: "2Sam.12.1-13",
        zoom: 2.0,
        title: "David (Dawud) & repentance",
        caption:
          "Honored as king, prophet, and receiver of the Psalms (Zabur), David’s story highlights humility and swift repentance when confronted.",
        studyPrompt:
          "Compare how 2 Samuel 12 and Surah 38:21–25 use a parable or dispute to awaken David’s conscience.",
      },
      {
        recordId: "solomon",
        compareId: "sheba",
        lens: "quran",
        passageRef: "1Kgs.10.1-13",
        title: "Solomon (Sulayman) & Sheba",
        caption:
          "Both traditions celebrate Solomon’s wisdom, temple building, and diplomatic encounter with the Queen of Sheba (Bilqis).",
        studyPrompt:
          "Notice the contrasting portraits of Solomon’s later years between 1 Kings 11 and Quranic tradition.",
      },
      {
        recordId: "jonah",
        compareId: "nineveh",
        lens: "quran",
        passageRef: "Jonah.2.1-10",
        title: "Jonah (Yunus) & Nineveh",
        caption:
          "Surah 10 remembers Nineveh as the rare city that repented in time, and Jonah’s prayer from the deep echoes across both texts.",
        studyPrompt:
          "Read Jonah 2 beside Surah 21:87: what simple confession unlocks mercy in the darkest place?",
      },
      {
        recordId: "lot",
        compareId: "sodom",
        lens: "quran",
        passageRef: "Gen.19.15-26",
        title: "Lot (Lut) & Sodom",
        caption:
          "Genesis shows Abraham pleading for the city and Lot escaping with daughters; the Quran honors Lot directly as a prophet warning his neighbors.",
        studyPrompt:
          "What shared warnings about hospitality, arrogance, and mercy echo across Genesis 19 and the Quran?",
      },
    ],
  },
];

export function journeyById(id: string): GuidedJourney | undefined {
  return GUIDED_JOURNEYS.find((journey) => journey.id === id);
}

export function journeysByCategory(category: JourneyCategory | "all"): readonly GuidedJourney[] {
  if (category === "all") return GUIDED_JOURNEYS;
  return GUIDED_JOURNEYS.filter((journey) => journey.category === category);
}
