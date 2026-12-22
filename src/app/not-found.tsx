import Link from "next/link";
import { Shell } from "@/components/Shell";

export default function NotFound() {
  return (
    <Shell>
      <h1 className="text-2xl font-bold">이번 주 지도에 없는 곳입니다</h1>
      <p className="mt-3 text-ink-2">지도는 매주 새로 그려서, 지난주에 있던 역이 이번 주에는 없을 수 있습니다.</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 font-bold text-white">
        전체 지도 보기
      </Link>
    </Shell>
  );
}
