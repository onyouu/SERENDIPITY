import type { MetadataRoute } from "next";
import { getAtlas } from "@/lib/atlas";
import { plans } from "@/lib/map";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const atlas = getAtlas();
  const paths = [
    "/",
    "/about",
    ...Object.keys(plans).filter((k) => !atlas.isField(k)).map((k) => `/area/${k}`),
    ...atlas.fieldKeys().map((k) => `/line/${k}`),
    // Stations that join fields; a name in a single field has nothing to add to its line.
    ...Object.values(atlas.data.things).filter((t) => Object.keys(t.in).length > 1).map((t) => `/station/${encodeURIComponent(t.slug)}`),
  ];
  return paths.map((p) => ({ url: siteUrl + p, lastModified: atlas.week, changeFrequency: "weekly" }));
}
