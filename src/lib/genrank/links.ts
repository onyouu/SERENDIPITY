/** Public pages on GenRank.com that show the same figures. */
const SITE = "https://www.genrank.com/ko-kr";

export const fieldUrl = (key: string) => `${SITE}/c/${encodeURIComponent(key)}`;
export const thingUrl = (slug: string) => `${SITE}/e/${encodeURIComponent(slug)}`;
