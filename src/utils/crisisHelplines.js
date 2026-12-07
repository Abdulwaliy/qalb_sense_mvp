// src/utils/crisisHelplines.js
// Privacy-preserving country detection (from browser timezone — zero GPS or IP tracking)
// and localized crisis helpline directory.

export const COUNTRY_HELPLINES = {
  NG: {
    name: "Nigeria",
    emergency: "112",
    lines: [
      { label: "Emergency Services", value: "Call 112" },
      { label: "Nigeria Crisis Helplines", value: "https://findahelpline.com/countries/ng" },
    ],
  },
  GB: {
    name: "United Kingdom",
    emergency: "999",
    lines: [
      { label: "Emergency / NHS Urgent", value: "Call 999 (emergency) or 111" },
      { label: "Samaritans (24/7, free)", value: "Call 116 123" },
      { label: "Shout Crisis Text Line", value: "Text SHOUT to 85258" },
    ],
  },
  US: {
    name: "United States",
    emergency: "911",
    lines: [
      { label: "988 Suicide & Crisis Lifeline (24/7)", value: "Call or text 988" },
      { label: "Emergency Services", value: "Call 911" },
    ],
  },
  CA: {
    name: "Canada",
    emergency: "911",
    lines: [
      { label: "988 Suicide Crisis Helpline (24/7)", value: "Call or text 988" },
      { label: "Emergency Services", value: "Call 911" },
    ],
  },
  MY: {
    name: "Malaysia",
    emergency: "999",
    lines: [
      { label: "Talian HEAL (Ministry of Health)", value: "Call 15555" },
      { label: "Befrienders KL (24/7)", value: "Call 03-7627 2929" },
      { label: "Emergency Services", value: "Call 999" },
    ],
  },
  ID: {
    name: "Indonesia",
    emergency: "112",
    lines: [
      { label: "Emergency Services", value: "Call 112" },
      { label: "Kemenkes Healing119", value: "Call 119 (ext. 8)" },
    ],
  },
  PK: {
    name: "Pakistan",
    emergency: "15 / 1122",
    lines: [
      { label: "Emergency / Rescue", value: "Call 15 or 1122" },
      { label: "Umang Mental Health Helpline", value: "Call 0311 7786264" },
    ],
  },
  IN: {
    name: "India",
    emergency: "112",
    lines: [
      { label: "Tele-MANAS (24/7 National)", value: "Call 14416 or 1-800-891-4416" },
      { label: "Emergency Services", value: "Call 112" },
    ],
  },
  AE: {
    name: "United Arab Emirates",
    emergency: "999",
    lines: [
      { label: "National Mental Support Line", value: "Call 800-HOPE (800 4673)" },
      { label: "Emergency Services", value: "Call 999" },
    ],
  },
  SA: {
    name: "Saudi Arabia",
    emergency: "911 / 997",
    lines: [
      { label: "National Mental Health Consultation", value: "Call 920033360" },
      { label: "Emergency Services", value: "Call 911 or 997" },
    ],
  },
  EG: {
    name: "Egypt",
    emergency: "122 / 123",
    lines: [
      { label: "Mental Health Secretariat Hotline", value: "Call 16328" },
      { label: "Emergency Services", value: "Call 122 or 123" },
    ],
  },
  ZA: {
    name: "South Africa",
    emergency: "10111 / 112",
    lines: [
      { label: "SADAG Suicide Crisis Line (24/7)", value: "Call 0800 567 567" },
      { label: "Emergency Services", value: "Call 10111 or 112" },
    ],
  },
  AU: {
    name: "Australia",
    emergency: "000",
    lines: [
      { label: "Lifeline Australia (24/7)", value: "Call 13 11 14" },
      { label: "Emergency Services", value: "Call 000" },
    ],
  },
  FR: {
    name: "France",
    emergency: "112 / 15",
    lines: [
      { label: "Numéro National de Prévention (24/7)", value: "Call 3114" },
      { label: "Emergency Services", value: "Call 112 or 15" },
    ],
  },
  DE: {
    name: "Germany",
    emergency: "112",
    lines: [
      { label: "TelefonSeelsorge (24/7, free)", value: "Call 0800 111 0 111" },
      { label: "Emergency Services", value: "Call 112" },
    ],
  },
  TR: {
    name: "Türkiye",
    emergency: "112",
    lines: [
      { label: "Emergency Services", value: "Call 112" },
      { label: "Local Support Directory", value: "https://findahelpline.com/countries/tr" },
    ],
  },
  OTHER: {
    name: "Other / International",
    emergency: "112",
    lines: [
      { label: "Local Emergency Services", value: "Call 112, 999, or 911" },
      { label: "Worldwide Crisis Helplines", value: "https://findahelpline.com" },
    ],
  },
};

const TZ_TO_COUNTRY = {
  "Africa/Lagos": "NG",
  "Europe/London": "GB",
  "America/New_York": "US",
  "America/Chicago": "US",
  "America/Denver": "US",
  "America/Los_Angeles": "US",
  "America/Phoenix": "US",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "America/Edmonton": "CA",
  "America/Montreal": "CA",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Jakarta": "ID",
  "Asia/Makassar": "ID",
  "Asia/Karachi": "PK",
  "Asia/Kolkata": "IN",
  "Asia/Calcutta": "IN",
  "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU",
  "Australia/Perth": "AU",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Istanbul": "TR",
};

export function detectCountryFromTimezone() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TZ_TO_COUNTRY[tz]) return TZ_TO_COUNTRY[tz];
  } catch {
    // ignore
  }
  return "OTHER";
}

export function getHelplinesForCountry(code) {
  const key = String(code || "").toUpperCase();
  return COUNTRY_HELPLINES[key] || COUNTRY_HELPLINES.OTHER;
}

export const COUNTRY_OPTIONS = Object.entries(COUNTRY_HELPLINES).map(([code, info]) => ({
  code,
  name: info.name,
}));
