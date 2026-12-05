import { GuidanceSession } from "@/components/financial-information/GuidanceSession";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <GuidanceSession key={id} id={id} />;
}
