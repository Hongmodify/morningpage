// 앱 안의 개인정보처리방침(src/legal.ts)으로 공개 웹 페이지(docs/privacy/index.html)를 만든다.
// 처리방침을 고치면 `npm run policy`를 다시 돌리고 함께 커밋한다. main에 들어가면 GitHub Pages에 바로 올라간다.
import fs from 'node:fs';
import ts from 'typescript';

const root = new URL('..', import.meta.url);
const src = fs.readFileSync(new URL('src/legal.ts', root), 'utf8').replace(/^export \{.*\} from .*$/m, '');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { PRIVACY_POLICY, POLICY_EFFECTIVE } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));

const esc = (s) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (m) => `<a href="mailto:${m}">${m}</a>`)
    .replace(/policies\.google\.com\/privacy/g, '<a href="https://policies.google.com/privacy">$&</a>');

const block = (b) => {
  const lines = b.split('\n');
  if (lines.every((l) => l.startsWith('• '))) return `<ul>\n${lines.map((l) => `<li>${esc(l.slice(2))}</li>`).join('\n')}\n</ul>`;
  return `<p>${lines.map(esc).join('<br>\n')}</p>`;
};

const body = PRIVACY_POLICY.map((s) => `<h2>${esc(s.title)}</h2>\n${s.body.split('\n\n').map(block).join('\n')}`).join('\n\n');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>모닝페이지 개인정보처리방침</title>
<style>
:root { color-scheme: light dark; --bg: #edecea; --paper: #fff; --ink: #252420; --sub: #6f6d67; }
@media (prefers-color-scheme: dark) { :root { --bg: #141414; --paper: #1f1f1f; --ink: #eceae6; --sub: #a09d96; } }
body { margin: 0; padding: 32px 12px 64px; background: var(--bg); color: var(--ink); font: 16px/1.7 -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif; word-break: keep-all; overflow-wrap: anywhere; }
main { box-sizing: border-box; max-width: 680px; margin: 0 auto; padding: 32px 24px; background: var(--paper); border-radius: 26px; }
h1 { margin: 0; font-size: 24px; line-height: 1.35; }
h2 { margin: 36px 0 8px; font-size: 18px; }
p, ul { margin: 0 0 12px; }
ul { padding-left: 20px; }
.date { margin-top: 6px; color: var(--sub); font-size: 14px; }
a { color: inherit; }
</style>
</head>
<body>
<main>
<h1>모닝페이지 개인정보처리방침</h1>
<p class="date">시행일: ${POLICY_EFFECTIVE}</p>

${body}
</main>
</body>
</html>
`;
fs.writeFileSync(new URL('docs/privacy/index.html', root), html);
console.log('docs/privacy/index.html');
