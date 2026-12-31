import { AppHeader } from "@/components/layout/AppHeader";
import { serviceFaq } from "./service-faq";

export default function FaqPage() {
  return <><AppHeader /><main className="list-page">
    <h1 className="text-3xl font-bold">자주 묻는 질문</h1>
    <div className="mt-6 divide-y divide-border border-y border-border">
      {serviceFaq.map(item => <details key={item.id} className="group">
        <summary className="flex cursor-pointer items-center justify-between gap-4 py-3 font-semibold">
          {item.question}<span aria-hidden="true" className="group-open:rotate-180">⌄</span>
        </summary>
        <p className="pb-4 text-base text-foreground-muted">{item.answer}</p>
      </details>)}
    </div>
  </main></>;
}
