import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { DatabaseSync } from "node:sqlite";
import { cosineSimFromBlob, embedQueryText, expandModernQueryTerms, mergeRrfLists } from "./embeddingUtils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HADITH_DB_PATH = path.join(__dirname, "data", "hadith.db");

// server/sunnahService.js
// Curated, reference-verified Prophetic Sunnah acts, Hadiths, and Asmā’ullāh al-Ḥusnā
// backed by the local SQLite Hadith database (imported from HadithTable.sql.gz).

const SUNNAH_LIBRARY = {
  anxiety: [
    {
      id: "bukhari-6369",
      keywords: ["worry", "worried", "anxious", "stress", "debt", "money", "future", "overwhelmed", "afraid", "fear", "lazy", "laziness", "procrastinate", "procrastinating", "procrastination"],
      title: "Prophetic Du‘ā’ Against Worry, Laziness & Debt",
      action: "Recite this Prophetic supplication slowly with presence of heart, handing your worry (Hamm) and grief (Ḥazan) back to Allah.",
      arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ",
      transliteration: "Allāhumma innī a‘ūdhu bika minal-hammi wal-ḥazan, wal-‘ajzi wal-kasal, wal-bukhli wal-jubn, wa ḍala‘id-dayni wa ghalabatir-rijāl.",
      translation: "O Allah, I seek refuge in You from worry and grief, from helplessness and laziness, from miserliness and cowardice, and from being overwhelmed by debt and by people.",
      source: "Sahih al-Bukhari 6369",
    },
    {
      id: "abudawud-1319",
      keywords: ["deadline", "chest", "tight", "distress", "matter", "pressure", "panic", "work", "exam", "pray", "salah"],
      title: "Hastening to Two Rak‘ahs of Ṣalāh",
      action: "Stand for two quiet rak‘ahs of prayer. Whenever a matter distressed the Prophet ﷺ, he turned immediately to Ṣalāh for relief.",
      arabic: "كَانَ النَّبِيُّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ إِذَا حَزَبَهُ أَمْرٌ صَلَّى",
      transliteration: "Kāna an-Nabiyyu ﷺ idhā ḥazabahu amrun ṣallā.",
      translation: "Whenever a matter distressed the Prophet ﷺ, he would hasten to prayer.",
      source: "Sunan Abi Dawud 1319 (Hasan)",
    },
    {
      id: "muslim-2664",
      keywords: ["effort", "enough", "fail", "failing", "plan", "control", "outcome", "strength", "weak", "job", "career", "study"],
      title: "Striving With Reliance on Allah (Ista‘in Billāh)",
      action: "Do what is within your reach and say 'Qaddarallāhu wa mā shā’a fa‘al', trusting Allah with the outcome rather than drowning in 'what ifs'.",
      arabic: "احْرِصْ عَلَى مَا يَنْفَعُكَ وَاسْتَعِنْ بِاللَّهِ وَلَا تَعْجَزْ",
      transliteration: "Iḥriṣ ‘alā mā yanfa‘uka wasta‘in billāhi wa lā ta‘jaz.",
      translation: "Be eager for what benefits you, seek help from Allah, and do not give up.",
      source: "Sahih Muslim 2664",
    },
    {
      id: "bukhari-4563",
      keywords: ["afraid", "fear", "people", "threat", "uncertain", "alone", "crisis"],
      title: "Declaring ḤasbunAllāhu wa Ni‘mal-Wakīl",
      action: "Say 'ḤasbunAllāhu wa ni‘mal-Wakīl' intentionally, remembering that Ibrāhīm (AS) and the Prophet ﷺ spoke it in moments of intense fear.",
      arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
      transliteration: "ḤasbunAllāhu wa ni‘mal-Wakīl.",
      translation: "Allah is sufficient for us, and He is the best Disposer of affairs.",
      source: "Sahih al-Bukhari 4563",
    },
    {
      id: "bukhari-6664",
      keywords: ["waswas", "whisper", "whispers", "intrusive", "thoughts", "doubt", "doubts", "shaytan"],
      title: "Relief From Intrusive Thoughts (Waswās)",
      action: "Seek refuge in Allah without acting on or voicing intrusive thoughts—for Allah forgives what whispers within the soul as long as it is not spoken or acted upon.",
      arabic: "إِنَّ اللَّهَ تَجَاوَزَ عَنْ أُمَّتِي مَا حَدَّثَتْ بِهِ أَنْفُسَهَا مَا لَمْ تَعْمَلْ أَوْ تَتَكَلَّمْ",
      transliteration: "Innallāha tajāwaza ‘an ummatī mā ḥaddathat bihi anfusahā mā lam ta‘mal aw tatakallam.",
      translation: "Allah forgives my followers those (evil deeds) their souls may whisper or suggest to them as long as they do not act on it or speak.",
      source: "Sahih al-Bukhari 6664",
    },
  ],

  grief: [
    {
      id: "muslim-918",
      keywords: ["loss", "lost", "died", "death", "miss", "broken", "pain", "hurt", "trial", "calamity", "hardship"],
      title: "The Du‘ā’ of Istirjā‘ in Loss & Hardship",
      action: "Whisper the Prophetic Istirjā‘ and ask Allah to reward your patience and replace what hurts with something better.",
      arabic: "إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ، اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي وَأَخْلِفْ لِي خَيْرًا مِنْهَا",
      transliteration: "Innā lillāhi wa innā ilayhi rāji‘ūn. Allāhumma’jurnī fī muṣībatī wa akhlif lī khayran minhā.",
      translation: "Indeed we belong to Allah and to Him we shall return. O Allah, reward me in my affliction and replace it for me with something better.",
      source: "Sahih Muslim 918",
    },
    {
      id: "bukhari-1303",
      keywords: ["cry", "crying", "tears", "weep", "grief", "sad", "heavy", "heartbreak", "sorrow"],
      title: "Merciful Tears Without Despair",
      action: "Do not suppress gentle tears; honor your grief while keeping your tongue pleasing to Allah, just as the Prophet ﷺ wept for his son Ibrāhīm.",
      arabic: "تَدْمَعُ الْعَيْنُ وَيَحْزَنُ الْقُلْبُ وَلَا نَقُولُ إِلَّا مَا يَرْضَى رَبُّنَا",
      transliteration: "Tadma‘ul-‘aynu wa yaḥzanul-qalbu wa lā naqūlu illā mā yarḍā Rabbunā.",
      translation: "The eyes shed tears and the heart grieves, yet we say only that which pleases our Lord.",
      source: "Sahih al-Bukhari 1303 · Sahih Muslim 2315",
    },
  ],

  anger: [
    {
      id: "bukhari-3282",
      keywords: ["angry", "anger", "furious", "mad", "snap", "argument", "irritated", "frustrated", "rage"],
      title: "Seeking Refuge From Shayṭān’s Provocation",
      action: "Pause before replying and say 'A‘ūdhu billāhi minash-shayṭānir-rajīm'—the exact Prophetic cure for boiling anger.",
      arabic: "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ",
      transliteration: "A‘ūdhu billāhi minash-shayṭānir-rajīm.",
      translation: "I seek refuge in Allah from the accursed Shayṭān.",
      source: "Sahih al-Bukhari 3282 · Sahih Muslim 2610",
    },
    {
      id: "abudawud-4782",
      keywords: ["stand", "standing", "shout", "yell", "temper", "calm", "body", "reaction"],
      title: "Lowering Your Posture to Cool Anger",
      action: "If you are standing while angry, sit down; if anger persists, lie down—breaking the physical surge of Ghaḍab as taught by the Prophet ﷺ.",
      arabic: "إِذَا غَضِبَ أَحَدُكُمْ وَهُوَ قَائِمٌ فَلْيَجْلِسْ، فَإِنْ ذَهَبَ عَنْهُ الْغَضَبُ وَإِلَّا فَلْيَضْطَجِعْ",
      transliteration: "Idhā ghaḍiba aḥadukum wa huwa qā’imun falyajlis...",
      translation: "When one of you becomes angry while standing, let him sit down; if the anger leaves him, well and good; otherwise let him lie down.",
      source: "Sunan Abi Dawud 4782 (Sahih)",
    },
  ],

  loneliness: [
    {
      id: "muslim-482",
      keywords: ["alone", "lonely", "unheard", "nobody", "isolated", "distant", "dua", "sujud", "prayer"],
      title: "Pouring Out Your Heart in Sujūd",
      action: "Make Wuḍū’ and lengthen your prostration (Sujūd), speaking to Allah privately—for the servant is never closer to his Lord than in Sujūd.",
      arabic: "أَقْرَبُ مَا يَكُونُ الْعَبْدُ مِنْ رَبِّهِ وَهُوَ سَاجِدٌ فَأَكْثِرُوا الدُّعَاءَ",
      transliteration: "Aqrabu mā yakūnul-‘abdu min Rabbihi wa huwa sājidun fa-akthirud-du‘ā’.",
      translation: "The closest a servant is to his Lord is while in prostration, so increase in supplication.",
      source: "Sahih Muslim 482",
    },
    {
      id: "muslim-408",
      keywords: ["worry", "isolated", "heart", "salawat", "comfort", "peace"],
      title: "Sending Ṣalawāt Upon the Prophet ﷺ",
      action: "Spend two quiet minutes sending peace and blessings upon the Prophet ﷺ—for whoever sends one blessing upon him, Allah sends ten blessings upon them.",
      arabic: "مَنْ صَلَّى عَلَيَّ وَاحِدَةً صَلَّى اللَّهُ عَلَيْهِ عَشْرًا",
      transliteration: "Man ṣallā ‘alayya wāḥidatan ṣallallāhu ‘alayhi ‘ashrā.",
      translation: "He who blesses me once, Allah would bless him ten times.",
      source: "Sahih Muslim 408",
    },
  ],

  guilt: [
    {
      id: "abudawud-1521",
      keywords: ["sin", "missed", "prayer", "pray", "wudu", "ashamed", "embarrassed", "guilt", "repent", "tawbah", "forgive", "slip"],
      title: "Two Rak‘ahs of Ṣalāt at-Tawbah",
      action: "Perform Wuḍū’ carefully, pray two quiet rak‘ahs, and ask Allah’s forgiveness—the Prophet ﷺ promised Allah forgives the servant who turns back this way.",
      arabic: "مَا مِنْ رَجُلٍ يُذْنِبُ ذَنْبًا ثُمَّ يَقُومُ فَيَتَطَهَّرُ ثُمَّ يُصَلِّي ثُمَّ يَسْتَغْفِرُ اللَّهَ إِلَّا غَفَرَ اللَّهُ لَهُ",
      transliteration: "Mā min rajulin yudhni-bu dhanban thumma yaqūmu fayataṭahharu thumma yuṣallī thumma yastaghfirullāha illā ghafarallāhu lah.",
      translation: "No servant commits a sin, then purifies himself, prays two rak‘ahs, and seeks Allah’s forgiveness, except that Allah forgives him.",
      source: "Sunan Abi Dawud 1521 · Jami‘ at-Tirmidhi 406 (Sahih)",
    },
    {
      id: "tirmidhi-1987",
      keywords: ["scroll", "scrolling", "wasted", "phone", "time", "mistake", "habit", "relapse", "bad", "good"],
      title: "Following a Slip With a Good Deed",
      action: "Follow your slip with a quiet good deed—a hidden charity, a kind word, or 'SubḥānAllāhi wa biḥamdihi'—to wipe out the trace on your heart.",
      arabic: "وَأَتْبِعِ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا",
      transliteration: "Wa atbi‘is-sayyi’atal-ḥasanata tamḥuhā.",
      translation: "And follow up a bad deed with a good deed; it will wipe it out.",
      source: "Jami‘ at-Tirmidhi 1987 (Hasan Sahih)",
    },
    {
      id: "tirmidhi-3334",
      keywords: ["hard", "hardened", "soften", "stain", "rust", "distant", "cold", "numb"],
      title: "Polishing the Heart Through Repentance",
      action: "Refrain from what weighs down the heart, seek Allah's forgiveness, and repent sincerely—for turning back cleanses the dark spots that build upon the heart.",
      arabic: "إِنَّ الْعَبْدَ إِذَا أَخْطَأَ خَطِيئَةً نُكِتَتْ فِي قَلْبِهِ نُكْتَةٌ سَوْدَاءُ فَإِذَا هُوَ نَزَعَ وَاسْتَغْفَرَ وَتَابَ سُقِلَ قَلْبُهُ",
      transliteration: "Innal-‘abda idhā akhṭa’a khaṭī’atan nukitat fī qalbihi nuktatun sawdā’, fa-idhā huwa naza‘a wastaghfara wa tāba suqila qalbuh.",
      translation: "When the slave of Allah commits a sin, a black spot appears on his heart. When he refrains from it, seeks forgiveness and repents, his heart is polished clean.",
      source: "Jami‘ at-Tirmidhi 3334 (Hasan)",
    },
  ],

  fatigue: [
    {
      id: "bukhari-4205",
      keywords: ["tired", "exhausted", "drained", "burnout", "energy", "strength", "weak", "numb", "heavy"],
      title: "Drawing Strength From Lā Ḥawla wa Lā Quwwata Illā Billāh",
      action: "When drained, repeat 'Lā ḥawla wa lā quwwata illā billāh'—recognizing that all strength to endure or change comes solely from Allah.",
      arabic: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
      transliteration: "Lā ḥawla wa lā quwwata illā billāh.",
      translation: "There is no might nor power except through Allah (a treasure from the treasures of Paradise).",
      source: "Sahih al-Bukhari 4205 · Sahih Muslim 2704",
    },
    {
      id: "bukhari-6464",
      keywords: ["consistent", "consistency", "routine", "small", "overwhelmed", "dry", "numb", "habit", "salah", "pray", "prayer", "deed", "purpose", "patient", "patience"],
      title: "One Small, Steady Deed (Istiqāmah)",
      action: "Do not overwhelm yourself today—choose one tiny, sincere act of worship (even 3 minutes of Qur’an or Dhikr) and guard its consistency.",
      arabic: "أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ",
      transliteration: "Aḥabbul-a‘māli ilallāhi adwamuhā wa in qall.",
      translation: "The most beloved deeds to Allah are those done consistently, even if they are small.",
      source: "Sahih al-Bukhari 6464 · Sahih Muslim 783",
    },
    {
      id: "tirmidhi-3524",
      keywords: ["stuck", "help", "mercy", "handle", "myself", "collapse", "overwhelmed"],
      title: "Calling Upon the Ever-Living for Help",
      action: "Whisper 'Yā Ḥayyu yā Qayyūm bi-raḥmatika astaghīth'—handing over every affair you feel too weak to carry.",
      arabic: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ",
      transliteration: "Yā Ḥayyu yā Qayyūmu bi-raḥmatika astaghīth, aṣliḥ lī sha’nī kullahu wa lā takilnī ilā nafsī ṭarfata ‘ayn.",
      translation: "O Ever-Living, O Sustainer, in Your mercy I seek relief; set right all my affairs and do not leave me to myself even for the blink of an eye.",
      source: "Jami‘ at-Tirmidhi 3524 (Hasan)",
    },
    {
      id: "bukhari-5017",
      keywords: ["sleep", "insomnia", "night", "nightmare", "restless", "bed", "awake"],
      title: "Prophetic Bedtime Recitation for Tranquility",
      action: "When going to bed at night, cup your palms, recite Surah Al-Ikhlas, Al-Falaq, and An-Nas, blow lightly into your palms, and wipe over your body as the Prophet ﷺ did.",
      arabic: "كَانَ إِذَا أَوَى إِلَى فِرَاشِهِ كُلَّ لَيْلَةٍ جَمَعَ كَفَّيْهِ ثُمَّ نَفَثَ فِيهِمَا فَقَرَأَ فِيهِمَا قُلْ هُوَ اللَّهُ أَحَدٌ وَقُلْ أَعُوذُ بِرَبِّ الْفَلَقِ وَقُلْ أَعُوذُ بِرَبِّ النَّاسِ",
      transliteration: "Kāna idhā awā ilā firāshihi kulla laylatin jama‘a kaffayhi...",
      translation: "Whenever the Prophet ﷺ went to bed every night, he cupped his hands together, blew into them after reciting Surat Al-Ikhlas, Surat Al-Falaq and Surat An-Nas, and rubbed them over his body.",
      source: "Sahih al-Bukhari 5017",
    },
  ],

  gratitude: [
    {
      id: "muslim-2999",
      keywords: ["blessed", "blessing", "blessings", "answered", "relief", "eased", "grateful", "alhamdulillah"],
      title: "The Believer’s Wondrous Gratitude (Shukr)",
      action: "Pause to thank Allah explicitly when ease comes—for the Prophet ﷺ taught that when good reaches a believer, he is grateful and that is good for him.",
      arabic: "عَجَبًا لِأَمْرِ الْمُؤْمِنِ إِنَّ أَمْرَهُ كُلَّهُ خَيْرٌ، إِنْ أَصَابَتْهُ سَرَّاءُ شَكَرَ فَكَانَ خَيْرًا لَهُ",
      transliteration: "‘Ajaban li-amril-mu’mini inna amrahu kullahu khayr; in aṣābathu sarrā’u shakara fakāna khayran lah.",
      translation: "How wondrous is the affair of the believer, for there is good for him in every matter: if ease befalls him, he is grateful and that is good for him.",
      source: "Sahih Muslim 2999",
    },
    {
      id: "tirmidhi-1954",
      keywords: ["friend", "family", "mother", "father", "spouse", "helped", "favor", "thank", "thankful"],
      title: "Thanking Allah by Thanking Someone Today",
      action: "Send a sincere message or make Du‘ā’ for someone Allah used as a means of good in your life today.",
      arabic: "مَنْ لَا يَشْكُرُ النَّاسَ لَا يَشْكُرُ اللَّهَ",
      transliteration: "Man lā yashkurin-nāsa lā yashkurullāh.",
      translation: "Whoever does not thank people has not thanked Allah.",
      source: "Jami‘ at-Tirmidhi 1954 (Sahih)",
    },
    {
      id: "abudawud-2774",
      keywords: ["joy", "news", "relieved", "sujud", "humble", "prostrate", "grateful"],
      title: "Sujūd ash-Shukr (Prostration of Gratitude)",
      action: "Fall into a single brief prostration of gratitude (Sujūd ash-Shukr) to thank Allah humbly for this blessing or ease.",
      arabic: "كَانَ إِذَا أَتَاهُ أَمْرٌ يَسُرُّهُ خَرَّ سَاجِدًا شُكْرًا لِلَّهِ",
      transliteration: "Kāna idhā atāhu amrun yasurruhu kharra sājidan shukran lillāh.",
      translation: "Whenever something came to the Prophet ﷺ that pleased him, he would fall down in prostration in gratitude to Allah.",
      source: "Sunan Abi Dawud 2774 (Sahih)",
    },
    {
      id: "bukhari-6490",
      keywords: ["compare", "comparing", "envy", "jealous", "behind", "inferior", "contentment"],
      title: "Healing Comparison by Looking With Gratitude",
      action: "When comparison unsettles your heart, also look toward those who have less than you in wealth or ease—so you recognize and appreciate Allah's favors upon you.",
      arabic: "إِذَا نَظَرَ أَحَدُكُمْ إِلَى مَنْ فُضِّلَ عَلَيْهِ فِي الْمَالِ وَالْخَلْقِ فَلْيَنْظُرْ إِلَى مَنْ هُوَ أَسْفَلَ مِنْهُ",
      transliteration: "Idhā naẓara aḥadukum ilā man fuḍḍila ‘alayhi fil-māli wal-khalqi falyanẓur ilā man huwa asfala minh.",
      translation: "If anyone of you looks at a person favored over him in property and appearance, then he should also look at the one who is below him.",
      source: "Sahih al-Bukhari 6490",
    },
  ],
};

