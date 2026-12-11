#!/usr/bin/env node
// Compile content/ + media/ into site/data/ for the browser.
//
//   node scripts/build.mjs           build
//   node scripts/build.mjs --check   validate only (non-zero exit on errors)
import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';
import { ROOT, TYPES, STATUSES, readEntries, toSeconds, youtubeId } from './lib.mjs';
import { computeLayouts } from './layout.mjs';
import { assignPaths, writePages } from './pages.mjs';
import { assignAdded } from './added.mjs';
import { INVERSE, KNOWN, SAME } from './relations.mjs';

// Markdown in content (bodies, bios) is rendered as-is into the pages and the app, so it may not carry markup or script:
// raw HTML is shown as text (no file uses any), and a link or image whose address is not http(s), mailto, relative or
// an anchor (javascript:, data:…, also when disguised with entities or control characters) points nowhere. The daily
// Latest bot writes news bodies from outside pages: this keeps a hostile page from planting script through one.
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SAFE_URL = /^(https?:|mailto:|\/|#|\.{0,2}\/|[^:]*$)/i;
export const safeUrl = href => SAFE_URL.test(String(href)
  .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&colon;?/gi, ':').replace(/&(tab|newline);?/gi, '').replace(/[\u0000- \u007f]/g, ''));
marked.use({
  renderer: { html({ text }) { return escHtml(text); } },
  walkTokens(t) { if ((t.type === 'link' || t.type === 'image') && !safeUrl(t.href)) t.href = '#'; },
});

export const CREDIBLE = ['congress', 'government', 'intelligence', 'military', 'aviator', 'sensor-operator', 'academia', 'astronaut', 'aerospace', 'law-enforcement'];
const REPORTER = ['journalist', 'policy-expert'];
export const MASS_MIN_WITNESSES = 50;
export const OUTCOMES = ['open', 'disputed', 'explained', 'hoax'];
// news items: short dated updates (a statement, a post, an article) too slight for a full entry
// claims: where a proposition stands, given the record (shown as a badge on the claim page, with a note and its source)
export const CLAIM_STATUSES = ['open', 'disputed', 'supported', 'refuted'];
// an assertion (a fact or moment tagged with a claim): its position and how the speaker knows
export const STANCES = ['supports', 'disputes', 'context'];
export const BASES = ['first-hand', 'relayed', 'documented', 'opinion'];
export const NEWS_KINDS = ['statement', 'post', 'article', 'interview', 'podcast', 'hearing', 'legislation', 'release', 'research', 'incident', 'event'];
// not graph nodes: shown in context (dossiers, index, search, Latest) instead
export const OFF_GRAPH = new Set(['record', 'news', 'claim']);

