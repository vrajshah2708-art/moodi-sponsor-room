import { redirect } from "next/navigation";
export default async function Old({ params }: { params: Promise<{ ws: string }> }) { const { ws } = await params; redirect(`/w/${ws}/diagnose`); }
