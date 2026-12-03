import type { SourceKind } from "@/lib/domain/types";

export interface SeedSource {
  key: string;
  kind: SourceKind;
  url: string;
  title: string;
  author: string;
  notes: string;
  publishedAt: string;
  status: "new" | "processed";
  links: { resource: string; verified: boolean; note?: string }[];
}

/**
 * The three Instagram posts from the brief. All three loaded logged-out on
 * 2026-12-03 (public post pages). Captions are summarized, not copied, and
 * links are marked verified only when the caption itself names the tool.
 */
export const SEED_SOURCES: SeedSource[] = [
  {
    key: "ig-janm-ux-part-22",
    kind: "instagram_reel",
    url: "https://www.instagram.com/reel/DgVyNVlRXre/",
    title: "Amazing sites for UX/UI designers, part 22",
    author: "@janm_ux",
    notes:
      "הכיתוב מונה שלושה אתרים בשמם בלבד, בלי קישורים: Motionsites AI, liquidglassdesign, Gridfonts Studio. שלושתם קושרו לספרייה (נבדק 3.12.2026).",
    publishedAt: "2026-11-29T00:00:00.000Z",
    status: "processed",
    links: [
      { resource: "motionsites", verified: true },
      { resource: "liquid-glass-design", verified: true },
      { resource: "grid-fonts", verified: true },
    ],
  },
  {
    key: "ig-ux-amish-7-libraries",
    kind: "instagram_post",
    url: "https://www.instagram.com/p/DgPhdl4liTC/",
    title: "7 ספריות UI ואנימציה שמתחברות לסוכני קוד",
    author: "@ux.amish",
    notes:
      "הכיתוב מונה שבע ספריות עם הדומיינים שלהן (horizonx.so, beui.dev, boardui.com, originkit.dev, bencho.dev, transitions.dev, affectui.com) תחת המסר של יציאה ממסכים גנריים שנבנו ב-AI. כל השבע קושרו (נבדק 3.12.2026).",
    publishedAt: "2026-11-27T00:00:00.000Z",
    status: "processed",
    links: [
      { resource: "horizonx", verified: true },
      { resource: "beui", verified: true },
      { resource: "boardui", verified: true },
      { resource: "originkit", verified: true },
      { resource: "bencho", verified: true },
      { resource: "transitions-dev", verified: true },
      { resource: "affectui", verified: true },
    ],
  },
  {
    key: "ig-codewithaltin-10-repos",
    kind: "instagram_post",
    url: "https://www.instagram.com/p/DfrsUrYiPFW/",
    title: "10 ריפוז חינמיים ל-Claude Code (דרך תגובה SETUP)",
    author: "@codewithaltin",
    notes:
      "הכיתוב מבקש להגיב SETUP כדי לקבל 10 פקודות התקנה של ריפוז ל-Claude, ולא מפרט את שמות הריפוז. הקישור לשישה הריפוז בספרייה מבוסס על הרשימה שלך ולא אומת מול הפוסט — אם קיבלת את הרשימה בהודעה, הדבק אותה בשדה הטקסט וחלץ.",
    publishedAt: "2026-11-13T00:00:00.000Z",
    status: "new",
    links: [
      { resource: "impeccable", verified: false, note: "לא מופיע בכיתוב" },
      { resource: "taste-skill", verified: false, note: "לא מופיע בכיתוב" },
      { resource: "hallmark", verified: false, note: "לא מופיע בכיתוב" },
      { resource: "diagram-design", verified: false, note: "לא מופיע בכיתוב" },
      { resource: "ponytail", verified: false, note: "לא מופיע בכיתוב" },
      { resource: "remake", verified: false, note: "לא מופיע בכיתוב" },
    ],
  },
];

export interface SeedWorkflow {
  key: string;
  name: string;
  description: string;
  steps: { title: string; description: string; resources: string[]; pending: string[] }[];
}

export const SEED_WORKFLOWS: SeedWorkflow[] = [
  {
    key: "premium-site-with-ai",
    name: "בניית אתר פרימיום באמצעות AI",
    description: "מהשראה ועד QA: תהליך עבודה לבניית אתר ברמת Awwwards עם Claude Code.",
    steps: [
      {
        title: "מחקר והשראה",
        description: "לאסוף 5–10 רפרנסים לפי סגנון, מבנה ותנועה. לשמור צילומי מסך עם הערה מה בדיוק אהבת.",
        resources: ["godly", "awwwards", "land-book"],
        pending: [],
      },
      {
        title: "גיבוש שפה עיצובית",
        description: "להגדיר צבעים, טיפוגרפיה, ריווחים וסגנון חומר (למשל Liquid Glass). לתעד ב-DESIGN.md לפני שכותבים קוד.",
        resources: ["horizonx", "grid-fonts", "liquid-glass-design"],
        pending: [],
      },
      {
        title: "בחירת קומפוננטים",
        description: "לבחור ספרייה אחת עיקרית ולא לערבב סגנונות. לבדוק רישיון, תאימות ל-React/Next.js וחיבור MCP.",
        resources: ["originkit", "affectui", "boardui", "beui"],
        pending: [],
      },
      {
        title: "אנימציות",
        description: "תנועה עם מטרה: מעברי עמוד, מיקרו-אינטראקציות, גלילה. לכבד prefers-reduced-motion.",
        resources: ["motionsites", "bencho", "transitions-dev"],
        pending: [],
      },
      {
        title: "פיתוח ובקרת איכות",
        description: "לבנות ב-Claude Code, להריץ ביקורת עיצוב ונגישות, לבדוק במובייל ובדסקטופ עם צילומי מסך.",
        resources: ["impeccable", "taste-skill"],
        pending: ["Claude Code"],
      },
    ],
  },
];
