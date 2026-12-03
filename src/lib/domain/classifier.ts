import { normalizeText } from "./search";
import type { Compat, Pricing, ResourceType } from "./types";
import { hostnameOf } from "./url";

/**
 * Rule-based suggestions — no paid AI needed. Works on the text we have about a
 * resource (title, meta description, GitHub topics, URL). Every suggestion is
 * shown to the user for approval before saving; nothing is applied silently.
 */

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "design-inspiration": ["inspiration", "gallery", "showcase", "awards", "curated", "השראה", "גלריה", "best websites", "site of the day"],
  "ui-components": ["component", "components", "ui kit", "ui library", "design system", "shadcn", "tailwind", "blocks", "קומפוננט", "ui"],
  animation: ["animation", "animated", "motion", "transition", "transitions", "micro interaction", "gsap", "framer motion", "lottie", "אנימציה", "scroll"],
  "typography-design": ["font", "fonts", "typeface", "typography", "glyph", "פונט", "גופן", "color palette", "icons"],
  "ai-site-builders": ["website builder", "site builder", "landing page builder", "lovable", "bolt", "v0", "framer ai", "build websites with ai", "prompt"],
  "claude-code-skills": ["claude code", "skill", "skills", "plugin", "claude", "agent skill", "slash command", "סקיל"],
  "github-repos": ["github"],
  "digital-marketing": ["marketing", "seo", "ads", "advertising", "campaign", "analytics", "email marketing", "social media", "שיווק", "פרסום"],
  automations: ["automation", "workflow automation", "zapier", "make com", "n8n", "integrations", "webhook", "אוטומציה"],
  "image-generation": ["image generation", "text to image", "ai image", "midjourney", "image generator", "flux", "stable diffusion", "תמונות"],
  video: ["video", "text to video", "video editing", "subtitles", "captions", "reels", "וידאו"],
  "research-productivity": ["research", "notes", "knowledge", "productivity", "summarize", "diagram", "mind map", "מחקר"],
  "ai-agents": ["agent", "agents", "agentic", "autonomous", "סוכן"],
  "mcp-servers": ["mcp server", "model context protocol"],
};

const COMPAT_KEYWORDS: Record<Compat, string[]> = {
  claude_code: ["claude code", "claude skill", "claude plugin", "anthropic claude code"],
  react: ["react", "next js", "nextjs", "shadcn", "react native", "jsx", "tsx"],
  wordpress: ["wordpress", "elementor", "gutenberg", "woocommerce"],
  webflow: ["webflow"],
  mcp: ["mcp", "model context protocol"],
  api: ["api", "rest api", "sdk", "graphql", "webhooks"],
};

const TYPE_RULES: { type: ResourceType; keywords: string[] }[] = [
  { type: "mcp-server", keywords: ["mcp server", "model context protocol server"] },
  { type: "claude-skill", keywords: ["claude code skill", "agent skill", "skill for claude", "claude plugin", "claude code plugin"] },
  { type: "component-library", keywords: ["component library", "components for react", "ui components", "ui library", "copy paste components"] },
  { type: "inspiration-gallery", keywords: ["inspiration", "gallery", "showcase", "awards"] },
  { type: "font-tool", keywords: ["font", "typeface", "typography"] },
  { type: "template-library", keywords: ["templates", "template", "prompts library", "prompt library"] },
  { type: "course", keywords: ["course", "academy", "tutorial", "learn"] },
  { type: "ai-tool", keywords: ["ai powered", "ai tool", "generate", "generator", "with ai"] },
];

function contains(haystack: string, keyword: string): boolean {
  const k = normalizeText(keyword);
  if (!k) return false;
  // word-boundary match on normalized text
  return ` ${haystack} `.includes(` ${k} `);
}

export interface ClassifierInput {
  url: string;
  title?: string;
  description?: string;
  topics?: string[];
  isGithubRepo?: boolean;
}

export interface Suggestions {
  categorySlugs: string[];
  tags: string[];
  compat: Compat[];
  type: ResourceType;
  pricing: Pricing;
  openSource: boolean | null;
}

export function suggest(input: ClassifierInput): Suggestions {
  const host = hostnameOf(input.url);
  const text = normalizeText(
    [input.title, input.description, (input.topics ?? []).join(" "), host.replace(/\./g, " ")].filter(Boolean).join(" "),
  );

  const scored = Object.entries(CATEGORY_KEYWORDS)
    .map(([slug, kws]) => ({ slug, score: kws.reduce((s, k) => s + (contains(text, k) ? 1 : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const categorySlugs = scored.slice(0, 3).map((x) => x.slug);
  if (input.isGithubRepo && !categorySlugs.includes("github-repos")) categorySlugs.push("github-repos");

  const compat = (Object.keys(COMPAT_KEYWORDS) as Compat[]).filter((c) => COMPAT_KEYWORDS[c].some((k) => contains(text, k)));

  const type: ResourceType =
    TYPE_RULES.find((r) => r.keywords.some((k) => contains(text, k)))?.type ??
    (input.isGithubRepo ? "github-repo" : "other");

  const openSource = input.isGithubRepo || contains(text, "open source") ? true : null;
  const pricing: Pricing =
    contains(text, "pricing") || contains(text, "pro plan") || contains(text, "subscribe")
      ? contains(text, "free")
        ? "freemium"
        : "paid"
      : contains(text, "free") || openSource
        ? "free"
        : "unknown";

  const tags = new Set<string>();
  for (const t of input.topics ?? []) tags.add(t.toLowerCase());
  for (const c of compat) if (c !== "api") tags.add(c.replace("_", "-"));
  for (const k of ["tailwind", "figma", "framer", "gsap", "three js", "shadcn", "react native", "nextjs", "vue", "svelte", "webgl", "landing page", "dashboard", "icons"]) {
    if (contains(text, k)) tags.add(normalizeText(k).replace(/ /g, "-"));
  }

  return { categorySlugs, tags: [...tags].slice(0, 8), compat, type, pricing: input.isGithubRepo ? "free" : pricing, openSource };
}

/** Finds library resources mentioned by name or domain inside free text (captions, transcripts). */
export function findMentions<T extends { id: string; name: string; url: string }>(
  text: string,
  resources: T[],
): T[] {
  const norm = ` ${normalizeText(text)} `;
  const compact = norm.replace(/ /g, "");
  return resources.filter((r) => {
    const name = normalizeText(r.name);
    if (name.length >= 3 && (norm.includes(` ${name} `) || compact.includes(name.replace(/ /g, "")))) return true;
    const host = hostnameOf(r.url);
    if (host === "github.com") return false;
    return text.toLowerCase().includes(host);
  });
}
