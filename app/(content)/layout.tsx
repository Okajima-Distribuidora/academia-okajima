import AuthenticatedLayout from "@/components/auth/authenticated-layout";

export default async function ContentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthenticatedLayout allowGuest>{children}</AuthenticatedLayout>;
}
