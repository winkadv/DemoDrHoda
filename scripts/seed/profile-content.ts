/**
 * Dr. Hoda's title and qualifications (provided by the owner, decision D-1), and technique copy with FAQs.
 * Technique copy states purpose and features only. Outcome figures, age ranges, disease-treatment and
 * safety claims stay out until the clinic supplies the product names and clinical evidence.
 */
type L = { ar: string; en: string };
const l = (en: string, ar: string): L => ({ en, ar });

export const title = l("Physician and consultant in public health and clinical nutrition", "طبيبة بشرية، استشارية الصحة العامة والتغذية العلاجية");

export const person = {
  jobTitle: l(`${title.en}. Creator of the non-surgical Elite techniques.`, `${title.ar}، وصاحبة تقنيات إيليت غير الجراحية.`),
  shortBio: l(
    "Dr. Hoda Hatem is a physician and consultant in public health and clinical nutrition, and the creator of the Elite techniques.",
    "د. هدى حاتم طبيبة بشرية، استشارية الصحة العامة والتغذية العلاجية، وصاحبة تقنيات إيليت.",
  ),
  bio: l(
    "Dr. Hoda Hatem is a physician and consultant in public health and clinical nutrition, and the creator of the non-surgical Elite techniques. She holds a diploma in clinical and therapeutic nutrition from the American University, a diploma in clinical and hospital nutrition from ESPEN, and a diploma in infection control from Sadat Academy. She sees patients in Tanta, Zagazig and New Cairo.",
    "د. هدى حاتم طبيبة بشرية، استشارية الصحة العامة والتغذية العلاجية، وصاحبة تقنيات إيليت غير الجراحية. حاصلة على دبلومة التغذية الإكلينيكية والعلاجية من الجامعة الأمريكية، ودبلومة التغذية الإكلينيكية وتغذية المستشفيات من الجمعية الأوروبية للتغذية العلاجية (ESPEN)، ودبلومة مكافحة العدوى من أكاديمية السادات. تستقبل مرضاها في طنطا والزقازيق والتجمع الخامس بالقاهرة الجديدة.",
  ),
  signatureTitle: title,
};

/** About section story. "ابتكرت", not "بنت": without diacritics the latter reads as "girl". */
export const story = l(
  "She built them after seeing the same story repeat in her clinic: people who had tried every diet and still felt they were failing. Her answer was to stop fighting hunger and start treating appetite, under medical supervision, one case at a time.",
  "ابتكرت د. هدى تقنيات إيليت بعدما تكررت أمامها القصة نفسها في العيادة: أشخاص جرّبوا أنظمة غذائية كثيرة، وظلوا يشعرون بأن المشكلة فيهم. فكان الحل أن تتوقف الحرب مع الجوع، وأن يبدأ العلاج من الشهية نفسها، تحت إشراف طبي، وبخطة خاصة لكل حالة.",
);

export const credentials: { title: L; issuer: L }[] = [
  { title: l("Diploma in Clinical and Therapeutic Nutrition", "دبلومة التغذية الإكلينيكية والعلاجية"), issuer: l("The American University", "الجامعة الأمريكية") },
  {
    title: l("Diploma in Clinical and Hospital Nutrition", "دبلومة التغذية الإكلينيكية وتغذية المستشفيات"),
    issuer: l("European Society for Clinical Nutrition and Metabolism (ESPEN)", "الجمعية الأوروبية للتغذية العلاجية (ESPEN)"),
  },
  { title: l("Diploma in Infection Control", "دبلومة مكافحة العدوى"), issuer: l("Sadat Academy", "أكاديمية السادات") },
];

