import { DocsScreen } from "@/components/docs-screen";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DocsScreen id={id} />;
}