const NAMES_OF_ALLAH = [
  {
    name: "Ar-Razzāq",
    meaning: "The Constant Provider",
    keywords: ["money", "debt", "job", "work", "income", "provision", "rizq", "rent", "bills", "career", "deadline"],
    moods: [],
    whenToUse: "When worrying about provision, livelihood, work, or deadlines.",
  },
  {
    name: "At-Tawwāb",
    meaning: "The Ever-Accepting of Repentance",
    keywords: ["sin", "guilt", "ashamed", "embarrassed", "missed", "prayer", "scroll", "wasted", "slip", "repent", "forgive"],
    moods: ["Guilty", "Ashamed"],
    whenToUse: "When feeling guilt over a slip-up or wanting to return sincerely to Allah.",
  },
  {
    name: "Al-Jabbār",
    meaning: "The Mender of Broken Hearts",
    keywords: ["broken", "heartbreak", "grief", "loss", "died", "hurt", "betrayed", "cry", "tears"],
    moods: ["Grieving", "Heartbroken", "Sad"],
    whenToUse: "When grieving, heartbroken, or carrying deep emotional pain.",
  },
  {
    name: "Al-Qarīb",
    meaning: "The Ever-Near",
    keywords: ["alone", "lonely", "distant", "unheard", "nobody", "isolated", "far"],
    moods: ["Lonely"],
    whenToUse: "When feeling isolated, unheard, or distant from Allah or people.",
  },
  {
    name: "Al-Wakīl",
    meaning: "The Best Disposer of Affairs",
    keywords: ["control", "plan", "uncertain", "future", "afraid", "worry", "anxious", "outcome", "stress"],
    moods: ["Anxious", "Overwhelmed", "Doubtful", "Al-Qalaq"],
    whenToUse: "When trying to control outcomes or feeling overwhelmed by uncertainty.",
  },
  {
    name: "Al-Ḥalīm",
    meaning: "The Most Forbearing & Gentle",
    keywords: ["angry", "anger", "frustrated", "mad", "temper", "annoyed", "argument", "unfair"],
    moods: ["Frustrated", "Angry"],
    whenToUse: "When struggling with anger, irritation, or conflict with others.",
  },
  {
    name: "Al-Qawiyy",
    meaning: "The All-Strong",
    keywords: ["tired", "exhausted", "weak", "drained", "burnout", "energy", "numb"],
    moods: ["Exhausted", "Tired", "Numb"],
    whenToUse: "When physically or spiritually drained and out of strength.",
  },
  {
    name: "Ash-Shakūr",
    meaning: "The Most Appreciative",
    keywords: ["grateful", "thankful", "blessed", "alhamdulillah", "eased", "relief", "answered", "joy"],
    moods: ["Grateful", "Happy", "Serene", "Calm", "Inspired", "Content", "Hopeful", "Sakīnah", "Al-Basṭ"],
    whenToUse: "When thanking Allah for ease, relief, or even small unnoticed efforts.",
  },
];

