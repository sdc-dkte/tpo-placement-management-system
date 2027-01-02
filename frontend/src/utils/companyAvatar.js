const STOP_WORDS = new Set(["the", "of", "and", "for", "in", "at", "by"]);

const LEGAL_SUFFIXES = new Set([
  "pvt",
  "private",
  "ltd",
  "limited",
  "inc",
  "incorporated",
  "llc",
  "llp",
  "corp",
  "corporation",
  "co",
  "company",
  "plc",
  "gmbh",
]);

export const COMPANY_AVATAR_TONES = [
  "bg-gradient-to-br from-[#4F46E5] to-[#3730A3] text-white",
  "bg-gradient-to-br from-[#1D4ED8] to-[#1E3A8A] text-white",
  "bg-gradient-to-br from-[#0F766E] to-[#115E59] text-white",
  "bg-gradient-to-br from-[#047857] to-[#065F46] text-white",
  "bg-gradient-to-br from-[#334155] to-[#0F172A] text-white",
  "bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] text-white",
  "bg-gradient-to-br from-[#BE123C] to-[#881337] text-white",
  "bg-gradient-to-br from-[#C2410C] to-[#9A3412] text-white",
  "bg-gradient-to-br from-[#0E7490] to-[#155E75] text-white",
  "bg-gradient-to-br from-[#A21CAF] to-[#701A75] text-white",
  "bg-gradient-to-br from-[#92400E] to-[#78350F] text-white",
  "bg-gradient-to-br from-[#9D174D] to-[#831843] text-white",
];

function tokenizeCompanyName(name) {
  const raw = String(name ?? "");
  const withoutParens = raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .trim();
  const source = withoutParens || raw.trim();
  const normalized = source.replace(/'s\b/gi, "").replace(/\b([a-zA-Z])\.(?=[a-zA-Z]\b|\s|$)/g, "$1");
  return normalized
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
}

export function getCompanyInitials(name = "") {
  const tokens = tokenizeCompanyName(name);
  if (tokens.length === 0) return "CO";

  const withoutTrailingLegal = [...tokens];
  while (
    withoutTrailingLegal.length > 1 &&
    LEGAL_SUFFIXES.has(withoutTrailingLegal[withoutTrailingLegal.length - 1].toLowerCase())
  ) {
    withoutTrailingLegal.pop();
  }

  const significant = withoutTrailingLegal.filter(
    (token) => !STOP_WORDS.has(token.toLowerCase())
  );
  const words = significant.length > 0 ? significant : withoutTrailingLegal;

  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  const [single] = words;
  if (/^[A-Z0-9]{2,3}$/.test(single)) return single;
  return single.slice(0, 2).toUpperCase();
}

export function getCompanyTone(name) {
  const normalized = String(name ?? "").trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return COMPANY_AVATAR_TONES[(hash >>> 0) % COMPANY_AVATAR_TONES.length];
}