export const techniques: Record<string, { metaTitle: L; summary: L; description: L }> = {
  shot: {
    metaTitle: l("Elite Less | Appetite Control Injection", "إيليت ليس | حقنة للتحكم في الشهية"),
    summary: l(
      "Elite Less is a non-surgical option for people whose main difficulty is appetite and irregular eating, including those living with a chronic condition.",
      "إيليت ليس خيار غير جراحي لمن يعانون من زيادة الشهية وعدم انتظام الأكل، بمن فيهم المصابون بأمراض مزمنة.",
    ),
    description: l(
      "Does hunger return soon after eating? Dr. Hoda reviews your meal patterns, medical history and current medicines. If you have diabetes, high blood pressure, a heart or thyroid condition, PCOS, insulin resistance or fatty liver, she considers it in your plan before deciding whether an injection is suitable.",
      "هل يعود الجوع سريعًا بعد الأكل؟ تراجع د. هدى مواعيد وجباتك وتاريخك الصحي وأدويتك الحالية. إذا كنت تعاني من السكري أو ارتفاع ضغط الدم أو أمراض القلب أو الغدة، أو من تكيسات المبايض أو مقاومة الإنسولين أو الكبد الدهني، تراعي ذلك في خطتك قبل تحديد مدى ملاءمة الحقن لك.",
    ),
  },
  plus: {
    metaTitle: l("Elite Plus | Weight and Waist Injection", "إيليت بلس | حقنة للوزن ومحيط البطن"),
    summary: l(
      "Elite Plus is the next step up from Elite Less, for people who want to work on both body weight and waist circumference.",
      "إيليت بلس هو المستوى التالي بعد إيليت ليس، لمن يرغبون في العمل على الوزن ومحيط البطن معًا.",
    ),
    description: l(
      "Belly fat is often the hardest change to see on a scale, so an Elite Plus plan follows two numbers: your weight and your waist. Dr. Hoda records both at the start, agrees a realistic goal with you and reviews them at each follow-up.",
      "قد لا يُظهر الميزان التغيّر في دهون البطن، لذلك تتابع خطة إيليت بلس رقمين: وزنك ومحيط خصرك. تسجّل د. هدى القياسين في البداية، وتتفق معك على هدف واقعي، ثم تراجعهما في كل متابعة.",
    ),
  },
  fit: {
    metaTitle: l("Elite Fit Double Action | Body Contouring", "إيليت فيت دبل أكشن | شهية ونحت قوام"),
    summary: l(
      "Elite Fit is the Double Action option: it combines appetite control and body contouring in one plan.",
      "إيليت فيت هو خيار «دبل أكشن» الذي يجمع بين سدّ الشهية ونحت القوام في خطة واحدة.",
    ),
    description: l(
      "If you want to manage hunger and also shape a specific area, Elite Fit addresses both goals together. Dr. Hoda reviews your eating routine, examines the area and explains which changes are realistic for you.",
      "إذا كنت ترغب في التحكم في الجوع وتنسيق منطقة معينة من الجسم، يجمع إيليت فيت الهدفين معًا. تراجع د. هدى عاداتك الغذائية وتفحص المنطقة وتوضّح لك التغيّرات الواقعية المتوقعة.",
    ),
  },
  tide: {
    metaTitle: l("Elite Tide | 3-in-1 Injection", "إيليت تايد | حقنة ٣ في ١"),
    summary: l(
      "Elite Tide is the fourth-generation Elite injection. It is called 3 in 1 because one plan covers weight loss, body contouring and loose skin.",
      "إيليت تايد هو الجيل الرابع من حقن إيليت، ويُسمّى ٣ في ١ لأنه يجمع في خطة واحدة بين إنقاص الوزن ونحت القوام والعناية بالترهلات.",
    ),
    description: l(
      "Losing weight can leave some areas out of proportion or the skin less firm. With Elite Tide, you and Dr. Hoda choose the area you want to shape, and she assesses whether the concern is loose skin, volume or both.",
      "قد يصاحب نزول الوزن عدم تناسق في بعض المناطق أو ترهل في الجلد. مع إيليت تايد تحدّد مع د. هدى المنطقة التي ترغب في نحتها، وتقيّم ما إذا كان السبب ترهل الجلد أو حجم المنطقة أو كليهما.",
    ),
  },
  "tide-pro": {
    metaTitle: l("Elite Tide Pro | Fifth-Generation 3 in 1", "إيليت تايد برو | الجيل الخامس ٣ في ١"),
    summary: l(
      "Elite Tide Pro is the fifth-generation, 3-in-1 Elite injection. It has a higher concentration than the other Elite options and is designed around fewer doses.",
      "إيليت تايد برو هو الجيل الخامس من حقن إيليت بمفهوم ٣ في ١، بتركيز أعلى من باقي أنواع إيليت وخطة مصممة بعدد جرعات أقل.",
    ),
    description: l(
      "Dr. Hoda introduced Elite Tide Pro after a medical conference in Germany. It covers the same three goals as Elite Tide: weight loss, contouring and loose skin. Because the concentration is higher, she reviews your medical history and any previous side effects carefully before setting the dose and schedule.",
      "قدّمت د. هدى إيليت تايد برو بعد مشاركتها في مؤتمر طبي بألمانيا. يشترك مع إيليت تايد في الأهداف الثلاثة: إنقاص الوزن ونحت القوام والعناية بالترهلات. ولأن تركيزه أعلى، تراجع د. هدى تاريخك الطبي وأي آثار جانبية سابقة بعناية قبل تحديد الجرعة والمواعيد.",
    ),
  },
};

