import type { Category } from "./planner";

const hints: [Category, RegExp][] = [
  ["health", /\b(pharmacy|mercury drug|watsons|hospital|clinic|medicine|dental|drugstore)\b/i],
  ["food", /\b(jollibee|mcdo(?:nald'?s)?|starbucks|cafe|coffee|grocery|groceries|supermarket|food|restaurant|pizza|burger|chicken|rice|dining|bakery|grabfood|foodpanda|7-eleven|puregold)\b/i],
  ["transport", /\b(grab|angkas|move it|taxi|fare|gasoline|diesel|fuel|shell|petron|parking|transport|toll|bus|mrt|lrt)\b/i],
  ["travel", /\b(flight|airlines?|hotel|airbnb|resort|cebu pacific)\b/i],
  ["bills", /\b(meralco|pldt|globe|maynilad|electricity|water bill|utility|internet|subscription|netflix|spotify)\b/i],
  ["shopping", /\b(shopee|lazada|department store|clothing|apparel|uniqlo|mall|hardware|shoes|shopping)\b/i],
];

export function parseReceipt(text: string) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const merchant = lines.find(line => /[a-z]{3}/i.test(line) &&
    !/^(tax|receipt|sales invoice|official|invoice|date|vat|address|tel|cashier|total|tin|store no)/i.test(line));
  const candidates = lines.flatMap((line, i) => {
    if (/\b(sub\s*total|tax|vat|discount|cash tendered|change|savings|items|qty|points)\b/i.test(line)) return [];
    const label = line.match(/\b(grand total|total (?:amount|due|sale|payment)|amount due|balance due|net total|total)\b/i);
    if (!label) return [];
    const tail = line.slice((label.index ?? 0) + label[0].length);
    const match = (/\d/.test(tail) ? tail : lines[i + 1] ?? "").match(/(?:^|[^\d.-])(\d[\d,]*(?:\.\d{2})?)\s*(?:php)?$/i);
    if (!match) return [];
    const amount = Number(match[1].replaceAll(",", ""));
    return amount > 0 ? [{ amount, priority: label[0].toLowerCase() === "total" ? 0 : 1, i }] : [];
  });
  const best = candidates.sort((a, b) => b.priority - a.priority || b.i - a.i)[0];
  const category = hints.find(([, rule]) => rule.test(merchant ?? ""))?.[0]
    ?? hints.find(([, rule]) => rule.test(text))?.[0] ?? "other";
  const match = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  const date = match ? [match[1], match[2].padStart(2, "0"), match[3].padStart(2, "0")].join("-") : "";
  return { description: merchant?.slice(0, 200) ?? "", amount: best?.amount.toFixed(2) ?? "", category, date };
}
