/**
 * 旧系统兜底（U-9 / D-374，照圣经世界 D-373 的同名脚本）：源码里断点写 `@container app (...)`、
 * 视口单位写 cqh / cqw / cqmin / cqmax，让电脑网页的手机框与真机走同一套规则。
 * 不认容器查询的旧 WebView / 旧电视（Chromium < 105、Safari < 16），构建时自动补一份等价旧写法，只在不支持时生效：
 *   1. `@container app (q) {…}` → 追加 `@supports not (container-type: size) { @media (q) {…} }`
 *   2. 含 cq 单位的声明 → 追加 `@supports not (container-type: size) { 选择器 { 属性: vh/vw 版 } }`
 * 源码只维护一份，不要手写这些兜底。挂在 kernel/postcss.config.mjs。
 */
const CQ_UNIT_RE = /(\d*\.?\d+)cq(h|w|min|max)\b/g;
const NOT_SUPPORTED = 'not (container-type: size)';

function toViewportUnits(value) {
  return value.replace(CQ_UNIT_RE, (_, n, axis) => `${n}v${axis}`);
}

const inFallback = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === 'atrule' && p.name === 'supports' && p.params === NOT_SUPPORTED) return true;
  }
  return false;
};
const inContainer = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === 'atrule' && p.name === 'container') return true;
  }
  return false;
};

/** @returns {import('postcss').Plugin} */
export function viewportFallback() {
  return {
    postcssPlugin: 'askbible-viewport-fallback',
    OnceExit(root, { AtRule, Rule }) {
      const containerRules = [];
      root.walkAtRules('container', (at) => {
        if (/^app\s*\(/.test(at.params)) containerRules.push(at);
      });
      for (const at of containerRules) {
        const media = new AtRule({ name: 'media', params: at.params.replace(/^app\s*/, '') });
        at.each((node) => {
          media.append(node.clone());
        });
        const supports = new AtRule({ name: 'supports', params: NOT_SUPPORTED });
        supports.append(media);
        at.after(supports);
      }

      const pending = new Map();
      root.walkDecls((decl) => {
        CQ_UNIT_RE.lastIndex = 0;
        if (!CQ_UNIT_RE.test(decl.value)) return;
        // 第 1 步复制出来的兜底块：直接改成 vh/vw
        if (inFallback(decl)) {
          decl.value = toViewportUnits(decl.value);
          return;
        }
        // 在 @container 里的声明，旧系统整块都不认，已由第 1 步的 @media 副本兜底
        if (inContainer(decl)) return;
        const rule = decl.parent;
        if (!rule || rule.type !== 'rule') return;
        if (!pending.has(rule)) pending.set(rule, []);
        pending.get(rule).push(decl);
      });
      for (const [rule, decls] of pending) {
        // @keyframes 里的帧（from / 50%）不能单独拿出来复制，整段关键帧复制一份 vh 版
        if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) {
          const kf = rule.parent;
          if (kf.__vfDone) continue;
          kf.__vfDone = true;
          const copy = kf.clone();
          copy.walkDecls((d) => { d.value = toViewportUnits(d.value); });
          const supports = new AtRule({ name: 'supports', params: NOT_SUPPORTED });
          supports.append(copy);
          kf.after(supports);
          continue;
        }
        const copy = new Rule({ selector: rule.selector });
        for (const d of decls) copy.append(d.clone({ value: toViewportUnits(d.value) }));
        const supports = new AtRule({ name: 'supports', params: NOT_SUPPORTED });
        supports.append(copy);
        rule.after(supports);
      }
    },
  };
}
viewportFallback.postcss = true;
