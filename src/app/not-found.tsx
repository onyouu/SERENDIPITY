import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div>
        <p className="serif text-3xl">이 좌표에는 아무것도 없습니다</p>
        <p className="mt-3 text-ink-2">주소가 바뀌었거나 잘못 입력되었습니다.</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-amber px-4 py-2 font-semibold text-space">
          처음 화면으로
        </Link>
      </div>
    </main>
  );
}
