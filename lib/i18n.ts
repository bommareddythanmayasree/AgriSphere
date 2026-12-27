import { AppLanguage, CropCondition, GrowthStage } from "@/types";

export const TRANSLATIONS = {
  en: {
    brand: "AgriSphere",
    tagline: "Your Farm Companion",
    nav: {
      home: "Home",
      farm: "My Farm",
      health: "Crop Health",
      weather: "Weather",
      advice: "Advice",
      more: "More",
    },
    greeting: {
      morning: "Good morning",
      afternoon: "Good afternoon",
      evening: "Good evening",
    },
    common: {
      listen: "Listen",
      stop: "Stop",
      askByVoice: "Ask by Voice",
      listening: "Listening...",
      sampleData: "Sample data",
      demoAdvice: "Demo advice",
      learnMore: "See details",
      save: "Save",
      cancel: "Cancel",
      add: "Add",
      good: "Good",
      attention: "Needs attention",
      critical: "Immediate attention",
      voiceUnavailable: "Voice reading is not available in this browser. You can still read every card clearly on screen.",
      micUnavailable: "Microphone speech input is not supported in this browser. Please type your question below.",
    },
    home: {
      question: "What is happening to my farm today?",
      farmMapTitle: "Your Farm View",
      farmMapSubtitle: "Tap your farm boundary or the markers to see simple details.",
      noBoundaryTitle: "Draw your farm boundary first",
      noBoundaryBody: "We never guess or split your land. Add your actual farm shape on the map to see it here.",
      drawBoundaryBtn: "Draw My Farm",
      conditionTitle: "Farm Condition Today",
      cropHealth: "Crop Health",
      waterCondition: "Water Condition",
      weatherRisk: "Weather Risk",
      todoTitle: "What Should I Do Today?",
      todoSubtitle: "Simple steps based on your farm and sample weather data.",
      weatherTitle: "Weather Ahead",
      lifecycleTitle: "Crop Growth Journey",
      noCropDateTitle: "Add your sowing date to track growth",
      noCropDateBody: "We never invent planting dates. Update your crop details in My Farm.",
      updateCropBtn: "Update Crop",
    },
    stages: {
      "Land Prep": "Land Prep",
      Sowing: "Sowing",
      Germination: "Sprouting",
      Vegetative: "Growing",
      Flowering: "Flowering",
      "Grain Filling": "Fruit / Grain",
      Maturity: "Ripening",
      Harvest: "Harvest",
    } as Record<GrowthStage, string>,
    status: {
      Healthy: "Good",
      Watch: "Needs attention",
      Stress: "Immediate attention",
      Dormant: "Resting",
    } as Record<CropCondition, string>,
    more: {
      title: "More Farm Tools",
      subtitle: "Simple tools to plan your crop, water, money, and schemes.",
      items: {
        irrigation: { title: "Water & Irrigation", desc: "Soil wetness & watering plan" },
        crops: { title: "Crop Guide", desc: "Compare crops, planting & nutrients" },
        yield: { title: "Expected Harvest", desc: "Simple harvest estimate (demo)" },
        finance: { title: "My Money", desc: "Income & expense notebook" },
        marketplace: { title: "Buy & Sell", desc: "Seeds, tools & crop lots" },
        mandi: { title: "Crop Prices", desc: "Sample market rates" },
        schemes: { title: "Govt Schemes", desc: "Subsidies & official portals" },
        settings: { title: "Settings", desc: "Language, units & backup" },
      },
    },
  },
  te: {
    brand: "అగ్రిస్పియర్",
    tagline: "మీ పొలం నేస్తం",
    nav: {
      home: "హోమ్",
      farm: "నా పొలం",
      health: "పంట ఆరోగ్యం",
      weather: "వాతావరణం",
      advice: "సలహా",
      more: "మరిన్ని",
    },
    greeting: {
      morning: "శుభోదయం",
      afternoon: "శుభ మధ్యాహ్నం",
      evening: "శుభ సాయంత్రం",
    },
    common: {
      listen: "వినండి",
      stop: "ఆపండి",
      askByVoice: "మాట్లాడి అడగండి",
      listening: "వింటున్నాం...",
      sampleData: "నమూనా సమాచారం",
      demoAdvice: "నమూనా సలహా",
      learnMore: "వివరాలు చూడండి",
      save: "భద్రపరచండి",
      cancel: "రద్దు చేయండి",
      add: "జోడించండి",
      good: "బాగుంది",
      attention: "జాగ్రత్త అవసరం",
      critical: "వెంటనే చూడండి",
      voiceUnavailable: "ఈ బ్రౌజర్‌లో వాయిస్ రీడింగ్ అందుబాటులో లేదు. మీరు ప్రతి సలహాను స్క్రీన్‌పై చదవవచ్చు.",
      micUnavailable: "ఈ బ్రౌజర్‌లో మైక్రోఫోన్ సదుపాయం లేదు. దయచేసి మీ ప్రశ్నను కింద టైప్ చేయండి.",
    },
    home: {
      question: "ఈరోజు నా పొలం ఎలా ఉంది?",
      farmMapTitle: "మీ పొలం చిత్రం",
      farmMapSubtitle: "వివరాలు చూడటానికి మీ పొలం సరిహద్దు లేదా గుర్తులపై నొక్కండి.",
      noBoundaryTitle: "ముందుగా మీ పొలం సరిహద్దును గీయండి",
      noBoundaryBody: "మేము మీ భూమిని ఊహించి విభజించము. మీ అసలు పొలం ఆకారాన్ని మ్యాప్‌లో జోడించండి.",
      drawBoundaryBtn: "నా పొలం గీయండి",
      conditionTitle: "ఈరోజు పొలం పరిస్థితి",
      cropHealth: "పంట ఆరోగ్యం",
      waterCondition: "నీటి పరిస్థితి",
      weatherRisk: "వాతావరణ ప్రమాదం",
      todoTitle: "ఈరోజు నేను ఏమి చేయాలి?",
      todoSubtitle: "మీ పొలం మరియు నమూనా వాతావరణ సమాచారం ఆధారంగా సులభమైన పనులు.",
      weatherTitle: "రాబోయే వాతావరణం",
      lifecycleTitle: "పంట పెరుగుదల దశలు",
      noCropDateTitle: "విత్తిన తేదీని నమోదు చేయండి",
      noCropDateBody: "మేము తేదీలను ఊహించి చూపము. 'నా పొలం' లో మీ పంట వివరాలు నమోదు చేయండి.",
      updateCropBtn: "పంట వివరాలు",
    },
    stages: {
      "Land Prep": "దుక్కి",
      Sowing: "విత్తడం",
      Germination: "మొలక",
      Vegetative: "పెరుగుదల",
      Flowering: "పూత",
      "Grain Filling": "కాయ / గింజ",
      Maturity: "పక్వం",
      Harvest: "కోత",
    } as Record<GrowthStage, string>,
    status: {
      Healthy: "బాగుంది",
      Watch: "జాగ్రత్త అవసరం",
      Stress: "వెంటనే చూడండి",
      Dormant: "విశ్రాంతి",
    } as Record<CropCondition, string>,
    more: {
      title: "ఇతర పొలం సేవలు",
      subtitle: "పంట, నీరు, డబ్బు మరియు ప్రభుత్వ పథకాల కోసం సులభమైన సాధనాలు.",
      items: {
        irrigation: { title: "నీరు & తడులు", desc: "నేల తేమ మరియు నీటి ప్రణాళిక" },
        crops: { title: "పంటల సమాచారం", desc: "పంటల పోలిక, నాటు & ఎరువులు" },
        yield: { title: "అంచనా దిగుబడి", desc: "సాధారణ కోత అంచనా (నమూనా)" },
        finance: { title: "నా ఖర్చులు", desc: "ఆదాయం మరియు ఖర్చుల పుస్తకం" },
        marketplace: { title: "కొనండి & అమ్మండి", desc: "విత్తనాలు, పరికరాలు & పంటలు" },
        mandi: { title: "మార్కెట్ ధరలు", desc: "నమూనా మండీ ధరలు" },
        schemes: { title: "ప్రభుత్వ పథకాలు", desc: "సబ్సిడీలు మరియు అధికారిక లింకులు" },
        settings: { title: "సెట్టింగ్‌లు", desc: "భాష, కొలతలు & బ్యాకప్" },
      },
    },
  },
} as const;

export function getCopy(lang: AppLanguage) {
  return TRANSLATIONS[lang];
}

export function getLocalizedGreeting(lang: AppLanguage, hour = new Date().getHours()): string {
  const g = TRANSLATIONS[lang].greeting;
  if (hour < 12) return g.morning;
  if (hour < 17) return g.afternoon;
  return g.evening;
}

const CROP_NAME_TE: Record<string, string> = {
  Wheat: "గోధుమలు",
  Cotton: "పత్తి",
  "Rice (Paddy)": "వరి",
  Rice: "వరి",
  Onion: "ఉల్లిపాయలు",
  "Chickpea (Chana)": "శనగలు",
  Soybean: "సోయాబీన్",
  Mustard: "ఆవాలు",
  Maize: "మొక్కజొన్న",
  Chilli: "మిర్చి",
};

export function localizeCropName(cropName: string | undefined, lang: AppLanguage): string {
  if (!cropName) return lang === "te" ? "పంట నమోదు కాలేదు" : "No crop set";
  if (lang === "te") return CROP_NAME_TE[cropName] ?? cropName;
  return cropName;
}