const MOOD_TO_SUNNAH_BUCKET = {
  Anxious: "anxiety",
  Overwhelmed: "anxiety",
  Doubtful: "anxiety",
  "Al-Qalaq": "anxiety",
  Grieving: "grief",
  Sad: "grief",
  Heartbroken: "grief",
  Hopeless: "grief",
  "Al-Qabḍ": "grief",
  Frustrated: "anger",
  Angry: "anger",
  Lonely: "loneliness",
  Guilty: "guilt",
  Ashamed: "guilt",
  Exhausted: "fatigue",
  Tired: "fatigue",
  Numb: "fatigue",
  Restless: "fatigue",
  Grateful: "gratitude",
  Happy: "gratitude",
  Serene: "gratitude",
  Calm: "gratitude",
  Inspired: "gratitude",
  Content: "gratitude",
  Hopeful: "gratitude",
  "Sakīnah": "gratitude",
  "Al-Basṭ": "gratitude",
};

function hasWord(text = "", kw = "") {
  const escaped = String(kw).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

/**
 * Dynamically scores and selects the best 2–3 verified Prophetic Sunnah options
 * matching BOTH the user's journal text (whole-word) and their logged mood.
 */
export function getVerifiedSunnahForMood(mood = "neutral", journal = "") {
  const bucket = MOOD_TO_SUNNAH_BUCKET[mood] || "anxiety";
  const lowerJournal = String(journal || "").toLowerCase();
  const hasDistressWords = /\b(distress|disturb|worry|worried|anxious|anxiety|panic|chest|tight|deadline|pressure|fear|scared)\b/i.test(lowerJournal);

  const allItems = Object.entries(SUNNAH_LIBRARY).flatMap(([b, items]) =>
    items.map((item) => {
      if (item.id === "abudawud-1319" && bucket === "gratitude" && !hasDistressWords) {
        return { item, score: -1 };
      }
      const keywordHits = (item.keywords || []).reduce(
        (sum, kw) => (hasWord(lowerJournal, kw) ? sum + 3 : sum),
        0
      );
      const moodBonus = b === bucket ? 2 : 0;
      return { item, score: keywordHits + moodBonus };
    })
  );

  allItems.sort((a, b) => b.score - a.score);
  const top = allItems.filter((e) => e.score >= 0).slice(0, 3).map((entry) => entry.item);
  return top.length ? top : SUNNAH_LIBRARY[bucket] || SUNNAH_LIBRARY.anxiety;
}

/**
 * Dynamically selects the most fitting Name of Allah (Asmā’ullāh al-Ḥusnā)
 * based on the journal content and mood, so the AI uses it only when relevant.
 */
export function getMatchedNameOfAllah(mood = "neutral", journal = "") {
  const lowerJournal = String(journal || "").toLowerCase();
  let best = NAMES_OF_ALLAH[4]; // Al-Wakīl default
  let bestScore = -1;

  for (const entry of NAMES_OF_ALLAH) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (lowerJournal.includes(kw)) score += 3;
    }
    if (entry.moods.includes(mood)) score += 2;
    if (score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  return best;
}

/**
 * Matches the AI's reflection text back to a verified Sunnah entry ONLY if the reflection
 * actually cites or refers to that Hadith (no blind card stapling when pure Qur'an/heart prose).
 */
export function matchVerifiedSunnah(mood = "neutral", reflectionText = "", journal = "") {
  const candidates = getVerifiedSunnahForMood(mood, journal);
  const lower = String(reflectionText || "").toLowerCase();

  const matched = candidates.find((s) => {
    const numberMatch = s.source.match(/\b\d{3,5}\b/);
    if (numberMatch && lower.includes(numberMatch[0])) return true;
    const baseSource = s.source.replace(/\([^)]*\)/g, "").split("·")[0].trim().toLowerCase();
    return (baseSource && lower.includes(baseSource)) || lower.includes(s.title.toLowerCase());
  });

  return matched || null;
}

