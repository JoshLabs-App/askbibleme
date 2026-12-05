import type { YearsDaysEternityDocument } from "./years-days-eternity-types";
import { YEARS_DAYS_ETERNITY_ZH_SECTIONS_A } from "./years-days-eternity-sections-a";
import { YEARS_DAYS_ETERNITY_ZH_SECTIONS_B } from "./years-days-eternity-sections-b";

export const YEARS_DAYS_ETERNITY_ZH: YearsDaysEternityDocument = {
  pageTitle: "人的年日与永恒",
  intro: [
    {
      type: "prose",
      lines: [
        "据 Our World in Data 数据，",
        "2023年全球平均预期寿命约为 73岁。",
        "该数据基于联合国 World Population Prospects。",
      ],
    },
    {
      type: "prose",
      lines: ["圣经《诗篇》90篇说："],
    },
    {
      type: "scripture",
      lines: [
        "“我们一生的年日是七十岁，",
        "若是强壮可到八十岁；",
        "但其中所矜夸的，不过是劳苦愁烦，",
        "转眼成空，我们便如飞而去。”",
      ],
      ref: "诗篇 90:10",
    },
    { type: "divider" },
  ],
  sections: [...YEARS_DAYS_ETERNITY_ZH_SECTIONS_A, ...YEARS_DAYS_ETERNITY_ZH_SECTIONS_B],
  closing: [
    {
      type: "prose",
      lines: [
        "人的年日有限，",
        "气息从神而来，",
        "生命也要归回赐生命的主。",
      ],
    },
    {
      type: "prose",
      lines: ["基督已经为罪人死，", "也从死里复活。"],
    },
    {
      type: "prose",
      lines: [
        "愿我们数算自己的日子，",
        "常在主里面，",
        "持守所信的道，",
        "直到见主的面。",
      ],
    },
  ],
  finale: {
    leadLines: ["在基督里，", "死亡不是终点。"],
    scripture: {
      type: "scripture",
      lines: [
        "“复活在我，生命也在我；",
        "信我的人虽然死了，也必复活。”",
      ],
      ref: "约翰福音 11:25",
    },
  },
  encouragement: {
    type: "scripture",
    lines: [
      "认识你独一的真神，",
      "并且认识你所差来的耶稣基督，",
      "这就是永生。",
    ],
    ref: "约翰福音 17:3",
  },
};
