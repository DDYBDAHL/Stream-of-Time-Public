import { chronologicalStepFor } from "./chronological-plan.ts";
import { parseRef } from "../lib/refs.ts";

export type ReadingPlanCategory = "foundations" | "old-testament" | "new-testament" | "themes";

export interface ReadingPlanCategoryMeta {
  id: ReadingPlanCategory;
  label: string;
  shortLabel: string;
}

export const READING_PLAN_CATEGORIES: readonly ReadingPlanCategoryMeta[] = [
  { id: "foundations", label: "Foundations", shortLabel: "Foundations" },
  { id: "old-testament", label: "Old Testament", shortLabel: "Old Testament" },
  { id: "new-testament", label: "New Testament", shortLabel: "New Testament" },
  { id: "themes", label: "Wisdom & Psalms", shortLabel: "Wisdom & Psalms" },
];

export interface ReadingPlanEntry {
  day: number;
  title: string;
  ref: string;
  bookIndex: number;
  chapter: number;
  verseStart: number | null;
  year: number;
  recordId?: string;
  focus: string;
  reflectionPrompt: string;
}

export interface BibleReadingPlan {
  id: string;
  category: ReadingPlanCategory;
  title: string;
  subtitle: string;
  durationLabel: string;
  entries: readonly ReadingPlanEntry[];
}

interface ReadingPlanEntrySpec {
  title: string;
  ref: string;
  recordId?: string;
  focus: string;
  reflectionPrompt: string;
}

interface ReadingPlanSpec {
  id: string;
  category: ReadingPlanCategory;
  title: string;
  subtitle: string;
  durationLabel: string;
  entries: readonly ReadingPlanEntrySpec[];
}

function buildPlanEntries(planId: string, specs: readonly ReadingPlanEntrySpec[]): ReadingPlanEntry[] {
  return specs.map((spec, index) => {
    const parsed = parseRef(spec.ref);
    if (!parsed) {
      throw new Error(`Invalid passage ref "${spec.ref}" in reading plan "${planId}"`);
    }
    const year = chronologicalStepFor(parsed.bookIndex, parsed.chapter).year;
    return {
      day: index + 1,
      title: spec.title,
      ref: spec.ref,
      bookIndex: parsed.bookIndex,
      chapter: parsed.chapter,
      verseStart: parsed.verseStart,
      year,
      ...(spec.recordId ? { recordId: spec.recordId } : {}),
      focus: spec.focus,
      reflectionPrompt: spec.reflectionPrompt,
    };
  });
}

