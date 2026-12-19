/**
 * public/legacy.css: the site's styles rewritten for old browsers (Samsung TVs up to 2022, Chromium 69+).
 * They ignore everything inside `@layer`, i.e. all of Tailwind. Loaded by src/lib/legacy-boot.ts in
 * those browsers only; the others keep the normal stylesheet. Run by `npm run build`.
 */
import { readFile, writeFile } from 'node:fs/promises';
import tailwind from '@tailwindcss/postcss';
import cascadeLayers from '@csstools/postcss-cascade-layers';
import { transform } from 'lightningcss';
import postcss from 'postcss';
import parser from 'postcss-selector-parser';

/** How many `:not(#\\#)` the layers plugin gives to `@layer base`. */
const BASE_LEVEL = 4;
const SRC = 'src/app/globals.css';
const OUT = 'public/legacy.css';
const chrome = (v) => ({ chrome: v << 16 });
/** A TV screen, to work out clamp() / min() / max(). */
const SCREEN = { w: 1920, h: 1080 };

// ───────── Selectors: no :is() / :where() / :has() / :focus-visible before Chromium 83-105 ─────────
const isList = (n) => n.type === 'pseudo' && (n.value === ':is' || n.value === ':where');

function compoundStart(selector, index) {
  let i = index;
  while (i > 0 && selector.at(i - 1).type !== 'combinator') i--;
  return i;
}

const insert = (selector, index, nodes) => {
  nodes.forEach((n) => (n.parent = selector));
  selector.nodes.splice(index, 0, ...nodes);
};

/** One selector → the list of equivalent ones; [] when it can't be written for these browsers. */
function expand(selector) {
  const at = selector.nodes.findIndex(isList);
  if (at < 0) return [selector];
  const pseudo = selector.at(at);
  return pseudo.nodes.flatMap((alt) => {
    const copy = selector.clone();
    const start = compoundStart(copy, at);
    const inner = alt.clone().nodes;
    if (inner[0]) inner[0].spaces.before = '';
    if (inner.length) inner[inner.length - 1].spaces.after = '';
    copy.at(at).remove();
    const last = inner.at(-1);
    const descendant = last?.type === 'universal' && inner.at(-2)?.type === 'combinator';
    if (descendant) {
      // `.x:is(.group:hover *)` → `.group:hover .x`
      insert(copy, start, inner.slice(0, -1));
    } else if (inner[0]?.type === 'tag' || inner.some((n) => n.type === 'combinator')) {
      insert(copy, start, inner);
    } else {
      insert(copy, at, inner);
    }
    return expand(copy);
  });
}

const selectors = parser((root) => {
  root.walkPseudos((p) => {
    if (p.value === ':focus-visible') p.value = ':focus';
    // `:not(a, b)` → `:not(a):not(b)`
    if (p.value === ':not' && p.nodes.length > 1) {
      p.replaceWith(...p.nodes.map((s) => parser.pseudo({ value: ':not', nodes: [s.clone()] })));
    }
  });
  const out = root.nodes.flatMap(expand).filter((s) => {
    const text = String(s);
    return !/:(has|is|where|host|state|popover-open|open)\b/.test(text) && !/:not\([^)]*[\s>+~][^)]*\)/.test(text);
  });
  root.removeAll();
  out.forEach((s) => root.append(s));
});

// ───────── Values ─────────
/** px value of a length expression without % nor var(); null otherwise. */
function px(expression) {
  const vmin = Math.min(SCREEN.w, SCREEN.h);
  const unit = { px: 1, rem: 16, em: 16, vw: SCREEN.w / 100, vh: SCREEN.h / 100, vmin: vmin / 100, vmax: Math.max(SCREEN.w, SCREEN.h) / 100 };
  const js = expression
    .replace(/env\([^()]*\)/g, '0px')
    .replace(/(\d*\.?\d+)(px|rem|em|vw|vh|vmin|vmax)\b/g, (_, n, u) => `(${n * unit[u]})`)
    .replace(/\bcalc\(/g, '(');
  if (!/^[\d\s().+*/-]+$/.test(js)) return null;
  const n = Function(`return (${js})`)();
  return Number.isFinite(n) ? n : null;
}

function splitArgs(text) {
  const out = [''];
  let depth = 0;
  for (const c of text) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && !depth) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((s) => s.trim());
}

