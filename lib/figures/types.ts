export type FigureScriptureRef = {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
};

type FigureScriptureSubGroup = {
  id: string;
  titleZh: string;
  titleEn?: string;
  refs: FigureScriptureRef[];
  defaultExpanded?: boolean;
};

type FigureReadWholeChapter = {
  bookId: string;
  chapter: number;
  labelZh: string;
  labelEn?: string;
};

type FigureScriptureGroup = {
  id: string;
  titleZh: string;
  titleEn?: string;
  explainZh: string;
  explainEn?: string;
  refs: FigureScriptureRef[];
  noteZh?: string;
  noteEn?: string;
  defaultExpanded?: boolean;
  readWholeChapter?: FigureReadWholeChapter;
  subGroups?: FigureScriptureSubGroup[];
};

/** 人物页末尾：贯穿一生的正统神学梳理（无经文块，默认展示） */
type FigureSynthesisSection = {
  titleZh: string;
  titleEn?: string;
  introZh?: string;
  introEn?: string;
  pointsZh: string[];
  pointsEn?: string[];
};



/** 人物在某一人生阶段的视觉设定,供场景配图 prompt 拼装与参考图使用 */
type FigureAppearanceStage = {
  stageId: string;
  ageRangeLabelZh?: string;
  appearanceZh: string;
  /** 这一人物独有的面部骨相,防止同一批次里所有人共用一张脸 */
  facialStructureZh?: string;
  clothingZh: string;
  distinguishingMarksZh?: string;
  /** 该阶段的标准参考图(生成后回填),供后续场景生成时作为参考锁定长相 */
  referenceImageAssetId?: string;
};


type SceneCharacterRef = {
  slug: string;
  stageId: string;
};

