import type { LocaleCode } from "../types/household.js";

export interface BriefTemplateSet {
  summary: string;
  invLid: string;
  invShallow: string;
  invDispersive: string;
  slots: {
    morningHead: string;
    morningStep1: string;
    morningStep2: string;
    morningWhy: string;
    middayHead: string;
    middayStepSafe: string;
    middayStepFlush: string;
    middayWhy: string;
    eveningHead: string;
    eveningStep1: string;
    eveningStep2: string;
    eveningWhy: string;
    nightHead: string;
    nightStep1: string;
    nightStep2: string;
    nightWhy: string;
  };
  memberStay: string;
  memberModify: string;
  memberGo: string;
  memberReason: string;
  commuteNote: string;
}

export const BRIEF_TEMPLATES: Record<LocaleCode, BriefTemplateSet> = {
  en: {
    summary:
      "{city} is currently at CPCB NAQI {naqi} ({cat}) led by {lead}. Follow the {start}-{end} ventilation window and member-specific mask verdicts below.",
    invLid:
      "A positive vertical temperature inversion (+{delta} C aloft, mixing height {blh} m) is trapping ground-level emissions.",
    invShallow:
      "Air is not thermally inverted ({delta} C delta), though shallow mixing ({blh} m) or light wind ({wind} km/h) slows pollutant dispersal.",
    invDispersive:
      "Active vertical mixing ({blh} m height, {wind} km/h wind) is dispersing surface emissions steadily.",
    slots: {
      morningHead: "Morning Kitchen and School Prep",
      morningStep1:
        "Keep exterior windows sealed during peak morning accumulation and start exhaust ventilation before cooking.",
      morningStep2:
        "Equip commuting and school members according to their individual shield verdict.",
      morningWhy: "Morning rush-hour traffic coincides with slower overnight vertical dispersion.",
      middayHead: "Targeted Cross-Ventilation Window",
      middayStepSafe:
        "Open cross-windows between {start} and {end} when PM2.5 drops to {avgPm25} ug/m3.",
      middayStepFlush:
        "Outdoor pollution stays elevated; allow only a brief 10-minute cross-flush around {start}.",
      middayWhy:
        "Midday solar warming lifts mixing height to {blh} m for cleaner indoor-outdoor air exchange.",
      eveningHead: "Cleaner Commute and Zero Indoor Smoke",
      eveningStep1: "Shift from {curMode} toward {recMode} to cut {co2} g CO2/day.",
      eveningStep2:
        "Avoid agarbatti, dhoop, or mosquito coils indoors and run wet-mopping instead of dry sweeping.",
      eveningWhy:
        "Cooling evening air compresses the boundary layer and traps indoor particulate spikes.",
      nightHead: "Night Seal and Sleep Protection",
      nightStep1: "Close outer balcony gaps and run bedroom HEPA filtration at {cadr} m3/h.",
      nightStep2: "Clear kitchen aerosols for {clearMin} minutes before retiring to bedrooms.",
      nightWhy:
        "Overnight radiative cooling causes surface particulate buildup inside unsealed bedrooms.",
    },
    memberStay: "Keep {label} indoors during outdoor peaks; use {mask} only for essential trips.",
    memberModify: "Limit strenuous outdoor duration for {label} and wear {mask}.",
    memberGo: "Normal outdoor schedule is acceptable for {label}; follow {mask} guidance.",
    memberReason: "Protects respiratory health while cutting daily dose by {cut} ug PM2.5.",
    commuteNote: "Choosing {recMode} over {curMode} prevents {co2} g/day of urban tailpipe CO2.",
  },
  hi: {
    summary:
      "{city} में वर्तमान CPCB NAQI {naqi} ({cat}) है और प्रमुख प्रदूषक {lead} है। नीचे दिए गए {start}-{end} वेंटिलेशन समय और परिवार सलाह का पालन करें।",
    invLid: "ऊपरी हवा गर्म होने (+{delta} C अंतर, ऊंचाई {blh} m) से जमीन के पास धुंध और कण फंसे हुए हैं।",
    invShallow:
      "थर्मल इन्वर्जन ढक्कन नहीं है ({delta} C अंतर), पर कम ऊंचाई ({blh} m) या धीमी हवा ({wind} km/h) से फैलाव धीमा है।",
    invDispersive: "सक्रिय मिश्रण ({blh} m ऊंचाई, {wind} km/h हवा) जमीनी प्रदूषण को लगातार फैला रहा है।",
    slots: {
      morningHead: "सुबह की रसोई और स्कूल तैयारी",
      morningStep1: "सुबह के पीक प्रदूषण के समय खिड़कियां बंद रखें और तड़का लगाने से पहले एग्जॉस्ट फैन चलाएं।",
      morningStep2: "प्रत्येक सदस्य को उनके निर्धारित मास्क स्तर के साथ ही बाहर भेजें।",
      morningWhy: "सुबह का ट्रैफिक और रात की शांत हवा कणों को सड़क स्तर पर रोकती है।",
      middayHead: "सुरक्षित क्रॉस-वेंटिलेशन समय",
      middayStepSafe: "{start} से {end} के बीच खिड़कियां खोलें जब PM2.5 घटकर {avgPm25} ug/m3 रह जाता है।",
      middayStepFlush: "बाहरी हवा खराब है; केवल {start} के आसपास 10 मिनट का त्वरित फ्लश करें।",
      middayWhy:
        "दोपहर की धूप से मिक्सिंग ऊंचाई {blh} m तक उठती है जिससे ताजी हवा का आदान-प्रदान सुरक्षित होता है।",
      eveningHead: "स्वच्छ यात्रा और धुआं-रहित घर",
      eveningStep1: "रोजाना {co2} g CO2 बचाने के लिए {curMode} के बजाय {recMode} का उपयोग करें।",
      eveningStep2: "बंद कमरे में अगरबत्ती, धूप या कॉइल न जलाएं और सूखे झाड़ू के बजाय गीला पोछा लगाएं।",
      eveningWhy: "शाम को हवा ठंडी होने से कण फिर से कमरे की ऊंचाई पर रुक जाते हैं।",
      nightHead: "रात्रि सील और नींद सुरक्षा",
      nightStep1: "बालकनी की दरारें बंद करें और कमरे में {cadr} m3/h क्षमता पर HEPA फिल्टर चलाएं।",
      nightStep2: "सोने से पहले रसोई की हवा साफ करने के लिए {clearMin} मिनट तक एग्जॉस्ट चलाएं।",
      nightWhy: "रात की ठंडक में बाहरी स्मॉग धीरे-धीरे बिना सील किए कमरों में प्रवेश करता है।",
    },
    memberStay: "{label} को पीक घंटों में घर के अंदर रखें; आवश्यक बाहर जाने पर {mask} पहनें।",
    memberModify: "{label} के बाहरी समय को सीमित करें और {mask} का उपयोग करें।",
    memberGo: "{label} के लिए सामान्य बाहरी गतिविधि सुरक्षित है; {mask} निर्देश देखें।",
    memberReason: "सांसों की सुरक्षा करते हुए दैनिक PM2.5 खुराक में {cut} ug की कमी करता है।",
    commuteNote: "{curMode} की जगह {recMode} चुनने से प्रतिदिन {co2} g CO2 उत्सर्जन कम होता है।",
  },
  bn: {
    summary:
      "{city} শহরে বর্তমান CPCB NAQI {naqi} ({cat}) এবং প্রধান দূষক {lead}। নিচের {start}-{end} ভেন্টিলেশন সময় ও পারিবারিক নির্দেশনা অনুসরণ করুন।",
    invLid:
      "উপরের স্তরের উষ্ণ বায়ু (+{delta} C পার্থক্য, উচ্চতা {blh} m) মাটির কাছাকাছি ধোঁয়াশা আটকে রাখছে।",
    invShallow:
      "তাপীয় ইনভার্শন নেই ({delta} C পার্থক্য), তবে কম উচ্চতা ({blh} m) বা মৃদু বাতাস ({wind} km/h) দূষণ সরতে দেরি করছে।",
    invDispersive: "সক্রিয় বায়ু মিশ্রণ ({blh} m উচ্চতা, {wind} km/h বাতাস) দূষণ ক্রমাগত সরিয়ে দিচ্ছে।",
    slots: {
      morningHead: "সকালের রান্না ও স্কুল প্রস্তুতি",
      morningStep1: "সকালের উচ্চ দূষণের সময় জানালা বন্ধ রাখুন এবং তেল গরম করার আগে এগজস্ট ফ্যান চালান।",
      morningStep2: "প্রত্যেক সদস্যকে তাদের নিজস্ব মাস্ক নির্দেশনা অনুযায়ী বাইরে পাঠান।",
      morningWhy: "সকালের যানজট ও ভোরের স্থির বাতাস কণাগুলোকে নিচের স্তরে আটকে রাখে।",
      middayHead: "নিরাপদ ক্রস-ভেন্টিলেশন সময়",
      middayStepSafe: "{start} থেকে {end} এর মধ্যে জানালা খুলুন যখন PM2.5 কমে {avgPm25} ug/m3 হয়।",
      middayStepFlush: "বাইরের বাতাস তীব্র; কেবল {start} এর দিকে ১০ মিনিটের দ্রুত ফ্লাশ করুন।",
      middayWhy: "দুপুরের রোদে মিক্সিং উচ্চতা {blh} m পর্যন্ত ওঠায় বাতাস বদল নিরাপদ হয়।",
      eveningHead: "পরিচ্ছন্ন যাতায়াত ও ধোঁয়ামুক্ত ঘর",
      eveningStep1: "দৈনিক {co2} g CO2 কমাতে {curMode} এর বদলে {recMode} বেছে নিন।",
      eveningStep2: "বদ্ধ ঘরে ধূপকাঠি বা মশার কয়েল এড়িয়ে চলুন এবং শুকনো ঝাড়ুর বদলে ভেজা কাপড়ে মুছুন।",
      eveningWhy: "সন্ধ্যায় বাতাস ঠান্ডা হলে ঘরের ভেতরের সূক্ষ্ম কণা জমে থাকে।",
      nightHead: "রাতের সুরক্ষা ও বিশ্রাম",
      nightStep1: "বাইরের জানালার ফাঁক বন্ধ করে শোবার ঘরে {cadr} m3/h ক্ষমতায় HEPA চালান।",
      nightStep2: "ঘুমানোর আগে রান্নার ধোঁয়া সরাতে {clearMin} মিনিট এগজস্ট বা পিউরিফায়ার চালান।",
      nightWhy: "রাতের ঠান্ডায় বাইরের ধোঁয়াশা সহজেই অরক্ষিত ঘরে ঢুকে পড়ে।",
    },
    memberStay: "{label} কে পিক সময়ে ঘরের ভেতরে রাখুন; জরুরি বাইরে গেলে {mask} পরুন।",
    memberModify: "{label} এর বাইরে থাকার সময় কমান এবং {mask} ব্যবহার করুন।",
    memberGo: "{label} এর জন্য স্বাভাবিক বাইরের কাজ নিরাপদ; {mask} নির্দেশ মানুন।",
    memberReason: "শ্বাসযন্ত্রের সুরক্ষার সাথে দৈনিক {cut} ug PM2.5 কমাতে সাহায্য করে।",
    commuteNote: "{curMode} এর বদলে {recMode} ব্যবহারে প্রতিদিন {co2} g CO2 নিঃসরণ কমে।",
  },
};
