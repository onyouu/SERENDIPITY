import type { MetadataRoute } from "next";
import { getAtlas } from "@/lib/atlas";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const atlas = getAtlas();
  const paths = [
    "/",
    "/lines",
    "/about",
    ...atlas.fieldKeys().map((k) => `/line/${k}`),
    ...Object.values(atlas.data.things).map((t) => `/station/${encodeURIComponent(t.slug)}`),
  ];
  return paths.map((p) => ({ url: siteUrl + p, lastModified: atlas.week, changeFrequency: "weekly" }));
}