function splitSpaces(text) {
  const out = [''];
  let depth = 0;
  for (const c of text.trim()) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ' ' && !depth) out.push('');
    else out[out.length - 1] += c;
  }
  return out.filter(Boolean);
}

/** Replaces each innermost-first call of `names` with `fn(name, args)`. */
function replaceCalls(value, names, fn) {
  const re = new RegExp(`(?<![\\w-])(${names})\\(`, 'g');
  const found = [...value.matchAll(re)].pop();
  if (!found) return value;
  let depth = 1;
  let end = found.index + found[0].length;
  while (end < value.length && depth) {
    if (value[end] === '(') depth++;
    if (value[end] === ')') depth--;
    end++;
  }
  const args = splitArgs(value.slice(found.index + found[0].length, end - 1));
  return replaceCalls(value.slice(0, found.index) + fn(found[1], args) + value.slice(end), names, fn);
}

const math = (value) =>
  replaceCalls(value, 'clamp|min|max', (name, args) => {
    const n = args.map(px);
    if (n.some((x) => x === null)) return name === 'clamp' ? args[1] : `calc(${args[0]})`;
    const r = name === 'clamp' ? Math.max(n[0], Math.min(n[1], n[2])) : Math[name](...n);
    return `${Math.round(r * 100) / 100}px`;
  });

/** Any CSS color → [r, g, b, a]; null when it isn't a plain color. */
function rgba(color) {
  if (color === 'transparent') return [0, 0, 0, 0];
  // Can't be mixed: a mid grey stands for a faded text color, on light and dark.
  if (/^currentcolor$/i.test(color)) return [128, 128, 128, 1];
  try {
    // Lightning CSS converts oklch() and names to hex for old targets.
    const code = transform({ filename: 'c.css', code: Buffer.from(`a{color:${color}}`), targets: chrome(60), minify: true }).code.toString();
    const value = /color:([^;}]+)/.exec(code)?.[1] ?? '';
    const short = /^#([\da-f]{3})$/i.exec(value)?.[1];
    const hex = short ? [...short].map((c) => c + c).join('') : /^#([\da-f]{6})$/i.exec(value)?.[1];
    if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1);
    const f = /^rgba?\(([^)]+)\)$/.exec(value)?.[1].split(/[\s,/]+/).map(Number);
    if (f?.length >= 3 && f.every(Number.isFinite)) return [f[0], f[1], f[2], f[3] ?? 1];
    const named = { red: [255, 0, 0, 1] }[value];
    return named ?? null;
  } catch {
    return null;
  }
}

/** color-mix() of two known colors (mixed in sRGB: close enough here); null when one isn't known. */
function mix(args, vars) {
  const part = (text) => {
    const p = /\s(\d*\.?\d+)%$|^(\d*\.?\d+)%\s/.exec(text);
    const color = text.replace(/\s*\d*\.?\d+%\s*$|^\d*\.?\d+%\s+/, '');
    return { share: p ? Number(p[1] ?? p[2]) / 100 : null, color: rgba(resolveVars(color, vars)) };
  };
  const [a, b] = [part(args[1]), part(args[2])];
  if (!a.color || !b.color) return null;
  const pa = a.share ?? (b.share === null ? 0.5 : 1 - b.share);
  const pb = b.share ?? 1 - pa;
  const alpha = (a.color[3] * pa + b.color[3] * pb) / (pa + pb);
  const c = [0, 1, 2].map((i) => (alpha ? Math.round((a.color[i] * a.color[3] * pa + b.color[i] * b.color[3] * pb) / (pa + pb) / alpha) : 0));
  return `rgba(${c.join(', ')}, ${Math.round(alpha * Math.min(1, pa + pb) * 1000) / 1000})`;
}

function resolveVars(value, vars, depth = 0) {
  if (depth > 8) return value;
  const next = value.replace(/var\((--[\w-]+)\)/g, (all, name) => vars.get(name) ?? all);
  return next === value ? value : resolveVars(next, vars, depth + 1);
}