/* ─────────────────────────────────────────
   LOCAL SQLITE HADITH DATABASE (+ SUNNAHSOURCE FALLBACK)
───────────────────────────────────────── */
const SUNNAH_API_BASE = () =>
  (process.env.SUNNAH_API_BASE || "https://sunnahsource.org/hadithapis/api/").replace(/\/?$/, "/");

export const SUNNAH_COLLECTIONS = {
  bukhari: {
    slug: "bukhari",
    dbCollection: "bukhari",
    name: "Sahih al-Bukhari",
    arabicName: "صحيح البخاري",
    tagline: "Authentic Prophetic Traditions",
    envKey: "SUNNAH_KEY_BUKHARI",
  },
  muslim: {
    slug: "muslim",
    dbCollection: "muslim",
    name: "Sahih Muslim",
    arabicName: "صحيح مسلم",
    tagline: "Authentic Prophetic Traditions",
    envKey: "SUNNAH_KEY_MUSLIM",
  },
  abudawud: {
    slug: "abudawud",
    dbCollection: "abudawud",
    name: "Sunan Abi Dawud",
    arabicName: "سنن أبي داود",
    tagline: "Authenticated Sunan Narrations",
  },
  tirmidhi: {
    slug: "tirmidhi",
    dbCollection: "tirmidhi",
    name: "Jami‘ at-Tirmidhi",
    arabicName: "جامع الترمذي",
    tagline: "Graded Prophetic Traditions",
  },
  nasai: {
    slug: "nasai",
    dbCollection: "nasai",
    name: "Sunan an-Nasa'i",
    arabicName: "سنن النسائي",
    tagline: "Hadith Traditions & Jurisprudence",
  },
  ibnmajah: {
    slug: "ibnmajah",
    dbCollection: "ibnmajah",
    name: "Sunan Ibn Majah",
    arabicName: "سنن ابن ماجه",
    tagline: "Sunan Prophetic Reports",
  },
  hisn: {
    slug: "hisn",
    dbCollection: "hisn",
    name: "Hisn al-Muslim",
    arabicName: "حصن المسلم",
    tagline: "Fortress of the Muslim · Daily Du‘ā’s",
    envKey: "SUNNAH_KEY_HISN",
  },
  virtues: {
    slug: "virtues",
    dbCollection: "virtues",
    name: "Virtues of the Qur'an",
    arabicName: "فضائل الآيات والسور",
    tagline: "Special Virtues of Chapters & Verses",
    envKey: "SUNNAH_KEY_VIRTUES",
  },
  qudsi40: {
    slug: "qudsi40",
    dbCollection: "forty",
    dbBookNumber: "2",
    name: "Forty Hadith Qudsi",
    arabicName: "الحديث القدسي",
    tagline: "Sacred Sayings of Allah",
    envKey: "SUNNAH_KEY_QUDSI40",
  },
  nawawi40: {
    slug: "nawawi40",
    dbCollection: "forty",
    dbBookNumber: "1",
    name: "An-Nawawi's 40 Hadith",
    arabicName: "الأربعون النووية",
    tagline: "Foundational Prophetic Principles",
  },
  riyadussalihin: {
    slug: "riyadussalihin",
    dbCollection: "riyadussalihin",
    name: "Riyad as-Salihin",
    arabicName: "رياض الصالحين",
    tagline: "Gardens of the Righteous · Character & Heart",
  },
  shamail: {
    slug: "shamail",
    dbCollection: "shamail",
    name: "Ash-Shama'il Al-Muhammadiyah",
    arabicName: "الشمائل المحمدية",
    tagline: "Noble Character of the Prophet ﷺ",
    envKey: "SUNNAH_KEY_SHAMAIL",
  },
  adab: {
    slug: "adab",
    dbCollection: "adab",
    name: "Al-Adab Al-Mufrad",
    arabicName: "الأدب المفرد",
    tagline: "Prophetic Manners & Empathy",
  },
  ahmad: {
    slug: "ahmad",
    dbCollection: "ahmad",
    name: "Musnad Ahmad",
    arabicName: "مسند أحمد",
    tagline: "Classical Musnad Narrations",
  },
  bulugh: {
    slug: "bulugh",
    dbCollection: "bulugh",
    name: "Bulugh al-Maram",
    arabicName: "بلوغ المرام",
    tagline: "Evidence-Based Sacred Rulings",
  },
  mishkat: {
    slug: "mishkat",
    dbCollection: "mishkat",
    name: "Mishkat al-Masabih",
    arabicName: "مشكاة المصابيح",
    tagline: "Comprehensive Niche of Lamps",
  },
};

