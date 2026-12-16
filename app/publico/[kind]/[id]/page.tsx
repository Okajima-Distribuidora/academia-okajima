import { notFound, redirect } from "next/navigation";
import { publicContentId } from "@/lib/public-content/contracts";
import { contentHref, getPublicContent } from "@/lib/public-content/server";

export const dynamic = "force-dynamic";

// Preserve previously shared links while using the regular content URL everywhere.
export default async function LegacyPublicContentPage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const route = await params;
  const id = publicContentId(route.id);
  if (!id || (route.kind !== "video" && route.kind !== "arquivo")) notFound();
  if (!(await getPublicContent(route.kind, id))) notFound();
  const href = await contentHref(route.kind, id);
  if (!href) notFound();
  redirect(href);
}
