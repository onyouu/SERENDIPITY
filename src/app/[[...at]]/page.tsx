import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Explorer } from "@/components/Explorer";
import { getAtlas } from "@/lib/atlas";
import { getView, plans } from "@/lib/map";

type P = { params: Promise<{ at?: string[] }> };

// The discovery of the day changes at midnight in Korea.
export const revalidate = 1800;

// The first two levels and every line that was read ahead are built now; the rest on their first visit.
export const generateStaticParams = () => [
  { at: [] },
  ...Object.keys(plans).filter((k) => !getAtlas().isField(k)).map((k) => ({ at: ["area", k] })),
  ...getAtlas().fieldKeys().map((k) => ({ at: ["line", k] })),
];

const view = async (params: P["params"]) => getView(`/${((await params).at ?? []).join("/")}`);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const v = await view(params);
  if (!v || v.kind === "world") return { alternates: { canonical: "/" } };
  const title = { area: `${v.title} 노선도`, line: `${v.title} 노선`, station: v.title, path: `${v.title} 사이의 길` }[v.kind];
  const image = `/og?at=${encodeURIComponent(v.at)}`;
  return {
    title,
    description: v.panel.lead,
    alternates: { canonical: v.at },
    openGraph: { title, description: v.panel.lead, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}

export default async function MapPage({ params }: P) {
  const v = await view(params);
  if (!v) notFound();
  return <Explorer first={v} week={getAtlas().week} />;
}