const DB_TO_PUBLIC_SLUG = {
  bukhari: "bukhari",
  muslim: "muslim",
  abudawud: "abudawud",
  tirmidhi: "tirmidhi",
  nasai: "nasai",
  ibnmajah: "ibnmajah",
  hisn: "hisn",
  virtues: "virtues",
  shamail: "shamail",
  riyadussalihin: "riyadussalihin",
  adab: "adab",
  ahmad: "ahmad",
  bulugh: "bulugh",
  mishkat: "mishkat",
};

const hadithCache = new Map();
const pageCache = new Map();
let dbInstance = null;
let dbCollectionsSet = null;

function getHadithDb() {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(HADITH_DB_PATH)) return null;
  try {
    dbInstance = new DatabaseSync(HADITH_DB_PATH, { readOnly: true });
    const rows = dbInstance.prepare("SELECT DISTINCT collection FROM hadiths").all();
    dbCollectionsSet = new Set(rows.map((r) => String(r.collection || "").toLowerCase()));
    return dbInstance;
  } catch (err) {
    console.warn("⚠️ Could not open local hadith.db:", err.message);
    dbInstance = null;
    return null;
  }
}

export function isHadithDbConfigured() {
  return Boolean(getHadithDb());
}

export function getHadithCount() {
  const db = getHadithDb();
  if (!db) return 0;
  try {
    return Number(db.prepare("SELECT COUNT(*) AS cnt FROM hadiths").get()?.cnt || 0);
  } catch {
    return 0;
  }
}

