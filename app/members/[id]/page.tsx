import { MembersView } from "@/components/members-view";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MembersView id={id} />;
}