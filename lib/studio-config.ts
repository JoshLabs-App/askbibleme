/**
 * Studio 文档列表：顺序 = 左侧导航顺序。
 * 文件名约定：docs/{id}.md
 */
export const STUDIO_DOC_ENTRIES = [
  {
    id: "01-vision",
    labelEn: "Vision",
    labelZh: "产品愿景",
    remark: "做什么、为何在、不是什么",
  },
  {
    id: "02-user-psychology",
    labelEn: "User Psychology",
    labelZh: "用户心理",
    remark: "难进圣经、手机时代、缺什么",
  },
  {
    id: "03-principles",
    labelEn: "Principles",
    labelZh: "产品原则",
    remark: "不可破坏的原则、核心宪法",
  },
  {
    id: "04-ux-philosophy",
    labelEn: "UX Philosophy",
    labelZh: "体验哲学",
    remark: "打开时的感觉、气质与节奏",
  },
  {
    id: "05-emotional-design",
    labelEn: "Emotional Design",
    labelZh: "情绪设计",
    remark: "安静、陪伴与停留",
  },
  {
    id: "06-journey-system",
    labelEn: "Journey System",
    labelZh: "旅程系统",
    remark: "Journey 机制、为何回来",
  },
  {
    id: "07-content-rules",
    labelEn: "Content Rules",
    labelZh: "内容规范",
    remark: "克制、去 AI/说教/工具感",
  },
  {
    id: "08-mvp-scope",
    labelEn: "MVP Scope",
    labelZh: "最小可行范围",
    remark: "只做、不做",
  },
  {
    id: "09-dangerous-directions",
    labelEn: "Dangerous Directions",
    labelZh: "危险方向",
    remark: "毁掉产品的路、工具化",
  },
  {
    id: "10-parking-lot",
    labelEn: "Parking Lot",
    labelZh: "想法停车场",
    remark: "以后可能做、不进 MVP",
  },
] as const;

/** localStorage key；日后换数据库时可整段替换持久化层 */
export const STUDIO_STORAGE_KEY = "askbible-studio-docs-v1";