function splitNarratorFromEnglish(englishText = "") {
  const trimmed = String(englishText || "").trim();
  const m = trimmed.match(/^((?:Narrated|On the authority of|It was narrated(?: from| that)?|Reported)[^:\n]{2,110}:)\s*([\s\S]*)$/i);
  if (m) {
    return { narrator: m[1].trim(), body: m[2].trim() || trimmed };
  }
  return { narrator: "", body: trimmed };
}

function formatDbRow(row, requestedSlug = "") {
  if (!row) return null;
  let publicSlug = requestedSlug;
  if (!publicSlug) {
    if (row.collection === "forty") {
      publicSlug = row.bookNumber === "2" ? "qudsi40" : row.bookNumber === "1" ? "nawawi40" : "forty";
    } else {
      publicSlug = DB_TO_PUBLIC_SLUG[row.collection] || row.collection;
    }
  }
  const colMeta = SUNNAH_COLLECTIONS[publicSlug];
  const { narrator, body } = splitNarratorFromEnglish(row.englishText);
  const grade = String(row.englishGrade || "").trim();
  const colName = colMeta?.name || publicSlug;
  const sourceBase = `${colName} ${row.hadithNumber || ""}`.trim();
  const source = grade && !sourceBase.toLowerCase().includes(grade.toLowerCase()) && !/^Sahih\b/i.test(colName)
    ? `${sourceBase} (${grade})`
    : sourceBase;

  return {
    id: row.arabicURN || `${publicSlug}-${row.hadithNumber}`,
    bookSlug: publicSlug,
    hadithNumber: String(row.hadithNumber || ""),
    arabic: row.arabicMatn || row.arabicFull || "",
    arabicFull: row.arabicFull || row.arabicMatn || "",
    arabicHeading: row.arabicBabName || "",
    translation: body || row.englishText || "",
    englishHeading: row.englishBabName || "",
    narrator,
    chapterNumber: row.bookNumber || "",
    chapterEnglish: row.englishBabName || "",
    chapterArabic: row.arabicBabName || "",
    source,
    inBookRef: row.englishBabNumber ? `Book ${row.bookNumber}, Chapter ${row.englishBabNumber}` : "",
    grading: grade || row.arabicGrade || "",
    verified: true,
  };
}

function queryDbHadithByRef(bookSlug, number) {
  const db = getHadithDb();
  if (!db) return null;

  const col = SUNNAH_COLLECTIONS[bookSlug];
  const dbCol = col?.dbCollection || (bookSlug === "forty" ? "forty" : bookSlug);
  const numStr = String(number || "").trim();
  if (!dbCol || !numStr) return null;

  let row = null;
  if (col?.dbBookNumber) {
    row = db
      .prepare("SELECT * FROM hadiths WHERE collection = ? AND bookNumber = ? AND hadithNumber = ? LIMIT 1")
      .get(dbCol, col.dbBookNumber, numStr);
  } else {
    row = db
      .prepare("SELECT * FROM hadiths WHERE collection = ? AND hadithNumber = ? LIMIT 1")
      .get(dbCol, numStr);
  }

  if (!row && /^\d+$/.test(numStr)) {
    const asInt = Number(numStr);
    if (col?.dbBookNumber) {
      row = db
        .prepare("SELECT * FROM hadiths WHERE collection = ? AND bookNumber = ? AND ourHadithNumber = ? LIMIT 1")
        .get(dbCol, col.dbBookNumber, asInt);
    } else {
      row = db
        .prepare("SELECT * FROM hadiths WHERE collection = ? AND ourHadithNumber = ? LIMIT 1")
        .get(dbCol, asInt);
    }
  }

  return formatDbRow(row, bookSlug);
}

function queryDbHadithsPage(bookSlug, safePage, safeLimit) {
  const db = getHadithDb();
  if (!db) return null;

  const col = SUNNAH_COLLECTIONS[bookSlug];
  const dbCol = col?.dbCollection || bookSlug;
  const offset = (safePage - 1) * safeLimit;

  let total = 0;
  let rows = [];
  if (col?.dbBookNumber) {
    total = Number(
      db.prepare("SELECT COUNT(*) AS cnt FROM hadiths WHERE collection = ? AND bookNumber = ?")
        .get(dbCol, col.dbBookNumber)?.cnt || 0
    );
    rows = db
      .prepare("SELECT * FROM hadiths WHERE collection = ? AND bookNumber = ? ORDER BY ourHadithNumber ASC, arabicURN ASC LIMIT ? OFFSET ?")
      .all(dbCol, col.dbBookNumber, safeLimit, offset);
  } else {
    total = Number(
      db.prepare("SELECT COUNT(*) AS cnt FROM hadiths WHERE collection = ?")
        .get(dbCol)?.cnt || 0
    );
    rows = db
      .prepare("SELECT * FROM hadiths WHERE collection = ? ORDER BY ourHadithNumber ASC, arabicURN ASC LIMIT ? OFFSET ?")
      .all(dbCol, safeLimit, offset);
  }

  return {
    book: {
      slug: col?.slug || bookSlug,
      name: col?.name || bookSlug,
      arabicName: col?.arabicName || "",
    },
    page: safePage,
    perPage: safeLimit,
    total,
    hadiths: rows.map((r) => formatDbRow(r, col?.slug || bookSlug)).filter(Boolean),
  };
}

/**
 * Full-text search across the local SQLite Hadith database (FTS5),
 * prioritizing authentic (Sahih / Hasan / Bukhari / Muslim) narrations.
 */
const FTS_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "what", "how", "when", "why",
  "does", "did", "can", "could", "should", "would", "will", "are", "was", "were", "been",
  "feel", "feeling", "feels", "allah", "islam", "islamic", "sunnah", "prophetic", "prophet",
  "heart", "soul", "mind", "myself", "yourself", "others", "someone", "people", "person",
  "toward", "towards", "about", "into", "over", "after", "before", "between", "against",
  "purify", "help", "overcome", "deal", "handle", "cope", "make", "want", "need", "find",
  "stop", "start", "begin", "keep", "stay", "still", "more", "most", "much", "many",
]);

