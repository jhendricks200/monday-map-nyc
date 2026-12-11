import { redirect } from "next/navigation";
import { getLatestEdition } from "@/lib/editions";

export default function HomePage() {
  const latest = getLatestEdition();
  if (!latest) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#08101C] text-slate-300">
        No weekly editions published yet.
      </main>
    );
  }
  redirect(`/w/${latest.slug}`);
}
