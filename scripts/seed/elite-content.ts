const l = (en: string, ar: string) => ({ en, ar });

export const techniques = [
  {
    key: "shot",
    slug: "elite-shot",
    name: l("Elite Less", "إيليت ليس"),
    tag: l("Appetite and chronic conditions", "الشهية والأمراض المزمنة"),
    focus: l("Managing hunger with a chronic condition", "تنظيم الشهية مع الأمراض المزمنة"),
    goal: l("Plan meals around your health needs", "تنظيم الوجبات بما يناسب حالتك الصحية"),
    lead: l(
      "The Elite Less consultation focuses on managing hunger between meals, especially if you live with heart disease, diabetes or high blood pressure.",
      "تركّز استشارة إيليت ليس على التحكم في الجوع بين الوجبات، خصوصًا لمن لديهم أمراض القلب أو السكري أو ارتفاع ضغط الدم.",
    ),
    description: l(
      "Does hunger return soon after eating? Dr. Hoda reviews your meal patterns, medical history and current medicines. If you have heart disease or another chronic condition, she’ll discuss the risks and alternatives before deciding whether an injection is suitable for you.",
      "هل يعود الجوع سريعًا بعد الأكل؟ تراجع د. هدى مواعيد وجباتك وتاريخك الصحي وأدويتك الحالية. إذا كنت تعاني من مرض بالقلب أو أي مرض مزمن آخر، تناقش معك المخاطر والبدائل قبل تحديد مدى ملاءمة الحقن لحالتك.",
    ),
    bullets: [
      l("Note when hunger returns after meals.", "دوّن متى تشعر بالجوع بعد الوجبات."),
      l("Bring your medication list and recent medical reports.", "أحضر قائمة أدويتك وأحدث تقاريرك الطبية."),
    ],
    ask: l("How can I manage hunger alongside my current treatment?", "كيف أتحكم في الجوع مع علاجي الحالي؟"),
    contour: false,
  },
  {
    key: "plus",
    slug: "elite-plus",
    name: l("Elite Plus", "إيليت بلس"),
    tag: l("Weight and waist circumference", "الوزن ومحيط الخصر"),
    focus: l("Changes around the waist", "تغيّر مقاسات البطن"),
    goal: l("Track weight alongside waist size", "متابعة الوزن ومحيط الخصر معًا"),
    lead: l(
      "Elite Plus uses two measures of progress in weight management, body weight and waist circumference.",
      "تُتابَع نتائج خطة إيليت بلس بمؤشرين معًا، هما وزن الجسم ومحيط الخصر.",
    ),
    description: l(
      "A change on the scale may look different from a change in how your clothes fit. An Elite Plus consultation covers how to record both measurements consistently and when to review them with Dr. Hoda.",
      "قد تلاحظ فرقًا في مقاس الملابس قبل أن يظهر تغيّر واضح على الميزان. في استشارة إيليت بلس، تشرح د. هدى حاتم كيفية تسجيل الوزن ومحيط الخصر بطريقة ثابتة ومتى تُراجع القياسات.",
    ),
    bullets: [
      l("Bring any dated weight or waist records.", "أحضر قياسات الوزن والخصر السابقة مع تواريخها."),
      l("Agree on a realistic goal and a review date.", "ناقش هدفًا واقعيًا وموعدًا لمراجعة التقدم."),
    ],
    ask: l(
      "How should I measure my waist, and when should we review changes alongside my weight?",
      "كيف أقيس محيط الخصر بدقة؟ ومتى نراجع التغيّر في المقاسات والوزن معًا؟",
    ),
    contour: false,
  },
  {
    key: "fit",
    slug: "elite-fit",
    name: l("Elite Fit", "إيليت فيت"),
    tag: l("Double Action", "مفعول مزدوج"),
    focus: l("Appetite and body shape", "الشهية وتناسق القوام"),
    goal: l("Combine appetite management and contouring", "الجمع بين إدارة الشهية ونحت القوام"),
    lead: l(
      "Elite Fit Double Action brings two goals into one consultation, managing appetite and exploring body contouring.",
      "تجمع استشارة إيليت فيت دبل أكشن بين هدفين، إدارة الشهية ونحت القوام.",
    ),
    description: l(
      "If you want to manage hunger and discuss the shape of a specific area, Elite Fit gives you a way to address both. Dr. Hoda reviews your eating routine and the changes you hope to see in your measurements.",
      "إذا كان هدفك تنظيم الشهية وتحسين تناسق منطقة معينة من الجسم، تجمع استشارة إيليت فيت بين مراجعة عادات الأكل وتحديد التغيّر الذي ترغب في ملاحظته في مقاساتك.",
    ),
    bullets: [
      l("Describe when appetite is hardest to manage.", "حدّد الأوقات التي يصعب فيها التحكم في الشهية."),
      l("Ask which changes in body shape are realistic.", "اسأل عن التغيّرات الواقعية المتوقعة في شكل الجسم."),
    ],
    ask: l(
      "How can we track changes in appetite separately from changes in body shape?",
      "كيف نتابع تغيّر الشهية وتغيّر مقاسات الجسم كلًّا على حدة؟",
    ),
    contour: true,
  },
  {
    key: "tide",
    slug: "elite-tide",
    name: l("Elite Tide", "إيليت تايد"),
    tag: l("Fourth generation · 3 in 1", "الجيل الرابع · ٣ في ١"),
    focus: l("Body shape and loose skin", "تناسق القوام وترهلات الجلد"),
    goal: l("Review weight, contours and skin firmness", "تقييم الوزن والقوام ومرونة الجلد"),
    lead: l(
      "Elite Tide is the fourth-generation Elite option. Its three consultation goals are weight management, body contouring and skin firmness.",
      "إيليت تايد هو الجيل الرابع من حقن إيليت. تشمل الاستشارة ثلاثة أهداف، إدارة الوزن ونحت القوام وتقييم ترهلات الجلد.",
    ),
    description: l(
      "If loose skin is a concern as your weight changes, describe the area and when you first noticed it. Dr. Hoda can assess whether the concern is mainly skin laxity, volume or a combination of the two.",
      "إذا لاحظت ترهلات مع تغيّر الوزن، حدّد المنطقة ومتى بدأ التغيّر. تقيّم د. هدى ما إذا كان السبب يرتبط بارتخاء الجلد أو حجم المنطقة أو كليهما، وتناقش معك الخيارات المتاحة لكل هدف.",
    ),
    bullets: [
      l("Identify the area you want assessed.", "حدّد المنطقة التي ترغب في تقييمها."),
      l("Ask what may need a separate skin treatment.", "اسأل متى تحتاج الترهلات إلى علاج منفصل."),
    ],
    ask: l(
      "Which changes might follow weight loss, and which skin concerns need a separate assessment?",
      "ما الذي قد يتغيّر مع نزول الوزن؟ وما الترهلات التي تحتاج إلى تقييم مستقل؟",
    ),
    contour: true,
  },
  {
    key: "tide-pro",
    slug: "elite-tide-pro",
    name: l("Elite Tide Pro", "إيليت تايد برو"),
    tag: l("Fifth generation · 3 in 1", "الجيل الخامس · ٣ في ١"),
    focus: l("Injection frequency and skin firmness", "عدد الجرعات وشدّ الترهلات"),
    goal: l("Explore whether fewer injections fit your plan", "تقييم إمكانية تقليل عدد الحقن في خطتك"),
    lead: l(
      "Elite Tide Pro is the fifth-generation Elite option for discussing weight, body contours and loose skin alongside the proposed injection schedule.",
      "إيليت تايد برو هو الجيل الخامس من حقن إيليت. تتناول الاستشارة الوزن ونحت القوام والترهلات مع مراجعة جدول الحقن المقترح.",
    ),
    description: l(
      "How does Elite Tide Pro differ from Elite Tide? Both address the same three goals. Ask Dr. Hoda to compare the active ingredient, concentration and proposed number of doses for each option before deciding whether to proceed.",
      "ما الفرق بين إيليت تايد برو وإيليت تايد؟ يشترك الخياران في الأهداف الثلاثة. قبل اتخاذ القرار، اطلب من د. هدى توضيح المادة الفعالة والتركيز وعدد الجرعات المقترح لكل خيار.",
    ),
    bullets: [
      l("Review previous treatments and any side effects.", "راجع تجاربك السابقة وأي آثار جانبية ظهرت خلالها."),
      l("Ask how often follow-up visits would be needed.", "اسأل عن مواعيد المتابعة وكيفية تقييم الاستجابة."),
    ],
    ask: l("How many injections would I need, and how far apart?", "كم حقنة قد أحتاج، وما المدة بين الجرعات؟"),
    contour: true,
  },
] as const;