export function searchHadithsFts(query, limit = 3) {
  const db = getHadithDb();
  if (!db) return [];

  const { expandedTokens } = expandModernQueryTerms(query);
  const tokens = expandedTokens.filter((w) => !FTS_STOPWORDS.has(w)).slice(0, 8);
  if (!tokens.length) return [];

  const ftsQuery = tokens.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
  try {
    const rows = db
      .prepare(`
        SELECT h.*
        FROM hadiths_fts f
        JOIN hadiths h ON h.arabicURN = f.rowid
        WHERE hadiths_fts MATCH ?
          AND LOWER(h.englishGrade) NOT LIKE '%da''if%'
          AND LOWER(h.englishGrade) NOT LIKE '%mawdu%'
          AND (
            h.collection IN ('bukhari', 'muslim', 'hisn', 'forty', 'riyadussalihin')
            OR LOWER(h.englishGrade) LIKE '%sahih%'
            OR LOWER(h.englishGrade) LIKE '%hasan%'
          )
        ORDER BY bm25(hadiths_fts) ASC
        LIMIT ?
      `)
      .all(ftsQuery, Math.max(1, Math.min(limit, 24)));

    return rows.map((r) => ({ ...formatDbRow(r), xrefs: r.xrefs || "" })).filter(Boolean);
  } catch (err) {
    console.warn("⚠️ Hadith FTS search error:", err.message);
    return [];
  }
}

let cachedHadithVectors = null;

function getCachedHadithVectors() {
  if (cachedHadithVectors !== null) return cachedHadithVectors;
  const db = getHadithDb();
  if (!db) return [];
  try {
    const hasTable = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='hadith_embeddings'")
      .get();
    if (!hasTable) {
      cachedHadithVectors = [];
      return [];
    }
    const rows = db
      .prepare(`
        SELECT h.*, e.vector
        FROM hadith_embeddings e
        JOIN hadiths h ON h.arabicURN = e.arabicURN
      `)
      .all();
    cachedHadithVectors = rows;
    return rows;
  } catch {
    cachedHadithVectors = [];
    return [];
  }
}

export function clearHadithVectorCache() {
  cachedHadithVectors = null;
}

function getCollectionQualityBoost(hit) {
  let boost = 0;
  const col = String(hit.bookSlug || "").toLowerCase();
  const grade = String(hit.grading || "").toLowerCase();
  if (col === "bukhari" || col === "muslim") boost += 0.006;
  else if (col === "qudsi40" || col === "nawawi40" || col === "hisn" || col === "riyadussalihin") boost += 0.004;
  if (grade.includes("sahih")) boost += 0.004;
  else if (grade.includes("hasan")) boost += 0.002;
  const len = (hit.translation || "").length;
  if (len > 40 && len < 650) boost += 0.002;
  else if (len > 1400) boost -= 0.003;
  return boost;
}

function normalizeXrefKeys(hit) {
  const keys = [];
  const baseNum = String(hit.hadithNumber || "").replace(/[a-z]+$/i, "");
  if (hit.bookSlug && baseNum) keys.push(`${hit.bookSlug}:${baseNum}`);
  if (hit.xrefs) {
    for (const part of String(hit.xrefs).split(/[,\s;]+/)) {
      const clean = part.trim().toLowerCase().replace(/[a-z]+$/i, "");
      if (clean.length >= 4) keys.push(`xref:${clean}`);
    }
  }
  return keys;
}

