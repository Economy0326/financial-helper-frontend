import { redirect } from "next/navigation";
import LegacyReports from "@/components/financial-information/LegacyReports";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ report?: string; legacy?: string }> }) {
  const params = await searchParams;
  if (params.report || params.legacy === "1") return <LegacyReports />;
  redirect("/guidance/reports");
}