const yesNo = [l("No", "لا"), l("Yes", "نعم")];

export const questions = [
  {
    text: l("What would you like to focus on first?", "ما أولويتك الآن؟"),
    options: [l("Managing my appetite", "التحكم في الشهية"), l("Reducing my waist size", "تقليل محيط الخصر")],
  },
  {
    text: l("Would you like to reshape a specific area?", "هل ترغب في نحت منطقة محددة من الجسم؟"),
    options: yesNo,
  },
  {
    text: l("Is loose skin a concern for you?", "هل تزعجك ترهلات الجلد؟"),
    options: yesNo,
  },
  {
    text: l("Would you prefer fewer injections?", "هل تفضّل عددًا أقل من الحقن؟"),
    options: [l("No preference", "لا فرق لديّ"), l("Yes, if possible", "نعم، إن أمكن")],
  },
];

// Frequency only distinguishes the two Tide discussions when shape or skin is a concern.
export const rules = [
  {
    key: "tide-pro",
    answers: [
      [2, 1],
      [3, 1],
    ],
  },
  {
    key: "tide-pro",
    answers: [
      [1, 1],
      [3, 1],
    ],
  },
  { key: "tide", answers: [[2, 1]] },
  { key: "fit", answers: [[1, 1]] },
  { key: "plus", answers: [[0, 1]] },
] as const;

