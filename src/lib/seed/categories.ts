/** Initial categories. `key` is the stable slug used by seed data and SQL seed. */
export interface SeedCategory {
  key: string;
  name: string;
  description: string;
  icon: string;
}

export const SEED_CATEGORIES: SeedCategory[] = [
  { key: "design-inspiration", name: "השראה לעיצוב אתרים", description: "גלריות, פרסים ואוספי אתרים לחיפוש רעיונות", icon: "sparkles" },
  { key: "ui-components", name: "UI וקומפוננטים", description: "ספריות קומפוננטים, UI kits ומערכות עיצוב", icon: "component" },
  { key: "animation", name: "אנימציות ואינטראקציות", description: "מעברים, מיקרו-אינטראקציות ואפקטי תנועה", icon: "orbit" },
  { key: "typography-design", name: "טיפוגרפיה ועיצוב", description: "פונטים, כלי טיפוגרפיה ומשאבי עיצוב", icon: "type" },
  { key: "ai-site-builders", name: "בניית אתרים באמצעות AI", description: "בוני אתרים, פרומפטים ותבניות לבנייה עם AI", icon: "layout-template" },
  { key: "claude-code-skills", name: "Claude Code ו-Skills", description: "Skills, Plugins ותהליכים ל-Claude Code", icon: "terminal" },
  { key: "github-repos", name: "GitHub Repositories", description: "ריפוזיטוריז שימושיים בקוד פתוח", icon: "git-branch" },
  { key: "digital-marketing", name: "שיווק דיגיטלי", description: "כלי פרסום, תוכן, SEO ואנליטיקס", icon: "megaphone" },
  { key: "automations", name: "אוטומציות", description: "Make, n8n, Zapier ובוטים", icon: "workflow" },
  { key: "image-generation", name: "יצירת תמונות", description: "מחוללי תמונות ועריכה מבוססת AI", icon: "image" },
  { key: "video", name: "יצירת ועריכת וידאו", description: "מחוללי וידאו, עריכה וכתוביות", icon: "clapperboard" },
  { key: "research-productivity", name: "מחקר ופרודוקטיביות", description: "מחקר, סיכום, ניהול ידע ודיאגרמות", icon: "book-open" },
  { key: "ai-agents", name: "סוכני AI", description: "סוכנים, פלטפורמות סוכנים וממשקים לסוכנים", icon: "bot" },
  { key: "mcp-servers", name: "MCP Servers", description: "שרתי MCP לחיבור כלים לסוכנים", icon: "plug" },
];
