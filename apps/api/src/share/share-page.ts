import type { Share } from '../db/schema';
import { escapeXml } from './og-image';

/** Minimal HTML with Open Graph / Twitter meta. Shows only the shared text, never who shared it. */
export function sharePageHtml(share: Pick<Share, 'id' | 'text'>, origin: string): string {
  const e = escapeXml;
  const url = `${origin}/s/${share.id}`;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Twinder</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="Twinder">
<meta property="og:title" content="Twinder">
<meta property="og:description" content="${e(share.text)}">
<meta property="og:url" content="${e(url)}">
<meta property="og:image" content="${e(url)}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Twinder">
<meta name="twitter:description" content="${e(share.text)}">
<meta name="twitter:image" content="${e(url)}/og.png">
<meta http-equiv="refresh" content="0; url=/">
</head>
<body>
<p>${e(share.text)}</p>
<p><a href="/">Entrar a Twinder</a></p>
</body>
</html>`;
}

export const NOT_FOUND_HTML = `<!doctype html><html lang="es"><meta charset="utf-8"><title>Twinder</title><p>Ese link no existe. <a href="/">Entrar a Twinder</a></p></html>`;
