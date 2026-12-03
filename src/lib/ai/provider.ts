import { findMentions, suggest, type ClassifierInput, type Suggestions } from "@/lib/domain/classifier";
import { extractUrls } from "@/lib/domain/url";

/**
 * The seam for a future AI assistant. Every "smart" step in the app goes
 * through one of these capabilities, so a model can be swapped in later
 * without touching screens.
 *
 * Today only the free, deterministic rule-based provider exists (keyword
 * classifier + name/domain matching). No paid AI is called anywhere.
 *
 * Adding an LLM provider later (see docs/ROADMAP.md):
 *  - implement AiProvider in a server-only module (import "server-only"),
 *  - call it from a route handler behind requireUser() + rate limiting,
 *  - read the key from a server env var (never NEXT_PUBLIC_*),
 *  - treat every page/caption/transcript as untrusted input (prompt injection):
 *    the model only proposes; the user confirms before anything is saved.
 */
export interface ToolMention {
  resourceId: string;
  /** "name" = the library tool's name or domain appears in the text */
  reason: "name" | "domain";
}

export interface SourceDigest {
  /** links found in the text, in order */
  urls: string[];
  /** library tools the text mentions */
  mentions: ToolMention[];
}

export interface AiProvider {
  readonly id: string;
  /** true when calls cost money — the UI must ask before using a paid provider */
  readonly paid: boolean;
  /** Category/type/pricing/tag suggestions for a new resource. */
  classify(input: ClassifierInput): Promise<Suggestions>;
  /** Pulls links and known tools out of a caption, transcript or pasted note. */
  digestSource(text: string, library: { id: string; name: string; url: string }[]): Promise<SourceDigest>;
}

export const ruleBasedProvider: AiProvider = {
  id: "rules",
  paid: false,
  async classify(input) {
    return suggest(input);
  },
  async digestSource(text, library) {
    const urls = extractUrls(text);
    const lower = text.toLowerCase();
    const mentions = findMentions(text, library).map((r) => {
      let host = "";
      try {
        host = new URL(r.url).hostname.replace(/^www\./, "");
      } catch {
        /* keep empty */
      }
      return { resourceId: r.id, reason: host && lower.includes(host) ? ("domain" as const) : ("name" as const) };
    });
    return { urls, mentions };
  },
};

/** The active provider. Only the rule-based one exists today. */
export function getAiProvider(): AiProvider {
  return ruleBasedProvider;
}
