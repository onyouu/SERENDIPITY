/** Korean particle selection by final consonant (batchim). Latin/digits use common readings. */
function hasBatchim(word: string): boolean | null {
  const w = word.replace(/[\s)\]」』"'.]+$/u, "");
  const last = w.charAt(w.length - 1);
  if (!last) return null;
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
  if (/[0-9]/.test(last)) return "013678".includes(last);
  if (/[a-z]/i.test(last)) return "lmnr".includes(last.toLowerCase());
  return null;
}

/** Pairs are written <with batchim>/<without batchim>. */
type Pair = "을/를" | "이/가" | "은/는" | "과/와" | "으로/로" | "이라는/라는";

/** josa("노션", "을/를") -> "노션을" */
export function josa(word: string, pair: Pair): string {
  const [withB, withoutB] = pair.split("/");
  const b = hasBatchim(word);
  if (b === null) return `${word}${withB}(${withoutB})`;
  if (pair === "으로/로" && b && ((word.charCodeAt(word.length - 1) - 0xac00) % 28 === 8)) return `${word}로`;
  return `${word}${b ? withB : withoutB}`;
}
