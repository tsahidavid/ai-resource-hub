# i link u – AI Resource Hub

ספרייה אישית לכלי AI, שיווק, עיצוב אתרים, פיתוח ואוטומציות. כוללת תיבת Inbox שאפשר לשלוח אליה קישורים, כיתובים וצילומי מסך מכל מכשיר.

Next.js 16 · TypeScript · Tailwind 4 · Radix (בסגנון shadcn) · Supabase (אופציונלי) · עברית RTL · מצב כהה ובהיר · WCAG 2.2 AA

---

## מה יש בפנים

| תחום | מה עובד |
|---|---|
| ספרייה | 24 כלים: 22 אומתו מול האתר הרשמי, אחד אומת חלקית ואחד לא אומת, וכל אחד מסומן בהתאם. 14 קטגוריות ותהליך עבודה לדוגמה |
| תצוגות | רשת, רשימה וטבלה ממוינת. סינון לפי קטגוריה, תמחור, סטטוס, סוג, תאימות, אימות ומועדפים |
| חיפוש | עברית ואנגלית, כולל ניקוד, אותיות סופיות ושגיאות הקלדה קלות. ⌘K לחיפוש ופקודות, `/` לחיפוש, `N` למשאב חדש |
| הוספה | מדביקים קישור, הפרטים מחולצים מהאתר, מ-GitHub, מ-YouTube או מ-X, והמערכת מציעה קטגוריות לאישור. כפילויות נבדקות לפני שמירה. אפשר גם לייבא כמה קישורים יחד, JSON או CSV |
| Inbox | קישורים מרשתות חברתיות, טקסט וצילומי מסך. כלים שמוזכרים בטקסט מזוהים ומקושרים לספרייה |
| ארגון | מועדפים, נוספו לאחרונה, היו בשימוש לאחרונה, רשימת "לבדיקה", אוספים לפרויקטים ותהליכי עבודה עם שלבים |
| שמירה | שמירה אוטומטית בכל שינוי, ביטול מחיקה, גיבוי JSON מלא, ייצוא CSV ובדיקת קישורים שבורים |
| שליחה מכל מכשיר | אפליקציה מותקנת (PWA) בתפריט השיתוף, סימנייה בדפדפן (bookmarklet), Shortcut באייפון או Make/n8n דרך Capture API, והדבקה בכל מקום. פירוט ב-[docs/CAPTURE.md](docs/CAPTURE.md) |

### מה עדיין לא מומש (מסומן גם בתוך האפליקציה)

- **OCR:** הטקסט בצילומי מסך לא מחולץ אוטומטית. הצילומים עצמם נשמרים ומוצגים.
- **ערוצי שליחה נוספים:** בוט טלגרם או וואטסאפ, כתובת מייל לשמירה ושרת MCP ל-Claude. כולם מתוכננים ב-[docs/ROADMAP.md](docs/ROADMAP.md).
- **עוזר AI בתשלום:** הממשק מוכן ב-`src/lib/ai/provider.ts`, עם ספק חינמי שעובד לפי כללים. שום קריאה בתשלום לא מתבצעת.
- **תמלול YouTube ו-Reels:** אין לכך גישה ציבורית, אז מדביקים את התמלול ידנית.
- **Instagram שדורש התחברות:** המערכת לא עוקפת את ההתחברות. מדביקים את הכיתוב או צילום מסך.

---

## הרצה מקומית

```bash
npm install
npm run dev
```

פותחים את http://localhost:3000. בלי משתני סביבה המערכת רצה ב**מצב מקומי**: ספריית הפתיחה נטענת, והנתונים נשמרים בדפדפן (localStorage, וצילומי מסך ב-IndexedDB). המצב הזה טוב לניסיון, אבל לא מסנכרן בין מכשירים.

## מצב ענן (Supabase): סנכרון בין מחשב לטלפון

