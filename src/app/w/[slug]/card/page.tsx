import { notFound } from "next/navigation";
import { getEditionBySlug, listEditionSlugs } from "@/lib/editions";
import { CardCanvas } from "@/components/CardCanvas";

interface CardPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ curator?: string }>;
}

export async function generateStaticParams() {
  return listEditionSlugs().map((slug) => ({ slug }));
}

export default async function EditionCardPage({
  params,
  searchParams,
}: CardPageProps) {
  const { slug } = await params;
  const { curator } = await searchParams;
  const edition = getEditionBySlug(slug);
  if (!edition) notFound();

  const curatorMode = process.env.NODE_ENV === "development" && curator === "1";

  return <CardCanvas edition={edition} curatorMode={curatorMode} />;
}
