import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { serviceFaq } from "../service-faq";

export function generateStaticParams() {
  return serviceFaq.map(({ id }) => ({ id }));
}

export default async function FaqDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = serviceFaq.find(entry => entry.id === id);
  if (!item) redirect("/faq");

  return (
    <div>
      <AppHeader />
      <main className="mx-auto max-w-3xl space-y-4 px-5 pb-10 pt-2 sm:pt-4">
        <h1 className="text-center text-2xl font-bold">{item.question}</h1>
        <p className="leading-relaxed">{item.answer}</p>
        <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href="/faq">
          질문 목록으로
        </Link>
      </main>
    </div>
  );
}
