const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "pokemail.net",
  "spam4.me",
  "10minutemail.com",
  "10minutemail.net",
  "10minmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "tempmail.com",
  "tempmailo.com",
  "tmpmail.org",
  "tmpmail.net",
  "tempail.com",
  "mytemp.email",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "cool.fr.nf",
  "jetable.org",
  "trashmail.com",
  "trashmail.me",
  "trashmail.net",
  "throwawaymail.com",
  "getnada.com",
  "nada.email",
  "fakeinbox.com",
  "dispostable.com",
  "maildrop.cc",
  "burnermail.io",
  "mohmal.com",
  "emailondeck.com",
  "mintemail.com",
  "mailnesia.com",
  "dropmail.me",
  "harakirimail.com",
  "spamgourmet.com",
  "mailcatch.com",
  "inboxbear.com",
  "getairmail.com",
  "crazymailing.com",
  "moakt.com",
  "tmail.ws",
  "fakemail.net",
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "fake.com",
  "invalid.com",
  "localhost.com",
  "asdf.com",
  "qwerty.com",
]);

const COMMON_DOMAIN_TYPOS = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.co": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "iclod.com": "icloud.com",
  "icoud.com": "icloud.com",
  "protonmial.com": "protonmail.com",
};

const COMMON_WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd!",
  "p@ssword1",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty123",
  "qwertyui",
  "iloveyou",
  "admin123",
  "welcome1",
  "welcome123",
  "letmein1",
  "changeme1",
  "qalbsense",
  "qalbsense1",
  "qalbsense123",
  "bismillah",
  "bismillah1",
  "alhamdulillah",
]);

export function validateRegistrationEmail(rawEmail = "") {
  const normalizedEmail = String(rawEmail || "").trim().toLowerCase();
  if (!normalizedEmail) {
    return { valid: false, normalizedEmail, error: "Please enter your email address.", suggestion: "" };
  }
  if (normalizedEmail.length > 254 || normalizedEmail.includes("..") || !EMAIL_REGEX.test(normalizedEmail)) {
    return { valid: false, normalizedEmail, error: "Enter a valid email address.", suggestion: "" };
  }

  const [localPart, domain] = normalizedEmail.split("@");
  if (!localPart || !domain || localPart.startsWith(".") || localPart.endsWith(".")) {
    return { valid: false, normalizedEmail, error: "Enter a valid email address.", suggestion: "" };
  }

  const tld = domain.split(".").pop() || "";
  if (!/^[a-z]{2,24}$/i.test(tld)) {
    return { valid: false, normalizedEmail, error: "Enter an email with a valid domain extension.", suggestion: "" };
  }

  if (COMMON_DOMAIN_TYPOS[domain]) {
    const suggested = `${localPart}@${COMMON_DOMAIN_TYPOS[domain]}`;
    return {
      valid: false,
      normalizedEmail,
      error: `Did you mean ${suggested}?`,
      suggestion: suggested,
    };
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      valid: false,
      normalizedEmail,
      error: "Temporary or disposable email addresses are not allowed. Please use a real email.",
      suggestion: "",
    };
  }

  return { valid: true, normalizedEmail, error: "", suggestion: "" };
}

export function evaluatePasswordStrength(password = "", email = "") {
  const pwd = String(password || "");
  const lower = pwd.toLowerCase();
  const emailPrefix = String(email || "").trim().toLowerCase().split("@")[0] || "";

  const minLength = pwd.length >= 8;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasLower = /[a-z]/.test(pwd);
  const hasNumber = /\d/.test(pwd);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(pwd);
  const containsEmail = emailPrefix.length >= 4 && lower.includes(emailPrefix);
  const isCommon = COMMON_WEAK_PASSWORDS.has(lower);
  const notCommonOrEmail = pwd.length > 0 && !isCommon && !containsEmail;

  const checks = [
    { id: "minLength", label: "At least 8 characters", passed: minLength },
    { id: "hasUpper", label: "Uppercase letter (A–Z)", passed: hasUpper },
    { id: "hasLower", label: "Lowercase letter (a–z)", passed: hasLower },
    { id: "hasNumber", label: "Number (0–9)", passed: hasNumber },
    { id: "hasSymbol", label: "Symbol (!@#$…)", passed: hasSymbol },
  ];

  const passedCore = checks.filter((c) => c.passed).length;
  const isStrong = passedCore === checks.length && notCommonOrEmail;

  let score = 0;
  if (pwd.length > 0) {
    if (isStrong) score = 4;
    else if (passedCore >= 4 && minLength) score = 3;
    else if (passedCore >= 3) score = 2;
    else score = 1;
  }

  const metaByScore = {
    0: { label: "", color: "#dce5da" },
    1: { label: "Weak", color: "#c0392b" },
    2: { label: "Fair", color: "#d4880f" },
    3: { label: "Almost there", color: "#9c7a1f" },
    4: { label: "Strong", color: "#167754" },
  };

  let firstError = "";
  if (!minLength) firstError = "Password must be at least 8 characters.";
  else if (!hasUpper) firstError = "Add at least one uppercase letter (A–Z).";
  else if (!hasLower) firstError = "Add at least one lowercase letter (a–z).";
  else if (!hasNumber) firstError = "Add at least one number (0–9).";
  else if (!hasSymbol) firstError = "Add at least one special character (e.g. !@#$%).";
  else if (isCommon) firstError = "That password is too common. Choose a more unique one.";
  else if (containsEmail) firstError = "Avoid using your email name inside your password.";

  return {
    checks,
    passedCount: passedCore,
    score,
    label: metaByScore[score].label,
    color: metaByScore[score].color,
    isStrong,
    notCommonOrEmail,
    firstError,
  };
}
