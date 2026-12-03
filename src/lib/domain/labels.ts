import type {
  Compat,
  LinkStatus,
  Pricing,
  ResourceStatus,
  ResourceType,
  SourceKind,
  SourceStatus,
  Verification,
} from "./types";

export const PRICING_LABEL: Record<Pricing, string> = {
  free: "חינמי",
  freemium: "Freemium",
  paid: "בתשלום",
  unknown: "לא ידוע",
};

export const STATUS_LABEL: Record<ResourceStatus, string> = {
  untested: "טרם בדקתי",
  want_to_try: "רוצה לנסות",
  testing: "בבדיקה",
  in_use: "בשימוש",
  recommended: "מומלץ",
  not_relevant: "לא רלוונטי",
};

export const TYPE_LABEL: Record<ResourceType, string> = {
  "inspiration-gallery": "גלריית השראה",
  "component-library": "ספריית קומפוננטים",
  "design-resource": "משאב עיצוב",
  "font-tool": "כלי טיפוגרפיה",
  "ai-tool": "כלי AI",
  "claude-skill": "Skill / Plugin",
  "github-repo": "ריפו GitHub",
  "mcp-server": "MCP Server",
  "template-library": "תבניות ופרומפטים",
  saas: "SaaS",
  course: "קורס / לימוד",
  other: "אחר",
};

export const COMPAT_LABEL: Record<Compat, string> = {
  claude_code: "Claude Code",
  react: "React",
  wordpress: "WordPress",
  webflow: "Webflow",
  mcp: "MCP",
  api: "API",
};

export const VERIFICATION_LABEL: Record<Verification, string> = {
  verified: "מאומת",
  partial: "אומת חלקית",
  unverified: "לא אומת",
};

export const LINK_STATUS_LABEL: Record<LinkStatus, string> = {
  unknown: "לא נבדק",
  ok: "תקין",
  redirect: "מפנה לכתובת אחרת",
  broken: "שבור",
  blocked: "חוסם בדיקה אוטומטית",
};

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  instagram_reel: "רילס אינסטגרם",
  instagram_post: "פוסט אינסטגרם",
  youtube: "YouTube",
  x_post: "פוסט X",
  article: "מאמר",
  github: "GitHub",
  text: "טקסט חופשי",
  screenshot: "צילום מסך",
  other: "קישור",
};

export const SOURCE_STATUS_LABEL: Record<SourceStatus, string> = {
  new: "חדש",
  processed: "עובד",
  archived: "בארכיון",
};
