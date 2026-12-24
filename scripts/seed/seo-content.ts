/**
 * Search titles and meta descriptions per page (plan 4.1). Only metaTitle and metaDescription change;
 * the visible page titles stay as they are. Inner titles get " | Dr. Hoda Hatem" appended, so they
 * stay within about 43 characters (60 in total); the homepage title is used as-is.
 * Facts are limited to what the site already states: no prices, outcome figures or credentials.
 */
type L = { ar: string; en: string };

export const seoPages: Record<string, { title: L; description: L }> = {
  home: {
    title: { en: "Dr. Hoda Hatem | Non-Surgical Weight Loss in Egypt", ar: "د. هدى حاتم | تخسيس بدون جراحة بحقن إيليت" },
    description: {
      en: "Dr. Hoda Hatem, physician and consultant in clinical nutrition, offers non-surgical Elite weight loss injections in New Cairo, Tanta and Zagazig.",
      ar: "د. هدى حاتم، طبيبة بشرية واستشارية التغذية العلاجية، وصاحبة حقن إيليت لإنقاص الوزن بدون جراحة. عيادات في التجمع الخامس وطنطا والزقازيق.",
    },
  },
  about: {
    title: { en: "Physician & Clinical Nutrition Consultant", ar: "استشارية الصحة العامة والتغذية العلاجية" },
    description: {
      en: "Dr. Hoda Hatem is a physician and consultant in public health and clinical nutrition in Egypt, with diplomas from ESPEN and the American University.",
      ar: "د. هدى حاتم طبيبة بشرية، استشارية الصحة العامة والتغذية العلاجية، حاصلة على دبلومات من الجامعة الأمريكية وESPEN وأكاديمية السادات.",
    },
  },
  clinics: {
    title: { en: "Clinics in Cairo, Tanta and Zagazig", ar: "عيادات القاهرة وطنطا والزقازيق" },
    description: {
      en: "See Dr. Hoda Hatem in Cairo (CMC Mall) on Saturday, Tanta on Sunday, Monday and Wednesday, or Zagazig on Tuesday. Book online or on WhatsApp.",
      ar: "قابل د. هدى حاتم في القاهرة (سي إم سي مول) يوم السبت، أو طنطا أيام الأحد والاثنين والأربعاء، أو الزقازيق يوم الثلاثاء. الحجز أونلاين أو عبر واتساب.",
    },
  },
  book: {
    title: { en: "Book a Weight Loss Consultation", ar: "احجز استشارة تخسيس" },
    description: {
      en: "Book a consultation with Dr. Hoda Hatem online or on WhatsApp: Cairo (CMC Mall) on Saturday, Tanta on Sunday, Monday and Wednesday, Zagazig on Tuesday.",
      ar: "احجز استشارتك مع د. هدى حاتم أونلاين أو عبر واتساب: القاهرة (سي إم سي مول) السبت، وطنطا الأحد والاثنين والأربعاء، والزقازيق الثلاثاء.",
    },
  },
  faq: {
    title: { en: "Weight Loss Injection FAQs", ar: "أسئلة شائعة عن حقن التخسيس" },
    description: {
      en: "Answers about Elite weight loss injections: suitability, chronic conditions, realistic expectations, nutrition and booking with Dr. Hoda Hatem in Egypt.",
      ar: "إجابات عن حقن إيليت للتخسيس: مدى ملاءمتها، والأمراض المزمنة، والتوقعات الواقعية، والتغذية، والحجز مع د. هدى حاتم في مصر.",
    },
  },
  process: {
    title: { en: "Your Treatment Journey in Five Stages", ar: "رحلة العلاج في خمس مراحل" },
    description: {
      en: "How treatment with Dr. Hoda Hatem works: five stages from the first consultation and medical assessment to regular follow-up, with the same doctor.",
      ar: "كيف تسير خطة العلاج مع د. هدى حاتم: خمس مراحل تبدأ بالاستشارة والتقييم الطبي وتستمر حتى المتابعة المنتظمة، مع الطبيبة نفسها.",
    },
  },
  results: {
    title: { en: "Patient Results, Shared with Consent", ar: "نتائج المرضى بموافقتهم" },
    description: {
      en: "Weight-management results from Dr. Hoda Hatem's patients, published with their consent. Individual results vary with health, age and follow-up.",
      ar: "نتائج مرضى د. هدى حاتم في إدارة الوزن، منشورة بموافقتهم. تختلف النتائج من شخص لآخر حسب الحالة الصحية والعمر والالتزام بالمتابعة.",
    },
  },
  journal: {
    title: { en: "Nutrition and Weight Management Articles", ar: "مقالات التغذية وإدارة الوزن" },
    description: {
      en: "Practical articles from Dr. Hoda Hatem on appetite, nutrition and weight management, for anyone considering a non-surgical weight-loss plan.",
      ar: "مقالات عملية من د. هدى حاتم عن الشهية والتغذية وإدارة الوزن، لكل من يفكر في خطة لإنقاص الوزن بدون جراحة.",
    },
  },
  quiz: {
    title: { en: "Which Elite Option Suits Me? Quick Quiz", ar: "أي نوع من إيليت يناسبني؟ اختبار سريع" },
    description: {
      en: "Answer four short questions to find an Elite option to discuss with Dr. Hoda Hatem at your consultation. The final choice follows a medical assessment.",
      ar: "أجب عن أربعة أسئلة قصيرة لتتعرّف على خيار من إيليت تناقشه مع د. هدى حاتم في استشارتك. يُحدَّد الخيار النهائي بعد التقييم الطبي.",
    },
  },
};

/** Local-search titles and descriptions per clinic (keyed by clinic key). */
export const seoClinics: Record<string, { title: L; description: L }> = {
  tanta: {
    title: { en: "Weight Loss Clinic in Tanta", ar: "عيادة تخسيس في طنطا" },
    description: {
      en: "Dr. Hoda Hatem's clinic in Tanta, Gharbia: nutrition and non-surgical Elite weight-loss consultations on Sunday, Monday and Wednesday from 2:00 PM.",
      ar: "عيادة د. هدى حاتم في طنطا بمحافظة الغربية: استشارات تغذية وتخسيس بدون جراحة بتقنيات إيليت أيام الأحد والاثنين والأربعاء من الساعة ٢ ظهرًا.",
    },
  },
  zagazig: {
    title: { en: "Weight Loss Clinic in Zagazig", ar: "عيادة تخسيس في الزقازيق" },
    description: {
      en: "Dr. Hoda Hatem's clinic in Zagazig, Sharqia: nutrition and non-surgical Elite weight-loss consultations every Tuesday from 2:00 PM.",
      ar: "عيادة د. هدى حاتم في الزقازيق بمحافظة الشرقية: استشارات تغذية وتخسيس بدون جراحة بتقنيات إيليت كل ثلاثاء من الساعة ٢ ظهرًا.",
    },
  },
  cairo: {
    title: { en: "Weight Loss Clinic in New Cairo, CMC", ar: "عيادة تخسيس في التجمع الخامس" },
    description: {
      en: "Dr. Hoda Hatem's clinic at CMC Mall, Fifth Settlement, New Cairo: nutrition and non-surgical Elite weight-loss consultations every Saturday from 12:00 PM.",
      ar: "عيادة د. هدى حاتم في مول CMC بالتجمع الخامس، القاهرة الجديدة: استشارات تغذية وتخسيس بدون جراحة بتقنيات إيليت كل سبت من الساعة ١٢ ظهرًا.",
    },
  },
};
