import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { NotesList } from "@/components/NotesList";

export const metadata: Metadata = { title: "별자리 노트" };

export default function NotesPage() {
  return (
    <div className="min-h-dvh px-4 py-6 sm:px-8">
      <header className="mx-auto flex max-w-3xl items-center justify-between">
        <Logo />
      </header>
      <main className="mx-auto mt-10 max-w-3xl">
        <h1 className="serif text-3xl">별자리 노트</h1>
        <p className="mt-2 text-sm text-ink-3">저장한 연결은 이 브라우저에만 보관됩니다. 서버에는 아무것도 저장하지 않습니다.</p>
        <NotesList />
      </main>
    </div>
  );
}