/** New FAQs. `technique` ties one to a technique page; the others live on the FAQ page. */
export const faqs: { slug: string; technique?: string; question: L; answer: L }[] = [
  {
    slug: "who-is-dr-hoda-hatem",
    question: l("Who is Dr. Hoda Hatem and what are her qualifications?", "من هي د. هدى حاتم وما مؤهلاتها؟"),
    answer: person.bio,
  },
  {
    slug: "difference-between-elite-injections",
    question: l("What is the difference between the five Elite injections?", "ما الفرق بين أنواع حقن إيليت الخمسة؟"),
    answer: l(
      "Elite Less focuses on appetite. Elite Plus follows weight and waist size. Elite Fit combines appetite control with body contouring. Elite Tide is a 3-in-1 for weight, contouring and loose skin, and Elite Tide Pro is its fifth-generation version with a higher concentration and fewer planned doses.",
      "يركّز إيليت ليس على الشهية، ويتابع إيليت بلس الوزن ومحيط البطن، ويجمع إيليت فيت بين سدّ الشهية ونحت القوام. أما إيليت تايد فهو ٣ في ١ للوزن والنحت والترهلات، وإيليت تايد برو هو الجيل الخامس منه بتركيز أعلى وعدد جرعات أقل في الخطة.",
    ),
  },
  {
    slug: "weight-loss-pcos-insulin-resistance-fatty-liver", technique: "shot",
    question: l("Can I start Elite Less if I have PCOS, insulin resistance, fatty liver or an underactive thyroid?", "هل يمكنني البدء بإيليت ليس مع تكيسات المبايض أو مقاومة الإنسولين أو الكبد الدهني أو خمول الغدة؟"),
    answer: l(
      "These conditions are often linked to weight, and losing weight can be part of managing PCOS, insulin resistance and fatty liver. Elite Less does not replace treatment for them. Bring your recent tests and medicines so Dr. Hoda can decide whether it suits you, and do not stop any prescribed medicine.",
      "ترتبط هذه الحالات غالبًا بالوزن، وقد يكون إنقاص الوزن جزءًا من خطة التعامل مع تكيسات المبايض ومقاومة الإنسولين والكبد الدهني. لا يُغني إيليت ليس عن علاج هذه الحالات. أحضر تحاليلك الحديثة وأدويتك لتحدد د. هدى مدى ملاءمته لك، ولا توقف أي دواء موصوف.",
    ),
  },
  {
    slug: "elite-plus-vs-elite-less", technique: "plus",
    question: l("How is Elite Plus different from Elite Less?", "ما الفرق بين إيليت بلس وإيليت ليس؟"),
    answer: l(
      "Elite Less centres on appetite and regular eating. Elite Plus is the next step up and tracks waist circumference as well as weight. Dr. Hoda recommends one after reviewing your measurements, medical history and goals.",
      "يركّز إيليت ليس على الشهية وانتظام الأكل، أما إيليت بلس فهو المستوى التالي ويتابع محيط البطن إلى جانب الوزن. ترشّح لك د. هدى الأنسب بعد مراجعة قياساتك وتاريخك الطبي وأهدافك.",
    ),
  },
  {
    slug: "what-does-double-action-mean", technique: "fit",
    question: l("What does Double Action mean in Elite Fit?", "ما معنى «دبل أكشن» في إيليت فيت؟"),
    answer: l(
      "It means one plan with two goals: controlling appetite and contouring the body. It is meant for people who want to manage hunger and also improve the shape of a specific area.",
      "تعني خطة واحدة بهدفين: سدّ الشهية ونحت القوام. وهي موجّهة لمن يرغبون في التحكم في الجوع وتحسين شكل منطقة معينة من الجسم.",
    ),
  },
  {
    slug: "what-does-3-in-1-mean", technique: "tide",
    question: l("What does 3 in 1 mean in Elite Tide?", "ما معنى ٣ في ١ في إيليت تايد؟"),
    answer: l(
      "It refers to the three goals of the plan: weight loss, contouring an area you choose, and loose skin. How much each one changes differs from person to person and is discussed at your consultation.",
      "تشير إلى أهداف الخطة الثلاثة: إنقاص الوزن، ونحت المنطقة التي تختارها، والعناية بالترهلات. تختلف درجة التغيّر في كل هدف من شخص لآخر، وتُناقَش في الاستشارة.",
    ),
  },
  {
    slug: "elite-tide-vs-elite-tide-pro", technique: "tide-pro",
    question: l("What is the difference between Elite Tide and Elite Tide Pro?", "ما الفرق بين إيليت تايد وإيليت تايد برو؟"),
    answer: l(
      "Both are 3-in-1 injections for weight, contouring and loose skin. Elite Tide is the fourth generation. Elite Tide Pro is the fifth: it has a higher concentration and is planned with fewer doses. A higher concentration is not right for everyone, so Dr. Hoda decides after an assessment.",
      "كلاهما حقن ٣ في ١ للوزن والنحت والترهلات. إيليت تايد هو الجيل الرابع، وإيليت تايد برو هو الجيل الخامس بتركيز أعلى وعدد جرعات أقل في الخطة. التركيز الأعلى لا يناسب الجميع، لذلك تحدد د. هدى الأنسب بعد التقييم.",
    ),
  },
];
