import { SavedGuideDetail } from "@/components/financial-information/SavedGuides";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SavedGuideDetail id={id} />;
}
