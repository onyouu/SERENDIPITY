import Link from "next/link";
import { Shell } from "@/components/Shell";

export default function NotFound() {
  return (
    <Shell>
      <h1 className="text-2xl font-bold">없는 페이지입니다</h1>
      <p className="mt-3 text-ink-2">순위는 매주 새로 매겨져서, 지난주에 있던 이름이 이번 주에는 없을 수 있습니다.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="bg-ink px-5 py-2.5 font-bold text-white">
          처음 화면으로
        </Link>
        <Link href="/lines" className="border-2 border-ink px-5 py-2 font-bold">
          분야 전체 보기
        </Link>
      </div>
    </Shell>
  );
}
