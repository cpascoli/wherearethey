// The PURSUE release alert (docs/accounts.md, sections 8 and 19): what a draft may hold, and the email made from it.
// Like the digest (api/digest.mjs) the draft is structured text, never HTML: the release's number, an opening, three
// to five linked files with a line each, and the release's own page. The email is written here, with everything
// escaped; links go to our own pages only and carry one utm_source, the same for every reader. `npm run alert`
// (scripts/alert.mjs) writes its email with the same render(), so the two can't drift apart.
import { SITE } from './digest.mjs';
export { SITE };

const LIMITS = { subject: 150, text: 2000, title: 200, line: 600, picks: 5 };
const str = (v, max) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '');
// a page of ours, or null
function link(v) {
  try { const u = new URL(str(v, 400)); return u.origin === SITE && !u.username && !u.password ? u.origin + u.pathname + u.search : null; } catch { return null; }
}
export const broadcastName = n => `pursue-release-${String(n).padStart(2, '0')}`; // one per release, here and in scripts/alert.mjs

// what the admin page sent → { subject, content }, or { error }
export function clean(input) {
  const subject = str(input?.subject, LIMITS.subject).replace(/\n/g, ' '), c = input?.content;
  if (!subject) return { error: 'subject' };
  if (!c || typeof c !== 'object' || Array.isArray(c)) return { error: 'content' };
  const release = Number(c.release);
  if (!Number.isInteger(release) || release < 1 || release > 999) return { error: 'release' };
  const intro = str(c.intro, LIMITS.text);
  if (!intro) return { error: 'content' };
  const page = link(c.page);
  const picks = (Array.isArray(c.picks) ? c.picks : []).slice(0, LIMITS.picks)
    .map(p => ({ title: str(p?.title, LIMITS.title).replace(/\n/g, ' '), url: link(p?.url), line: str(p?.line, LIMITS.line) })).filter(p => p.title);
  if (!page || picks.some(p => !p.url)) return { error: 'link' };
  if (!picks.length) return { error: 'content' };
  return { subject, content: { release, intro, picks, page } };
}

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const tagged = u => `${u}${u.includes('?') ? '&' : '?'}utm_source=alert&utm_medium=email`;
const paras = t => t.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
export const WHY = 'You get this because you asked for an email when a PURSUE release is out, at wherearethey.info.';

// { html, text } for a cleaned draft. {{{RESEND_UNSUBSCRIBE_URL}}} is filled in by Resend for each reader.
// address: a postal address for the footer, if the owner ever has one (docs/accounts.md, section 13)
export function render({ content: c }, { address } = {}) {
  const page = tagged(c.page), sign = `Where Are They · Carlo Pascoli${address ? ` · ${address}` : ''}`;
  const text = [...paras(c.intro).flatMap(p => [p, '']), 'The files that matter:', '', ...c.picks.flatMap(p => [p.title, ...(p.line ? [p.line] : []), tagged(p.url), '']),
    `The whole release: ${page}`, '', '—', WHY, 'Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}', sign].join('\n');
  const html = `<div style="font:16px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#142027;max-width:600px;margin:0 auto;padding:8px 4px">
<p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5b6a73;margin:0 0 6px">Where Are They · PURSUE Release ${c.release}</p>
${paras(c.intro).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('\n')}
<p style="font-weight:600;margin:22px 0 6px">The files that matter</p>
${c.picks.map(p => `<p style="margin:0 0 14px"><a href="${esc(tagged(p.url))}" style="color:#0f766e;font-weight:600">${esc(p.title)}</a>${p.line ? `<br>${esc(p.line).replace(/\n/g, '<br>')}` : ''}</p>`).join('\n')}
<p style="margin:22px 0"><a href="${esc(page)}" style="color:#0f766e">The whole release, record by record →</a></p>
<p style="font-size:13px;color:#5b6a73;border-top:1px solid #dfe4e2;padding-top:12px;margin-top:26px">${esc(WHY)} <a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#5b6a73">Unsubscribe</a> in one click.<br>${esc(sign)}</p>
</div>`;
  return { html, text };
}
