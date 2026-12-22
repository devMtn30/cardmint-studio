import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const siteUrl = (process.env.VITE_SITE_URL || 'https://devmtn30.github.io/cardmint-studio').replace(
  /\/+$/,
  '',
);

function replaceOrThrow(html, pattern, replacement, label) {
  const matched = typeof pattern === 'string' ? html.includes(pattern) : pattern.test(html);
  if (!matched) {
    throw new Error(`postbuild-pages: failed to match ${label}`);
  }
  return html.replace(pattern, replacement);
}

let baseHtml = fs.readFileSync(indexPath, 'utf8');

// Upgrade OG & Twitter image tags to absolute URLs for social crawlers
baseHtml = replaceOrThrow(
  baseHtml,
  /<meta\s+property="og:image"\s+content="\.\/og-cover\.svg"\s*\/?>/s,
  `<meta property="og:image" content="${siteUrl}/og-cover.svg" />`,
  'og:image',
);
baseHtml = replaceOrThrow(
  baseHtml,
  /<meta\s+name="twitter:image"\s+content="\.\/og-cover\.svg"\s*\/?>/s,
  `<meta name="twitter:image" content="${siteUrl}/og-cover.svg" />`,
  'twitter:image',
);

const rootHtml = replaceOrThrow(
  baseHtml,
  '</head>',
  `  <link rel="canonical" href="${siteUrl}/" />\n  </head>`,
  'root canonical',
);
fs.writeFileSync(indexPath, rootHtml, 'utf8');

// SPA fallback for GitHub Pages (does not force a root canonical onto unknown paths)
fs.writeFileSync(path.join(distDir, '404.html'), baseHtml, 'utf8');

const routes = [
  {
    slug: 'carousel',
    mode: 'carousel',
    title: '무료 카드뉴스 만들기 — 스레드·인스타 10초 제작 | CardMint Studio',
    description:
      '긴 글을 자동으로 스레드·인스타 카드뉴스로 분할하고 고해상도 PNG/ZIP으로 저장하세요. 회원가입 없음, 서버 업로드 0바이트.',
  },
  {
    slug: 'quote',
    mode: 'quote',
    title: 'SNS 인용 카드 제작기 — X·스레드 감성 문구 이미지 | CardMint Studio',
    description:
      '글래스모피즘, 에디토리얼 페이퍼, 네온 보더 스타일의 SNS 인용 카드를 브라우저에서 바로 제작하고 복사하세요.',
  },
  {
    slug: 'mockup',
    mode: 'mockup',
    title: '무료 앱·웹 목업 생성기 — macOS·브라우저·iPhone 프레임 | CardMint Studio',
    description:
      '스크린샷을 드래그해 macOS, 브라우저, 아이폰 목업 이미지로 즉시 변환하세요. 100% 로컬 처리로 보안 걱정 없음.',
  },
  {
    slug: 'thumbnail',
    mode: 'thumbnail',
    title: '유튜브·블로그 썸네일 & OG 이미지 제작기 | CardMint Studio',
    description:
      '클릭률을 높이는 키워드 하이라이트 16:9 유튜브 썸네일과 1200×630 블로그 OG 대표 이미지를 10초 만에 완성하세요.',
  },
];

for (const route of routes) {
  const dir = path.join(distDir, route.slug);
  fs.mkdirSync(dir, { recursive: true });
  let html = baseHtml;
  html = replaceOrThrow(html, /<title>.*?<\/title>/s, `<title>${route.title}</title>`, `${route.slug}:title`);
  html = replaceOrThrow(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/s,
    `<meta name="description" content="${route.description}" />`,
    `${route.slug}:description`,
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/s,
    `<meta property="og:title" content="${route.title}" />`,
    `${route.slug}:og:title`,
  );
  html = replaceOrThrow(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/s,
    `<meta property="og:description" content="${route.description}" />`,
    `${route.slug}:og:description`,
  );
  html = replaceOrThrow(
    html,
    /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="\.\/favicon\.svg"\s*\/?>/s,
    '<link rel="icon" type="image/svg+xml" href="../favicon.svg" />',
    `${route.slug}:favicon`,
  );
  html = replaceOrThrow(
    html,
    '</head>',
    `  <link rel="canonical" href="${siteUrl}/${route.slug}/" />\n  <script>window.__CARDMINT_INITIAL_MODE__='${route.mode}';</script>\n  </head>`,
    `${route.slug}:head-inject`,
  );
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

console.log('Generated dist/index.html (canonical + absolute OG), dist/404.html, and 4 verified SEO route landing pages.');