1. צרו פרויקט ב-[Supabase](https://supabase.com). התוכנית החינמית מספיקה.
2. ב-**SQL Editor** הריצו לפי הסדר את הקבצים שב-`supabase/migrations/`, או הריצו `supabase db push` מה-CLI.
3. ב-**Authentication ← Users ← Add user** הוסיפו את המייל שלכם.
4. ב-**Authentication ← Sign In / Providers** כבו את *Allow new users to sign up*. זו אפליקציה אישית, ואף אחד אחר לא אמור להירשם.
5. ב-**Authentication ← URL Configuration** הגדירו כ-Site URL את כתובת האתר. ב-Redirect URLs הוסיפו את `http://localhost:3000/auth/callback` ואת `https://<הדומיין>/auth/callback`.
6. העתיקו את `.env.example` ל-`.env.local` ומלאו:
   - `NEXT_PUBLIC_SUPABASE_URL` ו-`NEXT_PUBLIC_SUPABASE_ANON_KEY` (מ-Project Settings ← API). מפתח ה-anon ציבורי מטבעו, וכל טבלה מוגנת ב-RLS.
   - `ALLOWED_EMAILS=you@example.com`: רק המיילים האלה יוכלו להשתמש בנתיבי השרת.
7. הריצו `npm run dev`, היכנסו דרך הקישור שנשלח למייל, ולחצו **"טען ספריית פתיחה"** בלוח הבקרה הריק.
   - חלופה מהטרמינל: `npm run seed`. היא דורשת את `SUPABASE_SERVICE_ROLE_KEY` ואת `SEED_USER_EMAIL` ב-`.env.local` בלבד. **את המפתח הזה לא מכניסים ל-Vercel לעולם.**

## פריסה ל-Vercel (לא בוצעה, דורשת אישור)

1. ב-Vercel: Add New ← Project, ובוחרים את הריפו.
2. ב-Environment Variables מגדירים את `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` ו-`ALLOWED_EMAILS`. **לא** מוסיפים את `SUPABASE_SERVICE_ROLE_KEY`.
3. לוחצים Deploy. אחר כך מוסיפים את `https://<project>.vercel.app/auth/callback` ל-Redirect URLs ב-Supabase.
4. בטלפון פותחים את האתר ובוחרים "הוסף למסך הבית". באנדרואיד האפליקציה תופיע בתפריט השיתוף.

התוכניות החינמיות של Vercel ושל Supabase מספיקות לשימוש אישי. פרויקט Supabase חינמי מושהה אחרי שבוע בלי פעילות, ומפעילים אותו מחדש מהדשבורד.

---

## בדיקות

```bash
npm run check        # typecheck + lint + unit tests + build
npm run e2e          # Playwright במחשב ובמובייל, כולל סריקת נגישות axe (אחרי build)
npm run test:sql     # מיגרציות, RLS ופונקציית capture מול Postgres מקומי
npm run test:db      # ה-adapter האמיתי מול Postgres עם RLS
```

`test:sql` ו-`test:db` דורשים Postgres 16 ומעלה, מקומי וזמני, עם `PGHOST`, `PGPORT` ו-`PGUSER` של משתמש-על. כל אחת מהבדיקות יוצרת מסד נתונים משלה ומוחקת אותו בסוף.

| חבילה | מה נבדק |
|---|---|
| unit (68) | נרמול URL וכפילויות, חיפוש בעברית, המסווג, חסימת כתובות פנימיות (SSRF), סכמות הייבוא, התאמה בין ה-SQL ל-TypeScript (ערכים מותרים ומגבלות אורך) וספק ה-AI |
| db (4) | שמירה וטעינה של הספרייה המלאה, עריכות וטבלאות קישור, מחיקה מדורגת, ובידוד: משתמש ב' לא רואה ולא משנה נתונים של משתמש א' |
| sql | אכיפת RLS, טריגר בעלות, טוקנים שנשמרים רק כ-hash, הגבלת קצב ותיקיות אחסון |
| e2e (33 × 2) | חיפוש, ⌘K, הוספה, כפילות, SSRF דרך ה-API, שמירה אוטומטית, מחיקה וביטול, אוספים, Share Target, גיבוי, ניווט במקלדת ובמובייל, ו-axe בכל המסכים בבהיר ובכהה |

---

## מבנה

```
src/app/            נתיבים (App Router), api/ (metadata, check-links, capture, health) ו-auth/callback
src/components/     shell, dashboard, views (מסך לכל נתיב), resource, dialogs ו-ui (רכיבי בסיס)
src/lib/domain/     טיפוסים, zod, נרמול URL, חיפוש, מסווג ו-reducer של שינויים
src/lib/store/      store מקומי-תחילה: עדכון מיידי, תור שמירה וביטול
src/lib/storage/    LocalAdapter (דפדפן) ו-SupabaseAdapter (diff לפי זהות, realtime)
src/lib/server/     safeFetch מוגן SSRF, חילוץ מטא-דאטה, אימות והגבלת קצב
src/lib/ai/         ממשק לעוזר AI עתידי, עם ספק חינמי מבוסס כללים
src/lib/seed/       ספריית הפתיחה המאומתת
supabase/           מיגרציות ובדיקות SQL
tests/              unit, integration ו-e2e
```

מסמכים נוספים: [ARCHITECTURE.md](ARCHITECTURE.md) · [DESIGN.md](DESIGN.md) · [docs/CAPTURE.md](docs/CAPTURE.md) · [docs/ROADMAP.md](docs/ROADMAP.md) · [CLAUDE.md](CLAUDE.md)
