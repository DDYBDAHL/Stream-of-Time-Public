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