export async function build({ check = false, quiet = false } = {}) {
  const t0 = Date.now();
  const errors = [];
  const warnings = [];
  const raw = readEntries();
  const dvidsFile = path.join(ROOT, 'content', 'dvids.json');
  const DVIDS = fs.existsSync(dvidsFile) ? JSON.parse(fs.readFileSync(dvidsFile, 'utf8')) : {};
  const byId = new Map();

  for (const r of raw) {
    if (byId.has(r.id)) errors.push(`duplicate id "${r.id}" (${r.file} and ${byId.get(r.id).file})`);
    if (!TYPES.includes(r.type) && r.type !== 'source') warnings.push(`${r.file}: unknown type folder "${r.type}"`);
    byId.set(r.id, r);
  }

  const arr = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const str = v => (v == null ? null : String(v));

  // "entity-id", "entity-id@1:02:03", or a URL
  function parseSource(s, file) {
    if (!s) return null;
    s = String(s);
    if (/^https?:\/\//.test(s)) return { url: s };
    if (s.startsWith('library/')) {
      if (!fs.existsSync(path.join(ROOT, s))) warnings.push(`${file}: source file "${s}" not found`);
      return { file: s };
    }
    const [id, t] = s.split('@');
    if (!byId.has(id)) warnings.push(`${file}: source "${id}" not found`);
    return { id, t: t != null ? toSeconds(t) : null };
  }

  // a fact or moment can bear on claims: `claims: [claim-id]`, with `stance` (supports, disputes, context), `basis`
  // (first-hand, relayed, documented, opinion) and `claim_by` when the position is someone else's than the speaker's
  const claimTags = (o, src, file) => {
    if (!src.claims) return o;
    o.claims = arr(src.claims).map(String);
    o.stance = src.stance ? String(src.stance) : 'supports';
    if (!STANCES.includes(o.stance)) warnings.push(`${file}: stance "${o.stance}" should be one of ${STANCES.join(', ')}`);
    if (src.basis) { o.basis = String(src.basis); if (!BASES.includes(o.basis)) warnings.push(`${file}: basis "${o.basis}" should be one of ${BASES.join(', ')}`); }
    if (src.claim_by) o.claimBy = String(src.claim_by);
    return o;
  };
  const entities = raw.map(r => {
    const d = r.data;
    const e = {
      id: r.id, type: r.type, file: r.file,
      name: str(d.name) || r.id,
      aka: arr(d.aka).map(String),
      date: str(d.date), end: str(d.end),
      place: d.place && d.place.lat != null ? { name: d.place.name || '', lat: +d.place.lat, lng: +d.place.lng } : null,
      tags: arr(d.tags).map(String),
      links: arr(d.links).map(l => (typeof l === 'string' ? { label: l, url: l } : l)),
      files: arr(d.files).map(String),
      facts: arr(d.facts).map(f => {
        const fact = typeof f === 'string' ? { text: f, status: 'unverified' } : { ...f };
        if (!STATUSES.includes(fact.status)) {
          warnings.push(`${r.file}: fact status "${fact.status}" should be one of ${STATUSES.join(', ')}`);
          fact.status = 'unverified';
        }
        if (fact.by && !byId.has(fact.by)) warnings.push(`${r.file}: fact.by "${fact.by}" not found`);
        fact.source = parseSource(fact.source, r.file);
        claimTags(fact, f, r.file);
        if (f.said) fact.said = str(f.said); // when it was said, if not the date of its source
        // the sourcing rule: Wikipedia can point the way, but never backs a documented fact
        if (fact.status === 'documented' && /wikipedia\.org/i.test(fact.source?.url || '')) warnings.push(`${r.file}: documented fact cites Wikipedia; cite the primary record or use claimed/unverified`);
        return fact;
      }),
      rel: arr(d.rel).map(x => {
        const l = Array.isArray(x) ? { label: String(x[0]), id: String(x[1]), note: x[2] } : { label: String(x.label), id: String(x.id), note: x.note };
        if (l.note) l.note = String(l.note); else delete l.note;
        if (!KNOWN.has(l.label)) warnings.push(`${r.file}: link label "${l.label}" is not in scripts/relations.mjs (add it with its reading from the other end)`);
        return l;
      }),
      body: r.body.trim() ? marked.parse(r.body) : '',
    };
    if (d.credentials) e.credentials = arr(d.credentials).map(c => ({ category: String(c.category || 'unknown'), role: c.role || '' }));
    if (d.match) e.match = arr(d.match).map(String);
    if (d.nomatch) e.nomatch = true;
    if (d.unmatch) e.unmatch = arr(d.unmatch).map(String); // phrases starting with a matched alias that are NOT this entity (“tic-tac-shaped”)
    if (d.channels) e.channels = arr(d.channels).map(String);
    if (d.pursue) {
      e.pursue = d.pursue;
      // DVIDS video: its id, poster frame and MP4 (content/dvids.json, filled by scripts/dvids-thumbs.mjs), so pages can play it in place
      const dv = String(d.pursue.dvids || '').match(/\/video\/(\d+)/)?.[1];
      if (dv) e.pursue = { ...d.pursue, dvidsId: dv, ...(DVIDS[dv]?.poster && { poster: DVIDS[dv].poster }), ...(DVIDS[dv]?.mp4 && { mp4: DVIDS[dv].mp4 }) };
    }
    if (d.witnesses != null) e.witnesses = Number(d.witnesses);
    // search results: optional hand-written page title and meta description (otherwise generated in pages.mjs)
    if (d.seo_title) e.seoTitle = String(d.seo_title);
    if (d.seo_description) e.seoDescription = String(d.seo_description);
    // Latest: pinned above the dated list until this date (YYYY-MM-DD), then it drops back into place
    // `latest: false` keeps an entry off Latest, the homepage strip and the RSS feed (e.g. an event not yet confirmed)
    if (d.latest === false) e.noLatest = true;
    if (d.featured) e.featured = d.featured instanceof Date ? d.featured.toISOString().slice(0, 10) : String(d.featured);
    // books & films: shown first, as a large “featured” card, on the Documentaries / Books page
    if (d.shelf_featured) e.shelfFeatured = true;
    // a picture for any file (site/assets/images/…): shown on its Latest card, at the top of its page and as its share image
    if (d.image) { e.image = String(d.image); if (d.image_caption) e.imageCaption = String(d.image_caption); }
    // people: a short bio (2–3 sentences, who they are and the main reason they are on file) shown in the page header,
    // beside the portrait; the body below keeps the details (testimony, evidence, connections)
    if (d.bio) e.bio = marked.parseInline(String(d.bio).trim());
    if (d.portrait) e.portrait = String(d.portrait); // people: a head-and-shoulders crop (about 4:5) shown beside the name; `image` stays the 16:9 share picture
    // documents whose full text is searched on a page of their own, not in the main document search (the bulk MoD UFO files)
    if (d.search === 'optin') e.searchOptin = true;
    if (d.top_pick != null) e.topPick = Number(d.top_pick); // videos: order in “Start here” on the Videos page
    if (d.series) { e.series = String(d.series); if (d.part != null) e.part = Number(d.part); } // a session of a multi-part recording (series = the hearing/event id)
    if (d.parts != null) e.parts = Number(d.parts); // how many sessions the series has in all
    // books & films: free-text credits plus bibliographic / runtime metadata
    for (const k of ['credits', 'publisher', 'isbn', 'pages']) if (d[k] != null) e[k] = String(d[k]);
    if (d.runtime != null) e.runtime = Number(d.runtime);
    // books: short verbatim passages from authorized excerpts (publisher, author or quoted in a review), each with its source
    // questions and answers shown as an FAQ (and FAQPage structured data); answers are inline Markdown, and on the PURSUE
    // file may use {placeholders} filled from the release statistics (pursueStats below), so they stay current
    // the PURSUE file's carousel of picks (resolved in pursueStats): { release, file, top, why }
    if (d.highlights) e.highlightsRaw = arr(d.highlights).filter(h => h && h.file && h.release != null);
    if (d.faq) e.faq = arr(d.faq).filter(f => f && f.q && f.a).map(f => ({ q: String(f.q).trim(), a: String(f.a).trim() }));
    if (d.glimpses) e.glimpses =arr(d.glimpses).filter(g => g && g.text).map(g => ({ text: String(g.text), where: g.where ? String(g.where) : '', via: g.via ? String(g.via) : '', url: g.url ? String(g.url) : '' }));
    // books & films: a cover image saved as site/assets/covers/<id>.jpg is picked up automatically
    if (['book', 'film'].includes(r.type) && fs.existsSync(path.join(ROOT, 'site', 'assets', 'covers', `${r.id}.jpg`))) e.cover = `/assets/covers/${r.id}.jpg`;
    // videos we host ourselves on R2 (only with an explicit decision): stream file and thumbnail, relative to FILES_BASE
    if (d.stream) e.stream = String(d.stream);
    if (d.thumb) e.thumb = String(d.thumb);
    // videos on DVIDS (U.S. government media): played in our own player from DVIDS's MP4, with its poster (content/dvids.json)
    const dvv = r.type === 'video' && String(d.url || '').match(/dvidshub\.net\/video\/(\d+)/)?.[1];
    if (dvv && DVIDS[dvv]?.mp4) e.dvids = { id: dvv, mp4: DVIDS[dvv].mp4, ...(DVIDS[dvv].poster && { poster: DVIDS[dvv].poster }) };
    if (d.coverage) e.coverage = arr(d.coverage).map(c => (typeof c === 'string' ? { outlet: c } : c));
    // incidents: where the case stands — open (default), disputed, explained or hoax — with a short note and its source
    if (r.type === 'incident') {
      e.outcome = d.outcome ? String(d.outcome) : 'open';
      if (!OUTCOMES.includes(e.outcome)) { warnings.push(`${r.file}: outcome "${e.outcome}" should be one of ${OUTCOMES.join(', ')}`); e.outcome = 'open'; }
      if (d.outcome_note) e.outcomeNote = String(d.outcome_note);
      if (d.outcome_source) e.outcomeSource = parseSource(d.outcome_source, r.file);
      if (['explained', 'hoax', 'disputed'].includes(e.outcome) && !d.outcome_source) warnings.push(`${r.file}: outcome "${e.outcome}" needs an outcome_source`);
    }
    if (r.type === 'claim') {
      e.status = d.status ? String(d.status) : 'open';
      if (!CLAIM_STATUSES.includes(e.status)) { warnings.push(`${r.file}: claim status "${e.status}" should be one of ${CLAIM_STATUSES.join(', ')}`); e.status = 'open'; }
      if (d.status_note) e.statusNote = String(d.status_note);
      if (d.status_source) e.statusSource = parseSource(d.status_source, r.file);
      if (e.status !== 'open' && !d.status_source) warnings.push(`${r.file}: claim status "${e.status}" needs a status_source`);
    }
    if (r.type === 'news') {
      e.kind = d.kind ? String(d.kind) : 'article';
      if (!NEWS_KINDS.includes(e.kind)) warnings.push(`${r.file}: news kind "${e.kind}" should be one of ${NEWS_KINDS.join(', ')}`);
      e.url = d.url ? String(d.url) : null;
      if (d.outlet) e.outlet = String(d.outlet);
      if (!e.url) warnings.push(`${r.file}: news item needs a "url" (the original source)`);
      if (!e.date) warnings.push(`${r.file}: news item needs a "date" (when it happened)`);
    }
    if (r.type === 'video') {
      e.youtube = d.youtube ? youtubeId(d.youtube) : null;
      // non-YouTube videos (X, news sites, local files): `media:` names the folder under media/, `url:` the original post
      if (!e.youtube && d.media) { e.media = String(d.media); e.url = d.url ? String(d.url) : null; }
      if (!e.youtube && !e.media) errors.push(`${r.file}: video needs a "youtube" id/URL or a "media" folder`);
      if (d.youtube && !e.youtube) errors.push(`${r.file}: invalid "youtube" value`);
      e.moments = arr(d.moments).map(m => claimTags({
        t: toSeconds(m.t), text: m.text || '', speaker: m.speaker || null, refs: arr(m.refs).map(String),
        ...(m.key ? { key: true } : {}), // chosen by hand for a file's “Key testimony” (keyMoments in app.js)
      }, m, r.file));
      for (const m of e.moments) {
        if (m.t == null) errors.push(`${r.file}: moment has an invalid time`);
        for (const ref of [...m.refs, ...(m.speaker ? [m.speaker] : [])]) if (!byId.has(ref)) warnings.push(`${r.file}: moment ref "${ref}" not found`);
      }
    }
    for (const x of e.rel) if (!byId.has(x.id)) warnings.push(`${r.file}: rel target "${x.id}" not found`);
    for (const f of e.files) if (!fs.existsSync(path.join(ROOT, f))) warnings.push(`${r.file}: file "${f}" not found`);
    if (e.date && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.date)) warnings.push(`${r.file}: date "${e.date}" should be YYYY, YYYY-MM or YYYY-MM-DD`);
    return e;
  });
  const ent = new Map(entities.map(e => [e.id, e]));

  // ── A video citation needs a moment: `source: video@t` with no moment within 45 s is a dead link for the reader ──
  const hms = t => { const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), sec = Math.floor(t % 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };
  for (const e of entities) for (const f of e.facts) {
    const src = f.source; if (!src?.id) continue;
    const v = ent.get(src.id); if (!v || v.type !== 'video') continue;
    if (src.t == null) { warnings.push(`${e.file}: fact cites video "${src.id}" without a timestamp (use ${src.id}@h:mm:ss, or the video's URL for what its page says)`); continue; }
    if (!v.moments.some(m => Math.abs(m.t - src.t) <= 45)) warnings.push(`${e.file}: fact cites ${src.id}@${hms(src.t)} but that video has no moment within 45 s of it (add one)`);
  }

  // ── Video metadata + transcripts from media/<youtubeId>/ ──
  const transcripts = new Map();
  const videoByYt = new Map();
  for (const e of entities.filter(e => e.type === 'video' && (e.youtube || e.media))) {
    const mid = e.youtube || e.media;
    videoByYt.set(mid, e);
    const dir = path.join(ROOT, 'media', mid);
    const metaPath = path.join(dir, 'meta.json');
    if (fs.existsSync(metaPath)) {
      const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (e.name === e.id) e.name = m.title;
      e.date ||= m.date ? String(m.date).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') : m.date; // yt-dlp writes YYYYMMDD
      e.channel = m.channel;
      if (m.date) e.uploaded = String(m.date).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'); // the upload's own day: schema.org uploadDate when `date` is only a month or a year
      if (!e.url && m.url) e.url = m.url;
      e.duration = m.duration;
      e.chapters = m.chapters || [];
      e.description = m.description || '';
    } else warnings.push(`${e.file}: not fetched yet — run: npm run fetch -- ${mid}`);
    const tPath = path.join(dir, 'transcript.json');
    if (fs.existsSync(tPath)) {
      const t = JSON.parse(fs.readFileSync(tPath, 'utf8'));
      transcripts.set(e.id, t);
      e.transcript = { source: t.source, segments: t.segments.length };
    }
    if (fs.existsSync(path.join(dir, 'video.mp4'))) e.local = `media/${mid}/video.mp4`;
  }
  // ── Document full text: the extracted .txt next to each file (pdftotext/OCR), split into pages on form feeds ──
  const doctexts = new Map();
  let docPages = 0, optinDocs = 0, optinPages = 0;
  // a file shared by a document and the PURSUE record it came from is indexed once, under the document
  const indexedFiles = new Set();
  for (const e of [...entities].sort((a, b) => (a.type === 'record') - (b.type === 'record'))) {
    const parts = [];
    for (const f of e.files) {
      if (indexedFiles.has(f)) continue;
      indexedFiles.add(f);
      const txt = path.join(ROOT, f.replace(/\.[^./]+$/, '.txt'));
      if (!fs.existsSync(txt)) continue;
      const pages = fs.readFileSync(txt, 'utf8').split('\f').map(p => p.replace(/(?:\s*[.·…_]){5,}/g, ' … ').replace(/\s+/g, ' ').trim());
      while (pages.length && !pages[pages.length - 1]) pages.pop();
      if (pages.some(Boolean)) parts.push({ file: f, pages });
    }
    if (!parts.length) continue;
    const n = parts.reduce((a, p) => a + p.pages.length, 0);
    // bulk collections are searched on their own page (Pagefind index by scripts/mod-index.mjs), so no doctext file
    if (e.searchOptin) { optinDocs++; optinPages += n; continue; }
    doctexts.set(e.id, parts);
    docPages += n;
    e.doctext = { pages: n };
  }
  if (fs.existsSync(path.join(ROOT, 'media'))) {
    for (const yt of fs.readdirSync(path.join(ROOT, 'media'))) {
      if (fs.existsSync(path.join(ROOT, 'media', yt, 'meta.json')) && !videoByYt.has(yt)) warnings.push(`media/${yt} has no content/video entry`);
    }
  }
  // Link videos to channel sources by channel name
  const sources = entities.filter(e => e.type === 'source');
  for (const v of entities.filter(e => e.type === 'video' && e.channel)) {
    const s = sources.find(s => [s.name, ...(s.channels || [])].some(n => n.toLowerCase() === v.channel.toLowerCase()));
    if (s && !v.rel.some(r => r.id === s.id)) v.rel.push({ label: 'published by', id: s.id });
  }

  // ── Claims: every fact and moment tagged with a claim becomes one of its assertions, dated by when it was said ──
  // a video's moments date from the hearing or event it records (uploads often come days later)
  const recordedOn = v => { const r = v.rel.find(x => x.label === 'recording of' && ['hearing', 'event'].includes(ent.get(x.id)?.type)); return (r && ent.get(r.id).date) || v.date; };
  const dateOf = src => { const s = src?.id && ent.get(src.id); return s ? (s.type === 'video' ? recordedOn(s) : s.date) : null; };
  const assertions = new Map();
  const assert = (claimId, a, file) => {
    if (ent.get(claimId)?.type !== 'claim') { warnings.push(`${file}: claim "${claimId}" not found`); return; }
    (assertions.get(claimId) || assertions.set(claimId, []).get(claimId)).push(a);
  };
  for (const e of entities) {
    e.facts.forEach((f, i) => {
      for (const c of f.claims || []) assert(c, {
        on: e.id, kind: 'fact', i, text: f.text, by: f.claimBy || f.by || (e.type === 'person' ? e.id : null), status: f.status,
        date: f.said === 'unknown' ? null : f.said || dateOf(f.source) || (['document', 'hearing', 'event', 'news', 'book', 'film', 'video'].includes(e.type) ? e.date : null),
        stance: f.stance, basis: f.basis || null, source: f.source || null, via: f.claimBy && f.by && f.by !== f.claimBy ? f.by : null,
      }, e.file);
    });
    for (const m of e.moments || []) for (const c of m.claims || []) assert(c, {
      on: e.id, kind: 'moment', t: m.t, text: m.text, by: m.claimBy || m.speaker, date: recordedOn(e), stance: m.stance, basis: m.basis || null,
      source: { id: e.id, t: m.t }, via: m.claimBy && m.speaker && m.speaker !== m.claimBy ? m.speaker : null,
    }, e.file);
  }
  for (const e of entities.filter(e => e.type === 'claim')) {
    // oldest first, undated last: who said it first is the point of the timeline
    e.assertions = (assertions.get(e.id) || []).sort((a, b) => (a.date ? 0 : 1) - (b.date ? 0 : 1) || String(a.date).localeCompare(String(b.date)));
  }

  // ── Edges ──
  const edges = new Map();
  const linked = new Set(); // "a|b" both directions, for quick "already connected?" checks
  const addEdge = (a, b, label, kind = 'rel', weight = 1, note) => {
    if (!ent.has(a) || !ent.has(b) || a === b) return;
    linked.add(`${a}|${b}`); linked.add(`${b}|${a}`);
    const key = `${a}|${b}|${label}`;
    if (edges.has(key)) { edges.get(key).w += weight; if (note && !edges.get(key).note) edges.get(key).note = note; }
    else edges.set(key, { s: a, t: b, label, kind, w: weight, ...(note ? { note } : {}) });
  };
  for (const e of entities) {
    for (const r of e.rel) addEdge(e.id, r.id, r.label, 'rel', 1, r.note);
    // who asserts or disputes a claim (their dossier lists their positions on claims)
    for (const a of e.assertions || []) if (a.by) addEdge(a.by, e.id, a.stance === 'disputes' ? 'disputes claim' : a.stance === 'context' ? 'comments on claim' : 'asserts', 'claim');
    for (const f of e.facts) if (f.by && f.by !== e.id) addEdge(f.by, e.id, 'statement about', 'fact');
    for (const m of e.moments || []) {
      for (const ref of m.refs) addEdge(e.id, ref, 'discusses', 'moment');
      if (m.speaker) addEdge(m.speaker, e.id, 'speaks in', 'moment');
    }
  }

  // links generated from quotes and video moments ("statement about", "discusses", "speaks in") step aside where
  // the two files already have an explicit link, which says how they are related; drawn on top, they would hide it
  const relPair = new Set([...edges.values()].filter(x => x.kind === 'rel').flatMap(x => [`${x.s}|${x.t}`, `${x.t}|${x.s}`]));
  for (const [k, x] of edges) if ((x.kind === 'fact' || x.kind === 'moment') && relPair.has(`${x.s}|${x.t}`)) edges.delete(k);
  // the same link written in both files is one link: an exact inverse (the book "authored by" Elizondo, Elizondo
  // "authored" the book), or the same link in other words (SAME in relations.mjs: Sign "succeeded by" Grudge, Grudge
  // "preceded by" Sign). Keep one, in the preferred wording, with the longer note of the two
  const sameAs = new Map(); // label → [label the other file may use for the same link, keep this one?]
  for (const [keep, drop] of SAME) { (sameAs.get(keep) || sameAs.set(keep, []).get(keep)).push([drop, true]); (sameAs.get(drop) || sameAs.set(drop, []).get(drop)).push([keep, false]); }
  for (const [k, x] of edges) {
    if (x.kind !== 'rel' || !edges.has(k)) continue;
    const backs = [...(INVERSE[x.label] ? [[INVERSE[x.label], true]] : []), ...(sameAs.get(x.label) || [])];
    for (const [label, keepX] of backs) {
      const back = `${x.t}|${x.s}|${label}`;
      if (back === k || !edges.has(back)) continue;
      const y = edges.get(back), [kept, gone, goneKey] = keepX ? [x, y, back] : [y, x, k];
      if (gone.note && (!kept.note || gone.note.length > kept.note.length)) kept.note = gone.note;
      edges.delete(goneKey);
      break;
    }
  }
  // links each file states to the other in different words, not known to be the same: two relationships (UAPTF
  // "produced" the ODNI assessment, which is "about" UAPTF), or one to tidy (add the pair to SAME, or keep one).
  // Listed by `npm run check -- --dupes`
  if (check && process.argv.includes('--dupes')) {
    const relBy = new Map();
    for (const x of edges.values()) if (x.kind === 'rel') { const p = [x.s, x.t].sort().join('|'); (relBy.get(p) || relBy.set(p, []).get(p)).push(x); }
    for (const xs of relBy.values()) {
      const [a, b] = xs;
      if (xs.length === 2 && a.s !== b.s) warnings.push(`${ent.get(a.s).file}: "${a.label} ${a.t}", and ${ent.get(b.s).file}: "${b.label} ${b.t}": two relationships, or the same link twice?`);
    }
  }

  // ── Credibility (the project's sourcing rule) ──
  for (const e of entities.filter(e => e.type === 'person')) {
    const cats = (e.credentials || []).map(c => c.category);
    e.cred = cats.some(c => CREDIBLE.includes(c)) ? 'credible' : cats.some(c => REPORTER.includes(c)) ? 'reporter' : 'outside';
  }
  const nbr = new Map();
  for (const x of edges.values()) { (nbr.get(x.s) || nbr.set(x.s, []).get(x.s)).push(x.t); (nbr.get(x.t) || nbr.set(x.t, []).get(x.t)).push(x.s); }
  const neighbors = id => nbr.get(id) || [];
  for (const e of entities.filter(e => e.type === 'incident')) {
    const via = neighbors(e.id).filter(n => ent.get(n)?.cred === 'credible');
    const documented = e.facts.some(f => f.status === 'documented');
    // Mass-sighting rule: 50+ independent witnesses AND contemporary press/TV/radio coverage
    const mass = (e.witnesses || 0) >= MASS_MIN_WITNESSES && (e.coverage || []).length > 0;
    e.cred = via.length || documented ? 'credible' : mass ? 'mass' : 'outside';
    e.credVia = [...new Set(via)];
    if (e.coverage?.length && !(e.witnesses >= 1)) warnings.push(`${e.file}: coverage listed but no witnesses count`);
  }

  // ── Transcript mentions: find every name/alias in every transcript ──
  const norm = s => s.replace(/[^\p{L}\p{N}']+/gu, ' ');
  const termMap = new Map(); // normalized term → [entity ids]
  for (const e of entities) {
    if (['video', 'source', 'record', 'news', 'claim'].includes(e.type) || e.nomatch) continue;
    for (const term of new Set([e.name, ...e.aka, ...(e.match || [])])) {
      const n = norm(term).trim();
      if (n.length < 3 || n.length > 60) continue; // long document titles are never spoken verbatim
      const short = n.length <= 4;
      const key = short ? n : n.toLowerCase();
      if (!termMap.has(key)) termMap.set(key, new Set());
      termMap.get(key).add(e.id);
    }
  }
  const unmatch = new Map(); // entity id → normalized phrases to skip
  for (const e of entities) if (e.unmatch?.length) unmatch.set(e.id, e.unmatch.map(u => norm(u).replace(/\s+/g, ' ').trim().toLowerCase()));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  const sortTerms = ts => ts.sort((a, b) => b.length - a.length).map(esc).join('|');
  const longTerms = [...termMap.keys()].filter(k => k.length > 4);
  const shortTerms = [...termMap.keys()].filter(k => k.length <= 4);
  const reLong = new RegExp(`(?<![\\p{L}\\p{N}])(${sortTerms(longTerms)})(?![\\p{L}\\p{N}])`, 'giu');
  const reShort = shortTerms.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${sortTerms(shortTerms)})(?![\\p{L}\\p{N}])`, 'gu') : null;

  const mentions = {};
  const comention = new Map(); // "a|b" → { n, vid, t } — names said within the same minute
  let mentionCount = 0;
  for (const [vid, t] of transcripts) {
    const segs = t.segments;
    const offsets = [];
    let text = '';
    for (const [, s] of segs) { offsets.push(text.length); text += norm(s) + ' '; }
    const segAt = off => { let lo = 0, hi = offsets.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (offsets[mid] <= off) lo = mid; else hi = mid - 1; } return lo; };
    const last = new Map();
    const perEntity = new Map();
    const scan = (re, lower) => {
      if (!re) return;
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        const key = norm(m[1]).replace(/\s+/g, ' ').trim();
        const ids = termMap.get(lower ? key.toLowerCase() : key);
        if (!ids) continue;
        const si = segAt(m.index);
        const time = segs[si][0];
        for (const id of ids) {
          if (id === vid) continue;
          if (unmatch.has(id) && unmatch.get(id).some(u => text.slice(m.index, m.index + 80).replace(/\s+/g, ' ').toLowerCase().startsWith(u))) continue;
          if (last.has(id) && time - last.get(id) < 30) continue;
          last.set(id, time);
          const snippet = [segs[si - 1]?.[1], segs[si][1], segs[si + 1]?.[1]].filter(Boolean).join(' ');
          (mentions[id] ||= []).push([vid, time, snippet.slice(0, 240)]);
          perEntity.set(id, (perEntity.get(id) || 0) + 1);
          mentionCount++;
        }
      }
    };
    scan(reLong, true);
    scan(reShort, false);
    // co-mentions: distinct entities named within 60 s of each other in this video
    const hits = [];
    for (const [id, list] of Object.entries(mentions)) for (const [v, time] of list) if (v === vid) hits.push([time, id]);
    hits.sort((a, b) => a[0] - b[0]);
    const seenPair = new Set();
    for (let i = 0; i < hits.length; i++) {
      for (let j = i + 1; j < hits.length && hits[j][0] - hits[i][0] <= 60; j++) {
        const [a, b] = [hits[i][1], hits[j][1]].sort();
        if (a === b) continue;
        const key = `${a}|${b}`;
        const bucket = `${key}|${Math.floor(hits[i][0] / 60)}`;
        if (seenPair.has(bucket)) continue;
        seenPair.add(bucket);
        const c = comention.get(key) || { n: 0, vids: new Set(), vid, t: hits[i][0] };
        c.n++; c.vids.add(vid);
        comention.set(key, c);
      }
    }
    for (const [id, n] of perEntity) if (n >= 3) addEdge(vid, id, 'mentions', 'mention', n);
  }
  const direct = new Set([...edges.values()].filter(x => x.kind !== 'mention').flatMap(x => [`${x.s}|${x.t}`, `${x.t}|${x.s}`]));
  const together = {};
  for (const [key, c] of comention) {
    if (c.n < 2) continue;
    const [a, b] = key.split('|');
    const row = (o) => [o, c.n, c.vids.size, c.vid, c.t, direct.has(key) ? 1 : 0];
    (together[a] ||= []).push(row(b));
    (together[b] ||= []).push(row(a));
  }
  for (const id in together) together[id] = together[id].sort((x, y) => y[1] - x[1]).slice(0, 15);
  // names found in written descriptions (official record blurbs, document summaries)
  let textLinks = 0;
  for (const e of entities) {
    if (!e.body || ['person', 'video', 'source'].includes(e.type)) continue;
    // skip the importer's attribution line ("Official PURSUE description (Department of War / AARO …)")
    const text = norm(e.body.replace(/<p><strong>Official PURSUE description[\s\S]*?<\/p>/, '').replace(/<[^>]+>/g, ' '));
    const found = new Set();
    for (const [re, lower] of [[reLong, true], [reShort, false]]) {
      if (!re) continue;
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        // "National Archives of Brazil" names a different body than "National Archives": skip "<term> of <Name>"
        if (/^\s+of\s+\p{Lu}/u.test(text.slice(m.index + m[0].length))) continue;
        const key = norm(m[1]).replace(/\s+/g, ' ').trim();
        for (const id of termMap.get(lower ? key.toLowerCase() : key) || []) {
          if (id === e.id) continue;
          if (unmatch.has(id) && unmatch.get(id).some(u => text.slice(m.index, m.index + 80).replace(/\s+/g, ' ').toLowerCase().startsWith(u))) continue;
          found.add(id);
        }
      }
    }
    const implied = e.type === 'record' ? new Set(['aaro', 'pursue', 'department-of-war']) : new Set(); // annotators/publishers of every record
    for (const id of found) {
      if (linked.has(`${e.id}|${id}`) || implied.has(id)) continue;
      addEdge(e.id, id, 'mentions', 'text');
      textLinks++;
    }
  }
  for (const id in mentions) mentions[id].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] < b[0] ? -1 : 1));

  // PURSUE "paired with" links: keep genuine pairs (e.g. a video and its report), drop release-wide cliques
  // (a record "paired with" dozens of others says no more than "released together")
  const pairCount = new Map();
  for (const x of edges.values()) if (x.label === 'paired with') for (const id of [x.s, x.t]) pairCount.set(id, (pairCount.get(id) || 0) + 1);
  for (const [k, x] of edges) if (x.label === 'paired with' && (pairCount.get(x.s) > 8 || pairCount.get(x.t) > 8)) edges.delete(k);

  const stats = {
    generic: entities.flatMap(e => e.rel.filter(r => r.label === 'related to').map(r => `${e.id} → ${r.id}`)), // links still saying "related to"
    entities: entities.length,
    byType: Object.fromEntries([...TYPES, 'source'].map(t => [t, entities.filter(e => e.type === t).length])),
    edges: edges.size, videos: videoByYt.size, transcripts: transcripts.size, mentions: mentionCount, textLinks,
    documents: doctexts.size, documentPages: docPages, optinDocuments: optinDocs, optinPages,
    transcriptHours: Math.round(entities.filter(e => e.transcript).reduce((a, e) => a + (e.duration || 0), 0) / 3600), // whole hours: shown on the homepage and in descriptions
  };

  // Explore's starting map (content/explore.json): key files and starting points, ids checked here
  const exploreFile = path.join(ROOT, 'content', 'explore.json');
  const explore = fs.existsSync(exploreFile) ? JSON.parse(fs.readFileSync(exploreFile, 'utf8')) : { core: [], starts: [] };
  for (const id of [...(explore.core || []), ...(explore.starts || []).map(s => s.id)]) {
    const e = byId.get(id);
    if (!e) errors.push(`content/explore.json: unknown id "${id}"`);
    else if (OFF_GRAPH.has(e.type) || ['video', 'source'].includes(e.type)) errors.push(`content/explore.json: "${id}" is not a graph file`);
  }
  // stories: ordered steps of linked files; every file must exist on the graph, and every step must link to an earlier one
  const linkedPairs = new Set([...edges.values()].filter(x => x.kind !== 'mention').flatMap(x => [`${x.s}|${x.t}`, `${x.t}|${x.s}`]));
  for (const st of explore.stories || []) {
    const before = [];
    (st.steps || []).forEach((step, i) => {
      for (const id of step.ids || []) {
        const e = byId.get(id);
        if (!e) errors.push(`content/explore.json: story "${st.id}" step ${i + 1}: unknown id "${id}"`);
        else if (OFF_GRAPH.has(e.type) || e.type === 'source') errors.push(`content/explore.json: story "${st.id}": "${id}" is not a graph file`);
      }
      const reach = new Set(before), own = step.ids || [];
      for (let grew = true; grew;) { grew = false; for (const id of own) if (!reach.has(id) && [...reach].some(r => linkedPairs.has(`${r}|${id}`))) { reach.add(id); grew = true; } }
      if (i > 0) for (const id of own) if (!reach.has(id)) warnings.push(`content/explore.json: story "${st.id}" step ${i + 1}: "${id}" has no link to the steps before it`);
      before.push(...own);
    });
  }

  if (!quiet || check) {
    for (const w of warnings) console.warn(`  warn  ${w}`);
    for (const er of errors) console.error(`  ERROR ${er}`);
  }
  renderFaq(entities, pursueStats(entities, [...edges.values()], warnings)); // the PURSUE explainer's figures and picks (warns in --check too)
  if (check) return { errors, warnings, stats };

  // ── Write site/data ──
  assignPaths(entities); // real URLs (/person/david-fravor), frozen in content/slugs.json
  assignAdded(entities, raw); // when each entry entered the archive, frozen in content/added.json
  const out = path.join(ROOT, 'site', 'data');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'transcripts'), { recursive: true });
  fs.mkdirSync(path.join(out, 'doctext'), { recursive: true });
  const edgeList = [...edges.values()];
  // graph layout, precomputed (node size = links to other graph nodes, as in the app)
  const isRecord = new Set(entities.filter(e => OFF_GRAPH.has(e.type)).map(e => e.id));
  const degree = new Map();
  for (const x of edgeList) if (x.kind !== 'mention' && !isRecord.has(x.s) && !isRecord.has(x.t)) for (const id of [x.s, x.t]) degree.set(id, (degree.get(id) || 0) + 1);
  const layouts = await computeLayouts(entities, edgeList, id => degree.get(id) || 0);
  layouts.hero = heroLayout(entities, edgeList); // the landing page's drifting network, computed once here, not on every visit
  fs.writeFileSync(path.join(out, 'layout.js'), `window.KB_LAYOUT=${JSON.stringify(layouts)};\n`);
  // PURSUE record summaries load on demand (records.js), keeping the first download small
  const recordBodies = {};
  const kbEntities = entities.map(e => {
    if (e.type !== 'record' || !e.body) return e;
    recordBodies[e.id] = e.body;
    return { ...e, body: '', bodyLazy: true };
  });
  fs.writeFileSync(path.join(out, 'records.js'), `window.KB_RECORD_BODIES=${JSON.stringify(recordBodies)};window.KBR&&KBR();\n`);
  const kb = { built: new Date().toISOString(), filesBase: process.env.FILES_BASE || null, signup: process.env.SIGNUP_SHOWN === 'true' /* the sign-up block and the Account links (docs/accounts.md) */, entities: kbEntities, edges: edgeList, inverse: INVERSE, explore: { core: explore.core || [], starts: explore.starts || [], stories: explore.stories || [] }, stats: { ...stats, generic: undefined } }; // warnings and errors are printed by the build, not shipped (they were indexed as page text)
  fs.writeFileSync(path.join(out, 'kb.js'), `window.KB=${JSON.stringify(kb)};\n`);
  fs.writeFileSync(path.join(out, 'mentions.js'), `window.KB_MENTIONS=${JSON.stringify(mentions)};\nwindow.KB_TOGETHER=${JSON.stringify(together)};\n`);
  for (const [vid, t] of transcripts) {
    fs.writeFileSync(path.join(out, 'transcripts', `${vid}.js`), `window.KBT&&KBT(${JSON.stringify(vid)},${JSON.stringify(t)});\n`);
  }
  for (const [id, parts] of doctexts) {
    fs.writeFileSync(path.join(out, 'doctext', `${id}.js`), `window.KBD&&KBD(${JSON.stringify(id)},${JSON.stringify(parts)});\n`);
  }
  const pageStats = writePages({ entities, edges: edgeList, transcripts, stats, filesBase: process.env.FILES_BASE || null });
  if (!quiet) {
    console.log(`built ${stats.entities} entries, ${stats.edges} links, ${stats.transcripts} transcripts (${stats.transcriptHours} h), ${stats.documents} documents (${stats.documentPages} pages), ${stats.mentions} mentions, ${pageStats.pages} pages (${pageStats.indexed} indexable), ${pageStats.cards} share cards (${pageStats.cardsRendered} rendered) — ${Date.now() - t0} ms`);
  }
  return { errors, warnings, stats };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check');
  const { errors, warnings, stats } = await build({ check });
  if (check) {
    const generic = stats.generic || [];
    if (generic.length) console.log(`  note  ${generic.length} links still say "related to" (give them a specific label from scripts/relations.mjs where the files say how; list them with --related)`);
    if (process.argv.includes('--related')) for (const g of generic) console.log(`        ${g}`);
    console.log(`${stats.entities} entries · ${warnings.length} warnings · ${errors.length} errors`);
  }
  process.exit(errors.length ? 1 : 0);
}

// The landing page's hero picture: a force layout of the archive's network (the app's former buildHeroLayout,
// O(n²) × 260 iterations: seconds of main thread on a phone). Same node choice, seed and steps; positions rounded.
// Shipped in layout.js as { ids, xy }; app.js startHero() draws it.
// The PURSUE explainer (program/pursue): every release with its records counted by format and agency, the gaps between
// releases and the window for the next one, and the files on this archive the records document. Counted from the
// imported records (content/record/, `pursue:`), so a new release updates the page with the next import.
function pursueStats(entities, edgeList, warnings = []) {
  const pu = entities.find(e => e.id === 'pursue');
  if (!pu) return {};
  const recs = entities.filter(e => e.type === 'record' && e.pursue?.release);
  const byId = new Map(entities.map(e => [e.id, e]));
  const FMT = { pdf: 'doc', vid: 'video', aud: 'audio', img: 'image' };
  const tally = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
  const sorted = m => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const rel = new Map(), agencies = new Map(), formats = new Map();
  for (const r of recs) {
    const n = Number(r.pursue.release);
    if (!rel.has(n)) rel.set(n, { n, date: '', records: 0, formats: new Map(), agencies: new Map() });
    const x = rel.get(n), f = FMT[r.pursue.format] || 'doc', ag = String(r.pursue.agency || 'Unknown');
    x.records++; tally(x.formats, f); tally(x.agencies, ag); tally(formats, f); tally(agencies, ag);
    const d = r.pursue.released instanceof Date ? r.pursue.released.toISOString().slice(0, 10) : String(r.pursue.released || '');
    if (d && (!x.date || d < x.date)) x.date = d;
  }
  const events = entities.filter(e => e.type === 'event' && /^ev-pursue-release-\d+$/.test(e.id));
  const releases = [...rel.values()].sort((a, b) => a.n - b.n).map((x, i, a) => ({
    n: x.n, date: x.date, records: x.records, event: events.find(e => +e.id.match(/\d+$/)[0] === x.n)?.id || null,
    video: (x.formats.get('video') || 0) + (x.formats.get('audio') || 0), formats: Object.fromEntries(x.formats), agencies: sorted(x.agencies),
    gap: i ? Math.round((Date.parse(x.date) - Date.parse(a[i - 1].date)) / 864e5) : null,
  }));
  if (!releases.length) return {};
  const gaps = releases.map(r => r.gap).filter(g => g != null).sort((a, b) => a - b);
  const median = gaps.length ? (gaps.length % 2 ? gaps[(gaps.length - 1) / 2] : Math.round((gaps[gaps.length / 2 - 1] + gaps[gaps.length / 2]) / 2)) : null;
  const last = releases.at(-1), plus = d => new Date(Date.parse(last.date) + d * 864e5).toISOString().slice(0, 10);
  // the files on this archive that the records are about (cases, programs, documents, people), by number of records
  const recIds = new Set(recs.map(r => r.id)), about = new Map();
  for (const x of edgeList) {
    if (x.kind !== 'rel') continue;
    for (const [a, b] of [[x.s, x.t], [x.t, x.s]]) {
      const o = byId.get(b);
      if (!recIds.has(a) || !o || ['record', 'organization', 'video', 'news'].includes(o.type) || o.id === 'pursue' || events.some(e => e.id === o.id)) continue;
      (about.get(b) || about.set(b, new Set()).get(b)).add(a);
    }
  }
  // the carousel's picks: each a file here and the records of one release that concern it (footage first), with a
  // picture (the file's own, else a record's DVIDS poster or war.gov thumbnail) and a line (`why`, else the file's lead)
  const plain = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  // whole sentences up to about 260 characters; a full stop after an initial or a title (U.S., J., Lt.) ends none
  const ABBR = /(\b[A-Z]\.|\b(Lt|Col|Gen|Maj|Capt|Cmdr|Cdr|Adm|Sgt|Rep|Sen|Dr|Mr|Mrs|Ms|St|No|Jr|Sr|vs|approx|ca)\.)$/;
  const sentences = t => { const out = []; let from = 0; for (const m of t.matchAll(/[.!?]["”’)]*\s+(?=["“‘(]?[A-Z0-9])/g)) { const end = m.index + m[0].length; if (ABBR.test(t.slice(from, m.index + 1))) continue; out.push(t.slice(from, end)); from = end; } if (from < t.length) out.push(t.slice(from)); return out; };
  const leadOf = e => { let out = ''; for (const x of sentences(plain(e.bio || e.body))) { if (out && (out + x).length > 260) break; out += x; } return out.trim(); };
  const highlights = [];
  for (const h of pu.highlightsRaw || []) {
    const f = byId.get(String(h.file)), n = Number(h.release);
    if (!f) { warnings.push(`program/pursue: highlight ${h.file} is not a file`); continue; }
    const rs = [...(about.get(f.id) || [])].map(id => byId.get(id)).filter(r => Number(r.pursue.release) === n)
      .sort((a, b) => !!b.pursue.dvidsId - !!a.pursue.dvidsId || a.id.localeCompare(b.id));
    if (!rs.length) { warnings.push(`program/pursue: highlight ${f.id} has no records in release ${n}`); continue; }
    const foot = rs.find(r => r.pursue.dvidsId), thumb = rs.find(r => r.pursue.thumbnail)?.pursue.thumbnail;
    highlights.push({ release: n, file: f.id, top: !!h.top, why: h.why ? String(h.why) : leadOf(f), records: rs.map(r => r.id),
      image: f.image || null, foot: !f.image && foot ? foot.id : null, thumb: !f.image && !foot ? thumb || null : null });
  }
  delete pu.highlightsRaw;
  pu.pursueStats = {
    highlights,
    releases, total: recs.length, formats: Object.fromEntries(formats), agencies: sorted(agencies),
    gaps: gaps.length ? { min: gaps[0], max: gaps.at(-1), median } : null,
    next: gaps.length ? { n: last.n + 1, earliest: plus(gaps[0]), likely: plus(median), latest: plus(gaps.at(-1)) } : null,
    about: [...about].map(([id, s]) => [id, s.size]).sort((a, b) => b[1] - a[1] || byId.get(a[0]).name.localeCompare(byId.get(b[0]).name)),
  };
  // the values the FAQ's answers can quote
  const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const list = xs => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs.join('');
  const s = pu.pursueStats, f = s.formats;
  const vars = {
    releases: releases.length, records: s.total, latest: last.n, latestDate: fmt(last.date), latestRecords: last.records,
    firstDate: fmt(releases[0].date), videos: (f.video || 0), audio: f.audio || 0, images: f.image || 0, documents: f.doc || 0,
    agencies: list(s.agencies.map(([a, n]) => `${a === 'Local Law Enforcement' ? 'local law enforcement' : a === 'U.S. Government' ? 'the wider U.S. Government' : a === 'Intelligence Community Agency' ? 'an intelligence community agency' : /^(Department|Executive|Office|Federal|National)/.test(a) ? 'the ' + a : a} (${n})`)),
    next: s.next ? s.next.n : '', nextEarliest: s.next ? fmt(s.next.earliest).replace(s.next.earliest.slice(0, 4) === s.next.latest.slice(0, 4) ? / \d{4}$/ : /$^/, '') : '', nextLikely: s.next ? fmt(s.next.likely) : '', nextLatest: s.next ? fmt(s.next.latest) : '',
    gapMin: s.gaps?.min ?? '', gapMax: s.gaps?.max ?? '', gapMedian: s.gaps?.median ?? '', aboutCount: s.about.length,
  };
  return { pursue: vars };
}
// FAQ answers to HTML; on the PURSUE file the {placeholders} are filled first (an unknown one is left as written)
function renderFaq(entities, vars) {
  for (const e of entities) if (e.faq) e.faq = e.faq.map(q => ({ q: q.q, a: marked.parseInline(vars[e.id] ? q.a.replace(/\{(\w+)\}/g, (m, k) => (k in vars[e.id] ? String(vars[e.id][k]) : m)) : q.a) }));
}

function heroLayout(entities, edgeList) {
  const nodes = entities.filter(e => !['record', 'news', 'video', 'source'].includes(e.type) && !(e.cred === 'outside'));
  const idx = new Map(nodes.map((e, i) => [e.id, i]));
  const links = edgeList.filter(x => x.kind !== 'mention' && idx.has(x.s) && idx.has(x.t)).map(x => [idx.get(x.s), idx.get(x.t)]);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P = nodes.map(() => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, vx: 0, vy: 0 }));
  for (let it = 0; it < 260; it++) {
    const k = 0.0009, cool = 1 - it / 260;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = dx * dx + dy * dy + 0.0004;
      const f = k / d2; P[i].vx += dx * f; P[i].vy += dy * f; P[j].vx -= dx * f; P[j].vy -= dy * f;
    }
    for (const [a, b] of links) {
      const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y; const f = 0.012;
      P[a].vx += dx * f; P[a].vy += dy * f; P[b].vx -= dx * f; P[b].vy -= dy * f;
    }
    for (const p of P) { p.vx -= p.x * 0.004; p.vy -= p.y * 0.004; p.x += Math.max(-.05, Math.min(.05, p.vx)) * cool; p.y += Math.max(-.05, Math.min(.05, p.vy)) * cool; p.vx *= .5; p.vy *= .5; }
  }
  const ext = P.map(p => Math.max(Math.abs(p.x), Math.abs(p.y))).sort((a, b) => a - b)[Math.floor(P.length * .95)] || 1;
  return { ids: nodes.map(e => e.id), xy: P.flatMap(p => [Math.round(p.x / ext * 1e4) / 1e4, Math.round(p.y / ext * 1e4) / 1e4]) };
}
