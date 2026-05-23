import * as Contacts from "expo-contacts";
import { Linking, Platform } from "react-native";

export interface ContactMatch {
  name: string;
  phone: string;
}

export type ContactAction = "call" | "message" | null;

const CALL_KEYWORDS = [
  "call", "కాల్ చేయి", "కాల్ చేయండి", "phone", "ring", "dial",
  "call kar", "call karo", "కాల్", "పిలు", "పిలవు",
];

const MESSAGE_KEYWORDS = [
  "message", "text", "sms", "whatsapp message", "send message",
  "మెసేజ్ పంపు", "మెసేజ్", "msg", "send", "write to",
  "message karo", "message kar",
];

export function detectContactAction(text: string): ContactAction {
  const lower = text.toLowerCase();
  if (CALL_KEYWORDS.some((k) => lower.includes(k))) return "call";
  if (MESSAGE_KEYWORDS.some((k) => lower.includes(k))) return "message";
  return null;
}

export function extractContactName(text: string, action: ContactAction): string {
  if (!action) return "";
  const lower = text.toLowerCase();

  const allKeywords = action === "call" ? CALL_KEYWORDS : MESSAGE_KEYWORDS;
  let remaining = lower;

  for (const kw of allKeywords) {
    const idx = remaining.indexOf(kw.toLowerCase());
    if (idx !== -1) {
      remaining = remaining.slice(idx + kw.length).trim();
      break;
    }
  }

  const stopWords = ["please", "now", "కి", "కు", "ని", "ను", "to", "for", "the"];
  for (const sw of stopWords) {
    remaining = remaining.replace(new RegExp(`\\b${sw}\\b`, "gi"), "").trim();
  }

  return remaining.trim();
}

export function isContactCommand(text: string): boolean {
  const action = detectContactAction(text);
  if (!action) return false;
  const name = extractContactName(text, action);
  return name.length > 0;
}

export async function requestContactsPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    const { status } = await Contacts.requestPermissionsAsync();
    return status === "granted";
  } catch {
    return false;
  }
}

export async function getContactsPermissionStatus(): Promise<Contacts.PermissionStatus> {
  if (Platform.OS === "web") return "denied" as Contacts.PermissionStatus;
  try {
    const { status } = await Contacts.getPermissionsAsync();
    return status;
  } catch {
    return "denied" as Contacts.PermissionStatus;
  }
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\u0C00-\u0C7F]/g, "").trim();
}

function nameSimilarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.8;
  const aParts = a.toLowerCase().split(/\s+/);
  const bParts = b.toLowerCase().split(/\s+/);
  const shared = aParts.filter((p) => bParts.some((bp) => normalize(bp).includes(normalize(p)) || normalize(p).includes(normalize(bp))));
  if (shared.length > 0) return 0.6;
  return 0;
}

export async function findContact(name: string): Promise<ContactMatch | null> {
  if (Platform.OS === "web" || !name.trim()) return null;
  try {
    const { data } = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
    });

    let bestMatch: ContactMatch | null = null;
    let bestScore = 0;

    for (const contact of data) {
      if (!contact.name || !contact.phoneNumbers?.length) continue;
      const score = nameSimilarity(name, contact.name);
      if (score > bestScore && score >= 0.5) {
        bestScore = score;
        const phone = contact.phoneNumbers[0]?.number ?? "";
        if (phone) {
          bestMatch = { name: contact.name, phone: phone.replace(/\s/g, "") };
        }
      }
    }

    return bestMatch;
  } catch {
    return null;
  }
}

export async function callContact(contact: ContactMatch): Promise<boolean> {
  try {
    const url = `tel:${contact.phone}`;
    const can = await Linking.canOpenURL(url);
    if (can) {
      await Linking.openURL(url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function messageContact(contact: ContactMatch): Promise<boolean> {
  try {
    const url = `sms:${contact.phone}`;
    const can = await Linking.canOpenURL(url);
    if (can) {
      await Linking.openURL(url);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function handleContactCommand(text: string): Promise<{
  handled: boolean;
  reply: string;
}> {
  const action = detectContactAction(text);
  if (!action) return { handled: false, reply: "" };

  const name = extractContactName(text, action);
  if (!name) return { handled: false, reply: "" };

  const permitted = await requestContactsPermission();
  if (!permitted) {
    return {
      handled: true,
      reply:
        action === "call"
          ? `I need contacts permission to call ${name}. Please grant it in Settings.`
          : `I need contacts permission to message ${name}. Please grant it in Settings.`,
    };
  }

  const contact = await findContact(name);
  if (!contact) {
    return {
      handled: true,
      reply:
        action === "call"
          ? `I couldn't find "${name}" in your contacts.`
          : `I couldn't find "${name}" in your contacts.`,
    };
  }

  if (action === "call") {
    const ok = await callContact(contact);
    return {
      handled: true,
      reply: ok
        ? `Calling ${contact.name}...`
        : `Couldn't open the phone app to call ${contact.name}.`,
    };
  } else {
    const ok = await messageContact(contact);
    return {
      handled: true,
      reply: ok
        ? `Opening messages for ${contact.name}...`
        : `Couldn't open messages for ${contact.name}.`,
    };
  }
}
