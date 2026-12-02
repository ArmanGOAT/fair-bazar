import { getTimeline } from "@/lib/api";
import { MethodView } from "@/views/MethodView";

export default async function MethodPage() {
  const timeline = await getTimeline("propane");
  return <MethodView timeline={timeline} />;
}
