import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getEditionBySlug, listEditionSlugs } from "@/lib/editions";
import { SITE_CONFIG } from "@/config/site";
import { EditionView } from "@/components/EditionView";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return listEditionSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const edition = getEditionBySlug(slug);
  if (!edition) return {};
  return {
    title: `${SITE_CONFIG.fullName} · ${edition.dateRangeLabel}`,
    description: `${edition.subtitle} — ${SITE_CONFIG.tagline}`,
    openGraph: {
      title: `${SITE_CONFIG.fullName} · ${edition.dateRangeLabel}`,
      description: SITE_CONFIG.tagline,
      images: [`/cards/${edition.slug}.png`],
    },
  };
}

export default async function EditionPage({ params }: PageProps) {
  const { slug } = await params;
  const edition = getEditionBySlug(slug);
  if (!edition) notFound();

  const isDev = process.env.NODE_ENV === "development";
  return <EditionView edition={edition} isDev={isDev} />;
}