/** `padding-inline: a b` → `padding-left: a; padding-right: b` (the site is left to right). */
function physical(decl) {
  const [, box, axis, side] = /^(padding|margin|inset|border)-(inline|block)(?:-(start|end))?$/.exec(decl.prop) ?? [];
  if (!box || box === 'border') return;
  const sides = axis === 'inline' ? ['left', 'right'] : ['top', 'bottom'];
  const name = (s) => (box === 'inset' ? s : `${box}-${s}`);
  const values = splitSpaces(decl.value);
  if (side) decl.prop = name(sides[side === 'start' ? 0 : 1]);
  else {
    decl.cloneBefore({ prop: name(sides[0]), value: values[0] });
    decl.replaceWith({ prop: name(sides[1]), value: values[1] ?? values[0] });
  }
}

/** Outlines stay square around rounded buttons before Chromium 94: the focus ring of Mode TV is a shadow. */
function focusRing(rule) {
  if (!rule.selector.includes('html.tv') || !rule.selector.includes(':focus')) return;
  let outline = null;
  let offset = 0;
  let shadow = false;
  rule.each((d) => {
    if (d.prop === 'outline') outline = d;
    if (d.prop === 'outline-offset') offset = parseFloat(d.value);
    if (d.prop === 'box-shadow') shadow = true;
  });
  if (!outline) return;
  const [, width, color] = /^(\d+)px solid (.+)$/.exec(outline.value) ?? [];
  if (width && !shadow) {
    const ring = offset < 0 ? `inset 0 0 0 ${width}px ${color}` : `0 0 0 ${offset}px #000, 0 0 0 ${offset + Number(width)}px ${color}`;
    outline.cloneBefore({ prop: 'box-shadow', value: ring });
    outline.value = 'none';
  } else if (!width && !shadow) outline.cloneBefore({ prop: 'box-shadow', value: 'none' });
}

// ───────── The rewriting ─────────
const TRANSFORM =
  'translate(var(--tw-translate-x, 0), var(--tw-translate-y, 0)) rotate(var(--tw-rotate, 0deg)) scale(var(--tw-scale-x, 1), var(--tw-scale-y, 1))';
const ratio = (v) => v.replace(/calc\((\d*\.?\d+)\s*\*\s*1%\)/g, '$1%').replace(/(\d*\.?\d+)%/g, (_, n) => String(n / 100));

function individualTransforms(decl) {
  const { prop, value } = decl;
  const inKeyframes = decl.parent.parent?.type === 'atrule' && /keyframes$/.test(decl.parent.parent.name);
  if (inKeyframes) {
    const list = splitSpaces(prop === 'scale' ? ratio(value) : value).join(', ');
    decl.replaceWith({ prop: 'transform', value: value === 'none' ? 'none' : `${prop}(${list})` });
    return;
  }
  if (!value.includes('--tw-')) {
    const v = /^(none|initial)$/.test(value) ? (prop === 'scale' ? '1' : '0') : prop === 'scale' ? ratio(value) : value;
    const [x, y] = splitSpaces(v);
    if (prop === 'rotate') decl.cloneBefore({ prop: '--tw-rotate', value: v === '0' ? '0deg' : v });
    else {
      decl.cloneBefore({ prop: `--tw-${prop}-x`, value: x });
      decl.cloneBefore({ prop: `--tw-${prop}-y`, value: y ?? (prop === 'scale' ? x : '0') });
    }
  }
  decl.replaceWith({ prop: 'transform', value: TRANSFORM });
}