export const results = {
  shot: l(
    "You chose appetite control. Start by telling Dr. Hoda when you feel hungry between meals.",
    "اخترت التحكم في الشهية. أخبر د. هدى متى تشعر بالجوع بين الوجبات.",
  ),
  plus: l(
    "Your priority is a smaller waist. Ask how to track your waist size alongside your weight.",
    "هدفك تقليل محيط الخصر. ناقش مع د. هدى كيفية متابعة مقاساتك مع الوزن.",
  ),
  fit: l(
    "You’d like to reshape a specific area. Discuss which changes are realistic as you lose weight.",
    "ترغب في نحت منطقة محددة. ناقش مع د. هدى التغيّرات المتوقعة في شكلها مع نزول الوزن.",
  ),
  tide: l(
    "You mentioned loose skin. Ask Dr. Hoda how weight loss, body shape and skin firmness relate to your goals.",
    "ذكرت أن الترهلات تزعجك. ناقش مع د. هدى كيف يؤثر نزول الوزن في تناسق القوام ومرونة الجلد.",
  ),
  "tide-pro": l(
    "You prefer fewer injections. Ask whether that’s possible while working on body shape or skin firmness.",
    "تفضّل عددًا أقل من الحقن. اسأل د. هدى إن كان ذلك ممكنًا مع أهدافك لنحت القوام أو شدّ الترهلات.",
  ),
} as const;

export const sections = {
  hero: { discover: l("Explore Elite injections", "تعرّف على حقن إيليت") },
  index: {
    h2: l("Five Elite injections for weight management", "حقن إيليت لإدارة الوزن بخمسة أنواع"),
    note: l(
      "Dr. Hoda Hatem reviews your goals, medical history and medicines before discussing whether an injection is appropriate. Consultations are available in Tanta, Zagazig and Cairo.",
      "تراجع د. هدى حاتم أهدافك وتاريخك الصحي وأدويتك قبل تحديد مدى ملاءمة الحقن لحالتك. تتوفر الاستشارات في طنطا والزقازيق والقاهرة.",
    ),
  },
  compare: {
    h2: l("Compare Elite injections", "مقارنة أنواع حقن إيليت"),
    headers: [
      l("Option", "النوع"),
      l("Discussion topic", "محور الاستشارة"),
      l("Goal", "الهدف"),
      l("Intensity", "القوة"),
      l("Body contouring", "نحت القوام"),
      l("Chronic conditions", "الأمراض المزمنة"),
    ],
    foot: l(
      "Results vary. A medical assessment is needed to review risks, alternatives and expected benefits.",
      "تختلف النتائج من شخص لآخر. يتطلب اختيار العلاج تقييمًا طبيًا لمناقشة المخاطر والبدائل والفوائد المتوقعة.",
    ),
    quizLink: l("Prepare for your consultation", "استعد للاستشارة"),
  },
  quiz: {
    h2: l("Explore your Elite options", "تعرّف على خيارات إيليت"),
    intro: l(
      "Answer four short questions to find an Elite option to discuss with Dr. Hoda.",
      "أجب عن أربعة أسئلة قصيرة للتعرّف على أحد خيارات إيليت ومناقشته مع د. هدى.",
    ),
  },
};

