import type { HistoricalCreedBodyContent } from "./types";


export function articleBody(
  zhArticles: string[],
  zhTwArticles: string[],
  enArticles: string[],
): HistoricalCreedBodyContent {
  return { bodyZh: zhArticles, bodyZhTw: zhTwArticles, bodyEn: enArticles };
}
