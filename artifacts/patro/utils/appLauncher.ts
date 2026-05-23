import { Linking, Platform } from "react-native";

const APP_SCHEMES: Record<string, { android: string; ios: string; name: string }> = {
  youtube: { android: "vnd.youtube://", ios: "youtube://", name: "YouTube" },
  whatsapp: { android: "whatsapp://", ios: "whatsapp://", name: "WhatsApp" },
  instagram: { android: "instagram://", ios: "instagram://", name: "Instagram" },
  twitter: { android: "twitter://", ios: "twitter://", name: "Twitter" },
  facebook: { android: "fb://", ios: "fb://", name: "Facebook" },
  gmail: { android: "googlegmail://", ios: "googlegmail://", name: "Gmail" },
  maps: { android: "geo://", ios: "maps://", name: "Maps" },
  camera: { android: "android.media.action.IMAGE_CAPTURE", ios: "", name: "Camera" },
  spotify: { android: "spotify://", ios: "spotify://", name: "Spotify" },
  telegram: { android: "tg://", ios: "tg://", name: "Telegram" },
  netflix: { android: "nflx://", ios: "nflx://", name: "Netflix" },
  snapchat: { android: "snapchat://", ios: "snapchat://", name: "Snapchat" },
  tiktok: { android: "snssdk1233://", ios: "snssdk1233://", name: "TikTok" },
  phone: { android: "tel:", ios: "tel:", name: "Phone" },
  messages: { android: "sms:", ios: "sms:", name: "Messages" },
  settings: { android: "android.settings.SETTINGS", ios: "app-settings:", name: "Settings" },
  chrome: { android: "googlechrome://", ios: "googlechrome://", name: "Chrome" },
  safari: { android: "", ios: "safari://", name: "Safari" },
  amazon: { android: "com.amazon.mobile.shopping://", ios: "com.amazon.mobile.shopping.web://", name: "Amazon" },
  uber: { android: "uber://", ios: "uber://", name: "Uber" },
  swiggy: { android: "swiggy://", ios: "swiggy://", name: "Swiggy" },
  zomato: { android: "zomato://", ios: "zomato://", name: "Zomato" },
  phonepe: { android: "phonepe://", ios: "phonepe://", name: "PhonePe" },
  gpay: { android: "tez://", ios: "gpay://", name: "GPay" },
  paytm: { android: "paytmmp://", ios: "paytmmp://", name: "Paytm" },
};

const KEYWORDS: Record<string, string[]> = {
  youtube: ["youtube", "యూట్యూబ్", "video", "watch"],
  whatsapp: ["whatsapp", "వాట్సాప్", "whats app"],
  instagram: ["instagram", "ఇన్స్టాగ్రామ్", "insta"],
  twitter: ["twitter", "ట్విట్టర్", "x app"],
  facebook: ["facebook", "ఫేస్బుక్", "fb"],
  gmail: ["gmail", "జీమెయిల్", "email", "mail", "మెయిల్"],
  maps: ["maps", "మ్యాప్స్", "navigation", "directions", "navigate"],
  spotify: ["spotify", "స్పాటిఫై", "music", "songs", "మ్యూజిక్"],
  telegram: ["telegram", "టెలిగ్రామ్"],
  netflix: ["netflix", "నెట్ఫ్లిక్స్"],
  snapchat: ["snapchat", "స్నాప్‌చాట్"],
  tiktok: ["tiktok", "tik tok", "టిక్‌టాక్"],
  phone: ["call", "phone", "dial", "ఫోన్", "కాల్", "ring"],
  messages: ["message", "sms", "text", "మెసేజ్"],
  settings: ["settings", "సెట్టింగ్స్", "setting"],
  chrome: ["chrome", "క్రోమ్", "browser", "browse"],
  safari: ["safari", "సఫారి"],
  amazon: ["amazon", "అమెజాన్", "shopping", "షాపింగ్"],
  uber: ["uber", "ఉబర్", "cab", "taxi", "ride"],
  swiggy: ["swiggy", "స్విగ్గీ", "food", "order food"],
  zomato: ["zomato", "జొమాటో"],
  phonepe: ["phonepe", "ఫోన్‌పే", "phone pe"],
  gpay: ["gpay", "google pay", "గూగుల్ పే", "tez"],
  paytm: ["paytm", "పేటీఎం"],
};

export function detectAppFromText(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [appKey, words] of Object.entries(KEYWORDS)) {
    if (words.some((w) => lower.includes(w.toLowerCase()))) {
      return appKey;
    }
  }
  return null;
}

export async function launchApp(appKey: string): Promise<{ success: boolean; appName: string }> {
  const app = APP_SCHEMES[appKey];
  if (!app) return { success: false, appName: appKey };

  const scheme = Platform.OS === "ios" ? app.ios : app.android;
  if (!scheme) return { success: false, appName: app.name };

  try {
    const canOpen = await Linking.canOpenURL(scheme);
    if (canOpen) {
      await Linking.openURL(scheme);
      return { success: true, appName: app.name };
    }
    const storeUrl =
      Platform.OS === "ios"
        ? `https://apps.apple.com/search?term=${encodeURIComponent(app.name)}`
        : `market://search?q=${encodeURIComponent(app.name)}`;
    await Linking.openURL(storeUrl);
    return { success: true, appName: app.name };
  } catch {
    return { success: false, appName: app.name };
  }
}

export function isAppLaunchRequest(text: string): boolean {
  const lower = text.toLowerCase();
  const launchWords = [
    "open", "launch", "start", "తెరవు", "తెరవండి", "open kar", "start kar",
    "play", "show me", "go to", "take me to"
  ];
  return launchWords.some((w) => lower.includes(w));
}