export const pages = {
  techniques: [
    l("Elite weight loss injections", "حقن إيليت للتخسيس"),
    l(
      "Compare five Elite options with Dr. Hoda Hatem in Tanta, Zagazig and Cairo, from appetite management to body contouring and loose skin.",
      "قارن بين خمسة أنواع من حقن إيليت للتخسيس مع د. هدى حاتم في طنطا والزقازيق والقاهرة، من تنظيم الشهية إلى نحت القوام وتقييم الترهلات.",
    ),
  ],
  compare: [
    sections.compare.h2,
    l(
      "Compare Less, Plus, Fit, Tide and Tide Pro by consultation goal, including appetite, waist measurements and skin firmness.",
      "تعرّف على الفرق بين ليس وبلس وفيت وتايد وتايد برو حسب أهدافك من تنظيم الشهية ومتابعة محيط الخصر إلى نحت القوام.",
    ),
  ],
  quiz: [l("Elite consultation quiz", "اختبار أهداف استشارة إيليت"), sections.quiz.intro],
} as const;

export const ui = {
  "quiz.result": l("An option to discuss", "خيار للمناقشة مع الطبيبة"),
  "quiz.bookFor": l("Book a consultation", "احجز استشارة"),
  "quiz.note": l(
    "This quiz cannot determine eligibility or prescribe treatment.",
    "هذا الاختبار للتثقيف فقط. لا يحدّد ملاءمة الحقن ولا يصف علاجًا.",
  ),
  "compare.chronic.after_assessment": l("Medical review required", "يلزم تقييم طبي"),
};

export const faqs = {
  "what-exactly-is-elite-shot": [
    l("Can I use Elite Less if I have heart disease?", "هل تناسبني حقنة إيليت ليس إذا كنت أعاني من مرض بالقلب؟"),
    l(
      "That depends on your heart condition, current medicines and the proposed injection. Dr. Hoda will review these with you before recommending a treatment.",
      "يعتمد ذلك على طبيعة مرض القلب وأدويتك الحالية ومكونات الحقنة المقترحة. تراجع د. هدى هذه التفاصيل معك قبل التوصية بأي علاج.",
    ),
  ],
  "i-am-older-or-have-a-heart-condition-can-i-start": [
    l(
      "Are Elite injections suitable for all ages or people with chronic conditions?",
      "هل تناسب حقن إيليت جميع الأعمار ومرضى الأمراض المزمنة؟",
    ),
    l(
      "Age alone cannot establish eligibility. Tell Dr. Hoda about diabetes, high blood pressure, heart or thyroid conditions and all current medicines. Children and adolescents need an age-specific medical assessment.",
      "لا يكفي العمر وحده لتحديد ملاءمة الحقن. أخبر د. هدى إذا كنت تعاني من السكري أو ارتفاع ضغط الدم أو أمراض القلب أو الغدة الدرقية، واذكر أدويتك الحالية. يحتاج الأطفال والمراهقون إلى تقييم طبي خاص بمرحلتهم العمرية.",
    ),
  ],
  "is-any-of-it-surgical": [
    l(
      "Are weight loss injections an alternative to gastric sleeve surgery?",
      "هل حقن التخسيس بديل لعملية تكميم المعدة؟",
    ),
    l(
      "Injections are a non-surgical option. Whether they can replace surgery in your case depends on your health, prior treatment and goals. Discuss both approaches with your doctor.",
      "الحقن خيار غير جراحي. أما إمكانية استخدامها بدلًا من تكميم المعدة فتتوقف على حالتك الصحية وتجارب العلاج السابقة وأهدافك. ناقش مزايا كل خيار ومخاطره مع طبيبك.",
    ),
  ],
  "do-i-need-to-follow-a-diet": [
    l("How does nutrition fit into an Elite plan?", "ما دور التغذية في خطة إيليت؟"),
    l(
      "Bring an example of a typical day of meals and snacks. Dr. Hoda can help you identify changes that fit your schedule and food preferences.",
      "اذكر ما تتناوله في يوم عادي من وجبات رئيسية وخفيفة. تساعدك د. هدى في تحديد تغييرات تناسب مواعيدك وتفضيلاتك الغذائية.",
    ),
  ],
} as const;
