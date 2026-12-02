/** Read parchment accent colors — aligned with iOS `canon-section-theme` / today plan UI. */
export const READ_NEW_TESTAMENT_ACCENT = "#D97707";
export const READ_OLD_TESTAMENT_ACCENT = "#38486C";
/**
 * 全 App 唯一的绿（2026-09-19 收敛，见 docs/design-color-system.md）。
 * 橄榄绿，和羊皮卷是同一个年代；iOS 系统绿 #34C759 已全部下掉。
 * 「读完 / 已获得 / 还剩多少」这类正向状态一律用它，不要再另取绿色。
 */
export const READ_DONE_ACCENT = "#65775C";
/** 深色模式下的同一支绿：压在 #1a1512 上要提亮才看得清 */
export const READ_DONE_ACCENT_DARK = "#A8BC72";
/**
 * 以下四个只用于组件 inline style，走令牌变量随明暗切换（括号里是令牌缺失时的浅色兜底）。
 * 2026-12-02：原先写死深棕，暗色下读经首页经文轮播、今日计划文字看不清。
 */
export const READ_PARCHMENT_INK = "var(--ab-ink, #1c1410)";
export const READ_PARCHMENT_MUTED = "var(--ab-ink-secondary, #5c4030)";
export const READ_PARCHMENT_FAINT = "var(--ab-ink-tertiary, #6e5240)";
export const READ_PARCHMENT_BORDER = "var(--ab-read-control-border, rgba(120, 53, 15, 0.28))";
