
export function canonicalLabel(text: string): string {
  const value = String(text ?? "").trim();
  const map = new Map<string, string>([
    ["开心点", "放松"],
    ["部委", "事工"],
    ["邀请函", "邀请"],
    ["守夜", "夜守"],
    ["祈祷-2", "祷告"],
    ["要祷告", "祷告"],
    ["气息", "生命气息"],
    ["水果", "结果子"],
    ["照顾身体如寺庙", "照顾身体如圣殿"],
  ]);
  return map.get(value) || value;
}

export function classifyReaderThemeBucket(row: { name: string; categoryName: string; displayName: string }): string {
  const name = canonicalLabel(row.displayName || row.name);
  const category = canonicalLabel(row.categoryName);
  const text = `${name} ${category}`.toLowerCase();

  const worshipTerms = ["敬拜", "赞美", "感恩", "称颂", "颂扬", "歌颂", "敬拜上帝"];
  const godTerms = ["上帝", "耶稣", "圣灵", "救恩", "恩典", "永生", "公义", "同在", "圣洁", "三位一体"];
  const responseTerms = ["悔改", "回转", "信心", "顺服", "盼望", "相信", "回应", "归回"];
  const restTerms = ["放松", "平静", "安静", "休息", "睡眠", "睡", "安息", "静默", "宁静"];
  const healingTerms = ["疾病", "医治", "恢复", "力量", "平安", "治愈", "痊愈"];
  const relationTerms = [
    "自己",
    "家人",
    "孩子",
    "朋友",
    "婚姻",
    "父母",
    "丈夫",
    "妻子",
    "兄弟",
    "姊妹",
    "新人",
    "病人",
    "学生",
  ];
  const workStudyTerms = ["工作", "职场", "学业", "学习", "成长", "责任", "考试", "决定"];
  const missionTerms = ["传福音", "服事", "引导", "方向", "呼召", "牧养", "门徒", "教会", "领袖"];
  const situationTerms = [
    "旷野",
    "沙漠",
    "荒地",
    "压力",
    "失去",
    "冲突",
    "选择",
    "金钱",
    "生活",
    "怀孕",
    "育儿",
    "失业",
    "痛苦",
    "忧伤",
    "困难",
    "灾害",
    "迫害",
    "风暴",
    "危机",
    "苦难",
    "焦虑",
    "绝望",
    "孤独",
  ];
  const compositeTerms = [
    "需要的时候",
    "生命",
    "神的保护",
    "神是我们的磐石",
    "安全与信任",
    "正义",
    "友谊",
    "爱情",
    "生日",
    "学会",
    "品格",
    "家庭祝福",
    "婚姻和睦",
    "果子",
    "光",
    "树",
    "路",
    "羊",
    "火",
    "气息",
  ];

  const includesAny = (terms: string[]) => terms.some((term) => text.includes(term));

  if (includesAny(worshipTerms)) return "敬拜与赞美";
  if (includesAny(godTerms)) return "神是谁";
  if (includesAny(responseTerms)) return "人的回应";
  if (includesAny(restTerms)) return "安静与睡眠";
  if (includesAny(healingTerms)) return "生命与医治";
  if (includesAny(relationTerms)) return "关系与家庭";
  if (includesAny(workStudyTerms)) return "工作与学习";
  if (includesAny(missionTerms)) return "使命与引导";
  if (includesAny(situationTerms)) return "人生处境";
  if (includesAny(compositeTerms)) return "复合标签";
  return "复合标签";
}