function rewrite(root) {
  const vars = new Map();
  root.walkAtRules('property', (r) => void r.remove());
  // Wide-gamut versions of the colors: the hex ones stay.
  root.walkAtRules('supports', (r) => void (/color: ?(lab|color|oklch|lch|oklab)\(/.test(r.params) && r.remove()));
  root.walkRules((r) => {
    const s = r.selector.replace(/:not\(#\\#\)/g, '').replace(/\s/g, '');
    if (['html', ':root', '.dark', ':root,:host'].includes(s)) r.walkDecls(/^--/, (d) => void vars.set(d.prop, d.value));
  });
  root.walkAtRules('supports', (r) => {
    if (r.params.includes('color-mix')) {
      let known = true;
      r.walkDecls((d) => {
        d.value = replaceCalls(d.value, 'color-mix', (_, args) => mix(args, vars) ?? ((known = false), 'unset'));
      });
      // Otherwise the plain color Tailwind writes just before is used.
      if (known) r.replaceWith(r.nodes);
      else r.remove();
    } else if (r.params.includes('-moz-orient')) {
      // Initial values of the --tw-* variables, for browsers without @property.
      r.replaceWith(r.nodes);
    } else r.remove();
  });
  // No blurred glass either: the opaque version of « reduce transparency ».
  root.walkAtRules('media', (r) => {
    if (/^\(prefers-reduced-transparency:\s*reduce\)$/.test(r.params)) r.replaceWith(r.nodes);
  });

  root.walkDecls((d) => {
    d.value = d.value.replace(/(\d)(?:dvh|svh|lvh)\b/g, '$1vh').replace(/(\d)(?:dvw|svw|lvw)\b/g, '$1vw');
    if (/(?<![\w-])(clamp|min|max)\(/.test(d.value)) d.value = math(d.value);
    if (d.value.includes('color-mix(')) {
      d.value = replaceCalls(d.value, 'color-mix', (_, args) => mix(args, vars) ?? args[1].replace(/\s*\d*\.?\d+%$/, ''));
    }
    if (/^--tw-scale-[xyz]$/.test(d.prop)) d.value = ratio(d.value);
    // `linear-gradient(to right in oklab, …)`
    d.value = d.value.replace(/\s+in (oklab|oklch|srgb|hsl)\b/g, '');
    if (d.value === 'clip' && d.prop.startsWith('overflow')) d.value = 'hidden';
    if (d.prop === 'aspect-ratio') {
      const [w, h = '1'] = resolveVars(d.value, vars).split('/').map((s) => s.trim());
      // Read by public/legacy.js, which sets the height.
      if (Number(w) && Number(h)) d.replaceWith({ prop: '--legacy-ratio', value: String(Math.round((w / h) * 10000) / 10000) });
      else if (d.value === 'auto') d.replaceWith({ prop: '--legacy-ratio', value: '0' });
    } else if (['translate', 'scale', 'rotate'].includes(d.prop)) individualTransforms(d);
  });

  root.walkDecls(/^(padding|margin|inset)-(inline|block)/, physical);

  root.walkRules((r) => {
    if (r.parent.type === 'atrule' && /keyframes$/.test(r.parent.name)) return;
    const next = selectors.processSync(r.selector, { lossless: true });
    if (!next.trim()) return void r.remove();
    r.selector = next;
    focusRing(r);
    // The reset must stay weaker than the other stylesheets (fonts, video player).
    if (r.selectors.every((s) => s.split(':not(#\\#)').length - 1 <= BASE_LEVEL)) r.selector = r.selector.split(':not(#\\#)').join('') || '*';
  });
  root.prepend(
    postcss.parse(`*, ::before, ::after { --legacy-ratio: 0 }
      dialog { position: fixed; top: 0; right: 0; bottom: 0; left: 0; width: fit-content; height: fit-content }`),
  );
  // A shadow would be hidden under a picture: see public/legacy.js.
  root.append(postcss.parse('html.tv [data-legacy-outline]:focus { outline: 3px solid var(--tv-ring) !important; outline-offset: -3px !important }'));
}

const source = await postcss([tailwind({ optimize: false })]).process(await readFile(SRC, 'utf8'), { from: SRC });
// Nesting and `width >=` first, so that the rest sees plain rules.
const flat = transform({ filename: 'a.css', code: Buffer.from(source.css), targets: chrome(103) }).code.toString();
const unlayered = await postcss([cascadeLayers({ onRevertLayerKeyword: false, onConditionalRulesChangingLayerOrder: false, onImportLayerRule: false })]).process(flat, { from: undefined });
const root = postcss.parse(unlayered.css);
rewrite(root);
const { code, warnings } = transform({ filename: 'legacy.css', code: Buffer.from(root.toString()), targets: chrome(69), minify: true, errorRecovery: true });
for (const w of warnings) console.warn('legacy.css:', w.message);

// `not (…)` alone came with Chromium 104.
const css = code.toString().replace(/@media not \(/g, '@media not all and (');
const left = /@layer|:is\(|:where\(|:has\(|color-mix\(|oklch\(|[;{][\w-]+:[^;{}]*(\d[dsl]vh|clamp\()|[;{](aspect-ratio|(padding|margin|inset)-(inline|block)[a-z-]*):/.exec(css);
if (left) throw new Error(`legacy.css still contains « ${css.slice(left.index, left.index + 80)} »`);
await writeFile(OUT, css);
console.log(`${OUT}: ${Math.round(css.length / 1024)} KB`);
