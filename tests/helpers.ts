import { GenRankClient } from "@/lib/genrank/client";
import { createApi } from "@/lib/genrank/api";
import { sampleTransport } from "@/lib/genrank/mock";
import { resetTaxonomyCache } from "@/lib/engine/seed";

export function sampleApi() {
  resetTaxonomyCache();
  return createApi(new GenRankClient({ transport: sampleTransport, mode: "sample" }));
}