export function deduplicateHadiths(items = [], limit = 4) {
  const out = [];
  const seenIds = new Set();
  const seenKeys = new Set();
  const seenPrefixes = new Set();

  for (const item of items) {
    if (!item) continue;
    const uid = `${item.bookSlug}:${item.hadithNumber}`;
    if (seenIds.has(uid)) continue;

    const xKeys = normalizeXrefKeys(item);
    if (xKeys.some((k) => seenKeys.has(k))) continue;

    const prefix = String(item.translation || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    if (prefix.length >= 25 && seenPrefixes.has(prefix)) continue;

    seenIds.add(uid);
    xKeys.forEach((k) => seenKeys.add(k));
    if (prefix.length >= 25) seenPrefixes.add(prefix);
    out.push(item);
    if (out.length >= limit) break;
  }

  return out;
}

/**
 * Hybrid Hadith Search combining:
 * 1) Query-expanded SQLite FTS5 BM25
 * 2) Gemini 768-dim semantic vector cosine similarity (over hadith_embeddings)
 * 3) Local domain token scoring + RRF fusion + authenticity/xrefs re-ranking
 */
export async function searchHadithsHybrid(question, limit = 3) {
  const { baseTokens, expandedTokens, vectorText } = expandModernQueryTerms(question);

  // 1. Lexical FTS5 list
  const ftsHits = searchHadithsFts(question, 16);

  // 2. Semantic Vector list (if hadith_embeddings populated & GEMINI_API_KEY configured)
  let vectorHits = [];
  const cachedVectors = getCachedHadithVectors();
  if (cachedVectors.length > 0) {
    const qVec = await embedQueryText(vectorText || question);
    if (qVec) {
      vectorHits = cachedVectors
        .map((row) => ({
          row,
          sim: cosineSimFromBlob(qVec, row.vector),
        }))
        .sort((a, b) => b.sim - a.sim)
        .slice(0, 14)
        .filter((x) => x.sim >= 0.42)
        .map((x) => ({ ...formatDbRow(x.row), xrefs: x.row.xrefs || "", vectorSim: x.sim }));
    }
  }

  // 3. Local expanded token resonance ranking over union candidates
  const candidateMap = new Map();
  for (const h of [...ftsHits, ...vectorHits]) {
    const id = `${h.bookSlug}:${h.hadithNumber}`;
    if (!candidateMap.has(id)) candidateMap.set(id, h);
  }
  const localScoredHits = [...candidateMap.values()]
    .map((h) => {
      const haystack = `${h.englishHeading || ""} ${h.translation || ""}`.toLowerCase();
      let score = 0;
      for (const t of baseTokens) if (haystack.includes(t)) score += 3;
      for (const t of expandedTokens) if (haystack.includes(t)) score += 1.2;
      return { item: h, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  const fused = mergeRrfLists(
    [
      { items: ftsHits, weight: 1.0 },
      { items: vectorHits, weight: 1.35 },
      { items: localScoredHits, weight: 0.9 },
    ],
    { getId: (h) => `${h.bookSlug}:${h.hadithNumber}` }
  );

  // Final quality boost (Bukhari/Muslim/Sahih + concise actionable wording)
  fused.sort((a, b) => (b.rrfScore + getCollectionQualityBoost(b)) - (a.rrfScore + getCollectionQualityBoost(a)));

  return deduplicateHadiths(fused, limit);
}

function normalizeSunnahItem(raw, fallbackBookSlug = "") {
  if (!raw) return null;
  return {
    id: raw.id,
    bookSlug: raw.bookSlug || fallbackBookSlug,
    hadithNumber: String(raw.hadithNumber || ""),
    arabic: raw.arabic?.hadith || "",
    arabicHeading: raw.arabic?.heading || "",
    translation: raw.english?.hadith || "",
    englishHeading: raw.english?.heading || "",
    narrator: raw.english?.narrator || "",
    chapterNumber: raw.chapter?.number || "",
    chapterEnglish: raw.chapter?.english || "",
    chapterArabic: raw.chapter?.arabic || "",
    source: raw.sunnahRef || `${SUNNAH_COLLECTIONS[fallbackBookSlug]?.name || fallbackBookSlug} ${raw.hadithNumber || ""}`.trim(),
    inBookRef: raw.inBookRef || "",
    grading: raw.grading || "",
    verified: true,
  };
}

export function getConfiguredCollections() {
  getHadithDb();
  return Object.values(SUNNAH_COLLECTIONS).map((col) => ({
    slug: col.slug,
    name: col.name,
    arabicName: col.arabicName,
    tagline: col.tagline,
    configured: Boolean(
      (dbCollectionsSet && dbCollectionsSet.has(col.dbCollection || col.slug)) ||
      (col.envKey && process.env[col.envKey])
    ),
  }));
}

export async function fetchHadithByRef(bookSlug, number) {
  const col = SUNNAH_COLLECTIONS[bookSlug];
  if (!col && bookSlug !== "forty") return null;

  const cacheKey = `${bookSlug}:${number}`;
  if (hadithCache.has(cacheKey)) {
    return hadithCache.get(cacheKey);
  }

  // 1. Primary: Local SQLite database imported from HadithTable.sql.gz
  const dbHit = queryDbHadithByRef(bookSlug, number);
  if (dbHit) {
    hadithCache.set(cacheKey, dbHit);
    return dbHit;
  }

  // 2. Fallback: Live SunnahSource API only if local DB lacked it and key is configured
  const apiKey = col?.envKey ? process.env[col.envKey] : null;
  if (!apiKey) return null;

  const url = `${SUNNAH_API_BASE()}?book=${encodeURIComponent(bookSlug)}&number=${encodeURIComponent(number)}`;
  const res = await fetch(url, {
    headers: { "X-API-Key": apiKey },
    signal: AbortSignal.timeout(6500),
  });

  if (!res.ok) {
    throw new Error(`SunnahSource returned ${res.status} for ${cacheKey}`);
  }

  const data = await res.json();
  const raw = data?.hadith || data?.hadiths?.[0];
  const normalized = normalizeSunnahItem(raw, bookSlug);
  if (normalized) {
    hadithCache.set(cacheKey, normalized);
  }
  return normalized;
}

export async function fetchHadithsPage(bookSlug = "hisn", page = 1, limit = 10) {
  const col = SUNNAH_COLLECTIONS[bookSlug];
  if (!col) throw new Error(`Unknown collection: ${bookSlug}`);

  const safeLimit = Math.min(Math.max(Number(limit) || 10, 1), 50);
  const safePage = Math.max(Number(page) || 1, 1);
  const cacheKey = `${bookSlug}:p${safePage}:l${safeLimit}`;
  if (pageCache.has(cacheKey)) {
    return pageCache.get(cacheKey);
  }

  const dbPage = queryDbHadithsPage(bookSlug, safePage, safeLimit);
  if (dbPage && dbPage.total > 0) {
    pageCache.set(cacheKey, dbPage);
    return dbPage;
  }

  const apiKey = col.envKey ? process.env[col.envKey] : null;
  if (!apiKey) throw new Error(`Collection ${bookSlug} unavailable locally and API key not configured`);

  const url = `${SUNNAH_API_BASE()}?book=${encodeURIComponent(bookSlug)}&page=${safePage}&limit=${safeLimit}`;
  const res = await fetch(url, {
    headers: { "X-API-Key": apiKey },
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) {
    throw new Error(`SunnahSource returned ${res.status} for ${bookSlug} page ${safePage}`);
  }

  const data = await res.json();
  const payload = {
    book: data?.book || { slug: col.slug, name: col.name, arabicName: col.arabicName },
    page: data?.page || safePage,
    perPage: data?.perPage || safeLimit,
    total: data?.total || 0,
    hadiths: (data?.hadiths || []).map((h) => normalizeSunnahItem(h, bookSlug)).filter(Boolean),
  };
  pageCache.set(cacheKey, payload);
  return payload;
}

/**
 * Enriches a curated Sunnah match with verified data from local SQLite DB (or SunnahSource fallback).
 */
export async function verifySunnahEntry(entry) {
  if (!entry) return null;

  let bookSlug = "";
  let number = "";
  const idMatch = String(entry.id || "").match(
    /^(bukhari|muslim|abudawud|tirmidhi|nasai|ibnmajah|hisn|virtues|qudsi40|nawawi40|riyadussalihin|shamail|adab|ahmad|bulugh|mishkat)-(\d+[a-z]?)$/i
  );
  if (idMatch) {
    bookSlug = idMatch[1].toLowerCase();
    number = idMatch[2];
  } else {
    const src = String(entry.source || "");
    const patterns = [
      ["bukhari", /Sahih al-Bukhari\s+(\d+)/i],
      ["muslim", /Sahih Muslim\s+(\d+)/i],
      ["abudawud", /Sunan Abi Dawud\s+(\d+)/i],
      ["tirmidhi", /Jami[‘']?\s*at-Tirmidhi\s+(\d+)/i],
      ["nasai", /Sunan an-Nasa[’']?i\s+(\d+)/i],
      ["ibnmajah", /Sunan Ibn Majah\s+(\d+)/i],
      ["hisn", /Hisn al-Muslim\s+(\d+)/i],
    ];
    for (const [slug, rx] of patterns) {
      const m = src.match(rx);
      if (m) {
        bookSlug = slug;
        number = m[1];
        break;
      }
    }
  }

  if (!bookSlug || !number) {
    return { ...entry, verified: false };
  }

  try {
    const live = await fetchHadithByRef(bookSlug, number);
    if (!live) return { ...entry, verified: false };
    return {
      ...entry,
      arabic: live.arabic || entry.arabic,
      narrator: live.narrator || "",
      chapterEnglish: live.chapterEnglish || "",
      inBookRef: live.inBookRef || "",
      grading: live.grading || "",
      bookSlug: live.bookSlug,
      hadithNumber: live.hadithNumber,
      verified: true,
    };
  } catch (err) {
    console.warn("⚠️ Hadith verification fallback:", err.message);
    return { ...entry, verified: false };
  }
}
