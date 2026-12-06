import Link from "next/link";
import { AppHeader } from "@/components/layout/AppHeader";
import { serviceFaq } from "./service-faq";

export default function FaqPage() {
  return (
    <div>
      <AppHeader />
      <main className="mx-auto max-w-3xl space-y-4 px-5 pb-10 pt-2 sm:pt-4">
        <h1 className="text-center text-3xl font-bold">자주 묻는 질문</h1>
        <ul className="list-disc space-y-1 pl-5">
          {serviceFaq.map(({ id, question }) => (
            <li key={id}>
              <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" href={`/faq/${id}`}>
                {question}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