const PLAN_SPECS: readonly ReadingPlanSpec[] = [
  {
    id: "foundations-in-7",
    category: "foundations",
    title: "The Story of the Bible in 7 Chapters",
    subtitle: "Creation, Abraham, Exodus, David, Isaiah, Resurrection, and New Creation.",
    durationLabel: "7 readings",
    entries: [
      {
        title: "In the Beginning",
        ref: "Gen.1",
        recordId: "creation",
        focus: "Creation’s order, goodness, and humanity’s vocation as image-bearers.",
        reflectionPrompt:
          "Notice the repeated rhythm of speaking, naming, and blessing. What does it show about the world God intended?",
      },
      {
        title: "The Call of Abraham",
        ref: "Gen.12",
        recordId: "call-of-abraham",
        focus: "One family called out so all nations can be blessed.",
        reflectionPrompt:
          "Where do trust and human hesitation sit side by side in Abraham’s very first chapter?",
      },
      {
        title: "Through the Sea",
        ref: "Exod.14",
        recordId: "exodus",
        focus: "Deliverance from Egypt and Israel’s defining rescue.",
        reflectionPrompt:
          "How does Moses answer panic before the water parts? What shapes calm trust under pressure?",
      },
      {
        title: "A Promise to David’s House",
        ref: "2Sam.7",
        recordId: "david",
        focus: "God’s covenant to establish an enduring throne and kingdom.",
        reflectionPrompt:
          "David asks to build a house; God promises to build David’s house. How does this shape Israel’s future hope?",
      },
      {
        title: "The Suffering Servant",
        ref: "Isa.53",
        recordId: "isaiah",
        focus: "Restoration carried through humility, sorrow, and vicarious healing.",
        reflectionPrompt:
          "Compare this portrait of a servant with the earthly empires surrounding Judah and the later exile.",
      },
      {
        title: "The Emmaus Road",
        ref: "Luke.24",
        recordId: "resurrection",
        focus: "The risen Jesus opening Moses and the prophets to show how the story fits.",
        reflectionPrompt:
          "Which earlier chapters in this plan come to mind as Jesus explains “all the Scriptures”?",
      },
      {
        title: "All Things Made New",
        ref: "Rev.21",
        recordId: "book-rev",
        focus: "Heaven and earth reunited in a renewed city without grief or night.",
        reflectionPrompt:
          "Compare Genesis 1–2 with Revelation 21. What returns, and what has grown from a garden into a city?",
      },
    ],
  },
  {
    id: "gospel-of-mark-16",
    category: "new-testament",
    title: "Walk Through the Gospel of Mark",
    subtitle: "The shortest, fastest-moving portrait of Jesus’ ministry and passion.",
    durationLabel: "16 readings",
    entries: [
      {
        title: "Opening Announcement",
        ref: "Mark.1",
        recordId: "baptism",
        focus: "John prepares the way, Jesus is baptized, and authority erupts in Galilee.",
        reflectionPrompt: "Why does Mark rush immediately from baptism to calling ordinary fishermen?",
      },
      {
        title: "Mercy Over Status",
        ref: "Mark.2",
        focus: "Healing, forgiveness, and table fellowship spark early conflict.",
        reflectionPrompt: "What surprises bystanders more in chapter 2: healing legs or forgiving sins?",
      },
      {
        title: "Redefining Family",
        ref: "Mark.3",
        focus: "Twelve apostles appointed amid rising misunderstanding.",
        reflectionPrompt: "How does Jesus draw the circle of his true family in 3:31–35?",
      },
      {
        title: "Parables & the Storm",
        ref: "Mark.4",
        focus: "Hidden seed-like growth followed by stillness over chaos.",
        reflectionPrompt: "What connects small mustard seeds with Jesus sleeping inside a storm?",
      },
      {
        title: "Outcasts Restored",
        ref: "Mark.5",
        focus: "Three desperate rescues across impurity, illness, and death.",
        reflectionPrompt: "Notice the recurring word “touch” and “fear not” across all three encounters.",
      },
      {
        title: "Rejection & Abundance",
        ref: "Mark.6",
        focus: "Hometown doubt contrasts with feeding thousands in the wilderness.",
        reflectionPrompt: "How does Mark place Herod’s fearful banquet directly beside Jesus’ generous meal?",
      },
      {
        title: "Inside Out",
        ref: "Mark.7",
        focus: "Tradition versus heart posture, opening outward to Gentile regions.",
        reflectionPrompt: "Where can outward rule-keeping quietly crowd out love for people?",
      },
      {
        title: "The Hinge at Caesarea Philippi",
        ref: "Mark.8",
        focus: "Peter confesses the Messiah—and Jesus immediately defines it through the cross.",
        reflectionPrompt: "Why is it so hard to imagine a victorious Messiah who must also suffer?",
      },
      {
        title: "Glory & the Valley",
        ref: "Mark.9",
        focus: "Transfiguration on the mountain meets weakness and prayer below.",
        reflectionPrompt: "Sit with the father’s prayer: “I believe; help my unbelief.” Why is it so honest?",
      },
      {
        title: "First & Last",
        ref: "Mark.10",
        focus: "Children, wealth, greatness, and Bartimaeus on the road to Jerusalem.",
        reflectionPrompt: "Compare the rich ruler’s question with blind Bartimaeus’s cry for mercy.",
      },
      {
        title: "Into Jerusalem",
        ref: "Mark.11",
        focus: "A humble arrival, temple confrontation, and a call to prayerful forgiveness.",
        reflectionPrompt: "What is Jesus exposing inside the temple courts designed to be a “house of prayer for all nations”?",
      },
      {
        title: "Questions in the Courts",
        ref: "Mark.12",
        focus: "Vineyard parables, taxes, love commands, and a widow’s two coins.",
        reflectionPrompt: "How does the widow’s small gift measure up against the scribes’ public displays?",
      },
      {
        title: "Watch & Stay Awake",
        ref: "Mark.13",
        recordId: "jerusalem-70",
        focus: "Warnings about Jerusalem’s upheaval and faithful endurance.",
        reflectionPrompt: "Notice Jesus’ emphasis is staying faithful and awake rather than building a timeline chart.",
      },
      {
        title: "Passover & Gethsemane",
        ref: "Mark.14",
        focus: "Anointing, Last Supper, betrayal, and agony in the garden.",
        reflectionPrompt: "Compare the woman’s costly devotion at Bethany with the disciples’ promises and flight.",
      },
      {
        title: "The Cross",
        ref: "Mark.15",
        recordId: "crucifixion",
        focus: "Trial under Pilate, crucifixion, torn curtain, and a centurion’s confession.",
        reflectionPrompt: "Why is it a Roman soldier—an outsider—who first says clearly, “Truly this man was the Son of God”?",
      },
      {
        title: "He Is Risen",
        ref: "Mark.16",
        recordId: "resurrection",
        focus: "Empty tomb, trembling awe, and the good news going ahead into Galilee.",
        reflectionPrompt: "What does it mean that Mark ends with ordinary fear turning into a sent mission?",
      },
    ],
  },
  {
    id: "sermon-and-parables",
    category: "new-testament",
    title: "Teachings & Parables of Jesus",
    subtitle: "Core kingdom ethics, prayer, mercy, and abiding trust.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Blessed & Salt of the Earth",
        ref: "Matt.5",
        recordId: "baptism",
        focus: "Beatitudes and deeper righteousness rooted in reconciliation.",
        reflectionPrompt: "Which teaching in Matthew 5 asks for the hardest heart-level shift?",
      },
      {
        title: "Secret Devotion & Prayer",
        ref: "Matt.6",
        focus: "Giving, fasting, the Lord’s Prayer, and laying down anxiety.",
        reflectionPrompt: "Read the Lord’s Prayer slowly: which phrase speaks most sharply into today?",
      },
      {
        title: "Wise Builders",
        ref: "Matt.7",
        focus: "Judgment, perseverance in prayer, and putting Jesus’ words into practice.",
        reflectionPrompt: "According to 7:24–27, what actually separates sand from rock?",
      },
      {
        title: "Parables of the Kingdom",
        ref: "Matt.13",
        focus: "Soils, weeds, hidden treasure, and pearl of great price.",
        reflectionPrompt: "Which soil best describes your attention span right now, and what could cultivate deeper roots?",
      },
      {
        title: "The Good Samaritan",
        ref: "Luke.10",
        focus: "Love of neighbor crossing bitter ethnic and religious divides.",
        reflectionPrompt: "Notice Jesus reverses the lawyer’s question: not “Who counts as my neighbor?” but “Who acts like one?”",
      },
      {
        title: "Lost & Found",
        ref: "Luke.15",
        focus: "Sheep, coin, and two sons revealing the Father’s joy in restoration.",
        reflectionPrompt: "Do you identify more with the younger brother leaving home or the older brother resenting the party?",
      },
      {
        title: "Persistent Prayer & Humility",
        ref: "Luke.18",
        focus: "The widow, tax collector, childlike entry, and costly discipleship.",
        reflectionPrompt: "Compare the confidence of the Pharisee and the tax collector’s single sentence.",
      },
      {
        title: "The Good Shepherd",
        ref: "John.10",
        focus: "A shepherd who knows his sheep by voice and lays down his life.",
        reflectionPrompt: "What distinguishes a shepherd’s care from a hired hand’s calculation?",
      },
      {
        title: "The Way & the Comforter",
        ref: "John.14",
        focus: "Peace in troubled hearts and the promised Spirit.",
        reflectionPrompt: "Where do you sense the difference between Jesus’ peace and what the world offers?",
      },
      {
        title: "The Vine & the Branches",
        ref: "John.15",
        focus: "Fruitfulness born from staying connected rather than striving alone.",
        reflectionPrompt: "What does “remaining” look like in an ordinary week rather than an emergency?",
      },
    ],
  },
  {
    id: "exodus-and-covenant",
    category: "old-testament",
    title: "Exodus & Wilderness Covenant",
    subtitle: "From slavery in Egypt to law, golden calf, mercy, and renewal.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Oppression & Midwives",
        ref: "Exod.1",
        focus: "Pharaoh’s fear meets quiet courage from Hebrew midwives.",
        reflectionPrompt: "Notice who first resists empire in Exodus—not armies, but women protecting life.",
      },
      {
        title: "The Burning Bush",
        ref: "Exod.3",
        recordId: "moses",
        focus: "God hears Israel’s cry and reveals his enduring name.",
        reflectionPrompt: "What does Moses’ reluctance teach about God working with hesitant people?",
      },
      {
        title: "The Passover",
        ref: "Exod.12",
        recordId: "exodus",
        focus: "Lamb’s blood, hurried meal, and liberation remembered forever.",
        reflectionPrompt: "Why tie deliverance so closely to an annual meal shared around a table?",
      },
      {
        title: "Crossing the Sea",
        ref: "Exod.14",
        recordId: "exodus",
        focus: "Rescue when escape looks impossible.",
        reflectionPrompt: "How does God respond differently when fear tells Israel to turn back to Egypt?",
      },
      {
        title: "Arrival at Sinai",
        ref: "Exod.19",
        recordId: "sinai",
        focus: "Called to be a treasured possession and kingdom of priests.",
        reflectionPrompt: "Why does God remind Israel of “eagles’ wings” before delivering any laws?",
      },
      {
        title: "The Ten Commandments",
        ref: "Exod.20",
        recordId: "sinai",
        focus: "Covenant boundaries that guard worship, rest, family, and neighbors.",
        reflectionPrompt: "Which commandment feels most countercultural to modern pace and desire?",
      },
      {
        title: "The Golden Calf",
        ref: "Exod.32",
        focus: "Impatience turns rescue into idolatry—and Moses intercedes.",
        reflectionPrompt: "Notice how often anxiety during waiting drives attempts to manufacture visible control.",
      },
      {
        title: "The Lord’s Name Proclaimed",
        ref: "Exod.34",
        focus: "Merciful, gracious, slow to anger, abounding in steadfast love.",
        reflectionPrompt: "How does Exodus 34:6–7 echo across the Psalms and prophets later in Scripture?",
      },
      {
        title: "Fear at the Border",
        ref: "Num.14",
        recordId: "wilderness",
        focus: "Scarcity mindset turns back from promise; Moses pleads for pardon.",
        reflectionPrompt: "What shaped the difference between the ten spies’ report and Caleb and Joshua’s?",
      },
      {
        title: "Choose Life",
        ref: "Deut.30",
        focus: "Moses’ final invitation to love God and live in the land.",
        reflectionPrompt: "Why does Deuteronomy describe the command as “not too far away, but very near you”?",
      },
    ],
  },
  {
    id: "psalms-for-every-season",
    category: "themes",
    title: "Psalms Across Israel’s History",
    subtitle: "Praise, lament, repentance, trust, and awe across ten landmark psalms.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Two Paths",
        ref: "Ps.1",
        focus: "Wisdom’s doorway: delighting deeply versus drifting lightly.",
        reflectionPrompt: "What acts like “streams of water” nourishing your attention and character?",
      },
      {
        title: "Small Yet Mindful",
        ref: "Ps.8",
        focus: "Night-sky wonder at human frailty and dignity.",
        reflectionPrompt: "How does Psalm 8 hold humility and honor together without swinging to either extreme?",
      },
      {
        title: "Lament Turning to Hope",
        ref: "Ps.22",
        focus: "Honest abandonment crying out until praise reaches the nations.",
        reflectionPrompt: "How does starting with raw honesty prepare the way for deeper hope?",
      },
      {
        title: "The Shepherd",
        ref: "Ps.23",
        recordId: "david",
        focus: "Presence inside both green pastures and dark valleys.",
        reflectionPrompt: "Read Psalm 23 as if hearing it for the first time—notice where “he” switches to “you.”",
      },
      {
        title: "Be Still",
        ref: "Ps.46",
        focus: "Steady refuge when earth shakes and nations rage.",
        reflectionPrompt: "What noise or urgency asks you to ignore the invitation to “be still”?",
      },
      {
        title: "Create in Me a Clean Heart",
        ref: "Ps.51",
        recordId: "david",
        focus: "David’s repentance after Nathan’s confrontation.",
        reflectionPrompt: "Why does David ask for a renewed heart rather than promising to try harder next time?",
      },
      {
        title: "Number Our Days",
        ref: "Ps.90",
        recordId: "moses",
        focus: "Moses’ wilderness reflection on brief lives and eternal refuge.",
        reflectionPrompt: "If you prayed “establish the work of our hands” today, what work would you lift up?",
      },
      {
        title: "Forget Not",
        ref: "Ps.103",
        focus: "Cataloging forgiveness, compassion, and steadfast love.",
        reflectionPrompt: "Write down two or three concrete mercies you want to remember intentionally.",
      },
      {
        title: "Lift Up My Eyes",
        ref: "Ps.121",
        focus: "A pilgrim’s traveling song of constant protection.",
        reflectionPrompt: "Where do you instinctively look for help before lifting your eyes to the Maker?",
      },
      {
        title: "Fully Known",
        ref: "Ps.139",
        focus: "Wonder at God’s inescapable presence and intimate knowledge.",
        reflectionPrompt: "Does being completely known feel comforting or unsettling today—and why?",
      },
    ],
  },
  {
    id: "prophets-of-justice-hope",
    category: "old-testament",
    title: "Prophets of Justice & Hope",
    subtitle: "Vision, mercy, justice, exile, and restoration across ten prophetic voices.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Here Am I",
        ref: "Isa.6",
        recordId: "isaiah",
        focus: "Isaiah’s throne vision, cleansing, and difficult call.",
        reflectionPrompt: "How does encountering holiness lead simultaneously to humility and willingness?",
      },
      {
        title: "Comfort My People",
        ref: "Isa.40",
        focus: "Renewed strength for weary exiles under an incomparable Creator.",
        reflectionPrompt: "What picture of God in Isaiah 40 enlarges what felt too small?",
      },
      {
        title: "A Feast Without Price",
        ref: "Isa.55",
        focus: "Open invitation to thirst, listen, and live in lasting mercy.",
        reflectionPrompt: "Where are you tempted to spend energy on “what is not bread”?",
      },
      {
        title: "The New Covenant",
        ref: "Jer.31",
        recordId: "jeremiah",
        focus: "Laws written on the heart and full pardon amid looming exile.",
        reflectionPrompt: "What keeps hope believable when external structures appear to be failing?",
      },
      {
        title: "Dry Bones Live",
        ref: "Ezek.37",
        recordId: "ezekiel",
        focus: "God’s breath reviving a people who said, “Our hope is gone.”",
        reflectionPrompt: "Notice the two-stage miracle: structure first, then breath. What does that illustrate?",
      },
      {
        title: "One Like a Son of Man",
        ref: "Dan.7",
        recordId: "daniel",
        focus: "Beasts rise as empires, yet enduring rule belongs to the humble one.",
        reflectionPrompt: "How does Daniel 7 offer perspective on intimidating political powers?",
      },
      {
        title: "Love That Will Not Let Go",
        ref: "Hos.11",
        recordId: "hosea",
        focus: "God pictured as a parent heartbroken over a wandering child.",
        reflectionPrompt: "What surprises you most about the tenderness in Hosea 11:1–9?",
      },
      {
        title: "Let Justice Roll",
        ref: "Amos.5",
        recordId: "amos",
        focus: "Worship severed from fairness toward the vulnerable.",
        reflectionPrompt: "Where do faith practice and everyday fairness belong together most visibly?",
      },
      {
        title: "What Does the Lord Require?",
        ref: "Mic.6",
        recordId: "micah",
        focus: "Justice, steadfast love, and walking humbly with God.",
        reflectionPrompt: "Why does Micah boil down endless offerings to these three simple postures?",
      },
      {
        title: "Yet I Will Rejoice",
        ref: "Hab.3",
        recordId: "habakkuk",
        focus: "Steady trust when orchards are empty and answers feel slow.",
        reflectionPrompt: "How does Habakkuk move from anxious questioning to steady song without pretending times are easy?",
      },
    ],
  },
  {
    id: "acts-and-early-church",
    category: "new-testament",
    title: "Acts & the Early Church",
    subtitle: "How a handful of witnesses carried the gospel from Jerusalem to Rome.",
    durationLabel: "12 readings",
    entries: [
      {
        title: "Pentecost",
        ref: "Acts.2",
        recordId: "pentecost",
        focus: "Spirit poured out, nations hearing, and shared generosity.",
        reflectionPrompt: "What marked the earliest community’s life together in 2:42–47?",
      },
      {
        title: "Courage Under Pressure",
        ref: "Acts.4",
        focus: "Peter and John speak plainly and pray for boldness rather than safety.",
        reflectionPrompt: "Notice what the church asks for when threatened—courage, not escape.",
      },
      {
        title: "Stephen’s Story",
        ref: "Acts.7",
        recordId: "stephen",
        focus: "Israel’s history retold and grace extended even in death.",
        reflectionPrompt: "How does Stephen echo Jesus’ own final prayer on the cross?",
      },
      {
        title: "Damascus Road",
        ref: "Acts.9",
        recordId: "paul-conversion",
        focus: "Saul’s turnaround, Ananias’s obedience, and Tabitha’s mercy.",
        reflectionPrompt: "Notice how dramatic conversion and quiet neighborhood kindness sit side by side.",
      },
      {
        title: "Cornelius & No Favorites",
        ref: "Acts.10",
        focus: "Walls fall between Jew and Gentile as the Spirit welcomes outsiders.",
        reflectionPrompt: "What boundary or assumption did Peter himself have to lay down here?",
      },
      {
        title: "Sent from Antioch",
        ref: "Acts.13",
        focus: "First missionary journey launched into Cyprus and Asia Minor.",
        reflectionPrompt: "How does the church discern whom to send—and what happens when they travel?",
      },
      {
        title: "The Jerusalem Council",
        ref: "Acts.15",
        recordId: "jerusalem-council",
        focus: "Shared wisdom resolves the church’s fiercest early dispute.",
        reflectionPrompt: "What healthy habits help people navigate deep disagreement without fracturing?",
      },
      {
        title: "Athens & the Areopagus",
        ref: "Acts.17",
        focus: "Paul engages Greek poets and philosophers with respect and clarity.",
        reflectionPrompt: "How does Paul find common ground in Athens before presenting the resurrection?",
      },
      {
        title: "Farewell at Miletus",
        ref: "Acts.20",
        focus: "Paul models humble, tearful stewardship for Ephesian elders.",
        reflectionPrompt: "What kind of legacy does Paul say matters most among leaders?",
      },
      {
        title: "Before Agrippa",
        ref: "Acts.26",
        focus: "Paul turns a courtroom defense into an honest testimony.",
        reflectionPrompt: "How does Paul stay both deeply personal and completely respectful under interrogation?",
      },
      {
        title: "Unhindered in Rome",
        ref: "Acts.28",
        recordId: "paul-rome",
        focus: "Shipwreck survivors arrive; Rome becomes an open classroom.",
        reflectionPrompt: "Why is Acts ending with a chained man preaching freely such a fitting conclusion?",
      },
      {
        title: "Nothing Can Separate Us",
        ref: "Rom.8",
        recordId: "book-rom",
        focus: "Life in the Spirit, adoption, groaning creation, and unbreakable love.",
        reflectionPrompt: "What fear shrinks when read beside Romans 8:31–39?",
      },
    ],
  },
  {
    id: "wisdom-and-prayer",
    category: "themes",
    title: "Wisdom, Suffering & Trust",
    subtitle: "Practical discernment, honest grief, and steady peace across both testaments.",
    durationLabel: "8 readings",
    entries: [
      {
        title: "When Loss Strikes",
        ref: "Job.1",
        recordId: "job-person",
        focus: "Integrity tested and grief voiced without denial.",
        reflectionPrompt: "How do you hold together Job’s honesty and worship in verse 21?",
      },
      {
        title: "Voice from the Whirlwind",
        ref: "Job.38",
        recordId: "job-person",
        focus: "God invites Job to widen his horizon across stars and sea.",
        reflectionPrompt: "Why can wonder sometimes heal what debate cannot fix?",
      },
      {
        title: "Trust Not Your Own Insight",
        ref: "Prov.3",
        recordId: "solomon",
        focus: "Wisdom pictured as a tree of life, generosity, and humble trust.",
        reflectionPrompt: "Where are you weighing a decision where trust and control pull in opposite directions?",
      },
      {
        title: "Wisdom Calls Aloud",
        ref: "Prov.8",
        focus: "Creation rejoicing alongside God’s craftsmanship.",
        reflectionPrompt: "How does wisdom being available “at the crossroads” encourage ordinary daily choices?",
      },
      {
        title: "A Time for Everything",
        ref: "Eccl.3",
        focus: "Seasons, limits, and eternity set inside human hearts.",
        reflectionPrompt: "What season does Ecclesiastes 3 name that matches where you stand right now?",
      },
      {
        title: "Remember Your Creator",
        ref: "Eccl.12",
        focus: "Honest perspective on fleeting years and lasting reverence.",
        reflectionPrompt: "What would change if you weighed today’s priorities from the vantage point of old age?",
      },
      {
        title: "Ask for Wisdom",
        ref: "Jas.1",
        recordId: "james-brother",
        focus: "Steady endurance through trials and listening before speaking.",
        reflectionPrompt: "Notice the promise in 1:5—God gives wisdom generously without shaming anyone who asks.",
      },
      {
        title: "Peace That Guards",
        ref: "Phil.4",
        recordId: "paul-rome",
        focus: "Rejoicing, contentment, and thanksgiving penned from prison.",
        reflectionPrompt: "Paul learns contentment from a cell. What practice in 4:4–9 could steady your week?",
      },
    ],
  },
  {
    id: "foundations-promises-covenants",
    category: "foundations",
    title: "Covenants & Promises Across Scripture",
    subtitle: "From Eden and Noah to Abraham, Sinai, David, Jeremiah, the Last Supper, and Hebrews.",
    durationLabel: "8 readings",
    entries: [
      {
        title: "First Promise After the Fall",
        ref: "Gen.3",
        recordId: "fall",
        focus: "Human exile begins alongside the first quiet word of hope and rescue.",
        reflectionPrompt:
          "Alongside the consequences in Genesis 3, what moments of mercy and protection stand out to you?",
      },
      {
        title: "A Promise to All Creation",
        ref: "Gen.9",
        recordId: "flood",
        focus: "God commits unconditionally to preserve the earth and every living creature.",
        reflectionPrompt:
          "Why does God place the rainbow sign in the sky for the whole earth rather than one family alone?",
      },
      {
        title: "Stars & the Torch",
        ref: "Gen.15",
        recordId: "covenant-abraham",
        focus: "God binds himself by oath to fulfill his promise to Abraham’s descendants.",
        reflectionPrompt:
          "What does it reveal that God alone walks between the divided pieces while Abraham sleeps?",
      },
      {
        title: "A Kingdom of Priests",
        ref: "Exod.19",
        recordId: "sinai",
        focus: "Rescued Israel receives a vocation to represent God’s mercy and justice to the nations.",
        reflectionPrompt:
          "Notice the order: rescue comes first, calling second. How does that reshape obedience?",
      },
      {
        title: "A Lasting House for David",
        ref: "2Sam.7",
        recordId: "david",
        focus: "God pledges an enduring royal line and fatherly faithfulness to David’s house.",
        reflectionPrompt:
          "How does David’s humble prayer in the second half of the chapter respond to an overwhelming promise?",
      },
      {
        title: "Written on the Heart",
        ref: "Jer.31",
        recordId: "jeremiah",
        focus: "Amid coming exile, Jeremiah promises forgiveness and inward transformation.",
        reflectionPrompt:
          "What changes when God’s covenant moves from external tablets to an inward, willing heart?",
      },
      {
        title: "The Cup of the New Covenant",
        ref: "Luke.22",
        recordId: "crucifixion",
        focus: "Passover and Jeremiah’s promise meet at Jesus’ last table with his disciples.",
        reflectionPrompt:
          "Which earlier covenant threads do you hear echoing in Jesus’ words over the bread and the cup?",
      },
      {
        title: "A Better Covenant",
        ref: "Heb.8",
        recordId: "book-heb",
        focus: "Hebrews reads Jeremiah 31 as fulfilled in Christ’s enduring mediation.",
        reflectionPrompt:
          "How does the author of Hebrews connect the old tabernacle pattern with the hope of direct nearness to God?",
      },
    ],
  },
  {
    id: "who-is-jesus-john",
    category: "foundations",
    title: "Seven Signs & 'I Am' Sayings in John",
    subtitle: "John’s portrait of Jesus through signs, conversations, and seven 'I Am' declarations.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "The Word Made Flesh",
        ref: "John.1",
        recordId: "jesus-birth",
        focus: "Light in the darkness, grace upon grace, and the first disciples invited to “come and see.”",
        reflectionPrompt:
          "Which title given to Jesus in John 1 draws your attention most—Word, Light, Lamb, or Rabbi?",
      },
      {
        title: "Water Into Wine",
        ref: "John.2",
        focus: "The first sign at Cana reveals overflowing joy and a renewed temple.",
        reflectionPrompt:
          "Why begin Jesus’ public signs at a village wedding rather than a royal court?",
      },
      {
        title: "Born Again in the Night",
        ref: "John.3",
        focus: "Nicodemus meets Jesus after dark and hears about new birth and God’s love for the world.",
        reflectionPrompt:
          "Notice Jesus speaks patiently to a respected leader who is still groping toward clarity.",
      },
      {
        title: "Living Water at Noon",
        ref: "John.4",
        focus: "A Samaritan woman and a royal official both encounter life-giving grace.",
        reflectionPrompt:
          "Compare Nicodemus (chapter 3) and the Samaritan woman (chapter 4)—how does Jesus meet each person differently?",
      },
      {
        title: "The Bread of Life",
        ref: "John.6",
        focus: "Feeding the crowd points past temporary hunger to lasting nourishment in Jesus.",
        reflectionPrompt:
          "Why do crowds love the miracle bread yet struggle when Jesus asks for deeper trust?",
      },
      {
        title: "The Light of the World",
        ref: "John.8",
        focus: "Truth that sets free amid sharp debate in the temple courts.",
        reflectionPrompt:
          "What does it mean that freedom begins with remaining in Jesus’ teaching rather than escaping limits?",
      },
      {
        title: "Born Blind, Given Sight",
        ref: "John.9",
        focus: "A man healed on the Sabbath grows clearer in faith while proud observers grow dimmer.",
        reflectionPrompt:
          "Follow the healed man’s simple confession: “One thing I know—I was blind, and now I see.”",
      },
      {
        title: "The Resurrection & the Life",
        ref: "John.11",
        focus: "Jesus weeps beside Lazarus’s tomb before calling him out alive.",
        reflectionPrompt:
          "How does seeing Jesus weep right before performing his greatest sign shape how you view grief?",
      },
      {
        title: "Basin, Towel & New Command",
        ref: "John.13",
        focus: "True greatness kneels to wash dusty feet on the eve of betrayal.",
        reflectionPrompt:
          "Where might humble service speak louder than winning an argument this week?",
      },
      {
        title: "Peace Be With You",
        ref: "John.20",
        recordId: "resurrection",
        focus: "Mary Magdalene, fearful disciples, and Thomas meet the risen Lord.",
        reflectionPrompt:
          "Notice John’s stated purpose in 20:30–31. How does the Gospel invite honest questions like Thomas’s?",
      },
    ],
  },
  {
    id: "genesis-patriarchs-12",
    category: "old-testament",
    title: "Genesis: Patriarchs & Providence",
    subtitle: "Abraham, Sarah, Isaac, Rebekah, Jacob, and Joseph from Ur to Egypt.",
    durationLabel: "12 readings",
    entries: [
      {
        title: "Go to the Land I Will Show You",
        ref: "Gen.12",
        recordId: "call-of-abraham",
        focus: "God calls Abram into blessing for every family on earth—even amid early stumbles.",
        reflectionPrompt:
          "Notice how quickly fear pulls Abram off-script in Egypt after a bold step of faith.",
      },
      {
        title: "Count the Stars",
        ref: "Gen.15",
        recordId: "covenant-abraham",
        focus: "Promise meets doubt as God reaffirms his covenant with Abram.",
        reflectionPrompt:
          "Why does Scripture record Abram’s blunt question, “How can I know?” without rebuking him?",
      },
      {
        title: "Is Anything Too Hard?",
        ref: "Gen.18",
        recordId: "sarah",
        focus: "Hospitality under the oaks, Sarah’s laughter, and Abraham’s bold plea for mercy.",
        reflectionPrompt:
          "What stands out about the way Abraham intercedes for strangers in Sodom?",
      },
      {
        title: "Laughter Fulfilled",
        ref: "Gen.21",
        recordId: "isaac",
        focus: "Isaac is born at last, and God hears Hagar and Ishmael crying in the wilderness.",
        reflectionPrompt:
          "Notice God’s tender attention to Hagar and Ishmael alongside the promised son Isaac.",
      },
      {
        title: "The Lord Will Provide",
        ref: "Gen.22",
        recordId: "abraham",
        focus: "Mount Moriah’s agonizing test ends with a ram caught in the thicket.",
        reflectionPrompt:
          "How does Genesis 22 contrast sharply with ancient practices of child sacrifice?",
      },
      {
        title: "Rebekah at the Well",
        ref: "Gen.24",
        focus: "Generous hospitality and answered prayer carry the family promise forward.",
        reflectionPrompt:
          "What traits does Rebekah display before anyone even asks for her hand?",
      },
      {
        title: "The Ladder at Bethel",
        ref: "Gen.28",
        recordId: "jacob-flees",
        focus: "Fleeing the consequences of deceit, Jacob discovers “the Lord is in this place.”",
        reflectionPrompt:
          "Where have you felt surprised by grace in a season you expected only failure?",
      },
      {
        title: "Wrestling Till Daybreak",
        ref: "Gen.32",
        recordId: "jacob",
        focus: "Before facing Esau, Jacob wrestles through the night and receives a new name and limp.",
        reflectionPrompt:
          "Why does Israel’s covenant name come out of both blessing and a lasting limp?",
      },
      {
        title: "The Coat & the Cistern",
        ref: "Gen.37",
        recordId: "joseph-sold",
        focus: "Favoritism and jealousy fracture a household and send Joseph toward Egypt.",
        reflectionPrompt:
          "Trace how small resentments grow when left unaddressed across a family.",
      },
      {
        title: "From Prison to Palace",
        ref: "Gen.41",
        recordId: "joseph",
        focus: "Thirteen years of waiting culminate in wisdom that prepares Egypt for famine.",
        reflectionPrompt:
          "How does Joseph point credit back to God rather than leveraging Pharaoh’s gratitude for himself?",
      },
      {
        title: "You Did Not Send Me Here",
        ref: "Gen.45",
        focus: "Joseph reveals himself to his brothers through tears and costly forgiveness.",
        reflectionPrompt:
          "What signs show Joseph wants genuine reconciliation, not just revenge or superiority?",
      },
      {
        title: "Intended for Good",
        ref: "Gen.50",
        recordId: "jacob-to-egypt",
        focus: "Jacob is buried in Canaan and Joseph reassures his fearful brothers.",
        reflectionPrompt:
          "Sit with Genesis 50:20—how does it avoid excusing evil while still trusting God’s larger purpose?",
      },
    ],
  },
  {
    id: "exile-and-return-10",
    category: "old-testament",
    title: "Exile, Courage & Return",
    subtitle: "Faithfulness in Babylon and Persia across Daniel, Esther, Ezra, Nehemiah, and Malachi.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Walls Broken Down",
        ref: "2Kgs.25",
        recordId: "jerusalem-falls",
        focus: "Jerusalem falls, yet the final paragraph hints at survival with Jehoiachin’s seat.",
        reflectionPrompt:
          "Why does 2 Kings end not with the fire, but with a small kindness shown to an exiled king?",
      },
      {
        title: "Resolved in Heart",
        ref: "Dan.1",
        recordId: "daniel-exile",
        focus: "Exiled teens learn Babylon’s literature while holding quiet conviction.",
        reflectionPrompt:
          "How does Daniel balance respectful excellence in a foreign court with clear personal boundaries?",
      },
      {
        title: "Even If He Does Not",
        ref: "Dan.3",
        recordId: "nebuchadnezzar",
        focus: "Three friends refuse to bow to gold, trusting God regardless of outcome.",
        reflectionPrompt:
          "Notice the strength of “even if he does not.” What frees faith from demanding guaranteed comfort?",
      },
      {
        title: "Windows Open Toward Jerusalem",
        ref: "Dan.6",
        recordId: "daniel",
        focus: "Lifelong prayer habits meet a royal trap and the lions’ den.",
        reflectionPrompt:
          "Why are Daniel’s enemies unable to find corruption in his public work?",
      },
      {
        title: "Cyrus Issues the Decree",
        ref: "Ezra.1",
        recordId: "return",
        focus: "Persian imperial policy becomes the unexpected door home for exiles.",
        reflectionPrompt:
          "What does it mean that God stirs the spirit of both a foreign king and ordinary returning families?",
      },
      {
        title: "Foundations & Mixed Tears",
        ref: "Ezra.3",
        recordId: "second-temple",
        focus: "Altar rebuilt, foundations laid, and shouts of joy mingling with elders’ weeping.",
        reflectionPrompt:
          "How do you honor grief for what was lost without missing the fresh start in front of you?",
      },
      {
        title: "For Such a Time as This",
        ref: "Esth.4",
        recordId: "esther",
        focus: "Mordecai challenges Esther to risk safety to plead for her threatened people.",
        reflectionPrompt:
          "Where might privilege or placement invite courage instead of silence?",
      },
      {
        title: "Surveying the Rubble",
        ref: "Neh.2",
        recordId: "nehemiah-wall",
        focus: "Silent night inspection, honest assessment, and a clear invitation to rebuild.",
        reflectionPrompt:
          "Notice Nehemiah prays silently right inside the king’s question before speaking a word.",
      },
      {
        title: "Reading at the Water Gate",
        ref: "Neh.8",
        recordId: "ezra-mission",
        focus: "Ezra reads Scripture aloud, teachers explain it clearly, and grief turns to feast.",
        reflectionPrompt:
          "Why does Nehemiah tell weeping listeners to share food and celebrate because “the joy of the LORD is your strength”?",
      },
      {
        title: "Messenger of the Covenant",
        ref: "Mal.3",
        recordId: "malachi",
        focus: "The Old Testament closes longing for refining grace and faithful hearts.",
        reflectionPrompt:
          "What makes Malachi’s picture of a refiner’s fire both searching and hopeful?",
      },
    ],
  },
  {
    id: "romans-core-10",
    category: "new-testament",
    title: "Journey Through Romans",
    subtitle: "Paul’s landmark letter on grace, faith, life in the Spirit, Israel, and everyday love.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Not Ashamed of the Gospel",
        ref: "Rom.1",
        recordId: "book-rom",
        focus: "Paul’s theme statement and honest diagnosis of trading truth for idols.",
        reflectionPrompt:
          "Why does Paul call the gospel the “power of God” rather than just good advice?",
      },
      {
        title: "Righteousness Through Faith",
        ref: "Rom.3",
        focus: "Every mouth silenced before grace freely given in Christ.",
        reflectionPrompt:
          "How does Romans 3:21–26 hold both justice and mercy completely together?",
      },
      {
        title: "Abraham’s Faith",
        ref: "Rom.4",
        recordId: "abraham",
        focus: "Long before Sinai or circumcision, Abraham trusted God’s promise.",
        reflectionPrompt:
          "How does reading Genesis 15 beside Romans 4 show continuity across both testaments?",
      },
      {
        title: "Peace With God & Two Adams",
        ref: "Rom.5",
        recordId: "adam",
        focus: "Suffering producing endurance, and grace overflowing far beyond Adam’s fall.",
        reflectionPrompt:
          "Follow Paul’s chain in 5:3–5: suffering, perseverance, character, hope. Where are you along that path?",
      },
      {
        title: "Alive to God",
        ref: "Rom.6",
        focus: "Grace never excuses apathy; baptism joins believers to resurrection life.",
        reflectionPrompt:
          "How does Paul answer the fear that free grace leads to careless living?",
      },
      {
        title: "Life in the Spirit",
        ref: "Rom.8",
        focus: "No condemnation, adoption as children, groaning creation, and unbreakable love.",
        reflectionPrompt:
          "Pick one promise from Romans 8 to memorize or carry through a hard day.",
      },
      {
        title: "The Olive Tree & Mercy",
        ref: "Rom.11",
        focus: "Gentile humility, Israel’s enduring story, and a hymn of awe.",
        reflectionPrompt:
          "Why does Paul warn Gentile readers so firmly against arrogance toward Israel’s roots?",
      },
      {
        title: "Living Sacrifices",
        ref: "Rom.12",
        focus: "Mercy reshapes minds, communities, hospitality, and responses to enemies.",
        reflectionPrompt:
          "Which single instruction in Romans 12:9–21 feels most practical—and most challenging—right now?",
      },
      {
        title: "Welcoming Differing Consciences",
        ref: "Rom.14",
        focus: "Refusing to despise or judge siblings over disputable convictions.",
        reflectionPrompt:
          "What distinguishes healthy core convictions from judging someone’s debatable habits?",
      },
      {
        title: "Welcome One Another",
        ref: "Rom.15",
        focus: "Christ’s example unites diverse churches in shared hope and mission.",
        reflectionPrompt:
          "Notice Paul frames unity as giving glory to God together rather than erasing every difference.",
      },
    ],
  },
  {
    id: "epistles-of-joy-and-faith",
    category: "new-testament",
    title: "Ephesians, Philippians & James",
    subtitle: "Unity, humility, joy under pressure, and living faith across three concise letters.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Every Spiritual Blessing",
        ref: "Eph.1",
        recordId: "paul-rome",
        focus: "Adoption, redemption, and a prayer to know the hope of God’s calling.",
        reflectionPrompt:
          "Notice Paul begins Ephesians not with commands, but with gratitude and identity.",
      },
      {
        title: "By Grace & One New Humanity",
        ref: "Eph.2",
        focus: "Saved by grace for good works, tearing down the dividing wall of hostility.",
        reflectionPrompt:
          "How does 2:8–10 hold grace and good works together without letting either swallow the other?",
      },
      {
        title: "Walking Worthy in Unity",
        ref: "Eph.4",
        focus: "Humility, gifts equipping the church, truth in love, and forgiving quickly.",
        reflectionPrompt:
          "Which speech habit in 4:25–32 invites renewal in your closest relationships?",
      },
      {
        title: "Standing Firm in Peace",
        ref: "Eph.6",
        focus: "Daily resilience clothed in truth, justice, peace, faith, and steady prayer.",
        reflectionPrompt:
          "Notice the armor in Ephesians 6 is shaped largely by Isaiah’s portrait of God himself.",
      },
      {
        title: "Joy From Chains",
        ref: "Phil.1",
        recordId: "paul-rome",
        focus: "Prison setbacks unexpectedly open doors for the gospel.",
        reflectionPrompt:
          "What helps Paul stay generous toward rivals instead of growing bitter while confined?",
      },
      {
        title: "The Mindset of Christ",
        ref: "Phil.2",
        focus: "Self-emptying humility answered by exaltation—and shining without grumbling.",
        reflectionPrompt:
          "Read the Christ hymn (2:5–11) aloud slowly: what does downward greatness look like at home or work?",
      },
      {
        title: "Pressing On Toward the Goal",
        ref: "Phil.3",
        focus: "Trading status credentials for knowing Christ and looking ahead.",
        reflectionPrompt:
          "What old “scorecard” metrics is Paul inviting us to set aside?",
      },
      {
        title: "Doers of the Word",
        ref: "Jas.1",
        recordId: "james-brother",
        focus: "Endurance in trials, wisdom for asking, and quick ears before quick speech.",
        reflectionPrompt:
          "Read James 1:19 again—where could slowing down to listen defuse tension?",
      },
      {
        title: "No Favoritism & Active Faith",
        ref: "Jas.2",
        focus: "Welcoming the poor and proving trust through tangible mercy.",
        reflectionPrompt:
          "How do Paul (Romans 3) and James (James 2) address two different sides of real faith?",
      },
      {
        title: "Taming the Tongue",
        ref: "Jas.3",
        focus: "Sparks, rudders, and gentle peaceable wisdom from above.",
        reflectionPrompt:
          "Compare earthly rivalry with the traits of heavenly wisdom listed in 3:17–18.",
      },
    ],
  },
  {
    id: "prayer-across-scripture",
    category: "themes",
    title: "Learning to Pray Across Scripture",
    subtitle: "Honest prayers of intercession, gratitude, lament, surrender, and praise from Genesis to Paul.",
    durationLabel: "9 readings",
    entries: [
      {
        title: "Bold Intercession",
        ref: "Gen.18",
        recordId: "abraham",
        focus: "Abraham pleads persistently for justice and mercy on behalf of others.",
        reflectionPrompt:
          "What makes Abraham’s bold questioning sound respectful rather than arrogant?",
      },
      {
        title: "Hannah’s Poured-Out Heart",
        ref: "1Sam.1",
        recordId: "samuel",
        focus: "Silent tears misunderstood by Eli yet heard completely by God.",
        reflectionPrompt:
          "Notice Hannah’s peace arrives before her circumstances change. What shifted inside prayer?",
      },
      {
        title: "Solomon’s Temple Prayer",
        ref: "1Kgs.8",
        recordId: "temple",
        focus: "Praying toward forgiveness, strangers’ welcome, and humble repentance.",
        reflectionPrompt:
          "Look at 8:41–43—why does Solomon intentionally pray for foreigners far away?",
      },
      {
        title: "One Thing I Ask",
        ref: "Ps.27",
        recordId: "david",
        focus: "Courage, longing for God’s presence, and waiting bravely amid fear.",
        reflectionPrompt:
          "Notice how Psalm 27 moves back and forth between confidence and honest pleading.",
      },
      {
        title: "Confessing With “We”",
        ref: "Dan.9",
        recordId: "daniel",
        focus: "Reading Jeremiah sparks humble confession that owns a nation’s story.",
        reflectionPrompt:
          "Why does faithful Daniel pray “we have sinned” instead of blaming earlier generations?",
      },
      {
        title: "From the Belly of the Fish",
        ref: "Jonah.2",
        recordId: "jonah",
        focus: "A reluctant prophet discovers prayer reaches even the bottom of the sea.",
        reflectionPrompt:
          "Notice Jonah prays largely using phrases remembered from the Psalms. Why does shared Scripture help when words run dry?",
      },
      {
        title: "The Lord’s Prayer",
        ref: "Matt.6",
        focus: "Simple daily bread, forgiven debts, and trusting the Father’s quiet sight.",
        reflectionPrompt:
          "Pray Matthew 6:9–13 slowly, pausing one breath after each phrase.",
      },
      {
        title: "Jesus Prays for Unity",
        ref: "John.17",
        recordId: "crucifixion",
        focus: "On the eve of the cross, Jesus intercedes for future generations to be one.",
        reflectionPrompt:
          "What does it mean that Jesus prayed specifically for readers centuries later in 17:20?",
      },
      {
        title: "Immeasurably More",
        ref: "Eph.3",
        recordId: "paul-rome",
        focus: "Paul kneels praying believers grasp the breadth and depth of Christ’s love.",
        reflectionPrompt:
          "Compare what you usually pray for first with what Paul prioritizes in Ephesians 3:14–21.",
      },
    ],
  },
  {
    id: "women-of-faith-10",
    category: "themes",
    title: "Women of Courage & Faith",
    subtitle: "Ten pivotal women whose courage, wisdom, and witness shaped redemptive history.",
    durationLabel: "10 readings",
    entries: [
      {
        title: "Shiphrah & Puah",
        ref: "Exod.1",
        recordId: "moses",
        focus: "Two Hebrew midwives defy Pharaoh’s edict to safeguard newborns.",
        reflectionPrompt:
          "Why does Exodus preserve the midwives’ names while leaving Pharaoh unnamed?",
      },
      {
        title: "Rahab of Jericho",
        ref: "Josh.2",
        recordId: "conquest",
        focus: "An outsider sees God’s work clearly and acts boldly to protect life.",
        reflectionPrompt:
          "How does Rahab’s inclusion in Matthew 1’s genealogy stretch expectations of belonging?",
      },
      {
        title: "Deborah & Jael",
        ref: "Judg.4",
        recordId: "judge-deborah",
        focus: "Wise leadership and decisive courage liberate Israel in chaotic days.",
        reflectionPrompt:
          "What qualities make Deborah someone people actually traveled to seek counsel from?",
      },
      {
        title: "Ruth & Naomi",
        ref: "Ruth.1",
        recordId: "ruth-and-boaz",
        focus: "Unshakeable loyalty turns bitter loss into the opening of David’s line.",
        reflectionPrompt:
          "What sustains Ruth’s vow when turning back to Moab would have been safer and easier?",
      },
      {
        title: "Hannah’s Song",
        ref: "1Sam.2",
        recordId: "samuel",
        focus: "A bold song praising a God who lifts the lowly and humbles the proud.",
        reflectionPrompt:
          "Compare Hannah’s song here with Mary’s Magnificat in Luke 1. What echoes stand out?",
      },
      {
        title: "Queen Esther",
        ref: "Esth.4",
        recordId: "esther",
        focus: "Choosing risk and advocacy over silent comfort in Persia’s palace.",
        reflectionPrompt:
          "What steps does Esther take—including asking others to fast—before approaching the king?",
      },
      {
        title: "Mary of Nazareth",
        ref: "Luke.1",
        recordId: "mary",
        focus: "Honest wonder meeting courageous surrender: “Let it be to me.”",
        reflectionPrompt:
          "What risks did Mary’s yes carry inside a small Galilean village?",
      },
      {
        title: "Mary & Martha",
        ref: "Luke.10",
        focus: "Two sisters welcoming Jesus—one serving diligently, one sitting as a disciple.",
        reflectionPrompt:
          "How can busy care for others sometimes quietly crowd out simply listening?",
      },
      {
        title: "Mary Magdalene at the Tomb",
        ref: "John.20",
        recordId: "resurrection",
        focus: "First witness sent to tell the apostles, “I have seen the Lord!”",
        reflectionPrompt:
          "Notice Jesus restores Mary by speaking her single name.",
      },
      {
        title: "Lydia of Philippi",
        ref: "Acts.16",
        recordId: "paul",
        focus: "Europe’s first recorded believer opens her home to anchor a brand-new church.",
        reflectionPrompt:
          "How do Lydia’s business, curiosity, and hospitality turn into lasting ministry?",
      },
    ],
  },
];

export const BIBLE_READING_PLANS: readonly BibleReadingPlan[] = PLAN_SPECS.map((spec) => ({
  id: spec.id,
  category: spec.category,
  title: spec.title,
  subtitle: spec.subtitle,
  durationLabel: spec.durationLabel,
  entries: buildPlanEntries(spec.id, spec.entries),
}));

export function readingPlanById(id: string): BibleReadingPlan | undefined {
  return BIBLE_READING_PLANS.find((plan) => plan.id === id);
}

export function readingPlanEntryByDay(planId: string, day: number): ReadingPlanEntry | undefined {
  const plan = readingPlanById(planId);
  if (!plan || plan.entries.length === 0) return undefined;
  const clamped = Math.min(Math.max(Math.round(day), 1), plan.entries.length);
  return plan.entries[clamped - 1];
}

export function readingPlansByCategory(
  category: ReadingPlanCategory | "all",
): readonly BibleReadingPlan[] {
  if (category === "all") return BIBLE_READING_PLANS;
  return BIBLE_READING_PLANS.filter((plan) => plan.category === category);
}
