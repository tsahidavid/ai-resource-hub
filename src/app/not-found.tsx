import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-16 flex max-w-md flex-col items-center gap-3 text-center">
      <p className="text-sm font-medium text-accent-text">404</p>
      <h1 className="text-2xl font-semibold">העמוד לא נמצא</h1>
      <p className="text-text-3">ייתכן שהקישור שגוי או שהעמוד הוסר.</p>
      <Link href="/" className="mt-2 text-sm font-medium text-accent-text hover:underline">
        חזרה לסקירה הכללית
      </Link>
    </div>
  );
}
