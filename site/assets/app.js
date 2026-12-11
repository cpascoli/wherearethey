/* Where Are They — knowledge map UI. Data comes from data/kb.js (built by scripts/build.mjs). */
(() => {
  'use strict';
  const KB = window.KB;
  const MENTIONS = window.KB_MENTIONS || {};
  const TOGETHER = window.KB_TOGETHER || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // a web source also gets its archived copy on the Wayback Machine (the latest snapshot), for pages that move, vanish or go behind a paywall
  const archived = u => /^https?:\/\//i.test(u || '') && !/(^|\.)archive\.org\//i.test(u.replace(/^https?:\/\//i, '')) ? ` <a class="arch" href="https://web.archive.org/web/${esc(u)}" target="_blank" rel="noopener" title="Archived copy (Internet Archive Wayback Machine)">archived</a>` : '';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('wat:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('wat:' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  // filters (types, themes, years) last for the visit only: a type isolated last week must not empty the Timeline
  // today. Settings (official sources only, hide explained, theme) stay in `store`.
  const visit = {
    get(k, d) { try { const v = sessionStorage.getItem('wat:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { sessionStorage.setItem('wat:' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  try { for (const k of ['types', 'typesSeen', 'tags', 'yr']) localStorage.removeItem('wat:' + k); } catch { /* filters saved by earlier versions */ }

  // ───────────── vocabulary ─────────────
  const TYPES = {
    person: { label: 'Person', plural: 'People', color: '#E0A458', shape: 'ellipse' },
    incident: { label: 'Incident', plural: 'Incidents', color: '#4FB286', shape: 'star' },
    hearing: { label: 'Hearing', plural: 'Hearings & briefings', color: '#E5636B', shape: 'diamond' },
    program: { label: 'Program', plural: 'Programs', color: '#4EA8DE', shape: 'hexagon' },
    organization: { label: 'Organization', plural: 'Organizations', color: '#8E7DDB', shape: 'round-rectangle' },
    document: { label: 'Document', plural: 'Documents', color: '#B49A78', shape: 'rectangle' },
    film: { label: 'Documentary', plural: 'Documentaries', color: '#E07B53', shape: 'barrel' },
    book: { label: 'Book', plural: 'Books', color: '#9CB86B', shape: 'tag' },
    record: { label: 'Official record', plural: 'Official records (PURSUE)', color: '#8FB3C9', shape: 'rectangle' },
    video: { label: 'Video', plural: 'Videos', color: '#D978B0', shape: 'round-tag' },
    event: { label: 'Event', plural: 'Events', color: '#38B2AC', shape: 'round-diamond' },
    concept: { label: 'Concept', plural: 'Concepts', color: '#BDB55C', shape: 'octagon' },
    place: { label: 'Place', plural: 'Places', color: '#A98467', shape: 'pentagon' },
    source: { label: 'Source', plural: 'Channels & sources', color: '#8C9AAB', shape: 'vee' },
    news: { label: 'News', plural: 'News', color: '#F2C14E', shape: 'rectangle' },
    claim: { label: 'Claim', plural: 'Claims', color: '#F07167', shape: 'rectangle' },
  };
  const STATUS = {
    documented: { label: 'Documented', hint: 'Backed by an official record or primary document' },
    claimed: { label: 'On record', hint: 'Stated publicly by a named person' },
    unverified: { label: 'Unverified', hint: 'Not yet tied to a source — needs one' },
  };
  // where an incident stands; explained and hoax cases are hidden while "Hide explained cases" is on
  const OUTCOME = {
    open: { label: 'Open', hint: 'No credible conventional explanation has been established' },
    disputed: { label: 'Partly explained', hint: 'A credible explanation covers part of the case, or is offered but contested' },
    explained: { label: 'Explained', hint: 'A credible conventional explanation has been established' },
    hoax: { label: 'Hoax', hint: 'Shown to be fabricated' },
  };
  const resolved = e => e.outcome === 'explained' || e.outcome === 'hoax';
  // claims: where a proposition stands (keep in sync with CLAIM_STATUSES in build.mjs), and each assertion's position
  const CLAIM_STATUS = {
    open: { label: 'Open', hint: 'Neither established nor ruled out by the record' },
    disputed: { label: 'Disputed', hint: 'Official records or findings contradict it; its proponents contest them' },
    supported: { label: 'Supported by records', hint: 'Official or primary records back it' },
    refuted: { label: 'Refuted', hint: 'Shown to be false by the record' },
  };
  const STANCE = { supports: 'says so', disputes: 'disputes it', context: 'context' };
  const BASIS = { 'first-hand': { label: 'first-hand', hint: 'Says they saw or did it themselves' }, relayed: { label: 'relayed', hint: 'Says they were told by others' }, documented: { label: 'record', hint: 'An official or primary record' }, opinion: { label: 'opinion', hint: 'A judgement, not a report of what they saw or were told' } };
  // news item kinds (keep in sync with NEWS_KINDS in build.mjs)
  const NEWS_KIND = {
    statement: { label: 'Statement' }, post: { label: 'Post' }, article: { label: 'Article' }, interview: { label: 'Interview' }, podcast: { label: 'Podcast' },
    hearing: { label: 'Hearing' }, legislation: { label: 'Legislation' }, release: { label: 'Official release' }, research: { label: 'Research' }, incident: { label: 'Incident' }, event: { label: 'Event' },
  };
  const CRED = {
    credible: { label: 'Official source', hint: 'Meets the project rule: an official role in government, Congress, the military (incl. pilots and sensor operators), intelligence or academia' },
    mass: { label: 'Mass sighting', hint: 'Included by the mass-sighting rule: 50+ independent witnesses with contemporary press, TV or radio coverage' },
    reporter: { label: 'Reporter / expert', hint: 'Journalist or policy expert: relays or analyses testimony, not a primary witness' },
    outside: { label: 'Outside criteria', hint: 'Civilian, disputed or unknown credentials — hidden when “Official sources only” is on' },
  };
  const CRED_CAT = {
    congress: 'Congress', government: 'Government', intelligence: 'Intelligence', military: 'Military', aviator: 'Aviator',
    'sensor-operator': 'Radar / sensor', academia: 'Academia', astronaut: 'Astronaut', aerospace: 'Aerospace', 'law-enforcement': 'Law enforcement',
    journalist: 'Journalist', 'policy-expert': 'Policy expert', civilian: 'Civilian', disputed: 'Disputed', unknown: 'Unknown',
  };
  // a link's reading from the other end ("based at" → "home of"); the vocabulary lives in scripts/relations.mjs
  const INVERSE = KB.inverse || {};
  const WEAK_LINKS = new Set(['statement about', 'statements by', 'related to', 'discusses', 'discussed in', 'speaks in', 'speakers', 'mentions', 'mentioned in']);

  // ───────────── index ─────────────
  const ents = KB.entities;
  const byId = new Map(ents.map(e => [e.id, e]));
  const adj = new Map(ents.map(e => [e.id, []]));
  for (const x of KB.edges) {
    adj.get(x.s)?.push({ ...x, other: x.t, dir: 'out' });
    adj.get(x.t)?.push({ ...x, other: x.s, dir: 'in' });
  }
  // every link between two files, whichever file states it: the graph draws one edge per pair, and its tooltip and
  // the connection panel list them all. The strongest link names the edge: an explicit link first, a generic
  // "related to" after it, then links made from claims, quotes and video moments, transcript mentions last.
  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const linkRank = x => (x.kind === 'rel' ? (x.label === 'related to' ? 1 : 0) : { claim: 2, fact: 3, moment: 4, text: 5 }[x.kind] ?? 6);
  const pairLinks = new Map();
  for (const x of KB.edges) { const k = pairKey(x.s, x.t); (pairLinks.get(k) || pairLinks.set(k, []).get(k)).push(x); }
  for (const xs of pairLinks.values()) xs.sort((a, b) => linkRank(a) - linkRank(b));
  const readFrom = (x, a) => (x.s === a ? x.label : (INVERSE[x.label] || x.label)); // a link's label read from file a
  const yearOf = d => (d ? parseInt(String(d).slice(0, 4), 10) : null);
  for (const e of ents) { e.y0 = yearOf(e.date); e.y1 = yearOf(e.end) ?? e.y0; }
  const NOW_Y = new Date().getFullYear();
  // the year filter is about events: people's birth dates and videos' upload dates don't set its range or filter them
  const undatedForYears = e => e.type === 'video' || e.type === 'person';
  const dated = ents.filter(e => e.y0 && !undatedForYears(e));
  const MIN_Y = Math.min(1940, ...dated.map(e => e.y0));
  const MAX_Y = Math.max(NOW_Y, ...dated.map(e => e.y1));
  const videos = ents.filter(e => e.type === 'video');
  const videoMentions = new Map(); // videoId → Map(entityId → [t…])
  for (const [id, list] of Object.entries(MENTIONS)) {
    for (const [vid, t] of list) {
      if (!videoMentions.has(vid)) videoMentions.set(vid, new Map());
      const m = videoMentions.get(vid);
      if (!m.has(id)) m.set(id, []);
      m.get(id).push(t);
    }
  }
  const momentsFor = new Map();
  for (const v of videos) {
    // a hearing, event or news item shows every moment of its recordings, not only the ones that name it
    const of = adj.get(v.id).filter(x => x.dir === 'out' && x.label === 'recording of' && ['hearing', 'event', 'news'].includes(byId.get(x.other)?.type)).map(x => x.other);
    for (const m of v.moments || []) {
      for (const id of new Set([...m.refs, m.speaker, ...of].filter(Boolean))) {
        if (!momentsFor.has(id)) momentsFor.set(id, []);
        // a moment of the recording that names the hearing or event itself is one of its highlights, shown first
        momentsFor.get(id).push({ video: v.id, ...m, hi: of.includes(id) && m.refs.includes(id) });
      }
    }
  }
  // Hearing documents come alive with the recording: a transcript shows every moment of the hearing's videos (or of
  // the video it transcribes), and a written statement the moments in which its author speaks at that hearing.
  const recordingsOf = id => byId.get(id)?.type === 'video' ? [byId.get(id)]
    : adj.get(id).filter(x => x.dir === 'in' && x.label === 'recording of').map(x => byId.get(x.other)).filter(v => v?.type === 'video');
  for (const d of ents.filter(e => e.type === 'document')) {
    const out = adj.get(d.id).filter(x => x.dir === 'out'), have = new Set((momentsFor.get(d.id) || []).map(m => `${m.video}@${m.t}`));
    const add = (v, m) => { const k = `${v.id}@${m.t}`; if (have.has(k)) return; have.add(k); if (!momentsFor.has(d.id)) momentsFor.set(d.id, []); momentsFor.get(d.id).push({ video: v.id, ...m }); };
    for (const x of out.filter(x => x.label === 'transcript of')) for (const v of recordingsOf(x.other)) for (const m of v.moments || []) add(v, m);
    const authors = new Set(out.filter(x => x.label === 'authored by').map(x => x.other));
    if (authors.size) for (const x of out.filter(x => x.label === 'submitted to')) for (const v of recordingsOf(x.other)) for (const m of v.moments || []) if (authors.has(m.speaker)) add(v, m);
  }

  const PREFIX = { record: 'R', person: 'P', incident: 'I', hearing: 'H', program: 'PG', organization: 'O', document: 'D', film: 'F', book: 'B', video: 'V', event: 'E', concept: 'C', place: 'L', source: 'S' };
  const fileNo = e => { let h = 2166136261; for (const c of e.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return `${PREFIX[e.type] || 'X'}-${(h >>> 0).toString(16).toUpperCase().slice(-4).padStart(4, '0')}`; };
  // Library files: served locally by the dev server, or from Cloudflare R2 on the hosted site (FILES_BASE at build time)
  const hrefOf = id => byId.get(id)?.path || '/'; // the file's own page (/person/david-fravor)
  // a file of ours (on R2 via filesBase, or the dev server); absolute URLs (e.g. a video streamed from archive.org) pass through
  const fileUrl = f => (/^https?:\/\//.test(f) ? f : KB.filesBase ? `${KB.filesBase.replace(/\/$/, '')}/${f}` : `/${f}`);
  const fmtT = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtD = d => { if (!d) return ''; const [y, m, day] = String(d).split('-'); return [day && +day, m && MONTHS[+m - 1], y].filter(Boolean).join(' '); };
  const fmtRange = e => (e.end && e.end !== e.date ? `${fmtD(e.date)} – ${fmtD(e.end)}` : fmtD(e.date));
  const fmtDur = s => { if (!s) return ''; const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const thumb = yt => `https://i.ytimg.com/vi/${yt}/mqdefault.jpg`;
  // thumbnail for any video entry (non-YouTube videos get a neutral placeholder)
  const VIDEO_PLACEHOLDER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#131a1f"/><circle cx="160" cy="90" r="26" fill="none" stroke="#6fcfbf" stroke-width="3"/><path d="M152 76 L174 90 L152 104 Z" fill="#6fcfbf"/></svg>')}`;
  const vthumb = v => (v.youtube ? thumb(v.youtube) : v.thumb ? fileUrl(v.thumb) : v.dvids?.poster || VIDEO_PLACEHOLDER);
  // the video entry (with moments) that records an official record, if any
  const recVideo = id => adj.get(id)?.map(x => byId.get(x.other)).find(v => v?.type === 'video' && v.rel?.some(l => l.label === 'recording of' && l.id === id)) || null;
  const momentsBtn = v => (v?.moments?.length ? `<button class="ts" data-play="${v.id}@0" title="Open in the player with its moments">▶ ${v.moments.length} moment${v.moments.length > 1 ? 's' : ''}</button>` : '');
  // a PURSUE video on DVIDS, played in place: the poster frame, replaced on click by a player for DVIDS's MP4 (DVIDS's own player without one)
  const dvidsPlayer = (pu, title) => `<div class="dv-frame" data-dvids="${esc(pu.dvidsId)}"${pu.mp4 ? ` data-mp4="${esc(pu.mp4)}"` : ''} role="button" tabindex="0" title="Play the official video (DVIDS)" aria-label="Play: ${esc(title)}">${pu.poster ? `<img src="${esc(pu.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<span class="wplay">▶</span></div>`;
  const vsource = v => (v.youtube ? { url: `https://www.youtube.com/watch?v=${v.youtube}`, label: 'YouTube' } : { url: v.url, label: v.url && /x\.com|twitter\.com/.test(v.url) ? 'X' : v.dvids ? 'DVIDS' : 'Source' });
  const subtitle = e => {
    if (e.credentials?.length) return e.credentials[0].role;
    if (e.type === 'video') return [e.channel, fmtD(e.date), fmtDur(e.duration)].filter(Boolean).join(' · ');
    const f = e.facts?.[0]?.text;
    return [fmtRange(e), e.place?.name, !e.date && !e.place ? f : ''].filter(Boolean).join(' · ') || f || '';
  };
  // search-dropdown rows carry their type's colour (left bar, tinted badge and highlight)
  const ddTyped = e => `class="dd-item typed" style="--c:${TYPES[e.type]?.color || '#999'}"`;
  const ddType = e => `<span class="dd-type">${TYPES[e.type].label}</span>`;
  const dot = id => { const e = byId.get(id); return `<i class="dot" style="background:${TYPES[e?.type]?.color || '#999'}"></i>`; };
  const chip = (id, extra = '') => {
    const e = byId.get(id);
    if (!e) return `<span class="chip dim">${esc(id)}?</span>`;
    return `<a class="chip ${e.cred === 'outside' ? 'dim' : ''}" data-goto="${esc(id)}" href="${hrefOf(id)}">${dot(id)}${esc(e.name)}${extra}</a>`;
  };

  // ───────────── state ─────────────
  const allTypes = Object.keys(TYPES);
  // PURSUE records and news items stay out of the graph and the type filter; they appear in context (dossiers, index, search, Latest)
  const offGraph = t => t === 'record' || t === 'news' || t === 'claim';
  // a file off the graph (record, news, claim) is shown on Explore through the graph file it belongs to: the most
  // specific one it is linked to (the incident it documents, the video that records it…), the release event last
  const ANCHOR_RANK = ['incident', 'person', 'program', 'hearing', 'document', 'video', 'place', 'concept', 'film', 'book', 'organization', 'source', 'event'];
  const graphAnchor = id => {
    const c = (adj.get(id) || []).filter(x => x.kind !== 'mention').map(x => byId.get(x.other)).filter(o => o && !offGraph(o.type) && visible.has(o.id));
    const rank = o => (ANCHOR_RANK.indexOf(o.type) + 1 || 99) + (/^ev-pursue-release/.test(o.id) ? 50 : 0);
    return c.sort((a, b) => rank(a) - rank(b))[0]?.id || null;
  };
  const graphTypes = allTypes.filter(t => !offGraph(t));
  // the timeline is of events: videos (upload dates), people (birth dates) and documents (release dates) appear
  // through the events they're part of
  const OFF_TIMELINE = new Set(['video', 'person', 'document']);
  const TYPES_BEFORE_SHELF = ['person', 'incident', 'hearing', 'program', 'organization', 'document', 'record', 'video', 'event', 'concept', 'place', 'source'];
  const state = {
    view: 'graph', sel: null,
    credibleOnly: store.get('credibleOnly', true),
    hideExplained: store.get('hideExplained', true),
    // types added since a visitor saved their filters (e.g. film, book) are switched on for them
    types: new Set(visit.get('types', null) || allTypes.filter(t => !offGraph(t))),
    tags: new Set(visit.get('tags', [])),
    // Open-ended ends are stored as null so new earlier/later files stay in range. Older saves stored the
    // full range as numbers (lower end 1940, the old floor); treat those as open too.
    yr: (([a, b] = []) => [a == null || a === 1940 ? MIN_Y : a, b == null || b >= NOW_Y ? MAX_Y : b])(visit.get('yr', null) || []),
    showMentions: store.get('showMentions', false),
    video: null,
    trail: null,                                  // exploration mode: { steps: [ids], open: Set (connections shown), pinned: Set }; core: true = the key-files map
    full: new URLSearchParams(location.search).has('full'), // Explore shows the whole network instead of the key files (/explore?full)
    hiddenIds: new Set(),                         // files hidden by hand (right-click → Hide)
  };
  state.types.delete('record'); state.types.delete('news'); state.types.delete('claim');
  let visible = new Set();

  function computeVisible() {
    const full = state.yr[0] <= MIN_Y && state.yr[1] >= MAX_Y;
    const base = e => state.types.has(e.type) && !(state.credibleOnly && e.cred === 'outside') && !(state.hideExplained && resolved(e)) &&
      (!state.tags.size || e.tags.some(t => state.tags.has(t)));
    const inRange = e => e.y0 && e.y0 <= state.yr[1] && e.y1 >= state.yr[0];
    const v = new Set();
    for (const e of ents) if (base(e) && (full || (e.y0 && !undatedForYears(e) ? inRange(e) : false))) v.add(e.id);
    if (!full) {
      // undated things (people, concepts, videos…) stay if they connect to something in range
      for (const e of ents) {
        if (v.has(e.id) || !base(e) || (e.y0 && !undatedForYears(e))) continue;
        if (adj.get(e.id).some(x => x.kind !== 'mention' && v.has(x.other) && byId.get(x.other).y0 && byId.get(x.other).type !== 'video')) v.add(e.id);
      }
    }
    visible = v;
  }

  // ───────────── filters UI ─────────────
  function renderFilters() {
    $('#f-credible').checked = state.credibleOnly;
    $('#f-explained').checked = state.hideExplained;
    $('#btn-me .set-dot').hidden = state.credibleOnly && state.hideExplained; // a dot on the cog when a setting is off its default
    // Faceted counts: each list is counted against the *other* list's selection,
    // so picking types narrows the themes and picking themes narrows the types.
    const credOk = e => !(state.credibleOnly && e.cred === 'outside') && !(state.hideExplained && resolved(e));
    const tagOk = e => !state.tags.size || e.tags.some(t => state.tags.has(t));
    // the timeline shows only dated files, and not people or videos (see renderTimeline): its Types list offers just
    // the types that appear on it, counted by their dated files
    const onTimeline = state.view === 'timeline', tlOk = e => !onTimeline || (e.y0 && !OFF_TIMELINE.has(e.type));
    const counts = {};
    for (const e of ents) if (credOk(e) && tagOk(e) && tlOk(e)) counts[e.type] = (counts[e.type] || 0) + 1;
    const listTypes = onTimeline ? graphTypes.filter(t => ents.some(e => e.type === t && tlOk(e))) : graphTypes;
    $('#f-types').innerHTML = listTypes.filter(t => counts[t]).map(t => `
      <label class="f-type ${state.types.has(t) ? '' : 'off'}" data-type="${t}" title="Click to toggle · double-click to show only this type">
        <span class="sw" style="background:${TYPES[t].color}"></span>${TYPES[t].plural}<span class="n">${counts[t]}</span>
      </label>`).join('') || '<p class="muted small">No types match the selected themes.</p>';
    const tagCounts = {};
    for (const e of ents) if (credOk(e) && state.types.has(e.type)) for (const t of e.tags) tagCounts[t] = (tagCounts[t] || 0) + 1;
    for (const t of state.tags) tagCounts[t] ??= 0; // keep selected themes visible so they can be cleared
    const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    $('#f-tags').innerHTML = tags.map(([t, n]) => `<button class="chip ${state.tags.has(t) ? 'on' : ''} ${n ? '' : 'dim'}" data-tag="${esc(t)}">${esc(t)}<span class="n">${n}</span></button>`).join('')
      || '<p class="muted small">No themes for the selected types.</p>';
    $('#f-tags-clear').hidden = !state.tags.size;
    $('#f-types-clear').hidden = listTypes.every(t => state.types.has(t)); // shown once any type is switched off
    // years
    const a = $('#f-yr-a'), b = $('#f-yr-b');
    for (const el of [a, b]) { el.min = MIN_Y; el.max = MAX_Y; el.step = 1; }
    a.value = state.yr[0]; b.value = state.yr[1];
    renderHist();
    $('#f-mentions').checked = state.showMentions;
    const s = KB.stats;
    $('#f-stats').innerHTML = `<b>${s.entities}</b> entries · <b>${s.edges}</b> links<br><b>${s.transcripts}</b> transcripts · <b>${s.transcriptHours}</b> hours · <b>${s.mentions.toLocaleString()}</b> mentions<br>Built ${new Date(KB.built).toLocaleString()}${siteFoot('side-footer', 'side-links')}`; // build warnings stay in the terminal (npm run check), never on the page
  }
  function renderHist() {
    const step = 5, start = Math.floor(MIN_Y / step) * step, n = Math.ceil((MAX_Y + 1 - start) / step);
    const buckets = new Array(n).fill(0);
    // count only what the type/theme filters let through (the year filter itself is shown by the highlight)
    const shown = e => !(state.credibleOnly && e.cred === 'outside') && !(state.hideExplained && resolved(e)) && state.types.has(e.type) &&
      (!state.tags.size || e.tags.some(t => state.tags.has(t)));
    let total = 0;
    for (const e of dated) if (shown(e)) { buckets[Math.min(n - 1, Math.floor((e.y0 - start) / step))]++; total++; }
    const max = Math.max(1, ...buckets), w = 240 / n;
    $('#f-hist').innerHTML = buckets.map((c, i) => {
      const y0 = start + i * step, h = c ? Math.max(2, (c / max) * 42) : 0;
      return `<rect x="${i * w + .5}" y="${44 - h}" width="${w - 1}" height="${h}" class="${y0 + step > state.yr[0] && y0 <= state.yr[1] ? 'in' : ''}"><title>${y0}–${y0 + step - 1}: ${c}</title></rect>`;
    }).join('');
    $('#f-yr-label').textContent = (state.yr[0] <= MIN_Y && state.yr[1] >= MAX_Y ? 'all' : `${state.yr[0]}–${state.yr[1]}`) + ` · ${total} dated`;
  }
  // Filters live in the side panel, which on phones is a closed drawer: when one is narrowing Explore, the Timeline or
  // the World map, say so on the view itself, with a way out.
  const FILTER_VIEWS = new Set(['graph', 'timeline', 'map']);
  function filterSummary() {
    const on = [];
    const list = state.view === 'timeline' ? graphTypes.filter(t => !OFF_TIMELINE.has(t)) : graphTypes;
    const sel = list.filter(t => state.types.has(t));
    if (sel.length < list.length) on.push(!sel.length ? 'no types' : sel.length <= 2 ? sel.map(t => TYPES[t].plural).join(' and ') + ' only' : `${sel.length} of ${list.length} types`);
    if (state.tags.size) on.push(`theme${state.tags.size > 1 ? 's' : ''}: ${[...state.tags].join(', ')}`);
    if (state.yr[0] > MIN_Y || state.yr[1] < MAX_Y) on.push(`${state.yr[0]}–${state.yr[1]}`);
    return on.join(' · ');
  }
  function renderFilterNote() {
    const el = $('#filter-note'); if (!el) return;
    const txt = FILTER_VIEWS.has(state.view) && !(state.view === 'graph' && state.trail && !state.trail.core) && !(state.view === 'timeline' && tlView !== 'all') ? filterSummary() : '';
    el.hidden = !txt;
    if (txt) el.innerHTML = `<span>Showing ${esc(txt)}</span><button class="link" data-clear-filters>Show everything</button>`;
  }
  function resetFilters() { state.types = new Set(graphTypes); state.tags.clear(); state.yr = [MIN_Y, MAX_Y]; filtersChanged(); }
  document.addEventListener('click', e => { if (e.target.closest('[data-clear-filters]')) resetFilters(); });
  function filtersChanged() {
    clearTimeout(filtersChanged.t); filtersChanged.t = setTimeout(() => track('filter_change', { credible_only: state.credibleOnly, hide_explained: state.hideExplained, types: [...state.types].sort().join(','), tags: [...state.tags].join(',') || 'none' }), 1500);
    store.set('credibleOnly', state.credibleOnly); store.set('hideExplained', state.hideExplained); visit.set('types', [...state.types]); visit.set('tags', [...state.tags]);
    visit.set('yr', [state.yr[0] <= MIN_Y ? null : state.yr[0], state.yr[1] >= MAX_Y ? null : state.yr[1]]); store.set('showMentions', state.showMentions);
    computeVisible();
    renderFilters();
    refreshView(true);
  }
  $('#f-credible').addEventListener('change', e => { state.credibleOnly = e.target.checked; filtersChanged(); });
  $('#f-explained').addEventListener('change', e => { state.hideExplained = e.target.checked; filtersChanged(); });
  // Click toggles a type; a second click on the same type within 400 ms shows only that type
  // (the list re-renders on every click, so the browser's native dblclick never fires).
  let lastTypeClick = { t: null, at: 0, before: null };
  // "only this type": double-click/double-tap, or long-press (hold ~0.5 s), which is the natural gesture on touchscreens.
  // A second long-press on the type already shown alone brings all types back.
  const onlyType = t => { state.types = state.types.size === 1 && state.types.has(t) ? new Set(graphTypes) : new Set([t]); filtersChanged(); };
  let pressTimer = null, pressStart = null, suppressClick = false, lastDown = 0;
  $('#f-types').addEventListener('pointerdown', e => {
    const el = e.target.closest('.f-type'); if (!el || e.button > 0) return;
    pressStart = { x: e.clientX, y: e.clientY };
    lastDown = e.timeStamp; // double-taps are timed from when the finger touched down, not from when the (possibly busy) page handled it
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      pressTimer = null; suppressClick = true; // the click that follows the release must not toggle again
      navigator.vibrate?.(12);
      lastTypeClick = { t: null, at: 0, before: null };
      onlyType(el.dataset.type);
    }, 500);
  });
  const cancelPress = e => { if (pressTimer && (e.type !== 'pointermove' || Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10)) { clearTimeout(pressTimer); pressTimer = null; } };
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'pointermove']) $('#f-types').addEventListener(ev, cancelPress);
  $('#f-types').addEventListener('contextmenu', e => { if (e.target.closest('.f-type')) e.preventDefault(); }); // no long-press menu
  $('#f-types').addEventListener('click', e => {
    const el = e.target.closest('.f-type'); if (!el) return;
    e.preventDefault();
    if (suppressClick) { suppressClick = false; return; }
    const t = el.dataset.type, now = lastDown || e.timeStamp;
    if (lastTypeClick.t === t && now - lastTypeClick.at < 400) {
      // judge by the selection *before* the first click of the pair
      const b = lastTypeClick.before;
      const wasOnlyThis = b.size === 1 && b.has(t);
      state.types = wasOnlyThis ? new Set(graphTypes) : new Set([t]);
      lastTypeClick = { t: null, at: 0, before: null };
    } else {
      lastTypeClick = { t, at: now, before: new Set(state.types) };
      state.types.has(t) ? state.types.delete(t) : state.types.add(t);
    }
    filtersChanged();
  });
  $('#f-tags').addEventListener('click', e => {
    const el = e.target.closest('[data-tag]'); if (!el) return;
    const t = el.dataset.tag;
    state.tags.has(t) ? state.tags.delete(t) : state.tags.add(t);
    filtersChanged();
  });
  $('#f-tags-clear').addEventListener('click', () => { state.tags.clear(); filtersChanged(); });
  // like the themes' "clear": drop the type filter, i.e. show every type again
  $('#f-types-clear').addEventListener('click', () => { state.types = new Set(graphTypes); filtersChanged(); });
  let yrTimer;
  for (const id of ['#f-yr-a', '#f-yr-b']) {
    $(id).addEventListener('input', () => {
      let a = +$('#f-yr-a').value, b = +$('#f-yr-b').value;
      if (a > b) [a, b] = [b, a];
      state.yr = [a, b];
      renderHist();
      clearTimeout(yrTimer);
      yrTimer = setTimeout(filtersChanged, 180);
    });
  }
  $('#f-mentions').addEventListener('change', e => { state.showMentions = e.target.checked; filtersChanged(); });
  $('#btn-relayout').addEventListener('click', () => layoutGraph(true, { fresh: true }));

  // ───────────── graph ─────────────
  let cy = null, layoutTimer = null, hasFcose = false, fcoseTried = false;
  const useFcose = () => { if (fcoseTried) return; fcoseTried = true; try { if (window.cytoscapeFcose) { cytoscape.use(window.cytoscapeFcose); hasFcose = true; } } catch { hasFcose = !!window.cytoscapeFcose; } };
  // The graph is built only when it can be seen: a file opened at its own address covers it (reading view on desktop,
  // the full-screen card on phones), and building it there cost seconds of main thread for nothing. Its library
  // (cytoscape + fcose) loads on demand too (window.loadLib in templates/app.html).
  let bootCover = false; // the first route opens a file over the graph: don't build it underneath
  const graphHidden = () => bootCover || (!$('#panel').hidden && (state.reading || narrowScreen()));
  function ensureGraph(force = false) {
    if (cy || state.view !== 'graph') return !!cy;
    if (!force && graphHidden()) return false;
    if (!window.cytoscape) {
      (window.loadLib ? window.loadLib('graph') : Promise.reject(new Error('no loader'))).then(
        () => { if (!cy && state.view === 'graph' && (force || !graphHidden())) { useFcose(); initGraph(); highlight(state.sel); } },
        () => { if (!cy) $('#cy').innerHTML = '<p class="muted" style="padding:24px">The graph library failed to load (offline?).</p>'; });
      return false;
    }
    useFcose(); initGraph(); return true;
  }
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function graphStyle() {
    return [
      { selector: 'node', style: {
        'background-color': 'data(color)', shape: 'data(shape)', width: 'data(size)', height: 'data(size)',
        label: 'data(label)', 'font-size': 9, 'font-family': 'IBM Plex Sans, system-ui, sans-serif', color: css('--text'),
        'text-valign': 'bottom', 'text-margin-y': 3, 'min-zoomed-font-size': 7, 'text-wrap': 'wrap', 'text-max-width': 190, 'line-height': 1.15, 'text-justification': 'center',
        'text-background-color': css('--bg'), 'text-background-opacity': 0.75, 'text-background-padding': 1, 'text-background-shape': 'roundrectangle',
        'border-width': 0, 'overlay-opacity': 0,
      } },
      { selector: 'node.outside', style: { 'background-opacity': 0.45, 'border-width': 1.5, 'border-color': css('--outside'), 'border-style': 'dashed' } },
      { selector: 'node:selected', style: { 'border-width': 3, 'border-color': css('--accent'), 'border-style': 'solid', 'underlay-color': css('--accent'), 'underlay-opacity': 0.28, 'underlay-padding': 9, 'underlay-shape': 'ellipse' } }, // the open file: a ring and a soft halo
      { selector: 'edge', style: {
        width: 1, 'line-color': css('--edge'), 'curve-style': 'straight', opacity: 0.85, 'overlay-opacity': 0, 'overlay-padding': 5, 'text-events': 'yes', // a thin line, but an easy target (its label too)
        'target-arrow-shape': 'none', 'font-size': 8, color: css('--muted'), 'text-rotation': 'autorotate',
        'text-background-color': css('--bg'), 'text-background-opacity': 0.85, 'text-background-padding': 1,
      } },
      { selector: 'edge[kind="mention"]', style: { 'line-style': 'dashed', 'line-dash-pattern': [3, 3], opacity: 0.6 } },
      // generic links (“related to”) stay visible but recede, so the specific ones stand out
      { selector: 'edge[?generic]', style: { 'line-style': 'dashed', 'line-dash-pattern': [4, 3], opacity: 0.45 } },
      { selector: '.faded', style: { opacity: 0.08 } },
      { selector: 'node.path', style: { 'border-width': 3, 'border-color': css('--accent'), 'border-style': 'solid', 'font-size': 11, 'font-weight': 600 } },
      { selector: 'edge.path', style: { 'line-color': css('--accent'), width: 2.4, label: 'data(label)', opacity: 1 } },
      { selector: 'edge.hl', style: { 'line-color': css('--accent'), width: 1.6, label: 'data(label)', opacity: 1 } },
      { selector: 'node.hl', style: { 'font-size': 10.5, 'font-weight': 600 } },
      { selector: 'node.trail', style: { 'border-width': 3, 'border-color': css('--accent'), 'border-style': 'solid', 'font-size': 11, 'font-weight': 600, opacity: 1 } },
      { selector: 'edge.trail', style: { 'line-color': css('--accent'), width: 3, label: 'data(label)', opacity: 1 } },
      { selector: 'node.big', style: { 'font-size': 12.5, 'min-zoomed-font-size': 5.5, 'text-max-width': 160 } }, // exploring: labels readable zoomed out
      { selector: 'node.later', style: { opacity: 0.22 } }, // a story's steps still to come
      { selector: 'node.anchor', style: { opacity: 0.35 } }, // a type view: the key files of other types, for context
      { selector: 'edge.anchor', style: { opacity: 0.12 } },
      { selector: 'edge.later', style: { opacity: 0.06 } },
      { selector: '.hidden', style: { display: 'none' } },
    ];
  }
  // Graph labels: up to two lines, broken at a word boundary so both lines are similar in length;
  // only names that still don't fit get an ellipsis on the second line.
  function twoLines(name, max = 28) {
    if (name.length <= max) return name;
    const words = name.split(/\s+/);
    const long = name.length > 2 * max; // long names: fill line 1 greedily so line 2 keeps more of the name
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      if (a.length > max) break;
      const score = long ? -a.length : Math.max(a.length, b.length);
      if (!best || score < best.score) best = { a, b, score };
    }
    if (!best) return name.slice(0, max - 1) + '-\n' + (name.length > 2 * max ? name.slice(max - 1, 2 * max - 3) + '…' : name.slice(max - 1));
    const b = best.b.length > max ? best.b.slice(0, max).replace(/\s+\S*$/, '') + '…' : best.b;
    return `${best.a}\n${b}`;
  }
  function initGraph() {
    const degree = id => adj.get(id).filter(x => x.kind !== 'mention' && !offGraph(byId.get(x.other)?.type)).length;
    const elements = [
      ...ents.filter(e => !offGraph(e.type)).map(e => ({ data: {
        id: e.id, label: twoLines(e.name), type: e.type,
        color: TYPES[e.type]?.color || '#999', shape: TYPES[e.type]?.shape || 'ellipse', size: Math.min(48, 12 + Math.sqrt(degree(e.id)) * 6),
      }, classes: e.cred === 'outside' ? 'outside' : '' })),
      ...[...pairLinks.values()].map((xs, i) => [xs, i]).filter(([[x]]) => !offGraph(byId.get(x.s)?.type) && !offGraph(byId.get(x.t)?.type))
        .map(([xs, i]) => {
          const x = xs[0], more = xs.filter(y => y !== x && y.kind !== 'mention').length; // "+1": more links than the one named
          return { data: { id: 'e' + i, source: x.s, target: x.t, label: x.label + (more ? `  +${more}` : ''), kind: x.kind, ...(x.label === 'related to' ? { generic: 1 } : {}) } };
        }),
    ];
    cy = cytoscape({ container: $('#cy'), elements, style: graphStyle(), wheelSensitivity: 0.25, minZoom: 0.15, maxZoom: 3.5, boxSelectionEnabled: false });
    // tap: open the file's card. Double-tap / double-click: follow it (start a trail, or add it to the trail).
    let heldAt = 0, lastTap = { id: null, at: 0 }; // a long-press opens the menu; the tap that ends it does nothing else
    cy.on('tap', 'node', ev => {
      const id = ev.target.id(), now = Date.now();
      if (now - heldAt < 700) return;
      if (lastTap.id === id && now - lastTap.at < 400) { clearTimeout(lastTap.timer); lastTap = { id: null, at: 0 }; followFile(id); return; }
      // phones: the card opens full screen and would catch the second tap, so wait to see if one is coming
      // a clicked file is already in view: don't move the camera (it would also make a double-click miss)
      const open = () => { noFrame = true; try { select(id, { from: 'graph' }); } finally { noFrame = false; } };
      lastTap = { id, at: now, timer: window.innerWidth <= 860 ? setTimeout(open, 400) : (open(), null) };
    });
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { window.__cy = cy; window.__anchor = graphAnchor; } // for local UI tests
    cy.on('tap', ev => { if (ev.target === cy) select(null); });
    cy.on('mouseover', 'node', ev => { $('#cy').style.cursor = 'pointer'; if (!state.sel && !state.pair) highlight(ev.target.id(), true); });
    cy.on('mouseout', 'node', () => { $('#cy').style.cursor = ''; if (!state.sel && !state.pair) highlight(null); });
    // full text of a link on hover (tap on touch screens): labels on the line stay a few words long
    const tip = document.createElement('div');
    tip.className = 'edge-tip'; tip.hidden = true;
    $('#view-graph').appendChild(tip);
    const showTip = ev => {
      const ed = ev.target, a = ed.data('source'), b = ed.data('target'), xs = pairLinks.get(pairKey(a, b)) || [];
      const named = xs.filter(x => x.kind !== 'mention'), heard = xs.filter(x => x.kind === 'mention');
      const nm = id => `<b>${esc(byId.get(id)?.name || '')}</b>`;
      tip.innerHTML = (named.length ? named : heard).map(x => `<p>${nm(a)} — ${esc(readFrom(x, a))} — ${nm(b)}${x.note ? `<span>${esc(x.note)}</span>` : ''}</p>`).join('')
        + (named.length && heard.length ? `<p class="et-more">and named in ${heard.length === 1 ? 'its' : 'their'} transcript${heard.length > 1 ? 's' : ''}</p>` : '')
        + `<button class="et-open" data-pair="${esc(a)}|${esc(b)}">${narrowScreen() ? 'Everything that connects them ›' : 'Click for everything that connects them'}</button>`;
      const r = $('#cy').getBoundingClientRect(), g = $('#view-graph').getBoundingClientRect(), p = ev.renderedPosition;
      tip.style.left = `${Math.min(r.left - g.left + p.x + 12, g.width - 300)}px`; tip.style.top = `${r.top - g.top + p.y + 12}px`;
      tip.hidden = false;
    };
    cy.on('cxttap', 'node', ev => openNodeMenu(ev.target.id(), ev.renderedPosition));
    cy.on('taphold', 'node', ev => { heldAt = Date.now(); openNodeMenu(ev.target.id(), ev.renderedPosition); });
    cy.on('viewport', closeNodeMenu);
    $('#cy').addEventListener('contextmenu', e => e.preventDefault());
    cy.on('mouseover', 'edge', ev => { $('#cy').style.cursor = 'pointer'; showTip(ev); });
    cy.on('tap', 'edge', ev => { if (narrowScreen()) { showTip(ev); tip.classList.add('pinned'); } else { tip.hidden = true; openPair(ev.target.data('source'), ev.target.data('target')); } });
    tip.addEventListener('click', e => { const b = e.target.closest('[data-pair]'); if (b) { tip.hidden = true; openPair(...b.dataset.pair.split('|')); } });
    cy.on('mouseout', 'edge', () => { $('#cy').style.cursor = ''; if (!tip.classList.contains('pinned')) tip.hidden = true; });
    cy.on('tap', ev => { if (ev.target === cy || ev.target.isNode?.()) { tip.hidden = true; tip.classList.remove('pinned'); } });
    cy.on('viewport', () => { tip.hidden = true; tip.classList.remove('pinned'); });
    $('#view-graph').insertAdjacentHTML('beforeend', '<div class="graph-hud" id="hud"></div><div class="row-marks" id="row-marks"></div>');
    cy.on('render', queueMarks);
    $('#row-marks').addEventListener('click', e => { const b = e.target.closest('[data-more-conn]'); if (b) moreConnections(b.dataset.moreConn); });
    $('#legend').innerHTML = graphTypes.map(t => `<span><i style="background:${TYPES[t].color}"></i>${TYPES[t].plural}</span>`).join('');
    applyGraphFilter();
    layoutGraph(false, { instant: true }); // first draw: framed in place, not flown in
  }
  // The key-files map with the types narrowed (one type, or a few: double-click Programs, People…) or a theme picked
  // shows every file that matches, not only the key ones, and nothing else: the key files are the map for no filter.
  // All types and no theme: the key files. Capped so a narrowing that still covers most of the archive (all but
  // videos, say) stays the key-files map.
  const TYPE_VIEW_MAX = 450;
  const typeView = () => !!state.trail?.core && (state.types.size < graphTypes.length || state.tags.size > 0) && visible.size <= TYPE_VIEW_MAX;
  const typeAnchors = () => typeView() ? new Set() : null; // (the key files used to stay behind, faded: too busy)
  function applyGraphFilter() {
    if (!cy) return;
    const nv = visible.size, ne = KB.edges.filter(x => visible.has(x.s) && visible.has(x.t) && (x.kind !== 'mention' || state.showMentions)).length;
    if ($('#hud') && state.trail?.story) setTimeout(() => { $('#hud').innerHTML = `Story · <b>${cy.nodes().not('.hidden').length}</b> files · <b>${cy.edges().not('.hidden').length}</b> links between them`; });
    else if ($('#hud') && typeView()) setTimeout(() => { $('#hud').innerHTML = !state.types.size ? 'No types selected · click a type to show its files' : `${[...(state.types.size < graphTypes.length ? [...state.types].map(t => TYPES[t].plural) : []), ...[...state.tags].map(t => `“${esc(t)}”`)].join(', ')} · all <b>${cy.nodes('.tv').length}</b> files · <b>${cy.edges().not('.hidden').length}</b> links`; });
    else if ($('#hud') && state.trail?.core) setTimeout(() => { $('#hud').innerHTML = `Key files · <b>${cy.nodes().not('.hidden').length}</b> files · <b>${cy.edges().not('.hidden').length}</b> links between them`; });
    else if ($('#hud') && state.trail) setTimeout(() => { $('#hud').innerHTML = `Exploring · <b>${cy.nodes().not('.hidden').length}</b> files on screen · <b>${cy.edges().not('.hidden').length}</b> links${state.credibleOnly ? ' · official sources only' : ''}`; });
    else if ($('#hud')) $('#hud').innerHTML = `Case network · <b>${nv}</b> files · <b>${ne}</b> links${state.credibleOnly ? ' · official sources only' : ''}`;
    const anchors = typeAnchors(), tv = !!anchors;
    const shown = tv ? null : state.trail ? trailShown() : null;
    const show = id => (visible.has(id) || !!anchors?.has(id)) && !state.hiddenIds.has(id) && (!shown || shown.has(id));
    cy.batch(() => {
      cy.nodes().forEach(n => n.toggleClass('hidden', !show(n.id())));
      cy.edges().forEach(ed => ed.toggleClass('hidden', (ed.data('kind') === 'mention' && !state.showMentions) || !show(ed.data('source')) || !show(ed.data('target'))));
      // the trail: its files and the links between them (the path)
      cy.elements().removeClass('trail later anchor tv');
      cy.nodes().toggleClass('big', !!state.trail && !tv); // a type view has hundreds of files: normal labels
      if (tv) {
        cy.nodes().forEach(n => { if (anchors.has(n.id())) n.addClass('anchor'); else if (visible.has(n.id())) n.addClass('tv'); });
        cy.edges().forEach(ed => { if (anchors.has(ed.data('source')) || anchors.has(ed.data('target'))) ed.addClass('anchor'); });
      }
      const steps = new Set(state.trail?.steps || []);
      for (const id of steps) cy.getElementById(id).addClass('trail');
      if (steps.size > 1) cy.edges().filter(ed => !ed.hasClass('hidden') && steps.has(ed.data('source')) && steps.has(ed.data('target'))).addClass('trail');
      // a story: the current step outlined, with its links to the steps before it; later steps wait, faded
      const story = state.trail?.story && storyById(state.trail.story);
      if (story) {
        const at = state.trail.at, cur = new Set(story.steps[at].ids), done = new Set(story.steps.slice(0, at).flatMap(st => st.ids));
        const later = new Set(story.steps.slice(at + 1).flatMap(st => st.ids).filter(id => !cur.has(id) && !done.has(id)));
        for (const id of cur) cy.getElementById(id).addClass('trail');
        for (const id of later) cy.getElementById(id).addClass('later');
        cy.edges().not('.hidden').forEach(ed => {
          const a = ed.data('source'), b = ed.data('target');
          if (later.has(a) || later.has(b)) ed.addClass('later');
          else if ((cur.has(a) && (cur.has(b) || done.has(b))) || (cur.has(b) && done.has(a))) ed.addClass('trail');
        });
      }
    });
    renderTrailBar();
  }
  // ───────────── exploration mode: follow a trail through the graph ─────────────
  // Start from one file ("Explore from here"): the graph shows it and its connections. Clicking a file only opens
  // its card. "Show its connections" (right-click / long-press) adds it to the trail and reveals its neighbours;
  // "Remove its connections" hides them again, except those that are themselves on the trail — the file stays on
  // the trail. The × on a trail chip takes a file off the trail. Files opened from search or a link while
  // exploring are pinned on screen.
  // Links generated from video moments ("discusses") are left out, like transcript mentions, except when the file
  // itself is a video: otherwise every interview that names a person would crowd that person's trail. "Speaks in"
  // (a speaker's own moments) stays.
  function graphNeighbours(id) {
    const out = new Set(), fromVideo = byId.get(id)?.type === 'video';
    for (const x of adj.get(id) || []) if (x.kind !== 'mention' && (x.kind !== 'moment' || x.label === 'speaks in' || fromVideo) && visible.has(x.other) && !offGraph(byId.get(x.other)?.type)) out.add(x.other);
    return out;
  }
  // a busy file (AARO, Grusch) shows its 30 best-connected neighbours; "+N more" (under it on the graph, or in its
  // menu) shows the rest. Files already on screen for another reason don't count against the cap.
  const NEIGHBOUR_CAP = 30;
  function trailShown() {
    const T = state.trail, shown = new Set([...T.steps, ...T.pinned]), over = [];
    for (const id of T.open) {
      const nb = [...graphNeighbours(id)];
      if (nb.length <= NEIGHBOUR_CAP || T.uncapped?.has(id)) { for (const o of nb) shown.add(o); continue; }
      nb.sort((a, b) => strongAdj(b).length - strongAdj(a).length || byId.get(a).name.localeCompare(byId.get(b).name));
      for (const o of nb.slice(0, NEIGHBOUR_CAP)) shown.add(o);
      over.push([id, nb]);
    }
    T.capped = new Map(over.map(([id, nb]) => [id, nb.filter(o => !shown.has(o)).length]).filter(([, n]) => n > 0));
    return shown;
  }
  // Extending a trail must not reshuffle it: files already on screen keep their place, new ones fan out around the
  // file that revealed them (away from the previous step), a short settle pass moves only the new ones, and the
  // camera pans just enough to show them. A full layout happens only for a new trail (or a filter change).
  function trailChanged(anchorId, { relayout = false } = {}) {
    if (!cy && !ensureGraph(true)) return; // (once its library arrives, the graph is built with the trail as it stands)
    const before = cy.nodes().not('.hidden');
    const prev = new Set(before.map(n => n.id()));
    applyGraphFilter();
    highlight(state.sel);
    if (relayout) { hideGraph(); clearTimeout(layoutTimer); layoutTimer = setTimeout(() => layoutGraph(false, { instant: true }), 60); return; }
    const fresh = cy.nodes().not('.hidden').filter(n => !prev.has(n.id()));
    if (!fresh.length) return; // only removals: nothing moves
    const anchor = anchorId ? cy.getElementById(anchorId) : null;
    if (!state.trail || prev.size === 0) { clearTimeout(layoutTimer); layoutTimer = setTimeout(() => layoutGraph(prev.size > 0, { instant: prev.size === 0 }), 60); return; }
    let head = anchor?.length && prev.has(anchorId) ? anchor : null;
    if (!head) {
      // a file pinned from search: put it in the free space at the edge of what's on screen, then settle
      const bb = before.boundingBox();
      fresh.forEach((n, k) => n.position({ x: bb.x2 + 140, y: (bb.y1 + bb.y2) / 2 + k * 70 }));
      head = fresh[0];
      settle(before.filter(n => !n.hasClass('hidden')), fresh, head);
      return;
    }
    // a file's connections: straight rows on the far side of it, grouped by type; they stay where they are put
    rowOut(head, fresh.not(head));
    showNew(fresh.union(head));
  }
  // Exploration layouts have far fewer files than the full network, so they can afford real room: nodes are sized
  // with their labels, repel strongly, and links to well-connected files are longer (busy hubs get more space).
  // The full network keeps its own options, in sync with the precomputed layout (scripts/layout.mjs).
  const visDeg = n => n.connectedEdges().not('.hidden').length;
  const TRAIL_SPACING = {
    nodeDimensionsIncludeLabels: true,
    nodeRepulsion: () => 24000,
    idealEdgeLength: ed => 110 + 14 * Math.sqrt(Math.max(visDeg(ed.source()), visDeg(ed.target()))),
    edgeElasticity: () => 0.3,
    nodeSeparation: 140,
    numIter: 2500,
  };
  const CORE_SPACING = {
    nodeDimensionsIncludeLabels: true,
    nodeRepulsion: () => 12000,
    idealEdgeLength: () => 95,
    edgeElasticity: () => 0.45,
    nodeSeparation: 80,
    gravity: 1.2, gravityRange: 1.0,
    numIter: 2500,
    packComponents: false, tile: false, // files with no link among the key files (PURSUE, Rendlesham…) are pulled in by gravity, not set apart
  };
  // A file's connections, laid out as straight rows on the far side of the file from the trail (from the previous
  // step, or from the middle of what's on screen), along the nearest axis so they read left to right or top to
  // bottom. Grouped by type (people, incidents, programs…), best-connected first, with the type named at the start
  // of each group; a long list wraps into further rows. The block starts beyond every file already in its way, so it
  // never lands on the trail.
  const rowMarks = new Map(); // file → blocks of its connections: group labels, drawn over the graph (drawMarks)
  function rowOut(head, nodes) {
    if (!nodes.length) return;
    const c = head.position(), steps = state.trail.steps, i = steps.indexOf(head.id());
    const from = i > 0 ? cy.getElementById(steps[i - 1]) : null;
    const others = cy.nodes().not('.hidden').not(nodes).not(head);
    const ref = from?.length && !from.hasClass('hidden') ? from.position() : others.length ? (b => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }))(others.boundingBox()) : { x: c.x, y: c.y - 1 };
    let ux = c.x - ref.x, uy = c.y - ref.y;
    if (Math.abs(ux) >= Math.abs(uy)) { ux = Math.sign(ux) || 1; uy = 0; } else { uy = Math.sign(uy); ux = 0; }
    const vx = Math.abs(uy), vy = Math.abs(ux), across = uy !== 0; // rows run left to right, columns top to bottom (each type named in the gap before it);
    // across: a horizontal row (the block grows downwards or upwards)
    // spacing sized for a node and its label (up to 190 px wide, two lines)
    const sv = across ? 175 : 80, su = across ? 115 : 240, perRow = across ? 6 : 8;
    const order = t => graphTypes.indexOf(t);
    const list = nodes.toArray().sort((a, b) => order(byId.get(a.id()).type) - order(byId.get(b.id()).type) || strongAdj(b.id()).length - strongAdj(a.id()).length);
    // pack the groups into rows: a group that fits in a row but not in what's left of this one starts a new row; a
    // longer group runs on, and is named again where it continues
    const groups = [];
    for (const n of list) { const t = byId.get(n.id()).type; if (groups[groups.length - 1]?.t !== t) groups.push({ t, nodes: [] }); groups[groups.length - 1].nodes.push(n); }
    const rows = [[]], labels = [], cur = () => rows[rows.length - 1];
    for (const g of groups) {
      if (cur().length && g.nodes.length <= perRow && cur().length + 1 + g.nodes.length > perRow) rows.push([]);
      if (cur().length) cur().push(null); // a gap between types, where the next one is named
      labels.push({ id: g.nodes[0].id(), text: `${TYPES[g.t].plural} · ${g.nodes.length}` });
      g.nodes.forEach((n, k) => {
        if (cur().length >= perRow) { rows.push([]); if (k) labels.push({ id: n.id(), text: `${TYPES[g.t].plural} (cont.)` }); }
        cur().push(n);
      });
    }
    // start past every file already in the band the block will cover
    const half = (Math.max(...rows.map(r => r.length)) * sv) / 2 + sv;
    const clear = others.reduce((m, o) => {
      const q = o.position(), du = (q.x - c.x) * ux + (q.y - c.y) * uy, dv = (q.x - c.x) * vx + (q.y - c.y) * vy;
      return Math.abs(dv) <= half && du > 0 ? Math.max(m, du) : m;
    }, 0);
    const d0 = Math.max(across ? 190 : 260, clear ? clear + su : 0);
    rows.forEach((r, ri) => r.forEach((n, j) => {
      if (!n) return;
      const d = d0 + ri * su, w = (j - (r.length - 1) / 2) * sv;
      n.position({ x: c.x + ux * d + vx * w, y: c.y + uy * d + vy * w });
    }));
    if (nodes.length >= 4) (rowMarks.get(head.id()) || rowMarks.set(head.id(), []).get(head.id())).push({ labels, vx, vy, sv, su });
  }
  // the group labels of each block, and "+N more" under a file whose connections are capped; HTML over the canvas,
  // redrawn as the graph pans, zooms or moves
  let marksQueued = false;
  function drawMarks() {
    marksQueued = false;
    const box = $('#row-marks'), T = state.trail;
    if (!box || !cy) return;
    const out = [];
    if (T && !T.core && state.view === 'graph') {
      const r = $('#cy').getBoundingClientRect(), g = box.getBoundingClientRect(), ox = r.left - g.left, oy = r.top - g.top, z = cy.zoom();
      const at = id => { const n = cy.getElementById(id); return n.length && !n.hasClass('hidden') ? n : null; };
      for (const [hid, blocks] of rowMarks) {
        if (!T.open.has(hid)) continue;
        for (const b of blocks) for (const l of b.labels) {
          const n = at(l.id); if (!n) continue;
          const p = n.renderedPosition(), off = b.sv * 0.55 * z;
          // no wider than its column (or the gap before its row), so neighbours never overlap when zoomed out
          out.push(`<span class="rm-lbl${b.vx ? '' : ' rm-up'}" style="left:${ox + p.x - b.vx * off}px;top:${oy + p.y - b.vy * off}px;max-width:${Math.max(24, (b.vx ? b.sv : b.su) * z - 12)}px" title="${esc(l.text)}">${esc(l.text)}</span>`);
        }
      }
      for (const [id, n] of T.capped || []) {
        const node = at(id); if (!node) continue;
        const p = node.renderedPosition();
        out.push(`<button class="rm-more" data-more-conn="${esc(id)}" style="left:${ox + p.x}px;top:${oy + p.y + (node.height() / 2 + 34) * z}px" title="Show all of ${esc(byId.get(id).name)}'s connections">+${n} more</button>`);
      }
    }
    box.innerHTML = out.join('');
  }
  const queueMarks = () => { if (!marksQueued) { marksQueued = true; requestAnimationFrame(drawMarks); } };
  function moreConnections(id) {
    const T = state.trail; if (!T) return;
    (T.uncapped ||= new Set()).add(id);
    trailChanged(id);
  }
  // settle overlaps by moving only the new files; everything already on screen is pinned in place
  function settle(fixed, fresh, head) {
    const done = () => showNew(fresh.union(head));
    if (!hasFcose) { done(); return; }
    cy.elements().not('.hidden').layout({
      name: 'fcose', randomize: false, animate: true, animationDuration: 450, fit: false, quality: 'default', numIter: 800,
      fixedNodeConstraint: fixed.map(n => ({ nodeId: n.id(), position: { ...n.position() } })),
      ...TRAIL_SPACING, gravity: 0.05, packComponents: false, tile: false,
    }).one('layoutstop', done).run();
  }
  // the area the graph is visible in (left of the side panel on desktop)
  function viewArea() {
    cy.resize();
    const cr = cy.container().getBoundingClientRect(), panel = $('#panel');
    const pr = !panel.hidden && window.innerWidth > 860 ? panel.getBoundingClientRect() : null;
    return { w: pr && pr.left < cr.right ? Math.max(200, pr.left - cr.left) : cy.width(), h: cy.height() };
  }
  // bring files into view with the smallest move: no move if visible, else a pan, else zoom out just enough
  function showNew(eles) {
    const { w, h } = viewArea(), m = 40, top = state.trail ? 90 : m; // leave room for the trail bar…
    const legend = $('#legend'), bottom = legend && legend.offsetParent ? Math.max(m, cy.container().getBoundingClientRect().bottom - legend.getBoundingClientRect().top + 16) : m; // …and the legend
    const rb = eles.renderedBoundingBox();
    const scale = Math.min(1, (w - 2 * m) / Math.max(rb.w, 1), (h - top - bottom) / Math.max(rb.h, 1));
    if (scale < 1) {
      // never zoom out so far that labels vanish (they need about 0.8); centre the new files instead and let the
      // viewer pan or zoom for the rest
      const z = Math.max(Math.min(cy.zoom(), 0.8), cy.zoom() * scale), bb = eles.boundingBox();
      cy.animate({ zoom: z, pan: { x: w / 2 - z * (bb.x1 + bb.x2) / 2, y: top + (h - top - bottom) / 2 - z * (bb.y1 + bb.y2) / 2 } }, { duration: 350 });
      return;
    }
    const dx = rb.x1 < m ? m - rb.x1 : rb.x2 > w - m ? w - m - rb.x2 : 0;
    const dy = rb.y1 < top ? top - rb.y1 : rb.y2 > h - bottom ? h - bottom - rb.y2 : 0;
    if (dx || dy) cy.animate({ panBy: { x: dx, y: dy } }, { duration: 350 });
  }
  // Explore opens on a small map of the key files (content/explore.json) rather than the whole network, which is
  // slow to draw and unreadable at a glance. It is a trail with no steps whose files are pinned on screen, so
  // search, selection and the menu work as in any trail; following a file starts a real trail from it.
  // /explore?full (no button: the whole network is too big to read) leaves it (state.full); "Back to the key files" and "Exit trail" return to it.
  const EXPLORE = KB.explore || { core: [], starts: [], stories: [] };
  const coreTrail = () => ({ core: true, steps: [], open: new Set(), pinned: new Set(EXPLORE.core.filter(id => byId.has(id))) });
  function enterCore() {
    if (new URLSearchParams(location.search).has('story')) history.replaceState(history.state, '', '/explore');
    state.full = false;
    state.trail = coreTrail();
    hideGraph(); // hidden at once: the files would show at their old places until the layout runs
    applyGraphFilter();
    highlight(state.sel);
    clearTimeout(layoutTimer); layoutTimer = setTimeout(() => layoutGraph(false, { instant: true }), 60);
  }
  function showFull() {
    state.full = true;
    state.trail = null;
    track('explore_full');
    applyGraphFilter();
    highlight(state.sel);
    layoutGraph(true);
  }
  // open: the visitor asked for the file itself (a search result), so on phones its page shows, with the trail ready
  // behind it: the Explore tab or "Explore from here" uncovers the graph, centred on the file
  function startTrail(id, { open = false } = {}) {
    if (!byId.has(id)) return;
    const cover = open && window.innerWidth <= 860;
    state.trail = { steps: [id], open: new Set([id]), pinned: new Set() };
    state.hiddenIds.delete(id);
    if (state.view !== 'graph') { if (state.sel !== id) quiet(() => go('graph')); else go('graph'); }
    if (state.sel !== id) select(id, { from: 'trail', noPanel: window.innerWidth <= 860 && !open });
    else if (cover && $('#panel').hidden) openPanel(id);
    if (window.innerWidth <= 860 && !open) closePanel(); // on a phone the panel would cover the graph you're exploring
    trailChanged(id, { relayout: true });
  }
  // Stories (content/explore.json `stories`): a trail that opens with all of a story's files on screen, told step by
  // step: the current step is outlined with its links to the earlier ones, later steps wait faded. Following or
  // opening a file works as in any trail, and the story stays on screen. /explore?story=<id> opens one.
  function storyById(id) { return (EXPLORE.stories || []).find(s => s.id === id); }
  // push: started from a file (Keep reading), so the story gets its own history entry and Back returns to the file
  function startStory(id, at = 0, { push = false } = {}) {
    const s = storyById(id); if (!s) return;
    push &&= state.view === 'graph'; // from another view, go('graph') below adds the entry
    const ids = s.steps.flatMap(st => st.ids).filter(x => byId.has(x));
    clearFilters(null);
    if (ids.some(x => byId.get(x).cred === 'outside')) state.credibleOnly = false;
    if (ids.some(x => resolved(byId.get(x)))) state.hideExplained = false;
    state.full = false;
    state.trail = { story: id, at: Math.max(0, Math.min(at, s.steps.length - 1)), steps: [], open: new Set(), pinned: new Set(ids) };
    if (state.view !== 'graph') go('graph');
    if (push) history.pushState({ view: 'graph', sel: null, video: state.video, n: (history.state?.n || 0) + 1 }, '', `/explore?story=${encodeURIComponent(id)}`);
    else history.replaceState(history.state, '', `/explore?story=${encodeURIComponent(id)}`);
    if (window.innerWidth <= 860) closePanel();
    trailChanged(null, { relayout: true });
  }
  function storyStep(i) {
    const T = state.trail, s = T?.story && storyById(T.story); if (!s) return;
    const at = Math.max(0, Math.min(i, s.steps.length - 1)); if (at === T.at) return;
    T.at = at;
    applyGraphFilter();
    highlight(state.sel);
    frameEles(cy.nodes('.trail').not('.hidden'), true); // bring the step's own files into view
  }
  function expandFile(id) {
    const T = state.trail;
    if (!T.steps.includes(id)) T.steps.push(id);
    T.open.add(id);
    T.pinned.delete(id);
    state.hiddenIds.delete(id);
    if (state.sel !== id) select(id, { from: 'trail', noPanel: window.innerWidth <= 860 }); // its connections light up, not fade
    trailChanged(id);
  }
  function collapseFile(id) { state.trail.open.delete(id); state.trail.uncapped?.delete(id); rowMarks.delete(id); trailChanged(); } // stays on the trail
  // Double-click: follow a file. Outside a trail it starts one; on the trail's edge it becomes the next step and the
  // earlier steps fold their connections away (the path stays); on an earlier step it goes back there and drops
  // the steps after it. "Show its connections" (menu) remains the additive way to open other directions.
  function followFile(id) {
    if (!byId.has(id) || offGraph(byId.get(id).type)) return;
    if (!state.trail || state.trail.core) { if (state.trail?.core) track('explore_start', { item_id: id, method: 'key_files' }); startTrail(id); return; }
    // the first file of a trail shows its connections (there is nothing to follow yet); after that, a double-click only
    // adds the file to the trail and leaves the screen as it is: showing its connections is a separate, explicit step
    // (right-click / long-press → "Show its connections"), so a busy file doesn't bury the trail. Going back to an
    // earlier step reopens that step's connections, as before.
    // Moving on folds every step's connections away, so the screen shows the path itself: the steps (and any file
    // pinned from search), with the links between them.
    const T = state.trail, i = T.steps.indexOf(id), wasShown = cy?.getElementById(id).nonempty() && !cy.getElementById(id).hasClass('hidden');
    if (i >= 0) { T.steps.length = i + 1; T.open = new Set([id]); }
    else {
      T.steps.push(id);
      T.open = T.steps.length === 1 ? new Set([id]) : new Set();
      T.uncapped?.clear(); rowMarks.clear();
    }
    T.pinned.delete(id);
    state.hiddenIds.delete(id);
    if (state.sel !== id) select(id, { from: 'trail', noPanel: window.innerWidth <= 860 });
    if (window.innerWidth <= 860) closePanel(); // phones: keep following in the graph; a single tap opens the card
    trailChanged(id);
    if (i < 0 && wasShown && cy) showNew(cy.nodes('.trail').not('.hidden')); // the path stays where it was; just keep it in view
  }
  function popStep(id) {
    const T = state.trail;
    if (T.steps.length === 1) return; // keep one file to explore from
    T.steps = T.steps.filter(x => x !== id);
    T.open.delete(id);
    trailChanged();
  }
  function exitTrail() { enterCore(); } // back to the key files
  function hideFile(id) {
    if (state.trail) {
      const T = state.trail;
      if (T.steps.length === 1 && T.steps[0] === id) return; // keep at least one file to explore from
      T.steps = T.steps.filter(x => x !== id);
      T.open.delete(id); T.pinned.delete(id);
    }
    state.hiddenIds.add(id);
    if (state.sel === id) select(null, { from: 'trail' });
    trailChanged();
  }
  const narrowScreen = () => matchMedia('(max-width: 860px)').matches;
  function renderTrailBar() {
    let bar = $('#trail-bar');
    if (!bar) { $('#view-graph').insertAdjacentHTML('beforeend', '<div class="trail-bar" id="trail-bar" hidden></div>'); bar = $('#trail-bar'); }
    const T = state.trail, nh = state.hiddenIds.size;
    $('#view-graph').classList.toggle('exploring', !!T);
    bar.hidden = !T && !nh && !state.full;
    if (bar.hidden) return;
    const hiddenNote = nh ? `<span class="tb-hidden">${nh} hidden · <button class="link" data-unhide>show</button></span>` : '';
    if (T?.core) {
      const stories = (EXPLORE.stories || []).filter(s => byId.has(s.steps[0]?.ids[0]));
      const starts = stories.length ? `<span class="tb-lbl tb-lbl-start">Start <span>a story</span></span>${stories.map(s => `<button class="tb-start" style="--c:${TYPES[byId.get(s.steps[0].ids[0]).type].color}" data-story-start="${esc(s.id)}" title="${esc(s.blurb || '')}">${esc(s.label)}</button>`).join('')}`
        : `<span class="tb-lbl">Start from</span>${EXPLORE.starts.filter(s => byId.has(s.id)).map(s => `<button class="tb-start" style="--c:${TYPES[byId.get(s.id).type].color}" data-core-start="${esc(s.id)}">${esc(s.label)}</button>`).join('')}`;
      bar.innerHTML = `<div class="tb-row tb-starts">${starts}</div>
        <div class="tb-row tb-tools"><span class="tb-hint">${narrowScreen() ? 'The key files · tap to read · double-tap to follow' : 'The key files of the story · click one to read it · double-click to follow its connections'}</span>${hiddenNote}</div>`;
      return;
    }
    if (!T) {
      bar.innerHTML = `<div class="tb-row tb-tools">${hiddenNote}<button class="btn small" data-core>◎ Back to the key files</button></div>`;
      return;
    }
    const story = T.story && storyById(T.story);
    const storyRows = story ? (() => {
      const st = story.steps[T.at], last = story.steps.length - 1;
      // a pager: ‹ 1 2 3 › — on the first step the left arrow becomes ✕ (back to the key files); no › on the last;
      // from the second step on, a ✕ after the pager closes the story from any step
      return `<div class="tb-row tb-story"><b class="tb-stitle">${esc(story.title)}</b><nav class="tb-pager" aria-label="Story steps">
        ${T.at > 0 ? `<button class="tb-arrow" data-story-at="${T.at - 1}" title="Previous step" aria-label="Previous step"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : `<button class="tb-arrow tb-close" data-trail-exit title="Back to the key files" aria-label="Close the story and go back to the key files"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`}
        <span class="tb-dots">${story.steps.map((x, i) => `<button class="tb-dot ${i === T.at ? 'on' : i < T.at ? 'done' : ''}" data-story-at="${i}" title="${esc(x.title)}" aria-label="Step ${i + 1}: ${esc(x.title)}">${i + 1}</button>`).join('')}</span>
        ${T.at < last ? `<button class="tb-arrow tb-next" data-story-at="${T.at + 1}" title="Next step" aria-label="Next step"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}</nav>
        ${T.at > 0 ? `<button class="tb-arrow tb-close tb-close-end" data-trail-exit title="Close the story (back to the key files)" aria-label="Close the story and go back to the key files"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : ''}</div>
        <div class="tb-row tb-caption"><div><b>${esc(st.title)}.</b> ${esc(st.text)}</div><div class="tb-files">${st.ids.filter(id => byId.has(id)).map(id => `<button class="tb-start tb-file" style="--c:${TYPES[byId.get(id).type].color}" data-trail-open="${esc(id)}" title="Open the file card">${esc(byId.get(id).name)}</button>`).join('')}</div></div>`;
    })() : '';
    const steps = T ? T.steps.map(id => `<span class="tb-step ${state.sel === id ? 'on' : ''} ${T.open.has(id) ? '' : 'closed'}" style="--c:${TYPES[byId.get(id).type].color}"><button class="tb-name" data-trail-open="${esc(id)}" title="Open the file card">${esc(byId.get(id).name)}</button>${T.steps.length > 1 ? `<button class="tb-x" data-trail-pop="${esc(id)}" title="Take off the trail" aria-label="Take off the trail">×</button>` : ''}</span>`).join('<span class="tb-sep">›</span>') : '';
    bar.innerHTML = `${storyRows}${T.steps.length ? `<div class="tb-row"><span class="tb-lbl">Trail</span>${steps}</div>` : ''}
      <div class="tb-row tb-tools">${story && !T.steps.length ? `<span class="tb-hint">${narrowScreen() ? 'Tap a file to read it · double-tap to follow it' : 'Click a file to read it · double-click to start a trail from it · ← → to move through the story · Esc to close it'}</span>` : ''}${T && T.steps.length && T.steps.length <= 2 ? `<span class="tb-hint">${narrowScreen() ? 'Tap to read · double-tap to add to the trail · hold to show its connections' : 'Click a file to read it · double-click to add it to the trail · right-click to show its connections'}</span>` : ''}
        ${hiddenNote}
        ${story ? '' : '<button class="btn small" data-trail-exit>◎ Back to the key files</button>'}</div>`; // a story has its own way back (breadcrumb)
  }
  $('#view-graph').addEventListener('click', e => {
    const op = e.target.closest('[data-trail-open]'); if (op) { select(op.dataset.trailOpen, { from: 'trail' }); return; }
    const pp = e.target.closest('[data-trail-pop]'); if (pp) { popStep(pp.dataset.trailPop); return; }
    if (e.target.closest('[data-trail-exit]')) { exitTrail(); return; }
    const ss = e.target.closest('[data-story-start]'); if (ss) { track('explore_start', { item_id: ss.dataset.storyStart, method: 'story' }); startStory(ss.dataset.storyStart); return; }
    const sa = e.target.closest('[data-story-at]'); if (sa) { storyStep(+sa.dataset.storyAt); return; }
    const cs = e.target.closest('[data-core-start]'); if (cs) { track('explore_start', { item_id: cs.dataset.coreStart, method: 'starting_point' }); exploreFrom(cs.dataset.coreStart); return; }
    if (e.target.closest('[data-core]')) { enterCore(); return; }
    if (e.target.closest('[data-unhide]')) { state.hiddenIds.clear(); trailChanged(null, { relayout: true }); return; }
  });

  // right-click (long-press on touch) menu on a file
  function openNodeMenu(id, pos) {
    closeNodeMenu();
    const e = byId.get(id), T = state.trail?.core ? null : state.trail;
    const items = [
      !T && ['explore', '◎ Explore from here'],
      // same as a double-click: add the file to the trail (a step already on the trail goes back to it)
      T && !T.steps.includes(id) && ['follow', '➜ Add to trail'],
      T && T.steps.includes(id) && T.steps[T.steps.length - 1] !== id && ['follow', '↩ Back to this step'],
      T && (T.open.has(id) ? ['collapse', '− Remove its connections'] : ['expand', '✚ Show its connections']),
      T?.capped?.get(id) && ['more', `✚ Show ${T.capped.get(id)} more connections`],
      !(T && T.steps.length === 1 && T.steps[0] === id) && ['hide', '⊘ Hide this file'],
      ['path', '⇢ Find a path to…'],
    ].filter(Boolean);
    const m = document.createElement('div');
    m.className = 'node-menu'; m.id = 'node-menu';
    m.innerHTML = `<div class="nm-title" style="--c:${TYPES[e.type].color}">${esc(e.name)}</div>${items.map(([k, l]) => `<button data-nm="${k}">${l}</button>`).join('')}`;
    m.dataset.id = id;
    $('#view-graph').appendChild(m);
    const g = $('#view-graph').getBoundingClientRect(), r = $('#cy').getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(r.left - g.left + pos.x, g.width - m.offsetWidth - 8))}px`;
    const tabBar = window.innerWidth <= 860 ? $('#views').getBoundingClientRect().top - g.top : g.height; // phones: stay above the bottom tab bar
    m.style.top = `${Math.max(8, Math.min(r.top - g.top + pos.y, tabBar - m.offsetHeight - 8))}px`;
  }
  function closeNodeMenu() { $('#node-menu')?.remove(); }
  $('#view-graph').addEventListener('click', e => {
    const b = e.target.closest('#node-menu [data-nm]'); if (!b) return;
    const id = $('#node-menu').dataset.id, k = b.dataset.nm;
    closeNodeMenu();
    if (k === 'explore') startTrail(id);
    else if (k === 'follow') followFile(id);
    else if (k === 'expand') expandFile(id);
    else if (k === 'collapse') collapseFile(id);
    else if (k === 'more') moreConnections(id);
    else if (k === 'hide') hideFile(id);
    else if (k === 'path') {
      select(id, { from: 'card' });
      if (k === 'path') setTimeout(() => { const q = $('#trace-q'); if (q) { q.scrollIntoView({ block: 'center', behavior: 'smooth' }); q.focus(); } }, 150);
    }
  });
  document.addEventListener('pointerdown', e => { if ($('#node-menu') && !e.composedPath().includes($('#node-menu'))) closeNodeMenu(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#node-menu')) { closeNodeMenu(); e.menuClosed = true; } });
  document.addEventListener('keydown', e => { // Escape closes a story (when no menu, card or field has it)
    if (e.key !== 'Escape' || e.menuClosed || state.view !== 'graph' || !state.trail?.story || state.sel || state.pair || e.target.closest('input, textarea, select, [contenteditable]')) return;
    exitTrail();
  });
  document.addEventListener('keydown', e => { // ← → move through a story
    if (state.view !== 'graph' || !state.trail?.story || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); storyStep(state.trail.at + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); storyStep(state.trail.at - 1); }
  });

  // Positions computed at build time (scripts/layout.mjs) for the default view and the full network
  const LAYOUT = window.KB_LAYOUT || null;
  function presetFor(eles) {
    if (!LAYOUT || state.showMentions || state.trail || state.hiddenIds.size) return null;
    const ids = eles.nodes().map(n => n.id());
    for (const pos of [LAYOUT.official, LAYOUT.all]) if (pos && ids.length === Object.keys(pos).length && ids.every(id => pos[id])) return pos;
    return null;
  }
  // a layout fits the whole graph; bring the selected file and its connections back into view afterwards
  // (an animated layout can still be moving the nodes when it reports done: tidy up once they have stopped)
  const whenStill = fn => cy.nodes().some(n => n.animated()) ? setTimeout(() => whenStill(fn), 60) : fn();
  // a file picked from search opens full width on desktop (as its own address does); collapsing it (⤡ or R) shows the
  // trail already started from it, with the file in the middle
  function readFromSearch() {
    if (!state.sel || state.reading) { if (state.sel) openPanel(state.sel); return; }
    state.reading = true; openPanel(state.sel); setHash({ replace: true });
  }
  // frame what a trail shows; a trail started from one file (search, a link, "Explore from here") keeps that file in the middle
  function frameTrail(instant = false) {
    const T = state.trail; if (!cy || !T) return;
    const root = !T.story && !T.core && T.steps.length === 1 ? cy.getElementById(T.steps[0]) : null;
    frameEles(cy.nodes().not('.hidden'), true, instant, root?.length && !root.hasClass('hidden') ? root : null);
  }
  const reframeSel = () => {
    if (state.view !== 'graph') { if (instantFrame) { instantFrame = false; fadeIn(); } return; }
    whenStill(() => {
      if (typeView()) orientCore(); // loose files are tiled by the layout, not pulled in
      else if (state.trail?.core) { pullInCore(); orientCore(); } else if (state.trail) pullOutliers();
      const instant = instantFrame; instantFrame = false;
      if (state.trail) setTimeout(() => { frameTrail(instant); if (instant) fadeIn(); }, instant ? 0 : 50);
      else { if (state.sel) setTimeout(() => frameHood(cy.getElementById(state.sel)), 50); if (instant) fadeIn(); }
    });
  };
  // files with no link among the key files (PURSUE, Rendlesham…) would float far off: set each loose group just
  // outside the main cluster, in the direction it already lies
  function pullInCore() {
    const comps = cy.elements().not('.hidden').components().sort((a, b) => b.nodes().length - a.nodes().length);
    if (comps.length < 2) return;
    const main = comps[0].nodes().boundingBox(), mx = (main.x1 + main.x2) / 2, my = (main.y1 + main.y2) / 2, gap = 30;
    cy.batch(() => comps.slice(1).forEach(c => {
      const ns = c.nodes(), b = ns.boundingBox(), cx = (b.x1 + b.x2) / 2, cyy = (b.y1 + b.y2) / 2;
      let dx = cx - mx, dy = cyy - my; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      // distance from the main centre to its box edge along that direction, plus half the group and a gap
      const t = Math.min(Math.abs(dx) > 1e-6 ? (main.w / 2) / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? (main.h / 2) / Math.abs(dy) : Infinity);
      const reach = t + (Math.abs(dx) * b.w + Math.abs(dy) * b.h) / 2 + gap, tx = mx + dx * reach, ty = my + dy * reach;
      ns.forEach(n => { const p = n.position(); n.position({ x: p.x + tx - cx, y: p.y + ty - cyy }); });
    }));
  }
  // a trail's layout can leave a file or two far out on a long spoke, which forces the zoom so low that no label
  // reads: bring any file more than 1.7× the median distance from the centre back in to 1.4×
  function pullOutliers() {
    const nodes = cy.nodes().not('.hidden');
    if (nodes.length < 6) return;
    const head = cy.getElementById(state.trail.steps[state.trail.steps.length - 1]);
    const bb = nodes.boundingBox(), c = head.length && !head.hasClass('hidden') ? head.position() : { x: (bb.x1 + bb.x2) / 2, y: (bb.y1 + bb.y2) / 2 };
    const d = nodes.map(n => Math.hypot(n.position('x') - c.x, n.position('y') - c.y)).sort((a, b) => a - b);
    const typical = d[Math.floor(d.length / 2)], limit = 1.7 * typical;
    if (!typical) return;
    cy.batch(() => nodes.forEach(n => {
      const p = n.position(), dist = Math.hypot(p.x - c.x, p.y - c.y);
      if (dist > limit) n.position({ x: c.x + (p.x - c.x) * typical * 1.4 / dist, y: c.y + (p.y - c.y) * typical * 1.4 / dist });
    }));
  }
  // the key-files map fills a phone (tall) or a desktop (wide) screen better when its long side matches: turn it 90°
  function orientCore() {
    const nodes = cy.nodes().not('.hidden'), bb = nodes.boundingBox(), { w, h } = viewArea();
    if ((bb.w > bb.h) === (w > h) || Math.abs(bb.w - bb.h) < 0.05 * Math.max(bb.w, bb.h)) return;
    const cx = (bb.x1 + bb.x2) / 2, cyy = (bb.y1 + bb.y2) / 2;
    cy.batch(() => nodes.forEach(n => { const p = n.position(); n.position({ x: cx + (p.y - cyy), y: cyy - (p.x - cx) }); }));
  }
  // instant: a fresh map (the key files, a new trail) is laid out in one go, framed without moving the camera, and
  // faded in, instead of flying in from wherever its raw coordinates fall before it is framed
  let instantFrame = false;
  const hideGraph = () => { if (!cy) return; const c = cy.container(); c.style.transition = 'none'; c.style.opacity = 0; };
  const fadeIn = () => { const c = cy.container(); requestAnimationFrame(() => { c.style.transition = 'opacity .25s ease'; c.style.opacity = 1; }); };
  function layoutGraph(animate, { fresh = false, instant = false } = {}) {
    if (!cy) return;
    rowMarks.clear(); // a full layout moves everything: the rows and their labels are gone
    cy.resize(); // the side panel may have just opened or closed
    if (instant) { instantFrame = true; const c = cy.container(); c.style.transition = 'none'; c.style.opacity = 0; }
    const eles = cy.elements().not('.hidden');
    const preset = !fresh && presetFor(eles);
    if (preset) {
      eles.layout({ name: 'preset', positions: n => ({ x: preset[n.id()][0], y: preset[n.id()][1] }), fit: true, padding: 40, animate: !!animate, animationDuration: 500 })
        .one('layoutstop', reframeSel).run();
      return;
    }
    // first draw of a filtered view: start from the precomputed full-network positions so the force layout settles fast
    // (the key files always start from there too, so their map is the same every time)
    const core = !!state.trail?.core, seeded = (core || (!animate && !fresh)) && LAYOUT?.all;
    if (seeded) cy.batch(() => eles.nodes().forEach(n => { const p = LAYOUT.all[n.id()]; if (p) n.position({ x: p[0], y: p[1] }); }));
    eles.layout(hasFcose ? {
      name: 'fcose', quality: seeded ? 'default' : 'proof', randomize: !animate && !seeded, animate: !!animate, animationDuration: 700, fit: !state.trail, padding: 40, // a trail is framed afterwards, in the area left of the panel
      nodeRepulsion: n => 9000, idealEdgeLength: ed => (ed.data('kind') === 'mention' ? 160 : 75), edgeElasticity: () => 0.4,
      gravity: 0.3, gravityRangeCompound: 1.5, numIter: 3000, nodeSeparation: 90, packComponents: true, tile: true,
      tilingPaddingVertical: 38, tilingPaddingHorizontal: 90, // room for two-line labels on unconnected nodes
      ...(typeView() ? {} : state.trail?.core ? CORE_SPACING : state.trail ? { ...TRAIL_SPACING, gravity: 0.15 } : {}), // exploring: fewer files, so give each one room
    } : {
      name: 'cose', animate: animate ? 'end' : false, animationDuration: 600, randomize: !animate, fit: true, padding: 40,
      nodeRepulsion: () => 14000, idealEdgeLength: () => 70, edgeElasticity: () => 80, gravity: 0.35, numIter: 1600,
    }).one('layoutstop', reframeSel).run();
  }
  // Frame a selected file and its connections, unless they're already comfortably in view. The canvas may run
  // under the side panel, so "in view" means left of the panel.
  function frameHood(n) {
    if (!cy || n.removed() || n.hasClass('hidden')) return;
    frameEles(n.closedNeighborhood().nodes().not('.hidden'));
  }
  // centre: a node to keep in the middle of the view (a trail just started from one file); the frame then becomes
  // the smallest box centred on it that still holds everything
  function frameEles(hood, always = false, instant = false, centre = null) {
    if (!cy || !hood.length) return;
    const { w, h } = viewArea();
    const rb = hood.renderedBoundingBox(), m = 24, pad = 40;
    let bb = hood.boundingBox();
    if (centre?.length) {
      const c = centre.position(), dx = Math.max(c.x - bb.x1, bb.x2 - c.x), dy = Math.max(c.y - bb.y1, bb.y2 - c.y);
      bb = { x1: c.x - dx, x2: c.x + dx, y1: c.y - dy, y2: c.y + dy, w: 2 * dx, h: 2 * dy };
    }
    // room taken by the trail bar (top) and the legend (bottom)
    const cr = cy.container().getBoundingClientRect(), tb = $('#trail-bar'), lg = $('#legend');
    const top = tb && !tb.hidden ? Math.max(pad, tb.getBoundingClientRect().bottom - cr.top + 16) : pad;
    const bottom = lg && lg.offsetParent ? Math.max(pad, cr.bottom - lg.getBoundingClientRect().top + 12) : pad;
    const ah = Math.max(120, h - top - bottom);
    const z = Math.min(1.4, Math.max(state.trail ? 0.45 : 0.3, Math.min((w - 2 * pad) / Math.max(bb.w, 1), ah / Math.max(bb.h, 1))));
    // leave it alone when it's in view and big enough to read
    if (!always && rb.x1 >= m && rb.x2 <= w - m && rb.y1 >= top && rb.y2 <= h - bottom && cy.zoom() >= z * 0.6) return;
    const view = { zoom: z, pan: { x: w / 2 - z * (bb.x1 + bb.x2) / 2, y: top + ah / 2 - z * (bb.y1 + bb.y2) / 2 } };
    cy.stop(true); // a camera move still under way (e.g. the first draw's) would pull the view back
    if (instant) cy.viewport(view); else cy.animate(view, { duration: 450 });
  }
  let noFrame = false; // set while handling a click on a node in the graph
  function highlight(id, hover = false) {
    if (!cy) return;
    if (id && !cy.getElementById(id).length && offGraph(byId.get(id)?.type)) id = graphAnchor(id); // an off-graph file lights up the file it belongs to
    cy.batch(() => {
      cy.elements().removeClass('faded hl');
      if (!id) return;
      const n = cy.getElementById(id);
      if (!n.length || n.hasClass('hidden')) return;
      const hood = n.closedNeighborhood().not('.hidden');
      cy.elements().not(hood).addClass('faded');
      hood.edges().addClass('hl');
      hood.nodes().addClass('hl');
    });
    if (!hover) {
      cy.nodes().unselect();
      const n = cy.getElementById(id);
      if (n.length && !n.hasClass('hidden')) {
        n.select();
        if (!state.trail && !noFrame) requestAnimationFrame(() => frameHood(n)); // after the panel has opened and the canvas has its new size
      }
    }
  }

  // ───────────── timeline ─────────────
  // The Timeline has four readings, picked by the chips above the list: everything (what the side filters let through),
  // Congress (hearings, legislation and members' events, newest first, each hearing with its witnesses and moments),
  // official documents and releases, and incidents. The address records the choice: /timeline?view=congress.
  const TL_VIEWS = [['all', 'Everything'], ['congress', 'Congress'], ['releases', 'Documents & releases'], ['incidents', 'Incidents']];
  const tlFromUrl = () => { const v = new URLSearchParams(location.search).get('view'); return TL_VIEWS.some(x => x[0] === v) ? v : 'all'; };
  let tlView = tlFromUrl();
  // Order: oldest first, or the latest first. The visitor's choice is remembered (a setting, not a filter); until they
  // choose, the Congress tracker reads from the latest back and the rest from the beginning.
  let tlNewest = store.get('tlNewest', null);
  const tlNewestFirst = () => tlNewest ?? true; // newest first in every reading (the owner's choice, 23 November) until the visitor picks an order, which is kept
  const foldedInHearing = e => adj.get(e.id).some(x => x.dir === 'out' && ['submitted to', 'transcript of'].includes(x.label)); // statements and transcripts show on the hearing's card
  const TL_PICK = {
    congress: e => (e.type === 'hearing' && !/citizen/.test(e.id)) || (['event', 'document'].includes(e.type) && e.tags.includes('congress') && !foldedInHearing(e)),
    releases: e => (e.type === 'document' && !foldedInHearing(e)) || (e.type === 'event' && /^ev-pursue-release/.test(e.id)),
    incidents: e => e.type === 'incident',
  };
  function hearingCard(e) {
    const into = adj.get(e.id).filter(x => x.dir === 'in');
    const witnesses = [...new Set(into.filter(x => x.label === 'testified at').map(x => x.other))].filter(id => byId.get(id)?.type === 'person');
    const members = new Set(into.filter(x => /questioned|spoke at|chaired/.test(x.label)).map(x => x.other)).size;
    const rec = into.map(x => x.label === 'recording of' && byId.get(x.other)).find(v => v?.type === 'video');
    const ms = (momentsFor.get(e.id) || []).slice().sort((a, b) => (b.hi ? 1 : 0) - (a.hi ? 1 : 0) || a.t - b.t).slice(0, 3);
    const link = e.links?.[0];
    return `${witnesses.length ? `<div class="tl-who"><span class="tl-lbl">Witnesses</span>${witnesses.slice(0, 8).map(id => chip(id)).join('')}${members ? `<span class="tl-lbl">· ${members} member${members > 1 ? 's' : ''} on file</span>` : ''}</div>` : ''}
      ${ms.length ? `<div class="tl-moments">${ms.map(m => `<div class="moment"><button class="ts" data-play="${m.video}@${m.t}">▶ ${fmtT(m.t)}</button><div>${esc(m.text)}</div></div>`).join('')}</div>` : ''}
      <div class="tl-links">${rec ? `<button class="btn small primary" data-play="${rec.id}@0">▶ Recording${rec.moments?.length ? ` · ${rec.moments.length} moments` : ''}</button>` : ''}<a class="btn small" href="${hrefOf(e.id)}" data-goto="${esc(e.id)}">Open the file</a>${link ? `<a class="btn small" href="${esc(link.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Official record ↗</a>` : ''}</div>`;
  }
  function renderTimeline() {
    const newest = tlNewestFirst();
    // phones: the readings fold into a dropdown, so the order button shares their row
    const chips = `<div class="tl-bar"><div class="tl-views" role="tablist" aria-label="What the timeline shows">${TL_VIEWS.map(([k, l]) => `<button role="tab" aria-selected="${k === tlView}" class="chip ${k === tlView ? 'on' : ''}" data-tl-view="${k}">${l}</button>`).join('')}</div>
      <select class="tl-pick" aria-label="What the timeline shows">${TL_VIEWS.map(([k, l]) => `<option value="${k}"${k === tlView ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <button class="tl-order" data-tl-order aria-label="${newest ? 'Newest first: switch to oldest first' : 'Oldest first: switch to newest first'}" title="${newest ? 'Newest first' : 'Oldest first'}: tap to reverse (remembered on this device)"><span class="tl-arrows" aria-hidden="true"><i class="${newest ? '' : 'on'}">↑</i><i class="${newest ? 'on' : ''}">↓</i></span><span class="tl-order-l">${newest ? 'Newest first' : 'Oldest first'}</span></button></div>`;
    const pick = TL_PICK[tlView], today = isoToday();
    // videos (upload dates) and people (birth dates) aren't events: they appear through the events they're part of
    const items = (pick ? ents.filter(e => e.y0 && pick(e) && !(state.credibleOnly && e.cred === 'outside') && !(state.hideExplained && resolved(e)))
      : ents.filter(e => e.y0 && !OFF_TIMELINE.has(e.type) && visible.has(e.id))).sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.name.localeCompare(b.name));
    if (newest) items.reverse();
    if (!items.length) { $('#timeline').innerHTML = chips + '<p class="muted" style="padding:24px 0">Nothing dated matches the current filters. <button class="link" data-clear-filters>Show everything</button></p>'; return; }
    const groups = new Map();
    for (const e of items) { const d = Math.floor(e.y0 / 10) * 10; if (!groups.has(d)) groups.set(d, []); groups.get(d).push(e); }
    const intro = tlView === 'congress' ? `<p class="tl-intro">Hearings, legislation and members' events on file. Each hearing lists its witnesses, its strongest moments and the official record.</p>` : '';
    $('#timeline').innerHTML = chips + intro + [...groups].map(([d, list]) => `
      <div class="tl-decade">${d}s <small>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</small></div>
      <div class="tl-items">${list.map(e => `
        <div class="tl-item ${state.sel === e.id ? 'sel' : ''}${tlView === 'congress' && e.type === 'hearing' ? ' tl-rich' : ''}" data-goto="${e.id}" style="--c:${TYPES[e.type].color}">
          <div class="tl-date">${esc(fmtRange(e))}${String(e.date) > today ? '<em class="lt-tag up">upcoming</em>' : ''}</div>
          <div><div><span class="tl-type">${TYPES[e.type].label}</span><span class="tl-name">${esc(e.name)}</span></div>
          <div class="tl-desc">${esc([e.place?.name, e.facts?.[0]?.text].filter(Boolean).join(' — '))}</div>
          ${tlView === 'congress' && e.type === 'hearing' ? hearingCard(e) : ''}</div>
        </div>`).join('')}</div>`).join('') + siteFoot('footer');
  }
  $('#timeline').addEventListener('click', e => {
    if (e.target.closest('[data-tl-order]')) {
      tlNewest = !tlNewestFirst(); store.set('tlNewest', tlNewest);
      track('filter_change', { view: 'timeline', timeline_order: tlNewest ? 'newest' : 'oldest' });
      renderTimeline(); $('#timeline').scrollTop = 0; return;
    }
    const b = e.target.closest('[data-tl-view]'); if (b) setTlView(b.dataset.tlView);
  });
  $('#timeline').addEventListener('change', e => { if (e.target.matches('.tl-pick')) setTlView(e.target.value); });
  function setTlView(v) {
    tlView = v;
    history.replaceState(history.state, '', tlView === 'all' ? '/timeline' : `/timeline?view=${tlView}`);
    track('filter_change', { view: 'timeline', timeline_view: tlView });
    renderTimeline(); renderFilterNote(); $('#timeline').scrollTop = 0;
  }

  // ───────────── world map ─────────────
  let map = null, mapLayer = null, tileLayer = null, mapFitted = false;
  const mapMarkers = new Map(); // file id → its dot, so search and selection can find it
  const isDark = () => document.documentElement.dataset.theme !== 'light';
  function setTiles() {
    if (!map) return;
    if (tileLayer) tileLayer.remove();
    tileLayer = L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${isDark() ? 'World_Dark_Gray_Base' : 'World_Light_Gray_Base'}/MapServer/tile/{z}/{y}/{x}`, {
      attribution: 'Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors', maxZoom: 16,
    }).addTo(map);
  }
  function renderMap() {
    if (!window.L) {
      if (!window.loadLib) { $('#map').innerHTML = '<p class="muted" style="padding:24px">Map library failed to load (offline?).</p>'; return; }
      window.loadLib('map').then(() => { if (state.view === 'map') renderMap(); }, () => { $('#map').innerHTML = '<p class="muted" style="padding:24px">Map library failed to load (offline?).</p>'; });
      return;
    }
    if (!map) {
      map = L.map('map', { worldCopyJump: true, zoomControl: true }).setView([32, -40], 3);
      setTiles();
      mapLayer = L.layerGroup().addTo(map);
    }
    map.invalidateSize();
    mapLayer.clearLayers();
    mapMarkers.clear();
    const pts = ents.filter(e => e.place && visible.has(e.id));
    const seen = new Map();
    const markers = [];
    for (const e of pts) {
      const key = e.place.lat.toFixed(3) + ',' + e.place.lng.toFixed(3);
      const i = seen.get(key) || 0; seen.set(key, i + 1);
      const ang = i * 2.4, r = i ? 0.004 * Math.sqrt(i) * 6 : 0;
      const ll = [e.place.lat + r * Math.sin(ang), e.place.lng + r * Math.cos(ang)];
      const m = L.circleMarker(ll, {
        radius: e.type === 'incident' ? 8 : 6, color: isDark() ? '#0d1015' : '#ffffff', weight: 1.5,
        fillColor: TYPES[e.type].color, fillOpacity: e.cred === 'outside' ? 0.45 : 0.95,
      }).bindTooltip(`<b>${esc(e.name)}</b><br><span class="muted">${esc(TYPES[e.type].label)} · ${esc(fmtRange(e) || e.place.name)}</span>`, { direction: 'top', offset: [0, -6] });
      m.on('click', () => select(e.id, { from: 'map' }));
      m.addTo(mapLayer);
      markers.push(m);
      mapMarkers.set(e.id, m);
    }
    markMapSel();
    if (!mapFitted && markers.length) {
      // a tall phone screen would show the whole world as a thin strip between blank bands: open on the United States,
      // where most incidents are, filling the screen (pan or search for the rest); wider screens fit every marker
      if (innerHeight > innerWidth * 1.2) map.fitBounds([[22, -126], [50, -66]]);
      else map.fitBounds(L.featureGroup(markers).getBounds().pad(0.1));
      mapFitted = true;
    }
  }

  // the open file's dot stands out: larger, with an accent ring, drawn on top
  let mapSelId = null;
  function markMapSel() {
    const prev = mapMarkers.get(mapSelId);
    if (prev) prev.setStyle({ radius: byId.get(mapSelId)?.type === 'incident' ? 8 : 6, color: isDark() ? '#0d1015' : '#ffffff', weight: 1.5 });
    mapSelId = state.sel;
    const m = mapMarkers.get(state.sel);
    if (m) { m.setStyle({ radius: 12, color: css('--accent'), weight: 3 }); m.bringToFront(); }
  }
  // from search on the World page: fly to the file's dot and open it, rather than leaving for Explore
  function showOnMap(id) {
    const m = mapMarkers.get(id);
    if (!map || !m) return false;
    map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 6), { duration: 0.8 });
    select(id, { from: 'search' });
    map.once('moveend', () => m.openTooltip());
    return true;
  }

  // ───────────── index ─────────────
  function renderIndex() {
    const q = $('#iq').value.trim().toLowerCase();
    const items = ents.filter(e => (visible.has(e.id) || e.type === 'news') && (!q || searchText(e).includes(q)));
    $('#iq-count').textContent = `${items.length} of ${ents.length}`;
    $('#index').innerHTML = allTypes.map(t => {
      const list = items.filter(e => e.type === t).sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) return '';
      return `<div class="ix-group"><h3><i style="background:${TYPES[t].color}"></i>${TYPES[t].plural} <span class="muted">${list.length}</span></h3>
        <div class="ix-grid">${list.map(e => `<div class="card ${e.cred === 'outside' ? 'outside' : ''}" data-goto="${e.id}">
          <div class="t">${esc(e.name)}</div><div class="s">${esc(subtitle(e))}</div></div>`).join('')}</div></div>`;
    }).join('') || '<p class="muted">No matches.</p>';
    const recs = ents.filter(e => e.type === 'record' && (!q || searchText(e).includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    if (recs.length) $('#index').insertAdjacentHTML('beforeend', `<details class="ix-group ix-records" ${q ? 'open' : ''}><summary><h3><i style="background:${TYPES.record.color}"></i>${TYPES.record.plural} <span class="muted">${recs.length}</span></h3></summary>
      <div class="ix-grid">${recs.map(e => `<div class="card" data-goto="${e.id}"><div class="t">${esc(e.name)}</div><div class="s">${esc(subtitle(e))}</div></div>`).join('')}</div></details>`);
  }
  $('#iq').addEventListener('input', renderIndex);

  // ───────────── Amazon links for books ─────────────
  // The visitor's local Amazon store (country from the Netlify edge function), defaulting to amazon.com.
  // To earn referral fees later, put your Amazon Associates tag for each store in AMAZON_TAGS
  // (e.g. { com: 'yourtag-20', 'co.uk': 'yourtag-21' }) and add the required disclosure to about/privacy.
  const AMAZON_STORE = { US: 'com', GB: 'co.uk', IE: 'co.uk', DE: 'de', AT: 'de', CH: 'de', IT: 'it', FR: 'fr', BE: 'com.be', ES: 'es', NL: 'nl', SE: 'se', PL: 'pl', CA: 'ca', AU: 'com.au', NZ: 'com.au', JP: 'co.jp', IN: 'in', BR: 'com.br', MX: 'com.mx', SG: 'sg', AE: 'ae', SA: 'sa', TR: 'com.tr', EG: 'eg' };
  const AMAZON_TAGS = {};
  function amazonLink(isbn) {
    const digits = String(isbn || '').replace(/[^0-9X]/gi, '');
    if (!digits) return null;
    const store = AMAZON_STORE[window.VISITOR_COUNTRY] || 'com';
    const tag = AMAZON_TAGS[store] ? `tag=${encodeURIComponent(AMAZON_TAGS[store])}` : '';
    let url;
    if (digits.length === 13 && digits.startsWith('978')) {
      // ISBN-13 (978) → ISBN-10, which Amazon uses as the product id
      const s9 = digits.slice(3, 12);
      const c = (11 - [...s9].reduce((a, d, i) => a + (10 - i) * +d, 0) % 11) % 11;
      url = `https://www.amazon.${store}/dp/${s9}${c === 10 ? 'X' : c}`;
    } else url = `https://www.amazon.${store}/s?k=${digits}`; // 979 ISBNs have no ISBN-10: search by ISBN
    return { url: url + (tag ? (url.includes('?') ? '&' : '?') + tag : ''), store: `amazon.${store}` };
  }

  // ───────────── facet lists (the Latest and Videos side panels) ─────────────
  // Rows like Types, with the same gestures: click toggles a row; double-click (or hold) shows only that row, and
  // doing it again on the only row shows them all. `sel` is the Set of keys switched on.
  const facetRows = (items, sel) => items.map(it => `
      <label class="f-type ${sel.has(it.k) ? '' : 'off'}" data-fk="${esc(it.k)}" title="Click to toggle · double-click to show only this">
        <span class="sw" style="background:${it.color || 'var(--muted)'}"></span>${esc(it.label)}<span class="n">${it.n}</span>
      </label>`).join('');
  function bindFacet(el, get, set) { // get() → { sel, all }; set(newSel)
    let last = { k: null, at: 0, before: null }, timer = null, start = null, suppress = false, down = 0;
    el.addEventListener('pointerdown', e => {
      const r = e.target.closest('[data-fk]'); if (!r || e.button > 0) return;
      start = { x: e.clientX, y: e.clientY }; down = e.timeStamp; clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null; suppress = true; navigator.vibrate?.(12); last = { k: null, at: 0, before: null };
        const { sel, all } = get(), k = r.dataset.fk;
        set(sel.size === 1 && sel.has(k) ? new Set(all) : new Set([k]));
      }, 500);
    });
    const cancel = e => { if (timer && (e.type !== 'pointermove' || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10)) { clearTimeout(timer); timer = null; } };
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'pointermove']) el.addEventListener(ev, cancel);
    el.addEventListener('contextmenu', e => { if (e.target.closest('[data-fk]')) e.preventDefault(); });
    el.addEventListener('click', e => {
      const r = e.target.closest('[data-fk]'); if (!r) return;
      e.preventDefault();
      if (suppress) { suppress = false; return; }
      const k = r.dataset.fk, now = down || e.timeStamp, { sel, all } = get();
      if (last.k === k && now - last.at < 400) { // judge by the selection before the first click of the pair
        const b = last.before; last = { k: null, at: 0, before: null };
        set(b.size === 1 && b.has(k) ? new Set(all) : new Set([k]));
      } else {
        last = { k, at: now, before: new Set(sel) };
        const n = new Set(sel); n.has(k) ? n.delete(k) : n.add(k); set(n);
      }
    });
  }

  // ───────────── Latest ─────────────
  // What happened recently (by event `date`) and what is new to the archive (by `added`, older material).
  // Keep LATEST in sync with scripts/pages.mjs (server pages and the RSS feed use the same rules).
  const LATEST = { types: ['news', 'video', 'hearing', 'document', 'incident', 'event', 'film', 'book'], windowDays: 90, upcomingDays: 60, addedDays: 60, baseline: '2026-10-17' };
  const LATEST_CATS = [
    ['all', 'All'], ['hearings', 'Hearings & legislation'], ['interviews', 'Interviews & podcasts'], ['statements', 'Statements & posts'],
    ['releases', 'Official releases'], ['research', 'Research & analysis'], ['incidents', 'Incidents'], ['press', 'In the press'], ['media', 'Books & films'],
  ];
  const isoToday = () => new Date().toISOString().slice(0, 10);
  // the visitor's own date (the home page's "On this day"; index.html's inline script picks its block the same way)
  const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  // days between a date's anniversary and today, across New Year too (30 Dec is 3 days from 2 Jan)
  const annivGap = (date, today) => { const y = +today.slice(0, 4), ms = Date.parse(today); return Math.min(...[y - 1, y, y + 1].map(k => Math.abs(Date.parse(k + date.slice(4)) - ms) / 864e5)); };
  const dayOffset = (iso, days) => new Date(Date.parse(iso) + days * 864e5).toISOString().slice(0, 10);
  const dateEnd = d => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : /^\d{4}-\d{2}$/.test(d) ? new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).toISOString().slice(0, 10) : null;
  const recordingOf = v => adj.get(v.id).find(x => x.dir === 'out' && x.label === 'recording of' && ['hearing', 'event', 'news'].includes(byId.get(x.other)?.type))?.other;
  function latestCat(e) {
    if (e.type === 'news') return { hearing: 'hearings', legislation: 'hearings', interview: 'interviews', podcast: 'interviews', statement: 'statements', post: 'statements', release: 'releases', research: 'research', incident: 'incidents', event: 'releases', article: 'press' }[e.kind] || 'press';
    if (e.type === 'hearing') return 'hearings';
    if (e.type === 'video') return recordingOf(e) ? 'hearings' : 'interviews';
    if (e.type === 'document' || e.type === 'event') return 'releases';
    if (e.type === 'incident') return 'incidents';
    return 'media';
  }
  function latestData() {
    const today = isoToday();
    const from = dayOffset(today, -LATEST.windowDays), until = dayOffset(today, LATEST.upcomingDays), since = dayOffset(today, -LATEST.addedDays);
    let recent = ents.filter(e => !e.noLatest && LATEST.types.includes(e.type) && e.date && dateEnd(e.date) && dateEnd(e.end || e.date) >= from && e.date <= until)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.added).localeCompare(String(a.added)));
    // a hearing and its recording (or transcript) make one card: the hearing, with the recording's play button
    const ids = new Set(recent.map(e => e.id));
    const folded = new Map(); // hearing id → recording video
    recent = recent.filter(e => {
      const parent = e.type === 'video' ? recordingOf(e) : e.type === 'document' ? adj.get(e.id).find(x => x.dir === 'out' && x.label === 'transcript of')?.other : null;
      if (parent && ids.has(parent)) { if (e.type === 'video' && !folded.has(parent)) folded.set(parent, e); return false; }
      return true;
    });
    // featured entries (frontmatter `featured: <until date>`) are pinned above the dated list
    const featured = ents.filter(e => !e.noLatest && e.featured && e.featured >= today).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    recent = recent.filter(e => !featured.includes(e));
    const inRecent = new Set([...recent, ...featured].map(e => e.id));
    const added = ents.filter(e => !e.noLatest && !inRecent.has(e.id) && !folded.has(e.id) && !['record', 'source'].includes(e.type) && e.added >= since && e.added > LATEST.baseline)
      .sort((a, b) => String(b.added).localeCompare(String(a.added)) || a.name.localeCompare(b.name));
    return { featured, recent, added, folded, today };
  }
  // people on a card: those linked to it (featured, speaking, quoted), official sources first
  function latestPeople(e) {
    const ids = new Set();
    for (const x of adj.get(e.id)) if (x.kind !== 'mention' && byId.get(x.other)?.type === 'person') ids.add(x.other);
    for (const m of e.moments || []) if (m.speaker) ids.add(m.speaker);
    return [...ids].map(id => byId.get(id)).sort((a, b) => (a.cred === 'credible' ? 0 : 1) - (b.cred === 'credible' ? 0 : 1)).slice(0, 6);
  }
  const latestSummary = e => {
    const t = (e.bio || e.body ? new DOMParser().parseFromString(e.bio || e.body, 'text/html').body.textContent : '').replace(/\s+/g, ' ').trim() || e.facts[0]?.text || (e.moments || []).slice(0, 2).map(m => m.text).join(' ') || '';
    return t.length > 260 ? t.slice(0, 257).replace(/\s+\S*$/, '') + '…' : t;
  };
  // "new since your last visit": the previous visit's date, read once per page load
  const LATEST_SEEN = store.get('latestSeen', null);
  // side-panel filters: the types (LATEST_CATS) and when (upcoming, the last 90 days, newly filed older material)
  const LT_CAT_KEYS = LATEST_CATS.map(([k]) => k).filter(k => k !== 'all');
  const LT_CAT_COLOR = { hearings: TYPES.hearing.color, interviews: TYPES.video.color, statements: TYPES.person.color, releases: TYPES.document.color, research: TYPES.concept.color, incidents: TYPES.incident.color, press: TYPES.source.color, media: TYPES.book.color };
  const LT_WHEN_KEYS = ['upcoming', 'recent', 'added'];
  let ltCats = new Set(LT_CAT_KEYS), ltWhen = new Set(LT_WHEN_KEYS), latestShowAll = false;
  const ltFiltered = () => ltCats.size < LT_CAT_KEYS.length || ltWhen.size < LT_WHEN_KEYS.length;
  // a pinned entry says why it is there: an anniversary ("22 years ago this week") or simply featured
  function pinLabel(e, today) {
    const d = String(e.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d.slice(0, 4) >= today.slice(0, 4)) return 'featured';
    const years = +today.slice(0, 4) - +d.slice(0, 4), gap = annivGap(d, today), ago = years === 1 ? '1 year ago' : `${years} years ago`;
    return gap < 1 ? `on this day, ${ago}` : gap <= 7 ? `${ago} this week` : 'featured';
  }
  function renderLatest() {
    const { featured, recent, added, folded, today } = latestData();
    const isNew = e => LATEST_SEEN && e.added > LATEST_SEEN;
    const whenOf = e => (e.date > today ? 'upcoming' : 'recent');
    const items = [...featured, ...recent];
    // faceted counts: each list is counted against the other list's selection
    const catN = new Map(LT_CAT_KEYS.map(k => [k, 0])), whenN = new Map(LT_WHEN_KEYS.map(k => [k, 0]));
    for (const e of items) {
      if (ltWhen.has(whenOf(e))) catN.set(latestCat(e), catN.get(latestCat(e)) + 1);
      if (ltCats.has(latestCat(e))) whenN.set(whenOf(e), whenN.get(whenOf(e)) + 1);
    }
    whenN.set('added', added.length);
    const present = new Set(items.map(latestCat));
    $('#lt-types').innerHTML = facetRows(LT_CAT_KEYS.filter(k => present.has(k)).map(k => ({ k, label: LATEST_CATS.find(c => c[0] === k)[1], n: catN.get(k), color: LT_CAT_COLOR[k] })), ltCats);
    $('#lt-when').innerHTML = facetRows([
      { k: 'upcoming', label: 'Upcoming', n: whenN.get('upcoming'), color: 'var(--claimed)' },
      { k: 'recent', label: `Last ${LATEST.windowDays} days`, n: whenN.get('recent'), color: 'var(--accent)' },
      { k: 'added', label: 'Newly filed, from the record', n: whenN.get('added'), color: 'var(--muted)' },
    ], ltWhen);
    $('#lt-types-clear').hidden = ltCats.size === LT_CAT_KEYS.length;
    $('#lt-when-clear').hidden = ltWhen.size === LT_WHEN_KEYS.length;
    const list = items.filter(e => ltCats.has(latestCat(e)) && ltWhen.has(whenOf(e)));
    // the filter line: name the smaller side ("only X" or "everything except X")
    const catName = k => LATEST_CATS.find(c => c[0] === k)[1], whenName = k => ({ upcoming: 'upcoming', recent: `the last ${LATEST.windowDays} days`, added: 'newly filed' })[k];
    const sayFilter = (keys, sel, name) => { const onK = keys.filter(k => sel.has(k)), offK = keys.filter(k => !sel.has(k)); return !offK.length ? null : !onK.length ? 'nothing' : onK.length <= offK.length ? 'only ' + onK.map(name).join(', ') : 'all except ' + offK.map(name).join(', '); };
    const on = [sayFilter(LT_CAT_KEYS.filter(k => present.has(k)), ltCats, catName), sayFilter(LT_WHEN_KEYS, ltWhen, whenName)].filter(Boolean);
    const card = e => {
      const rec = e.type === 'video' ? e : folded.get(e.id);
      const late = e.added && dateEnd(e.date) && e.added > dayOffset(dateEnd(e.date), 3);
      const kind = e.type === 'news' ? NEWS_KIND[e.kind]?.label || e.kind : TYPES[e.type].label;
      const people = latestPeople(e);
      const pinned = featured.includes(e);
      const cover = !rec && e.cover ? `<div class="lt-thumb lt-cover" data-goto="${esc(e.id)}"><img src="${esc(e.cover)}" alt="Cover of ${esc(e.name)}" loading="lazy"></div>`
        : !rec && e.image ? `<div class="lt-thumb lt-image" data-goto="${esc(e.id)}" title="${esc(e.imageCaption || '')}"><img src="${esc(e.image)}" alt="${esc(e.imageCaption || e.name)}" loading="lazy"></div>` : '';
      return `<article class="lt-card ${isNew(e) ? 'is-new' : ''} ${pinned ? 'is-featured' : ''}" style="--c:${TYPES[e.type].color}" data-file="${esc(e.id)}">${cover}
        ${rec ? `<div class="lt-thumb" data-play="${rec.id}@0" title="Play"><img src="${vthumb(rec)}" alt="" loading="lazy"><span class="wplay">▶</span>${rec.duration ? `<span class="wdur">${fmtDur(rec.duration)}</span>` : ''}</div>` : ''}
        <div class="lt-body">
          <div class="lt-kicker"><span class="lt-date">${esc(fmtRange(e))}</span>${pinned ? `<em class="lt-tag feat">${esc(pinLabel(e, today))}</em>` : ''}${e.date > today ? '<em class="lt-tag up">upcoming</em>' : ''}${isNew(e) ? '<em class="lt-tag new">new</em>' : ''}<span class="lt-kind">${esc(kind)}</span>${e.type === 'video' && e.channel ? `<span class="lt-src">${esc(e.channel)}</span>` : e.outlet ? `<span class="lt-src">${esc(e.outlet)}</span>` : ''}</div>
          <h3><a href="${hrefOf(e.id)}" data-goto="${esc(e.id)}">${esc(e.name)}</a></h3>
          ${latestSummary(e) ? `<p class="lt-sum">${esc(latestSummary(e))}</p>` : ''}
          ${people.length ? `<div class="lt-people">${people.map(p => chip(p.id)).join('')}</div>` : ''}
          <div class="lt-actions">${rec ? `<button class="btn small primary" data-play="${rec.id}@0">▶ Play${rec.moments?.length ? ` · ${rec.moments.length} moments` : ''}</button>` : ''}<a class="btn small" href="${hrefOf(e.id)}" data-goto="${esc(e.id)}">File card</a>${e.url && e.type === 'news' ? `<a class="btn small" href="${esc(e.url)}" target="_blank" rel="noopener">Original source ↗</a>` : ''}${e.type === 'book' && amazonLink(e.isbn) ? `<a class="btn small" href="${esc(amazonLink(e.isbn).url)}" target="_blank" rel="noopener sponsored">Buy on Amazon ↗</a>` : ''}${late ? `<span class="small muted">added ${esc(fmtD(e.added))}</span>` : ''}</div>
        </div></article>`;
    };
    const shown = latestShowAll ? added : added.slice(0, 25);
    $('#latest').innerHTML = `
      <header class="lt-head">
        <div class="lt-top"><div class="home-kicker" title="The last ${LATEST.windowDays} days, sorted by when things happened">Latest</div>
          </div>
        <button class="btn small only-mobile vb-open-side" data-open-side>Filters${ltFiltered() ? ' · on' : ''}</button>
        ${ltFiltered() ? `<p class="lt-filtering">Filtered: ${esc(on.join(' · '))} <button class="link" data-lt-clear>show everything</button></p>` : ''}
      </header>
      ${ltWhen.has('upcoming') || ltWhen.has('recent') ? `<div class="lt-list">${signupBlock('latest')}${list.map(card).join('') || `<p class="muted">Nothing matches these filters in the last ${LATEST.windowDays} days.</p>`}</div>` : ''}
      ${added.length && ltWhen.has('added') ? `<section class="lt-added">
        <div class="home-kicker">Recently added to the archive</div>
        <h2>New to the archive, from the record</h2>
        <p class="muted">Older material filed in the last ${LATEST.addedDays} days: archival interviews, declassified files, historical cases.</p>
        <div class="lt-rows">${shown.map(e => `<a class="lt-row ${isNew(e) ? 'is-new' : ''}" href="${hrefOf(e.id)}" data-goto="${esc(e.id)}" style="--c:${TYPES[e.type].color}">
          <span class="lt-row-type">${TYPES[e.type].label}</span><span class="lt-row-name">${esc(e.name)}${isNew(e) ? ' <em class="lt-tag new">new</em>' : ''}</span><span class="lt-row-date">${esc(fmtRange(e) || '')}</span><span class="lt-row-added">added ${esc(fmtD(e.added))}</span></a>`).join('')}</div>
        ${added.length > shown.length ? `<button class="btn small" data-lt-more>Show all ${added.length}</button>` : ''}
      </section>` : ''}`;
    store.set('latestSeen', today); // the next visit marks what was added after today
  }
  // Desktop: Latest opens with its first item in the side panel, so the wide layout isn't a lone list. It is a preview:
  // the address stays /latest, it isn't tracked as a click, and it is dropped on leaving Latest.
  function previewLatest() {
    if (state.view !== 'latest' || state.sel || innerWidth <= 860) return;
    const first = $('#latest [data-goto]')?.dataset.goto;
    if (!first || !byId.has(first)) return;
    state.autoSel = first;
    const was = routing; routing = true;
    try { select(first, { from: 'auto' }); } finally { routing = was; }
  }
  $('#view-latest').addEventListener('click', e => {
    if (e.target.closest('[data-open-side]')) { $('#side').classList.add('open'); return; }
    if (e.target.closest('[data-lt-clear]')) { ltCats = new Set(LT_CAT_KEYS); ltWhen = new Set(LT_WHEN_KEYS); renderLatest(); return; }
    if (e.target.closest('[data-lt-more]')) { latestShowAll = true; renderLatest(); }
  });
  const ltChanged = () => { renderLatest(); clearTimeout(ltChanged.t); ltChanged.t = setTimeout(() => track('filter_change', { view: 'latest', types: [...ltCats].sort().join(','), when: [...ltWhen].sort().join(',') }), 1500); };
  bindFacet($('#lt-types'), () => ({ sel: ltCats, all: LT_CAT_KEYS }), s => { ltCats = s; ltChanged(); });
  bindFacet($('#lt-when'), () => ({ sel: ltWhen, all: LT_WHEN_KEYS }), s => { ltWhen = s; ltChanged(); });
  $('#lt-types-clear').addEventListener('click', () => { ltCats = new Set(LT_CAT_KEYS); ltChanged(); });
  $('#lt-when-clear').addEventListener('click', () => { ltWhen = new Set(LT_WHEN_KEYS); ltChanged(); });

  // ───────────── books & films ─────────────
  let shelfTab = store.get('shelfTab', 'film');
  const PEOPLE_RELS = new Set(['features', 'authored by', 'narrated by', 'directed by', 'co-author of', 'authored', 'appears in']);
  function shelfPeople(e) {
    const ids = new Set();
    for (const x of adj.get(e.id)) if (PEOPLE_RELS.has(x.label) && byId.get(x.other)?.type === 'person') ids.add(x.other);
    return [...ids].map(id => byId.get(id)).sort((a, b) => (a.cred === 'credible' ? 0 : 1) - (b.cred === 'credible' ? 0 : 1));
  }
  const trailerOf = e => adj.get(e.id).map(x => x.dir === 'in' && x.label === 'trailer of' && byId.get(x.other)).find(v => v?.type === 'video');
  // short button text: "The Black Vault — documents on…" → "The Black Vault", "Lab 9 Films (official site)" → "Lab 9 Films"
  const btnLabel = label => String(label || 'Link').split(' — ')[0].replace(/\s*\([^)]*\)\s*$/, '');
  const shelfMeta = e => [e.y0, e.runtime ? `${e.runtime} min` : '', e.publisher, e.pages ? `${e.pages} pp.` : ''].filter(Boolean).join(' · ');
  function renderShelf() {
    const count = t => ents.filter(e => e.type === t).length;
    $('#shelf-title').textContent = TYPES[shelfTab].plural; // Documentaries or Books: separate pages (/documentaries, /books)
    const items = ents.filter(e => e.type === shelfTab).sort((a, b) => !!b.shelfFeatured - !!a.shelfFeatured || String(b.date || '').localeCompare(String(a.date || '')));
    $('#shelf').innerHTML = items.map(e => {
      const tr = trailerOf(e);
      const people = shelfPeople(e), official = people.filter(p => p.cred === 'credible').length;
      const sum = e.facts[0]?.text || ''; // first fact as the blurb
      const cover = e.cover ? `<img class="sc-book" src="${esc(e.cover)}" alt="Cover of ${esc(e.name)}" loading="lazy">`
        : tr ? `<img src="${vthumb(tr)}" alt="" loading="lazy"><span class="wplay">▶</span>`
        : `<div class="sc-spine" style="--c:${TYPES[e.type].color}"><b>${esc(e.name)}</b><span>${esc(e.credits || '')}</span></div>`;
      const amz = e.type === 'book' && amazonLink(e.isbn);
      const actions = `<div class="sc-actions">${tr ? `<button class="btn small primary" data-play="${tr.id}@0">▶ Trailer</button>` : ''}<button class="btn small" data-goto="${e.id}">File card</button>${amz ? `<a class="btn small sc-btn-buy" href="${esc(amz.url)}" target="_blank" rel="noopener sponsored" title="Opens ${amz.store}">Buy on Amazon ↗</a>` : ''}${e.links.slice(0, 2).map(l => `<a class="btn small" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.label)}">${esc(btnLabel(l.label))} ↗</a>`).join('')}</div>`;
      return `<article class="shelf-card ${e.type}${e.shelfFeatured ? ' is-featured' : ''}" data-file="${esc(e.id)}">
        <div class="sc-left">
          <div class="sc-cover" ${tr ? `data-play="${tr.id}@0" title="Play the trailer"` : `data-goto="${e.id}"`}>${cover}</div>
          ${e.type === 'book' ? '' : actions}
        </div>
        <div class="sc-body">
          <div class="sc-kicker">${e.shelfFeatured ? `${esc(e.y0 || '')}<em class="lt-tag feat">featured</em>${esc(shelfMeta(e).replace(/^\d{4}( · )?/, ''))}` : esc(shelfMeta(e))}</div>
          <h3 data-goto="${e.id}">${esc(e.name)}</h3>
          ${e.credits ? `<div class="sc-credits">${esc(e.credits)}</div>` : ''}
          <p class="sc-sum">${esc(sum.length > (e.shelfFeatured ? 640 : 320) ? sum.slice(0, e.shelfFeatured ? 637 : 317).replace(/\s+\S*$/, '') + '…' : sum)}</p>
          ${people.length ? `<div class="sc-people"><span class="small muted">${official ? `${official} official source${official > 1 ? 's' : ''} on record` : 'People'}:</span> ${people.slice(0, 10).map(p => chip(p.id)).join('')}${people.length > 10 ? `<span class="small muted">+${people.length - 10} more</span>` : ''}</div>` : ''}
          ${e.type === 'book' ? actions : ''}
        </div></article>`;
    }).join('') || '<p class="muted">Nothing here yet.</p>';
  }

  // ───────────── claims ledger ─────────────
  // strongest first: statements made first-hand or from documents (either way), then volume; keep in sync with pages.mjs
  const claimWeight = c => c.assertions.filter(a => a.basis === 'first-hand' || a.basis === 'documented').length;
  const claimOrder = (a, b) => claimWeight(b) - claimWeight(a) || b.assertions.length - a.assertions.length;
  function renderClaimCards() {
    const cs = ents.filter(e => e.type === 'claim').sort(claimOrder);
    $('#claims-key').innerHTML = cs.map(c => {
      const sup = c.assertions.filter(a => a.stance === 'supports'), dis = c.assertions.filter(a => a.stance === 'disputes');
      const first = sup.find(a => a.date);
      return `<a class="claim-card" href="${hrefOf(c.id)}" data-goto="${esc(c.id)}"><div class="cc-top"><span class="badge claim-${c.status}">${CLAIM_STATUS[c.status].label}</span><span class="muted small">${sup.length} say so · ${dis.length} dispute it · ${claimWeight(c)} first-hand or documented</span></div>
        <div class="cc-name">${esc(c.name)}</div>${first ? `<div class="small muted">First on file: ${esc(byId.get(first.by)?.name || byId.get(first.on)?.name || '')}, ${esc(fmtD(first.date))}</div>` : ''}</a>`;
    }).join('') || '<p class="muted">No claims yet.</p>';
  }
  // /claims lists the claims only; each claim's page gathers the statements that support or dispute it
  function renderClaims() { renderClaimCards(); }

  // ───────────── global search ─────────────
  const searchCache = new Map();
  function searchText(e) {
    if (!searchCache.has(e.id)) {
      searchCache.set(e.id, [e.name, ...e.aka, ...(e.match || []), e.place?.name, ...e.tags, ...(e.credentials || []).map(c => c.role),
        ...e.facts.map(f => f.text), e.channel, e.bio?.replace(/<[^>]+>/g, ' '), e.body?.replace(/<[^>]+>/g, ' ')].filter(Boolean).join(' \n ').toLowerCase());
    }
    return searchCache.get(e.id);
  }
  function searchEntities(q, limit = 12, keep = null) { // keep: optional filter (e.g. on the map)
    q = q.trim().toLowerCase();
    if (!q) return [];
    const words = q.split(/\s+/);
    const scored = [];
    for (const e of ents) {
      if (keep && !keep(e)) continue;
      const name = e.name.toLowerCase(), aka = e.aka.join(' ').toLowerCase(), txt = searchText(e);
      if (!words.every(w => txt.includes(w))) continue;
      let s = 0;
      // an exact alias (an acronym such as AAWSAP) ranks almost like the exact name
      if (name === q) s += 200; else if (e.aka.some(a => a.toLowerCase() === q)) s += 190;
      if (name.startsWith(q)) s += 100; if (name.includes(q)) s += 60; if (aka.includes(q)) s += 45;
      s += Math.min(20, adj.get(e.id).length);
      if (e.cred === 'outside') s -= 30;
      scored.push([s, e]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  }
  let ddIndex = -1;
  function renderDropdown() {
    const q = $('#q').value;
    const dd = $('#q-results');
    if (!q.trim()) { dd.hidden = true; return; }
    const onMap = state.view === 'map' && mapMarkers.size ? e => mapMarkers.has(e.id) : null;
    const res = searchEntities(q, 12, onMap);
    ddIndex = -1;
    dd.innerHTML = (onMap ? `<div class="dd-head">${res.length ? 'On the map' : `Nothing on the map matches “${esc(q)}”`}</div>` : '') + res.map(e => `<div ${ddTyped(e)} data-goto="${e.id}"><div><div class="t">${esc(e.name)} ${ddType(e)}</div><div class="s">${esc(subtitle(e))}</div></div></div>`).join('') +
      `${res.length ? '<div class="dd-sep"></div>' : ''}<div class="dd-item" data-dsearch="${esc(q)}"><span>📄</span><div><div class="t">Search inside documents for “${esc(q)}”</div><div class="s">${KB.stats.documents} documents · ${KB.stats.documentPages.toLocaleString('en-US')} pages, opened at the page</div></div></div>`
      + `<div class="dd-item" data-tsearch="${esc(q)}"><span>🎥</span><div><div class="t">Search video transcripts for “${esc(q)}”</div><div class="s">${KB.stats.transcripts} videos · ${KB.stats.transcriptHours} h of speech, on the Videos page</div></div></div>`;
    dd.hidden = false;
  }
  $('#q').addEventListener('input', renderDropdown);
  $('#q').addEventListener('focus', renderDropdown);
  $('#q').addEventListener('keydown', e => {
    const items = $$('#q-results .dd-item');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      ddIndex = (ddIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((it, i) => it.classList.toggle('active', i === ddIndex));
    } else if (e.key === 'Enter') {
      (items[ddIndex] || items[0])?.click();
    } else if (e.key === 'Escape') { $('#q-results').hidden = true; $('#q').blur(); }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) $('#q-results').hidden = true; });
  $('#q-results').addEventListener('click', e => {
    const ts = e.target.closest('[data-tsearch]');
    if (ts) { $('#q-results').hidden = true; searchVideosFor(ts.dataset.tsearch); return; }
    const ds = e.target.closest('[data-dsearch]');
    if (ds) { showDocResults(ds.dataset.dsearch); return; }
    if (e.target.closest('[data-dd-back]')) { requestAnimationFrame(renderDropdown); return; }
  });
  // document full text, shown in the top dropdown: the matching pages of each document, each opening the PDF there.
  // Rendered on the next frame, so the click that asked for it is not taken as a click outside the search box.
  // MoD UFO files: a Pagefind index (built by scripts/mod-index.mjs) fetched in small pieces per query. The loader is
  // our own copy (/assets/mod-search); only the index data comes from R2 (or site/pagefind-mod on the dev server), read
  // as data from the bucket's own address: nothing in the bucket is ever served from, or run as script on, our origin.
  let modPf = null;
  const MOD_INDEX = KB.filesBase ? `${KB.filesBase.replace(/\/$/, '')}/pagefind-mod/` : '/pagefind-mod/';
  const modFilesCount = q => (modPf ||= import(`/assets/mod-search/pagefind.js${window.BUILD ? `?v=${window.BUILD}` : ''}`).then(async pf => { await pf.options({ basePath: MOD_INDEX }); return pf; }).catch(() => null))
    .then(pf => pf ? pf.search(q.trim()) : null).then(r => r?.results.length || 0).catch(() => 0);
  async function showDocResults(q, dd = $('#q-results'), input = '#q') {
    requestAnimationFrame(() => { dd.innerHTML = `<div class="dd-head">Searching ${KB.stats.documents} documents for “${esc(q)}”…</div>`; dd.hidden = false; });
    trackSearch(q, 'documents');
    const r = await searchDocuments(q);
    if ($(input).value.trim() !== q.trim()) return;
    const hl = t => esc(t).replace(new RegExp(`(${r.needle.split(' ').filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'), '<mark>$1</mark>');
    const pages = r.dOut.reduce((n, x) => n + x[1].length, 0);
    requestAnimationFrame(() => {
      dd.innerHTML = `<div class="dd-head dd-doc-head"><button class="link" data-dd-back>‹ Back</button><span>${r.dTotal ? `${r.dTotal} matches on ${pages} page${pages > 1 ? 's' : ''} in ${r.dOut.length} document${r.dOut.length > 1 ? 's' : ''}` : `No document mentions “${esc(q)}”`}</span></div>`
        + r.dOut.slice(0, 15).map(([d, hits]) => `<div class="dd-doc" data-file="${esc(d.id)}"><a class="dd-doc-t" href="${hrefOf(d.id)}" data-goto="${esc(d.id)}">${esc(d.name)}<span>${hits.length} p.</span></a>`
          + hits.slice(0, 3).map(h => `<a class="dd-doc-hit" href="${esc(fileUrl(h.file))}#page=${h.page}" target="_blank" title="Open the PDF at page ${h.page}"><span class="ts">p.${h.page}</span><span>${hl(h.snip)}${h.n > 1 ? ` <span class="muted">(${h.n}×)</span>` : ''}</span></a>`).join('')
          + (hits.length > 3 ? `<div class="small muted dd-doc-more">+${hits.length - 3} more pages</div>` : '') + '</div>').join('')
        + (r.dOut.length > 15 ? `<div class="small muted dd-doc-more">+${r.dOut.length - 15} more documents</div>` : '')
        + '<div class="dd-mod" hidden></div>';
    });
    // the MoD UFO files have their own search page: here, just how many of their pages match, and a link there
    modFilesCount(q).then(n => {
      const slot = dd.querySelector('.dd-mod');
      if (!n || !slot || $(input).value.trim() !== q.trim()) return;
      slot.outerHTML = `<a class="dd-mod" href="/mod-files?q=${encodeURIComponent(q.trim())}" data-mod-files>${n.toLocaleString('en-US')} page${n > 1 ? 's' : ''} in the MoD UFO files mention “${esc(q.trim())}” →</a>`;
      dd.querySelector('[data-mod-files]').addEventListener('click', () => track('select_content', { content_type: 'mod_files_search', item_id: q.trim(), method: 'document_search' }));
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
    if (e.key === 'Escape' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && (state.sel || state.pair)) { if (state.reading) setReading(false); else select(null); }
    if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && (state.sel || state.pair) && state.view !== 'home') { trackReading('key'); setReading(!state.reading); }
  });

  // ───────────── claims ─────────────
  // one assertion: who, when, how they know, and where to check it (a playable moment, a document, a link)
  const assertionSource = a => {
    const s = a.source; if (!s) return '';
    if (s.file) return `<a href="${esc(fileUrl(s.file))}" target="_blank">📄 ${esc(s.file.split('/').pop())}</a>`;
    if (s.url) { let host = s.url; try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch { /* keep */ } return `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(host)} ↗</a>${archived(s.url)}`; }
    const se = byId.get(s.id);
    return se?.type === 'video' ? `<button class="ts" data-play="${s.id}@${s.t || 0}">▶ ${fmtT(s.t || 0)}</button> ${chip(s.id)}` : chip(s.id);
  };
  function claimSections(e) {
    const as = e.assertions || [];
    const out = [];
    const n = k => as.filter(a => a.stance === k).length;
    const fh = as.filter(a => a.stance === 'supports' && a.basis === 'first-hand').length, rel = as.filter(a => a.stance === 'supports' && a.basis === 'relayed').length;
    out.push(`<div class="cl-sum"><span><b>${n('supports')}</b> say so</span><span><b>${n('disputes')}</b> dispute it</span>${n('context') ? `<span><b>${n('context')}</b> context</span>` : ''}<span class="muted">of those who say so: ${fh} first-hand, ${rel} relayed</span></div>`);
    // the evidence filed on the claim (documents, records, news) and its links to other claims; claims, news and records
    // aren't graph nodes, so the Connections list below leaves them out
    const lbl = x => (x.dir === 'out' ? x.label : (INVERSE[x.label] || x.label));
    const rels = adj.get(e.id).filter(x => x.kind === 'rel');
    const ev = { for: [], against: [], comment: [] };
    for (const x of rels) { const l = lbl(x); if (l === 'evidence for') ev.for.push(x); else if (l === 'evidence against') ev.against.push(x); else if (l === 'comments by' || l === 'comments on claim') ev.comment.push(x); }
    const evLi = x => `<li>${chip(x.other)}${x.note ? `<span>${esc(x.note)}</span>` : ''}</li>`;
    const evGroups = [['Evidence for', ev.for, 'supports'], ['Evidence against', ev.against, 'disputes'], ['Comment', ev.comment, 'context']].filter(g => g[1].length);
    if (evGroups.length) out.push(`<div class="p-sec"><h4>Evidence on file <span>${evGroups.reduce((n, g) => n + g[1].length, 0)}</span></h4>${evGroups.map(([t, xs, k]) => `<div class="conn-group cl-ev cl-${k}"><div class="lbl">${t}</div><ul class="conn-notes">${xs.map(evLi).join('')}</ul></div>`).join('')}</div>`);
    const related = rels.filter(x => byId.get(x.other)?.type === 'claim');
    if (related.length) out.push(`<div class="p-sec"><h4>Related claims <span>${related.length}</span></h4><ul class="rec-list">${related.map(x => { const c = byId.get(x.other); return `<li><span class="cl-lbl">${esc(lbl(x))}</span> <a href="${hrefOf(c.id)}" data-goto="${esc(c.id)}">${esc(c.name)}</a><div class="small muted"><span class="claim-st claim-${c.status}">${esc(CLAIM_STATUS[c.status].label)}</span>${x.note ? ` · ${esc(x.note)}` : ''}</div></li>`; }).join('')}</ul></div>`);
    if (as.length) {
      const firstSupport = as.find(a => a.stance === 'supports' && a.date);
      out.push(`<div class="p-sec"><h4>Who has said it, in order <span>${as.length}</span></h4><ol class="cl-time" data-collapse="14">${as.map(a => `
        <li class="cl-${a.stance}"><div class="cl-date">${a.date ? esc(fmtD(a.date)) : '<span class="muted">undated</span>'}</div><div class="cl-body">
          <div class="cl-who">${a.by ? chip(a.by) : a.kind === 'moment' ? '<span class="small muted">speaker not on file</span>' : chip(a.on)}${a.via ? `<span class="small muted">as reported by</span>${chip(a.via)}` : ''}<span class="cl-stance">${esc(STANCE[a.stance])}</span>${a.basis ? `<span class="cl-basis" title="${esc(BASIS[a.basis]?.hint || '')}">${esc(BASIS[a.basis]?.label || a.basis)}</span>` : ''}${a === firstSupport ? '<span class="cl-first">first on file</span>' : ''}</div>
          <div class="cl-text">${esc(a.text)}</div><div class="cl-src">${assertionSource(a)}</div></div></li>`).join('')}</ol></div>`);
    }
    return out.join('');
  }

  // how the people making the claim are connected: shows whether many voices trace back to a few sources. Last in the
  // side column (it can run long); links with a note, which say how, come first
  function claimPeople(e) {
    const as = e.assertions || [];
    const people = [...new Set(as.map(a => a.by).concat(as.map(a => a.via)).filter(id => byId.get(id)?.type === 'person'))];
    const inSet = new Set(people), links = [];
    for (const p of people) for (const x of adj.get(p)) if (x.dir === 'out' && x.kind === 'rel' && inSet.has(x.other) && x.label !== 'related to') links.push(x);
    links.sort((a, b) => !!b.note - !!a.note);
    return links.length ? `<div class="p-sec p-side"><h4>How the people making it are connected <span>${links.length}</span></h4><ul class="cl-links" data-collapse="5">${links.map(x => `<li>${chip(x.s)}<span class="cl-lbl">${esc(x.label)}</span>${chip(x.t)}${x.note ? `<div class="small muted">${esc(x.note)}</div>` : ''}</li>`).join('')}</ul></div>` : '';
  }
  // ───────────── detail panel ─────────────
  // books: the summary's opening paragraph, shown in the header beside the cover; the Summary keeps the rest, or is left
  // out when only its Sources line remains (`only`: that line goes under the lead). Same rule as bookLead() in pages.mjs.
  function bookLead(e) {
    if (e.type !== 'book' || !e.body) return null;
    const m = String(e.body).match(/^\s*<p>([\s\S]*?)<\/p>\s*/);
    if (!m || /^<em>Sources?:/.test(m[1])) return null;
    const rest = e.body.slice(m[0].length).trim();
    return { lead: m[1], rest, only: !rest || /^<p><em>Sources?:[\s\S]*<\/p>$/.test(rest) && rest.split('<p>').length === 2 };
  }
  // The PURSUE explainer (program/pursue, `pursueStats` from the build): the figures, every release, the window for the
  // next one, and the files here the records concern. The early page draws the same (pursueHtml in pages.mjs).
  const PU_AGENCY = { 'Department of War': 'DoW', 'Department of State': 'State Dept.', 'Department of Energy': 'Energy', 'Office of the Director of National Intelligence': 'ODNI', 'Executive Office of the President': 'White House', 'Local Law Enforcement': 'Local police', 'Intelligence Community Agency': 'IC agency', 'U.S. Government': 'U.S. Gov.', 'Federal Aviation Administration': 'FAA', 'National Archives and Records Administration': 'NARA' };
  function pursueNext(s, today) { // the next release, from the gaps so far: before its window, inside it, or past it
    const x = s.next; if (!x) return '';
    return today < x.earliest ? `next, not announced; on past form ${fmtD(x.earliest).replace(/ \d{4}$/, '')} – ${fmtD(x.latest)}`
      : today <= x.latest ? `next, not announced; on past form due by ${fmtD(x.latest)}`
      : `next, not announced; later than any gap so far (${s.gaps.max} days)`;
  }
  function pursueSections(e) {
    const s = e.pursueStats, last = s.releases.at(-1);
    const stats = `<div class="pu"><div class="pu-stats"><div><b>${s.releases.length}</b><span>releases</span></div><div><b>${s.total}</b><span>records</span></div><div><b>Release ${last.n}</b><span>latest, ${fmtD(last.date)}</span></div><div><b>Release ${s.next ? s.next.n : last.n + 1}</b><span>${esc(pursueNext(s, localToday()))}</span></div></div>`;
    const picks = n => (s.highlights || []).filter(h => h.release === n).length;
    const rows = [...s.releases].reverse().map(r => `<tr${picks(r.n) ? ` class="pu-row" data-pu-row="${r.n}"` : ''}><td>${r.event ? `<a href="${hrefOf(r.event)}" data-goto="${esc(r.event)}">Release ${r.n}</a>` : `Release ${r.n}`}</td><td>${fmtD(r.date)}</td><td class="n">${r.records}</td><td class="n">${r.video}</td><td class="n pu-wide">${r.gap ?? '–'}</td><td class="pu-wide pu-ag">${r.agencies.map(([a, n]) => `<span title="${esc(a)}">${esc(PU_AGENCY[a] || a)} ${n}</span>`).join(' · ')}</td><td class="n">${picks(r.n) ? `<button class="pu-pick" data-pu-row="${r.n}" aria-label="Highlights of release ${r.n}">${picks(r.n)} ›</button>` : ''}</td></tr>`).join('');
    const table = `<table class="pu-table"><thead><tr><th>Release</th><th>Date</th><th class="n">Records</th><th class="n">Video &amp; audio</th><th class="n pu-wide">Gap (days)</th><th class="pu-wide">From</th><th class="n">Picks</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const main = `<div class="p-sec" id="sec-pursue"><h4>Every release <span>${s.total} records</span></h4>${stats}${table}<p class="pu-note">Counted from the records on war.gov/UFO, each with a page here. ${s.gaps ? `Releases have come ${s.gaps.min} to ${s.gaps.max} days apart (median ${s.gaps.median}); the window for the next is our estimate, not an official schedule.` : ''}</p>${signupBlock('pursue')}</div>`;
    const about = s.about.filter(([id]) => byId.has(id));
    return { main, hl: puHighlights(e), about: about.length ? `<div class="p-sec p-side" id="sec-pursue-about"><h4>What the records concern <span>${about.length} files</span></h4><div class="chips" data-collapse="16">${about.map(([id, n]) => chip(id, ` <span class="n">${n}</span>`)).join('')}</div></div>` : '' };
  }
  // Highlights from the releases: a carousel of picks (`highlights:` on program/pursue, resolved by the build), the top
  // ones under "All", or one release's (its chip, or its row in the table). Each slide: the file's picture or the record's
  // footage, the release and agencies, the file's name and a line, the records, and the file.
  function puSlide(h) {
    const f = byId.get(h.file); if (!f) return '';
    const recs = h.records.map(id => byId.get(id)).filter(Boolean), t = TYPES[f.type] || TYPES.concept;
    const ags = [...new Set(recs.map(r => PU_AGENCY[r.pursue.agency] || r.pursue.agency))];
    const kicker = `Release ${h.release} · ${recs.length} record${recs.length > 1 ? 's' : ''} · ${ags.join(', ')}`;
    const foot = h.foot && byId.get(h.foot);
    const media = h.image ? `<a class="pu-media" href="${hrefOf(f.id)}" data-goto="${esc(f.id)}"><img src="${esc(h.image)}" alt="${esc(f.imageCaption || f.name)}" loading="lazy"></a>`
      : foot ? `<div class="pu-media">${dvidsPlayer(foot.pursue, foot.name)}</div>`
      : h.thumb ? `<a class="pu-media pu-doc" href="${hrefOf(recs[0].id)}" data-goto="${esc(recs[0].id)}" title="${esc(recs[0].name)}"><img src="${esc(h.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>`
      : `<a class="pu-media pu-none" href="${hrefOf(f.id)}" data-goto="${esc(f.id)}" style="--c:${t.color}"><span>${esc(t.label)}</span></a>`;
    const shown = recs.slice(0, 3).map(r => `<a href="${hrefOf(r.id)}" data-goto="${esc(r.id)}">${esc(r.pursue.code || r.name)}</a>`).join(' · ');
    return `<section class="hc-slide pu-slide" data-kicker="${esc(kicker)}">${media}<div class="pu-text">
      <div class="pu-badges"><span class="badge type" style="--c:${t.color}">${esc(t.label)}</span>${f.outcome && f.outcome !== 'open' ? `<span class="badge outcome-${f.outcome}" title="${esc(OUTCOME[f.outcome].hint)}">${OUTCOME[f.outcome].label}</span>` : ''}</div>
      <h3><a href="${hrefOf(f.id)}" data-goto="${esc(f.id)}">${esc(f.name)}</a></h3>
      <p>${esc(h.why)}</p>
      <div class="pu-recs">Record${recs.length > 1 ? 's' : ''}: ${shown}${recs.length > 3 ? ` · +${recs.length - 3} more on the file` : ''}</div>
      <a class="btn small" href="${hrefOf(f.id)}" data-goto="${esc(f.id)}">Open the file →</a></div></section>`;
  }
  function puCar(e, rel = 0) {
    const hs = e.pursueStats.highlights.filter(h => (rel ? h.release === rel : h.top) && byId.has(h.file)), n = hs.length;
    if (!n) return '';
    const nav = n > 1 ? `<button class="dv-prev" aria-label="Previous" disabled>‹</button><span class="dv-dots">${hs.map((_, i) => `<button class="dv-dot${i ? '' : ' on'}" data-dv-at="${i}" aria-label="Pick ${i + 1} of ${n}"></button>`).join('')}</span><button class="dv-next" aria-label="Next">›</button>` : '';
    const slides = hs.map(puSlide);
    return `<div class="pu-car dv-car" tabindex="-1"><div class="hc-head"><div class="home-kicker hc-kicker">${slides[0].match(/data-kicker="([^"]*)"/)[1]}</div><div class="dv-nav hc-nav">${nav}</div></div><div class="dv-track hc-track">${slides.join('')}</div></div>`;
  }
  function puHighlights(e, rel = 0) {
    const hs = e.pursueStats.highlights || [], rels = [...new Set(hs.map(h => h.release))].sort((a, b) => b - a);
    if (!hs.length) return '';
    return `<div class="p-sec" id="sec-pu-hl"><h4>Highlights from the releases <span>${hs.length} picks</span></h4>
      <div class="chips pu-filter" role="tablist">${[0, ...rels].map(r => `<button class="chip${r === rel ? ' on' : ''}" role="tab" aria-selected="${r === rel}" data-pu-rel="${r}">${r ? `Release ${r}` : 'Top picks'}</button>`).join('')}</div>${puCar(e, rel)}</div>`;
  }
  // a release chip, or a release's row in the table: show its picks (from the table, scroll down to them)
  function puPick(rel, fromTable) {
    const sec = document.querySelector('#sec-pu-hl'), e = byId.get('pursue'); if (!sec || !e) return;
    sec.querySelectorAll('.pu-filter .chip').forEach(c => { const on = +c.dataset.puRel === rel; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); });
    sec.querySelector('.pu-car')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: puCar(e, rel) }).firstElementChild);
    if (fromTable) sec.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  const faqHtml = e =>`<div class="p-sec" id="sec-faq"><h4>Questions <span>${e.faq.length}</span></h4><dl class="faq">${e.faq.map(q => `<dt>${esc(q.q)}</dt><dd>${q.a}</dd>`).join('')}</dl></div>`;

  function renderPanel(e) {
    const t = TYPES[e.type] || TYPES.concept;
    const h = [];
    // the sections below the header are collected by name and put in reading order at the end (see `order`)
    const S = {}, put = (k, html) => { S[k] = (S[k] || '') + html; };
    const nFacts = e.facts.length, nDoc = e.facts.filter(f => f.status === 'documented').length;
    // where this file sits (the file code that stood here is now at the foot); the same line as the early page's breadcrumb
    h.push(`<nav class="p-crumbs" aria-label="Breadcrumb"><a href="/" data-view="home">Home</a> › <a href="${e.type === 'claim' ? '/claims' : e.type === 'video' ? '/videos' : e.type === 'film' ? '/documentaries' : e.type === 'book' ? '/books' : e.type === 'news' ? '/latest' : '/a-z'}" data-view="${e.type === 'claim' ? 'claims' : e.type === 'video' ? 'videos' : e.type === 'film' || e.type === 'book' ? 'shelf' : e.type === 'news' ? 'latest' : 'index'}"${e.type === 'film' || e.type === 'book' ? ` data-shelf="${e.type}"` : ''}>${esc(t.plural)}</a></nav>`);
    h.push(`<div class="p-kicker"><span class="badge type" style="--c:${t.color}">${t.label}</span>${e.cred ? `<span class="badge ${e.cred}" title="${esc(CRED[e.cred].hint)}">${CRED[e.cred].label}</span>` : ''}${e.outcome && e.outcome !== 'open' ? `<span class="badge outcome-${e.outcome}" title="${esc(OUTCOME[e.outcome].hint)}">${OUTCOME[e.outcome].label}</span>` : ''}${e.type === 'claim' ? `<span class="badge claim-${e.status}" title="${esc(CLAIM_STATUS[e.status].hint)}">${CLAIM_STATUS[e.status].label}</span>` : ''}</div>`);
    if (e.outcome && e.outcome !== 'open' && e.outcomeNote) h.push(`<div class="p-outcome outcome-${e.outcome}"><b>${OUTCOME[e.outcome].label}.</b> ${esc(e.outcomeNote)}${e.outcomeSource ? ` <span class="src">${e.outcomeSource.id ? chip(e.outcomeSource.id) : e.outcomeSource.url ? `<a href="${esc(e.outcomeSource.url)}" target="_blank" rel="noopener">source ↗</a>` : ''}</span>` : ''}</div>`);
    // books and films with a cover: the title block on the left, the cover beside it (stacked on phones)
    // people with a portrait: name and credentials on the left, the photo on the right (on phones the photo below)
    const portrait = e.type === 'person' && e.portrait;
    const head = [], hp = x => (e.cover || portrait ? head : h).push(x);
    hp(`<h2 class="p-title">${esc(e.name)}</h2>`);
    if (e.type === 'claim' && e.statusNote) hp(`<div class="p-outcome claim-${e.status}"><b>${CLAIM_STATUS[e.status].label}.</b> ${esc(e.statusNote)}${e.statusSource ? ` <span class="src">${e.statusSource.id ? (byId.get(e.statusSource.id)?.type === 'video' ? `<button class="ts" data-play="${e.statusSource.id}@${e.statusSource.t || 0}">▶ ${fmtT(e.statusSource.t || 0)}</button> ` : '') + chip(e.statusSource.id) : e.statusSource.url ? `<a href="${esc(e.statusSource.url)}" target="_blank" rel="noopener">source ↗</a>` : ''}</span>` : ''}</div>`);
    // credentials right under the name: on this archive they are the headline fact (they decide the source badge)
    if (e.credentials?.length) hp(`<ul class="cred-list p-creds">${e.credentials.map(c => `<li><span class="cred-cat">${esc(CRED_CAT[c.category] || c.category)}</span><span>${esc(c.role)}</span></li>`).join('')}</ul>`);
    // a person's short bio sits in the header, beside the portrait; the Profile below keeps the details
    if (e.bio) hp(`<p class="p-lead">${e.bio}</p>`);
    if (!offGraph(e.type) && (narrowScreen() || !(state.trail && !state.trail.core && state.view === 'graph'))) hp(`<button class="btn small p-explore" data-explore="${esc(e.id)}" title="Show only this file and its connections, then follow a trail">◎ Explore from here</button>`);
    if (e.aka.length) hp(`<div class="p-aka">Also: ${e.aka.map(esc).join(' · ')}</div>`);
    if (e.type === 'film' || e.type === 'book') hp(`<div class="p-meta">${esc([e.credits, shelfMeta(e), e.isbn ? `ISBN ${e.isbn}` : ''].filter(Boolean).join(' · '))}</div>`);
    // books: the summary's opening paragraph sits in the header beside the cover, as a person's bio does (bookLead)
    const lead = bookLead(e);
    if (lead) hp(`<p class="p-lead">${lead.lead}</p>${lead.only ? `<div class="p-lead-src">${lead.rest}</div>` : ''}`);
    if (e.cover) h.push(`<div class="p-head has-cover"><div class="p-head-main">${head.join('')}</div><img class="p-cover" src="${esc(e.cover)}" alt="Cover of ${esc(e.name)}" loading="lazy"></div>`);
    // the caption is clamped to two lines under the photo; the full text shows on hover
    if (portrait) h.push(`<div class="p-head has-portrait"><div class="p-head-main">${head.join('')}</div><figure class="p-portrait"><img src="${esc(e.portrait)}" alt="${esc(e.imageCaption || e.name)}">${e.imageCaption ? `<figcaption title="${esc(e.imageCaption)}">${esc(e.imageCaption)}</figcaption>` : ''}</figure></div>`);
    if (e.image && !portrait) h.push(`<figure class="p-image"><img src="${esc(e.image)}" alt="${esc(e.imageCaption || e.name)}" width="1600" height="900" fetchpriority="high">${e.imageCaption ? `<figcaption>${esc(e.imageCaption)}</figcaption>` : ''}</figure>`);
    const meta = [e.type !== 'book' && e.type !== 'film' && fmtRange(e) && (e.type === 'video' ? 'Published ' : '') + fmtRange(e), e.place?.name, // books and films: the year is already in the credits line
      e.type === 'video' && [e.channel, fmtDur(e.duration)].filter(Boolean).join(' · ')].filter(Boolean);
    if (meta.length) h.push(`<div class="p-meta">${meta.map(m => `<span>${esc(m)}</span>`).join('')}</div>`);
    if (e.type === 'news') h.push(`<div class="p-meta"><span>${esc(NEWS_KIND[e.kind]?.label || e.kind)}</span>${e.outlet ? `<span>${esc(e.outlet)}</span>` : ''}${e.url ? `<a class="btn small" href="${esc(e.url)}" target="_blank" rel="noopener">Original source ↗</a>${archived(e.url)}` : ''}</div>`);
    if (e.type === 'incident' && e.credVia?.length) h.push(`<div class="p-meta"><span>On record via ${e.credVia.map(id => chip(id)).join(' ')}</span></div>`);
    if (e.witnesses || e.coverage?.length) {
      h.push(`<div class="mass-box"><div class="mb-head"><span class="mb-n">${e.witnesses ? `~${e.witnesses.toLocaleString()}` : '?'}</span> witnesses${e.cred === 'mass' ? ' · <b>included as a mass sighting</b>' : ''}</div>${e.coverage?.length ? `<div class="mb-cov">Contemporary coverage: ${e.coverage.map(c => {
        const label = [c.outlet, c.title && `“${c.title}”`, c.date && fmtD(String(c.date))].filter(Boolean).join(', ');
        return c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>` : esc(label);
      }).join(' · ')}</div>` : ''}</div>`);
    }
    if (e.type === 'video') {
      h.push(`<div class="play-card"><img src="${vthumb(e)}" alt="" data-play="${e.id}@0" loading="lazy"><div>
        <button class="btn primary" data-play="${e.id}@0">▶ Play with transcript</button>
        <div class="small muted" style="margin-top:6px">${e.transcript ? `${e.transcript.segments.toLocaleString()} transcript lines (${({ 'youtube-auto': 'auto captions', youtube: 'subtitles', whisper: 'Whisper transcript', 'whisper-translated': 'Whisper translation', translation: 'English translation of the published subtitles' })[e.transcript.source] || 'transcript'})` : 'No transcript yet'}${e.local ? ' · local copy' : ''}</div></div></div>`);
    }
    // the summary (a person's profile) comes before the videos
    if (e.pursueStats?.releases?.length) { const pu = pursueSections(e); put('pursue', pu.main + pu.hl); put('records', pu.about); }
    if (e.faq?.length) put('faq', faqHtml(e));
    const body = lead ? (lead.only ? '' : lead.rest) : e.body; // a book's opening paragraph is in the header already
    if (body) put('body', `<div class="p-sec"><h4>${e.type === 'person' ? 'Profile' : 'Summary'}</h4><div class="p-body p-bio${e.bio || lead ? ' after-lead' : ''}">${body}</div></div>`);
    // glimpses: short passages from the book itself, each linked to the authorized excerpt or review it was checked against
    if (e.glimpses?.length) put('body', `<div class="p-sec" id="sec-glimpses"><h4>Glimpses <span>${e.glimpses.length}</span></h4><div class="glimpses" data-collapse="4">${e.glimpses.map(g => `
      <blockquote class="glimpse"><p>${esc(g.text)}</p><footer>${esc(g.where)}${g.url ? `${g.where ? ' · ' : ''}<a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g.via || 'source')} ↗</a>` : g.via ? ` · ${esc(g.via)}` : ''}</footer></blockquote>`).join('')}</div></div>`);
    if (e.type === 'claim') put('claim', claimSections(e));
    // a person's positions on the claims (from the assertions tagged on their facts and moments)
    if (e.type === 'person') {
      const pos = new Map();
      for (const c of ents.filter(c => c.type === 'claim')) for (const a of c.assertions) if (a.by === e.id) (pos.get(c.id) || pos.set(c.id, []).get(c.id)).push(a);
      if (pos.size) put('positions', `<div class="p-sec p-side"><h4>Where they stand <span>${pos.size} claim${pos.size > 1 ? 's' : ''}</span></h4><ul class="rec-list">${[...pos].map(([cid, as]) => {
        const c = byId.get(cid), st = [...new Set(as.map(a => STANCE[a.stance]))].join(', ');
        return `<li><a href="${hrefOf(cid)}" data-goto="${esc(cid)}">${esc(c.name)}</a><div class="small muted">${esc(st)} · ${as.length} statement${as.length > 1 ? 's' : ''} · <span class="claim-st claim-${c.status}">${esc(CLAIM_STATUS[c.status].label)}</span></div></li>`;
      }).join('')}</ul></div>`);
    }
    // Watch: videos that record, feature or are about this entry — playable straight from the dossier
    if (e.type !== 'video' && e.type !== 'claim') {
      const WATCH = { 'trailer of': 'Trailer', 'recording of': 'Recording', features: 'Appearance', about: 'About this', 'speaks in': 'Speaks in' };
      const vids = new Map();
      // a video of an official record shown in the footage carousel below is reached from there, not listed twice
      const inFootage = new Set(e.type === 'record' ? [] : adj.get(e.id).map(x => byId.get(x.other)?.pursue?.dvidsId).filter(Boolean));
      for (const x of adj.get(e.id)) {
        const v = byId.get(x.other);
        if (v?.type !== 'video' || (v.dvids && inFootage.has(v.dvids.id))) continue;
        const label = x.dir === 'in' ? WATCH[x.label] : x.label === 'speaks in' ? WATCH['speaks in'] : null;
        if (label && !vids.has(v.id)) vids.set(v.id, label);
      }
      if (vids.size) {
        const list = [...vids].map(([id, label]) => [byId.get(id), label])
          .sort((a, b) => { const rank = l => (l === 'Trailer' ? 0 : l === 'Recording' ? 1 : 2); return rank(a[1]) - rank(b[1]) || String(b[0].date).localeCompare(String(a[0].date)); });
        // a news item's recording is the story itself: it leads the page, under the summary, with a large picture
        // (also in the early page, pages.mjs: .ssr-watch, or it would count as a later largest paint)
        const lead = e.type === 'news';
        const big = v => (v.youtube ? `https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg` : vthumb(v));
        put('watch', `<div class="p-sec"><h4>Watch <span>${list.length} video${list.length > 1 ? 's' : ''}</span></h4><div class="watch${lead ? ' watch-lead' : ''}">${list.map(([v, label], i) => `
          <div class="watch-item" data-play="${v.id}@0" title="Play with synced transcript">
            <div class="wthumb"><img src="${lead && !i ? big(v) : vthumb(v)}" alt=""${lead && !i ? '' : ' loading="lazy"'}><span class="wplay">▶</span>${v.duration ? `<span class="wdur">${fmtDur(v.duration)}</span>` : ''}</div>
            <div><div class="wt">${esc(v.name)}</div><div class="ws">${esc([label, v.channel, fmtD(v.date)].filter(Boolean).join(' · '))}</div>
            <div class="wlinks"><button class="ts" data-play="${v.id}@0">▶ Play</button>${vsource(v).url ? `<a href="${esc(vsource(v).url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${vsource(v).label} ↗</a>` : ''}</div></div>
          </div>`).join('')}</div></div>`);
      }
    }
    // official footage: the DVIDS videos of the PURSUE records linked to this entry (one tile per video), playable in place
    if (e.type !== 'record' && e.type !== 'video') {
      const seen = new Set();
      const foot = [...new Set(adj.get(e.id).filter(x => x.kind !== 'mention').map(x => x.other))].map(id => byId.get(id))
        .filter(r => r?.type === 'record' && r.pursue?.dvidsId && !seen.has(r.pursue.dvidsId) && seen.add(r.pursue.dvidsId))
        .sort((a, b) => String(a.pursue.incident_date || a.date || '').localeCompare(String(b.pursue.incident_date || b.date || '')) || a.name.localeCompare(b.name));
      // an agency that released a large share of the records (the Department of War) would get a catalogue, not evidence: none there
      if (foot.length && !(e.type === 'organization' && foot.length > 20)) {
        const many = foot.length > 24; // past that, a counter instead of dots
        put('watch', `<div class="p-sec" id="sec-footage"><h4>Official footage <span>${foot.length} video${foot.length > 1 ? 's' : ''} · DVIDS</span></h4><div class="dv-car" tabindex="-1"><div class="dv-track">${foot.map((r, i) => `
          <div class="dv-slide" aria-roledescription="slide" aria-label="${i + 1} of ${foot.length}">${dvidsPlayer(r.pursue, r.name)}<div class="dv-cap"><a class="wt" href="${hrefOf(r.id)}" data-goto="${esc(r.id)}">${esc(r.pursue.title || r.name)}</a><div class="ws">${esc([r.pursue.code, r.pursue.incident_location, r.pursue.incident_date].filter(Boolean).join(' · '))}</div>${momentsBtn(recVideo(r.id)) ? `<div class="wlinks">${momentsBtn(recVideo(r.id))}</div>` : ''}</div></div>`).join('')}</div>${foot.length > 1 ? `
          <div class="dv-nav"><button class="dv-prev" aria-label="Previous video" disabled>‹</button><span class="dv-dots">${many ? '' : foot.map((_, i) => `<button class="dv-dot${i ? '' : ' on'}" data-dv-at="${i}" aria-label="Video ${i + 1}"></button>`).join('')}<span class="dv-count">1 / ${foot.length}</span></span><button class="dv-next" aria-label="Next video">›</button></div>` : ''}</div></div>`);
      }
    }
    // curated moments
    const ms = e.type === 'video' ? (e.moments || []).map(m => ({ video: e.id, ...m })) : (momentsFor.get(e.id) || []);
    if (ms.length) {
      // Highlights first (moments tagged to the hearing or event itself). Then by weight: a person's own words before
      // what others say of them, sworn testimony before interviews, credible speakers before the rest; then by date
      // (a person's latest first, a case's earliest first, as in keyMoments), each video's moments kept together in order.
      const part = id => byId.get(id)?.part || 0, own = m => (e.type === 'person' && m.speaker !== e.id ? 1 : 0);
      const ranked = !['video', 'hearing', 'event', 'news', 'document', 'claim'].includes(e.type);
      const oath = m => { const h = byId.get(recordingOf(byId.get(m.video))); return h?.type === 'hearing' && h.id !== 'h-2013-citizen-hearing'; }, sworn = m => (ranked && oath(m) ? 0 : 1), cred = m => (ranked && byId.get(m.speaker)?.cred !== 'credible' ? 1 : 0);
      const when = (a, b) => (ranked ? String(recordedDate(byId.get(a.video)) || '').localeCompare(String(recordedDate(byId.get(b.video)) || '')) * (e.type === 'person' ? -1 : 1) : 0);
      const key = keyMoments(e, ms);
      if (key.length) put('key', `<div class="p-sec${e.type === 'person' ? ' p-rd-side' : ''}" id="sec-key"><h4>Key testimony</h4><div class="key-list">${key.map(m => { const v = byId.get(m.video); return `
        <button class="key-m" data-play="${m.video}@${m.t}" title="Play this moment"><span class="km-thumb"><img src="${vthumb(v)}" alt="" loading="lazy"><span class="wplay">▶</span></span>
        <span class="km-body"><span class="km-text">${esc(m.text)}</span><span class="km-src">${esc([m.speaker && m.speaker !== e.id ? byId.get(m.speaker)?.name : '', v.name.length > 64 ? v.name.slice(0, 62).replace(/\s+\S*$/, '') + '…' : v.name, fmtD(recordedDate(v)), `at ${fmtT(m.t)}`].filter(Boolean).join(' · '))}</span></span></button>`; }).join('')}</div></div>`);
      put('moments', `<div class="p-sec"><h4>${key.length ? 'All video moments' : 'Video moments'} <span>${ms.length}</span></h4><div data-collapse="${key.length ? 5 : 10}" data-fixed>${ms.sort((a, b) => (b.hi ? 1 : 0) - (a.hi ? 1 : 0) || own(a) - own(b) || sworn(a) - sworn(b) || cred(a) - cred(b) || when(a, b) || part(a.video) - part(b.video) || a.video.localeCompare(b.video) || a.t - b.t).map(m => `
        <div class="moment${m.hi ? ' hi' : ''}"><button class="ts" data-play="${m.video}@${m.t}">▶ ${fmtT(m.t)}</button><div><div>${esc(m.text)}</div>
        <div class="who">${m.speaker && m.speaker !== e.id ? chip(m.speaker) : ''}${e.type !== 'video' ? chip(m.video) : m.refs.map(r => chip(r)).join('')}</div></div></div>`).join('')}</div></div>`);
    }
    if (e.pursue) {
      const pu = e.pursue;
      const local = e.files.find(f => f.endsWith('.pdf'));
      h.push(`<div class="record-card">${pu.dvidsId ? dvidsPlayer(pu, e.name) : pu.thumbnail ? `<a href="${esc(pu.file || pu.thumbnail)}" target="_blank" rel="noopener"><img src="${esc(pu.thumbnail)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.remove()"></a>` : ''}
        <dl class="rec-meta"><dt>Agency</dt><dd>${esc(pu.agency || '—')}</dd><dt>Released</dt><dd>${esc(fmtD(pu.released))} · Release ${String(pu.release).padStart(2, '0')}</dd>
        <dt>Incident</dt><dd>${esc([pu.incident_date, pu.incident_location].filter(Boolean).join(' · ') || '—')}</dd><dt>Format</dt><dd>${esc((pu.format || '').toUpperCase())}${pu.redaction ? ' · redacted' : ''}</dd></dl>
        <div class="rec-actions">${pu.file ? `<a class="btn small" href="${esc(pu.file)}" target="_blank" rel="noopener">Official file ↗</a>` : ''}${local ? `<a class="btn small primary" href="${esc(fileUrl(local))}" target="_blank">Local copy</a>` : ''}${pu.dvids ? `<a class="btn small" href="${esc(pu.dvids)}" target="_blank" rel="noopener">DVIDS video ↗</a>` : ''}${momentsBtn(recVideo(e.id))}</div></div>`);
    }
    if (e.links.length || e.files.length) {
      const amzP = e.type === 'book' && amazonLink(e.isbn);
      put('links', `<div class="p-sec p-side" id="sec-links"><h4>Sources, links & files</h4><ul class="p-links">${amzP ? `<li><a href="${esc(amzP.url)}" target="_blank" rel="noopener sponsored">Buy on Amazon (${esc(amzP.store)}) ↗</a></li>` : ''}${e.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || l.url)} ↗</a></li>`).join('')}${e.files.map(f => `<li><a href="${esc(fileUrl(f))}" target="_blank">📄 ${esc(f.split('/').pop())}</a></li>`).join('')}</ul></div>`);
    }
    // news items linked to this entry (either direction), newest first
    if (e.type !== 'news') {
      const news = [...new Set(adj.get(e.id).filter(x => x.kind !== 'mention' && byId.get(x.other)?.type === 'news').map(x => x.other))].map(id => byId.get(id)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      if (news.length) put('news', `<div class="p-sec p-side"><h4>In the news <span>${news.length}</span></h4><ul class="rec-list" data-collapse="6">${news.map(n => `<li><a href="${hrefOf(n.id)}" data-goto="${esc(n.id)}">${esc(n.name)}</a><div class="small muted">${esc([fmtD(n.date), NEWS_KIND[n.kind]?.label, n.outlet].filter(Boolean).join(' · '))}${n.url ? ` · <a href="${esc(n.url)}" target="_blank" rel="noopener">source ↗</a>` : ''}</div></li>`).join('')}</ul></div>`);
    }
    // official records (PURSUE) linked to this entry
    const recs = [...new Set(adj.get(e.id).filter(x => x.kind !== 'mention' && byId.get(x.other)?.type === 'record').map(x => x.other))]
      .map(id => byId.get(id)).sort((a, b) => String(a.pursue?.released || a.date || '').localeCompare(String(b.pursue?.released || b.date || '')) || a.name.localeCompare(b.name));
    if (recs.length) {
      put('records', `<div class="p-sec p-side" id="sec-records"><h4>${e.type === 'record' ? 'Related records' : 'Official records'} <span>${recs.length}</span></h4><ul class="rec-list" data-collapse="8">${recs.map(r => {
        const pu = r.pursue || {};
        return `<li><a href="${hrefOf(r.id)}" data-goto="${esc(r.id)}">${esc(r.name)}</a><div class="small muted">${esc([pu.agency, pu.released && `released ${fmtD(pu.released)}`].filter(Boolean).join(' · '))}${pu.file ? ` · <a href="${esc(pu.file)}" target="_blank" rel="noopener">official file ↗</a>` : ''}</div></li>`;
      }).join('')}</ul></div>`);
    }
    // connections; a file listed under a specific link ("authored", "worked at"…) is not repeated under a generic one
    // ("statement about", "related to"…): those come from quotes and loose ties, and would list it twice
    const groups = new Map(), strong = new Set(), notes = new Map(); // notes: "label|id" → the link's one-line note
    for (const x of adj.get(e.id)) {
      if (x.kind === 'mention' || offGraph(byId.get(x.other)?.type)) continue;
      const label = x.dir === 'out' ? x.label : (INVERSE[x.label] || x.label);
      if (e.type === 'claim' && /^(evidence (for|against)|comments (by|on claim))$/.test(label)) continue; // shown under "Evidence on file"
      if (!groups.has(label)) groups.set(label, new Set());
      groups.get(label).add(x.other);
      if (x.note) notes.set(`${label}|${x.other}`, x.note);
      if (!WEAK_LINKS.has(label)) strong.add(x.other);
    }
    const placed = new Set(strong); // …and among generic links, under the first one only
    for (const [label, ids] of groups) if (WEAK_LINKS.has(label)) { for (const id of ids) if (placed.has(id)) ids.delete(id); else placed.add(id); if (!ids.size) groups.delete(label); }
    if (groups.size) {
      const nConn = new Set([...groups.values()].flatMap(ids => [...ids])).size;
      put('conn', `<div class="p-sec p-side" id="sec-connections"><h4>Connections <span>${nConn}</span></h4>${[...groups].map(([label, ids]) => {
        // links with a note say how: one per line, note beside the chip; the rest stay as a row of chips
        const noted = [...ids].filter(id => notes.has(`${label}|${id}`)), plain = [...ids].filter(id => !notes.has(`${label}|${id}`));
        return `<div class="conn-group"><div class="lbl">${esc(label)}</div>${noted.length ? `<ul class="conn-notes" data-collapse="5">${noted.map(id => `<li>${chip(id)}<span>${esc(notes.get(`${label}|${id}`))}</span></li>`).join('')}</ul>` : ''}${plain.length ? `<div class="chips" data-collapse="10">${plain.map(id => chip(id)).join('')}</div>` : ''}</div>`;
      }).join('')}</div>`);
    }
    // transcript mentions
    if (e.type === 'video') {
      const vm = videoMentions.get(e.id);
      if (vm?.size) put('more', `<div class="p-sec"><h4>Mentioned in this video <span>${vm.size}</span></h4><div class="chips">${[...vm].sort((a, b) => b[1].length - a[1].length).map(([id, ts]) => chip(id, `<span class="n">${ts.length}</span>`)).join('')}</div></div>`);
    } else {
      const list = MENTIONS[e.id] || [];
      if (list.length) {
        const byVid = new Map();
        for (const [vid, t, snip] of list) { if (!byVid.has(vid)) byVid.set(vid, []); byVid.get(vid).push([t, snip]); }
        const sorted = [...byVid].sort((a, b) => b[1].length - a[1].length);
        put('more', `<div class="p-sec p-side" id="sec-mentions"><h4>Mentioned in transcripts <span>${list.length} in ${byVid.size} video${byVid.size > 1 ? 's' : ''}</span></h4>
          <div class="small muted" style="margin:-4px 0 6px">Automatic name matches; click a time to jump there.</div>
          <div data-collapse="3">${sorted.map(([vid, hits]) => {
            const v = byId.get(vid);
            return `<div class="mention-video"><div class="mv-t" data-goto="${vid}">${esc(v.name)}<span>${hits.length}×</span></div>
            <div class="mv-ts">${hits.slice(0, 12).map(([t, s]) => `<button class="ts" data-play="${vid}@${t}" title="${esc(s)}">${fmtT(t)}</button>`).join('')}${hits.length > 12 ? `<button class="link" data-more="${vid}">+${hits.length - 12} more</button>` : ''}</div>
            <div class="snip"><button class="ts" data-play="${vid}@${hits[0][0]}">${fmtT(hits[0][0])}</button><span>“…${esc(hits[0][1])}…”</span></div></div>`;
          }).join('')}</div></div>`);
      }
    }
    put('more', renderDots(e));
    if (e.type === 'claim') put('claimPeople', claimPeople(e));
    if (e.tags.length) put('more', `<div class="p-sec p-side"><h4>Themes</h4><div class="chips">${e.tags.map(t => `<button class="chip ${state.tags.has(t) ? 'on' : ''}" data-filter-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`);
    // the sourced statements: what this file puts on the record, each with its status and source
    if (e.facts.length) {
      put('facts', `<div class="p-sec" id="sec-claims"><h4>Statements <span>${nDoc ? `${nDoc} of ${e.facts.length} documented` : e.facts.length}</span></h4><ul class="facts" data-collapse="5" data-fixed>${e.facts.map(f => factHtml(f, e)).join('')}</ul></div>`);
    }
    // Reading order: what was said and what is on the record first, then how it connects, then where to look
    // further; the tools (transcript mentions, possible connections, the trace) are folded away at the end.
    const order = e.type === 'person' ? ['key', 'body', 'facts', 'positions', 'watch', 'moments', 'conn', 'news', 'records', 'links']
      : e.type === 'claim' ? ['body', 'claim', 'facts', 'conn', 'claimPeople', 'news', 'records', 'links']
      : e.type === 'news' ? ['body', 'watch', 'facts', 'moments', 'conn', 'news', 'records', 'links'] // the recording right under the summary
      : ['body', 'pursue', 'faq', 'key', 'facts', 'watch', 'moments', 'conn', 'news', 'records', 'links'];
    for (const k of order) if (S[k]) h.push(S[k]);
    if (S.more) h.push(`<details class="p-more"><summary>More about this file <span>transcript mentions, possible connections, themes</span></summary>${S.more}</details>`);
    h.push(nextStep(e));
    // only the pages of the PURSUE releases themselves carry it (the explainer has it under its table): never every file
    if (byId.get('pursue')?.pursueStats?.releases?.some(r => r.event === e.id)) h.push(signupBlock('pursue'));
    h.push(`<div class="p-edit"><span>File ${fileNo(e)} · ${e.type === 'claim' ? `${e.assertions.length} statements` : nFacts ? `${nDoc} of ${nFacts} statements documented` : 'no statements filed'}</span>Edit <code>${esc(e.file)}</code><button class="link" data-copy="${esc(e.file)}">copy path</button></div>`);
    return h.join('');
  }
  // Key testimony: the few moments to watch first. A person: their own words, sworn testimony (a hearing's recording)
  // before interviews, one per video. A case or program: one per speaker, official sources first. Files with only a
  // handful of moments show them all in the list instead.
  const recordedDate = v => { const of = recordingOf(v); return (of && byId.get(of)?.date) || v.date; };
  // The home page's yellow band: one moment of sworn testimony by a witness who is an official source, short enough to set large;
  // a different one each day (by the visitor's date), the same all day.
  function homeBand() {
    const pool = [];
    for (const v of ents) {
      if (v.type !== 'video' || !v.moments) continue;
      const h = byId.get(recordingOf(v));
      if (h?.type !== 'hearing' || h.id === 'h-2013-citizen-hearing') continue; // under oath only
      for (const m of v.moments) { const sp = m.speaker && byId.get(m.speaker); if (sp?.cred === 'credible' && sp.credentials?.[0]?.category !== 'congress' && m.text.length >= 60 && m.text.length <= 150) pool.push({ m, v, h, sp }); } // a witness's words, not a member's question
    }
    if (!pool.length) return '';
    const quoted = pool.filter(x => x.m.text.includes('“')), from = quoted.length >= 7 ? quoted : pool; // moments that carry the witness's own words, when there are enough for a week
    const d = new Date(), { m, v, h, sp } = from[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % from.length];
    const text = m.text.replace(new RegExp('^' + sp.name.split(' ').pop() + ':\\s*', 'i'), '').replace(/^./, c => c.toUpperCase());
    return `<section class="home-band" aria-label="Key testimony"><div class="hb-in">
        <p class="hb-text">${esc(text)}</p>
        <p class="hb-by"><button class="hb-play" data-play="${esc(v.id)}@${m.t}" title="Play this moment">▶ Watch at ${fmtT(m.t)}</button>
          <span><a href="${hrefOf(sp.id)}" data-goto="${esc(sp.id)}"><b>${esc(sp.name)}</b></a>${sp.credentials?.[0]?.role ? ', ' + esc(sp.credentials[0].role.split(';')[0]) : ''} · under oath, <a href="${hrefOf(h.id)}" data-goto="${esc(h.id)}">${esc(h.name)}</a></span></p>
      </div></section>`;
  }
  function keyMoments(e, ms) {
    if (['video', 'claim', 'hearing', 'event', 'news', 'document'].includes(e.type) || ms.length < 5) return [];
    const sworn = m => { const h = byId.get(recordingOf(byId.get(m.video))); return h?.type === 'hearing' && h.id !== 'h-2013-citizen-hearing' ? 1 : 0; }; // the 2013 Citizen Hearing was a public forum, not testimony under oath
    const pool = (e.type === 'person' ? ms.filter(m => m.speaker === e.id) : ms.filter(m => m.speaker && byId.get(m.speaker)?.cred === 'credible'))
      .sort((a, b) => (b.key ? 1 : 0) - (a.key ? 1 : 0) || sworn(b) - sworn(a) || String(recordedDate(byId.get(a.video))).localeCompare(String(recordedDate(byId.get(b.video)))) * (e.type === 'person' ? -1 : 1) || a.t - b.t);
    const out = [], seen = new Set();
    for (const m of pool) { const k = e.type === 'person' ? m.video : m.speaker; if (seen.has(k)) continue; seen.add(k); out.push(m); if (out.length === 3) break; }
    return out.length >= 2 ? out : [];
  }
  // The foot of a file: one next step, so a page reached from a search engine or an assistant doesn't end in nothing.
  // The story the file belongs to (content/explore.json), else the files it is most directly tied to: a case first.
  function nextStep(e) {
    if (e.type === 'record' || e.type === 'news') return '';
    const story = (EXPLORE.stories || []).find(st => st.steps.some(x => x.ids.includes(e.id)));
    const rank = { incident: 0, hearing: 1, program: 2, person: 3, document: 4, organization: 5, concept: 6, event: 7 };
    const seen = new Set([e.id]);
    const near = adj.get(e.id).filter(x => x.kind === 'rel' && !WEAK_LINKS.has(x.label))
      .map(x => byId.get(x.other)).filter(o => o && o.type in rank && !(state.credibleOnly && o.cred === 'outside') && !seen.has(o.id) && seen.add(o.id))
      .sort((a, b) => rank[a.type] - rank[b.type] || adj.get(b.id).length - adj.get(a.id).length).slice(0, story ? 2 : 3);
    if (!story && !near.length) return '';
    const card = o => `<a class="pn-card" href="${hrefOf(o.id)}" data-goto="${esc(o.id)}" style="--c:${TYPES[o.type].color}"><span class="pn-k">${TYPES[o.type].label}${fmtRange(o) ? ` · ${esc(fmtRange(o))}` : ''}</span><b>${esc(o.name)}</b></a>`;
    return `<div class="p-next"><h4>Keep reading</h4><div class="pn-list">${story ? `<a class="pn-card pn-story" href="/explore?story=${esc(story.id)}" data-story-start="${esc(story.id)}"><span class="pn-k">Story · ${story.steps.length} steps</span><b>${esc(story.title)}</b><span class="pn-t">${esc(story.blurb || '')}</span></a>` : ''}${near.map(card).join('')}</div></div>`;
  }
  // one note or claim of a file (e), with its status, who said it and its source; `extra` adds to its last line
  function factHtml(f, e, extra = '') {
    const src = f.source ? (f.source.file ? `<a href="${esc(fileUrl(f.source.file))}" target="_blank">📄 ${esc(f.source.file.split('/').pop())}</a>` : f.source.url ? `<a href="${esc(f.source.url)}" target="_blank" rel="noopener">source ↗</a>${archived(f.source.url)}`
      : byId.get(f.source.id)?.type === 'video' ? `<button class="ts" data-play="${f.source.id}@${f.source.t || 0}">▶ ${f.source.t != null ? fmtT(f.source.t) : 'video'}</button> ${chip(f.source.id)}`
      : `source: ${chip(f.source.id)}`) : '';
    const needs = !f.source && f.status !== 'documented' ? `<span class="needs" title="Add a source: video timestamp, document or link">needs source</span>` : '';
    return `<li class="fact" style="--st:var(--${f.status})"><div>${esc(f.text)}</div><div class="meta"><span class="stamp" title="${esc(STATUS[f.status].hint)}">${STATUS[f.status].label}</span>${f.by && f.by !== e.id ? `<span>by ${chip(f.by)}</span>` : ''}${src}${needs}${extra}</div></li>`;
  }
  // ── connecting the dots ──
  const strongAdj = id => adj.get(id).filter(x => x.kind !== 'mention' && !offGraph(byId.get(x.other)?.type));
  function possibleConnections(e, limit = 8) {
    const direct = new Set(strongAdj(e.id).map(x => x.other));
    const score = new Map();
    for (const n of direct) {
      const deg = strongAdj(n).length;
      if (deg > 40) continue; // hubs (e.g. NASA, Congress) connect everything and say little
      for (const x of strongAdj(n)) {
        const o = x.other;
        if (o === e.id || direct.has(o) || !visible.has(o)) continue;
        const s = score.get(o) || { w: 0, via: new Set() };
        s.w += 1 / Math.log2(2 + deg); s.via.add(n);
        score.set(o, s);
      }
    }
    return [...score].filter(([, s]) => s.via.size >= 2).sort((a, b) => b[1].w - a[1].w).slice(0, limit);
  }
  function shortestPath(a, b, withMentions) {
    const prev = new Map([[a, null]]);
    const q = [a];
    while (q.length) {
      const cur = q.shift();
      if (cur === b) break;
      for (const x of adj.get(cur)) {
        if (!withMentions && x.kind === 'mention') continue;
        if (prev.has(x.other)) continue;
        if (x.other !== b && strongAdj(x.other).length > 40) continue; // don't route through mega-hubs
        prev.set(x.other, { from: cur, edge: x });
        q.push(x.other);
      }
    }
    if (!prev.has(b)) return null;
    const hops = [];
    for (let cur = b; prev.get(cur); cur = prev.get(cur).from) hops.unshift({ id: cur, edge: prev.get(cur).edge, from: prev.get(cur).from });
    return hops;
  }
  function renderDots(e) {
    const out = [];
    const tog = (TOGETHER[e.id] || []).filter(r => byId.has(r[0]) && !(state.credibleOnly && byId.get(r[0]).cred === 'outside')).slice(0, 8);
    if (tog.length) {
      out.push(`<div class="p-sec p-side"><h4>Mentioned together <span>in transcripts</span></h4>
        <div class="small muted" style="margin:-4px 0 4px">Named within the same minute of video. <span class="new" style="font-family:var(--mono);font-size:9.5px;color:var(--accent);border:1px solid var(--accent);padding:0 4px;border-radius:2px">NEW</span> = not yet linked in the archive.</div>
        ${tog.map(([o, n, nv, vid, t, linked]) => `<div class="dots-item"><div>${chip(o)}${linked ? '' : '<span class="new">NEW</span>'}<div class="why">${n}× in ${nv} video${nv > 1 ? 's' : ''}</div></div><button class="ts" data-play="${vid}@${t}" title="First time they come up together">▶ ${fmtT(t)}</button></div>`).join('')}</div>`);
    }
    const pc = possibleConnections(e);
    if (pc.length) {
      out.push(`<div class="p-sec p-side"><h4>Possible connections <span>shared links</span></h4>
        <div data-collapse="5">${pc.map(([o, s]) => `<div class="dots-item"><div>${chip(o)}<div class="why">via ${[...s.via].slice(0, 4).map(v => esc(byId.get(v).name)).join(', ')}${s.via.size > 4 ? ` +${s.via.size - 4}` : ''}</div></div><button class="link" data-trace-to="${o}">trace</button></div>`).join('')}</div></div>`);
    }
    out.push(`<div class="p-sec p-side"><h4>Trace a connection</h4><div class="trace"><input id="trace-q" type="search" placeholder="From ${esc(e.name)} to…" autocomplete="off"><div class="dropdown" id="trace-dd" hidden></div></div>
      <label class="check small" style="margin:8px 0 0"><input type="checkbox" id="trace-mentions"> include transcript mentions</label><div id="trace-out"></div></div>`);
    return out.join('');
  }
  function runTrace(from, to) {
    const withM = $('#trace-mentions')?.checked;
    const hops = shortestPath(from, to, withM) || (!withM && shortestPath(from, to, true));
    const out = $('#trace-out');
    if (!out) return;
    if (!hops) { out.innerHTML = '<p class="muted small">No connection found yet.</p>'; return; }
    out.innerHTML = `<div class="path"><div class="hop">${chip(from)}</div>${hops.map(h => {
      const lbl = h.edge.dir === 'out' ? h.edge.label : (INVERSE[h.edge.label] || h.edge.label);
      return `<div class="via">${esc(lbl)}${h.edge.kind === 'mention' ? ' (transcript)' : ''}</div><div class="hop">${chip(h.id)}</div>`;
    }).join('')}</div><button class="btn small" style="margin-top:10px" data-show-path="${[from, ...hops.map(h => h.id)].join(',')}">Show on graph</button>`;
  }
  function showPath(ids) {
    go('graph');
    if (!cy) return;
    for (const id of ids) if (!visible.has(id)) visible.add(id);
    applyGraphFilter();
    cy.batch(() => {
      cy.elements().removeClass('faded hl path').addClass('faded');
      const nodes = cy.collection(ids.map(id => cy.getElementById(id)));
      nodes.removeClass('faded hidden').addClass('path');
      for (let i = 0; i < ids.length - 1; i++) {
        cy.edges().filter(ed => (ed.data('source') === ids[i] && ed.data('target') === ids[i + 1]) || (ed.data('source') === ids[i + 1] && ed.data('target') === ids[i]))
          .removeClass('faded hidden').addClass('path');
      }
    });
    cy.animate({ fit: { eles: cy.$('.path'), padding: 80 }, duration: 500 });
  }

  // PURSUE record summaries live in data/records.js, fetched on first need (or when the browser is idle)
  let recordsLoading = null;
  function loadRecordBodies() {
    if (!recordsLoading) recordsLoading = new Promise(res => {
      window.KBR = () => {
        for (const [id, html] of Object.entries(window.KB_RECORD_BODIES || {})) { const e = byId.get(id); if (e) { e.body = html; e.bodyLazy = false; searchCache.delete(id); } }
        res();
      };
      const s = document.createElement('script');
      s.src = `/data/records.js${window.BUILD ? `?v=${window.BUILD}` : ''}`;
      s.onerror = () => res();
      document.head.append(s);
    });
    return recordsLoading;
  }
  (window.requestIdleCallback || (f => setTimeout(f, 2500)))(() => loadRecordBodies(), { timeout: 8000 });
  // expand: arrows pointing out to the corners; back to the side panel: arrows pointing in
  const ICON_EXPAND = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
  const ICON_COLLAPSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
  // ── a connection: everything that links two files (a click on an edge of the graph) ──
  // the links on file, what each said about the other, the video moments with both, positions on the same claims,
  // where both are named in transcripts (the dashed links, hidden by default), and the files both connect to
  const momentKey = m => `${m.video}@${m.t}`;
  function pairMoments(a, b) {
    const A = byId.get(a), B = byId.get(b);
    if (A.type === 'video' || B.type === 'video') { const [v, o] = A.type === 'video' ? [a, b] : [b, a]; return (momentsFor.get(o) || []).filter(m => m.video === v); }
    const inB = new Set((momentsFor.get(b) || []).map(momentKey));
    return (momentsFor.get(a) || []).filter(m => inB.has(momentKey(m)));
  }
  // transcripts that name both: in a video, the times it names the other file; otherwise every video that names both,
  // with the times each is named, and how often they come up within the same minute
  function pairMentions(a, b) {
    const A = byId.get(a), B = byId.get(b), out = [];
    if (A.type === 'video' || B.type === 'video') {
      const [v, o] = A.type === 'video' ? [a, b] : [b, a];
      const hits = (MENTIONS[o] || []).filter(m => m[0] === v).map(([, t, snip]) => [t, snip]);
      if (hits.length) out.push({ vid: v, rows: [[o, hits]], together: 0 });
      return out;
    }
    const hitsOf = (id, vid) => (MENTIONS[id] || []).filter(m => m[0] === vid).map(([, t, snip]) => [t, snip]);
    for (const [vid, m] of videoMentions) {
      const ta = m.get(a), tb = m.get(b);
      if (!ta || !tb) continue;
      out.push({ vid, rows: [[a, hitsOf(a, vid)], [b, hitsOf(b, vid)]], together: ta.filter(t => tb.some(u => Math.abs(u - t) <= 60)).length });
    }
    return out.sort((x, y) => y.together - x.together || (y.rows[0][1].length + y.rows[1][1].length) - (x.rows[0][1].length + x.rows[1][1].length));
  }
  function renderPair(a, b) {
    const A = byId.get(a), B = byId.get(b), xs = pairLinks.get(pairKey(a, b)) || [];
    const h = [], nm = id => `<b>${esc(byId.get(id).name)}</b>`;
    const linksOn = xs.filter(x => x.kind === 'rel' || x.kind === 'text');
    const facts = [];
    for (const [holder, other] of [[A, b], [B, a]]) for (const f of holder.facts) if (f.by === other || f.source?.id === other) facts.push([f, holder]);
    const ms = pairMoments(a, b);
    const claims = ents.filter(c => c.type === 'claim').map(c => [c, (c.assertions || []).filter(x => x.by === a), (c.assertions || []).filter(x => x.by === b)]).filter(([, x, y]) => x.length && y.length);
    const heard = pairMentions(a, b), oneVideo = A.type === 'video' || B.type === 'video';
    const nb = id => new Set(strongAdj(id).map(x => x.other));
    const nbB = nb(b), shared = [...nb(a)].filter(id => id !== b && id !== a && nbB.has(id) && visible.has(id)).sort((x, y) => strongAdj(y).length - strongAdj(x).length);
    const t = id => TYPES[byId.get(id).type] || TYPES.concept;
    const count = (n, w) => n && `${n} ${w}${n === 1 ? '' : 's'}`;
    h.push(`<div class="dossier-strip"><span>Connection</span><span>${[count(linksOn.length, 'link'), count(facts.length, 'statement'), count(ms.length, 'moment'), count(heard.length, oneVideo ? 'transcript' : 'shared video')].filter(Boolean).join(' · ')}</span></div>`);
    h.push(`<div class="pair-head">${[a, b].map(id => `<a class="pair-end" data-goto="${esc(id)}" href="${hrefOf(id)}"><span class="badge type" style="--c:${t(id).color}">${t(id).label}</span><span class="pe-name">${esc(byId.get(id).name)}</span></a>`).join('<span class="pair-and" aria-hidden="true">↔</span>')}</div>`);
    if (linksOn.length) h.push(`<div class="p-sec"><h4>Links on file <span>${linksOn.length}</span></h4><ul class="pair-links">${linksOn.map(x => `<li><div>${nm(a)} <span class="pl-lbl">${esc(readFrom(x, a))}</span> ${nm(b)}</div>${x.note ? `<div class="pl-note">${esc(x.note)}</div>` : x.kind === 'text' ? `<div class="pl-note">Named in the description of ${esc(byId.get(x.s).name)}.</div>` : ''}</li>`).join('')}</ul></div>`);
    if (facts.length) h.push(`<div class="p-sec"><h4>What the files say <span>${facts.length}</span></h4><ul class="facts" data-collapse="5" data-fixed>${facts.map(([f, holder]) => factHtml(f, holder, `<span>in ${chip(holder.id)}</span>`)).join('')}</ul></div>`);
    if (ms.length) h.push(`<div class="p-sec"><h4>Video moments <span>${ms.length}</span></h4><div data-collapse="8" data-fixed>${ms.sort((x, y) => x.video.localeCompare(y.video) || x.t - y.t).map(m => `
      <div class="moment"><button class="ts" data-play="${m.video}@${m.t}">▶ ${fmtT(m.t)}</button><div><div>${esc(m.text)}</div><div class="who">${m.speaker ? chip(m.speaker) : ''}${m.video !== a && m.video !== b ? chip(m.video) : ''}</div></div></div>`).join('')}</div></div>`);
    if (claims.length) h.push(`<div class="p-sec"><h4>On the same claims <span>${claims.length}</span></h4><ul class="rec-list">${claims.map(([c, x, y]) => `<li><a href="${hrefOf(c.id)}" data-goto="${esc(c.id)}">${esc(c.name)}</a><div class="small muted">${[[a, x], [b, y]].map(([id, as]) => `${esc(byId.get(id).name)}: ${esc([...new Set(as.map(q => STANCE[q.stance]))].join(', '))}`).join(' · ')}</div></li>`).join('')}</ul></div>`);
    const tsRow = (vid, hits) => `${hits.slice(0, 8).map(([tt, sn]) => `<button class="ts" data-play="${vid}@${tt}" title="${esc(sn)}">${fmtT(tt)}</button>`).join('')}${hits.length > 8 ? `<span class="small muted">+${hits.length - 8}</span>` : ''}`;
    if (heard.length) h.push(`<div class="p-sec p-side"><h4>${oneVideo ? 'Named in the transcript' : 'Named in the same videos'} <span>${heard.length}</span></h4>
      <div class="small muted" style="margin:-4px 0 6px">Automatic name matches, shown as dashed links on the graph when transcript mentions are on.${oneVideo ? '' : ' “Together”: named within the same minute.'}</div>
      <div data-collapse="4">${heard.map(({ vid, rows, together }) => `<div class="mention-video"><div class="mv-t" data-goto="${vid}">${esc(byId.get(vid).name)}${together ? `<span>together ${together}×</span>` : ''}</div>
        ${rows.map(([id, hits]) => `<div class="mv-ts">${oneVideo ? '' : `<span class="mv-who">${esc(byId.get(id).name)}</span>`}${tsRow(vid, hits)}</div>`).join('')}
        ${oneVideo && rows[0][1][0][1] ? `<div class="snip"><button class="ts" data-play="${vid}@${rows[0][1][0][0]}">${fmtT(rows[0][1][0][0])}</button><span>“…${esc(rows[0][1][0][1])}…”</span></div>` : ''}</div>`).join('')}</div></div>`);
    if (shared.length) h.push(`<div class="p-sec p-side"><h4>Both connected to <span>${shared.length}</span></h4><div class="chips" data-collapse="16">${shared.map(id => chip(id)).join('')}</div></div>`);
    if (!linksOn.length && !facts.length && !ms.length) h.push(`<p class="small muted">The link comes from ${esc(xs.map(x => x.label).join(', '))}.</p>`);
    return h.join('');
  }
  function highlightPair(a, b) {
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass('faded hl');
      const ns = cy.getElementById(a).union(cy.getElementById(b)), ed = cy.getElementById(a).edgesWith(cy.getElementById(b));
      cy.elements().not(ns.union(ed)).addClass('faded');
      ns.addClass('hl'); ed.addClass('hl');
      cy.nodes().unselect();
    });
  }
  function openPair(a, b) {
    if (!byId.has(a) || !byId.has(b)) return;
    if (state.pair?.join('|') !== `${a}|${b}`) track('select_content', { content_type: 'connection', item_id: pairKey(a, b), method: 'graph_edge' });
    const show = () => {
      state.sel = null; state.pair = [a, b];
      const body = $('#panel-body');
      body.innerHTML = renderPair(a, b);
      if (state.reading) layoutReading(body); else { body.classList.remove('reading'); sectionNav(body); }
      applyCollapse(body, state.reading ? 2 : 1);
      $('#panel').hidden = false; $('#panel').scrollTop = 0;
      $('#app').classList.add('has-panel'); $('#app').classList.toggle('reading', !!state.reading);
      $('#panel-expand').innerHTML = state.reading ? ICON_COLLAPSE : ICON_EXPAND;
      $('#panel-expand').title = state.reading ? 'Back to side panel (R)' : 'Reading view (R)';
      applyPanelWidth(); afterResize();
      if (state.trail) renderTrailBar();
      highlightPair(a, b);
      setHash();
    };
    if ($('#panel').hidden) panelTransition('open', show); else show();
  }
  function openPanel(id) {
    state.pair = null;
    const e = byId.get(id);
    if (!e) { closePanel(); return; }
    if (e.bodyLazy) loadRecordBodies().then(() => { if (state.sel === id && !$('#panel').hidden) openPanel(id); });
    const body = $('#panel-body');
    body.innerHTML = renderPanel(e);
    if (state.reading) layoutReading(body); else { body.classList.remove('reading'); sectionNav(body); } // section links on every layout
    applyCollapse(body, state.reading ? 2 : 1);
    $('#panel').hidden = false;
    $('#panel').scrollTop = 0;
    $('#app').classList.add('has-panel');
    document.body.classList.add('has-panel'); // the header sits outside #app
    $('#app').classList.toggle('reading', !!state.reading);
    $('#panel-expand').innerHTML = state.reading ? ICON_COLLAPSE : ICON_EXPAND;
    $('#panel-expand').title = state.reading ? 'Back to side panel (R)' : 'Reading view (R)';
    $('#panel-expand').setAttribute('aria-label', state.reading ? 'Back to side panel' : 'Open in reading view');
    applyPanelWidth();
    afterResize();
  }
  // Long lists start collapsed: show the first N items (×factor in reading view) with a “show all” toggle
  function applyCollapse(root, factor = 1) {
    for (const box of root.querySelectorAll('[data-collapse]')) {
      const n = +box.dataset.collapse * (box.closest('.p-side') || box.hasAttribute('data-fixed') ? 1 : factor); // side-column lists, and moments and notes (data-fixed), stay short in reading view too
      const items = [...box.children];
      if (items.length <= n + 1) continue;
      items.slice(n).forEach(el => el.classList.add('collapsed'));
      const btn = document.createElement('button');
      btn.className = 'link show-all';
      btn.textContent = `show all ${items.length} ▾`;
      btn.onclick = () => { items.forEach(el => el.classList.remove('collapsed')); btn.remove(); };
      box.after(btn);
    }
  }
  // Jump links to a file's sections, under its header: a row in the reading view, a strip that scrolls sideways in
  // the side panel and on phones. Short files (fewer than three sections) don't need them.
  function sectionNav(body) {
    const secs = [...body.querySelectorAll(':scope > .p-sec')];
    if (secs.length < 3) return;
    const nav = document.createElement('nav');
    nav.className = 'rd-nav';
    nav.innerHTML = secs.map((sec, i) => { sec.id ||= `sec-${i}`; const h = sec.querySelector('h4'); return h ? `<a href="#" data-jump="${sec.id}">${esc(h.childNodes[0].textContent.trim())}</a>` : ''; }).join('');
    body.insertBefore(nav, secs[0]);
  }
  // Reading view: header across the top, jump links, main content left, connections/mentions right
  function layoutReading(body) {
    body.classList.add('reading');
    const secs = [...body.querySelectorAll(':scope > .p-sec')];
    const left = document.createElement('div'), right = document.createElement('div');
    left.className = 'rd-main'; right.className = 'rd-side';
    sectionNav(body);
    const grid = document.createElement('div');
    grid.className = 'rd-grid';
    grid.append(left, right);
    body.append(grid);
    // a person's key testimony heads the right-hand column, so the profile stays where the early page drew it
    for (const sec of secs) (sec.classList.contains('p-side') || sec.classList.contains('p-rd-side') ? right : left).append(sec);
    for (const sel of ['.p-more', '.p-next', '.p-edit']) { const el = body.querySelector(`:scope > ${sel}`); if (el) left.append(el); } // the folded tools and the foot end the main column
  }
  // Panel animations: the browser's View Transitions morph the panel between its old and new box (narrow ↔ reading
  // view, slide in/out on open/close; a sheet on phones). Without support, or with reduced motion, changes are instant.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function panelTransition(kind, update) {
    // no animation when the change comes from the address (opening a link, Back/Forward): only for clicks
    if (!document.startViewTransition || reduceMotion.matches || document.hidden || routing) { update(); return; }
    const root = document.documentElement;
    root.dataset.vt = kind; // open | close | expand | collapse: picks the keyframes in app.css
    const t = document.startViewTransition(update);
    t.ready.catch(() => {}); // a transition skipped by the next one rejects; nothing to do
    t.finished.finally(() => { if (root.dataset.vt === kind) delete root.dataset.vt; });
  }
  function setReading(on) {
    panelTransition(on ? 'expand' : 'collapse', () => {
      state.reading = on;
      if (state.sel) openPanel(state.sel);
      else if (state.pair) openPair(...state.pair);
      if (!on) { afterResize(); if (state.view === 'graph' && state.trail) setTimeout(() => frameTrail(), 80); } // the graph was laid out behind the file
    });
  }
  // Drag the panel's left edge to resize (desktop); width remembered per browser
  function applyPanelWidth() {
    const w = store.get('panelW', null);
    if (w && !state.reading && innerWidth > 860) $('#app').style.setProperty('--panel-user-w', `${w}px`);
    else $('#app').style.removeProperty('--panel-user-w');
  }
  document.addEventListener('input', ev => {
    if (ev.target.id !== 'trace-q') return;
    const res = searchEntities(ev.target.value, 8).filter(x => x.id !== state.sel);
    const dd = $('#trace-dd');
    dd.innerHTML = res.map(x => `<div ${ddTyped(x)} data-trace-target="${x.id}"><div><div class="t">${esc(x.name)} ${ddType(x)}</div></div></div>`).join('');
    dd.hidden = !res.length;
  });
  function closePanel() {
    state.reading = false;
    $('#app').classList.remove('reading');
    $('#panel').hidden = true;
    $('#app').classList.remove('has-panel');
    document.body.classList.remove('has-panel');
    afterResize();
  }
  // Phones: an open file (or connection) is a sheet over the page whose tab is lit (Explore, Latest, Videos…).
  // "Done" closes it and shows that page; "‹ Back" shows only when there is an earlier file in the sheet, or the
  // visitor came from the home page, and steps back one entry. Each history entry of a sheet carries (sheetFields):
  // d = the entry Done returns to, c = whether that entry is the first file itself (the page underneath has no entry of
  // its own: a direct link, or a file opened from the home page), so it is closed there, in place; k = Back shows.
  // Done rewinds the history rather than adding an entry, so the phone's own back gesture after it doesn't reopen the file.
  // Tested by tests/phone-sheet.test.mjs.
  // On Explore, Done leaves the graph centred on the file that was open: lit in place when it is on screen, else
  // shown with its connections as a trail (as "Explore from here", without a history entry of its own).
  let closeOnArrive = false, focusOnArrive = null;
  $('#panel-back').addEventListener('click', () => history.back());
  $('#panel-done').addEventListener('click', () => {
    const h = history.state || {}, n = h.n || 0, id = state.sel;
    if (h.sh && h.d < n) { closeOnArrive = !!h.c; focusOnArrive = id; history.go(h.d - n); return; }
    select(null, { replace: true });
    focusFile(id);
  });
  function focusFile(id) {
    if (!id || state.view !== 'graph' || state.sel || state.pair) return;
    const g = byId.has(id) && offGraph(byId.get(id).type) ? graphAnchor(id) : id;
    if (!g || !byId.has(g)) return;
    const n = cy?.getElementById(g);
    if (n?.length && !n.hasClass('hidden')) { highlight(g, true); requestAnimationFrame(() => frameEles(n.closedNeighborhood().nodes().not('.hidden'), true, false, n)); return; }
    state.trail = { steps: [g], open: new Set([g]), pinned: new Set() };
    state.hiddenIds.delete(g);
    renderTrailBar();
    trailChanged(g, { relayout: true });
  }
  function syncSheetBar() { $('#panel-back').hidden = !history.state?.k; }
  function afterResize() { requestAnimationFrame(() => { if (!cy) ensureGraph(); cy?.resize(); map?.invalidateSize(); }); } // a graph uncovered for the first time is built now
  $('#panel-close').addEventListener('click', () => select(null));
  // claims page: a click opens the claim beside the list, a double-click opens it full width (the reading view)
  document.addEventListener('dblclick', e => {
    const card = e.target.closest('.claim-card');
    if (!card || state.reading || window.innerWidth <= 860) return;
    window.getSelection()?.removeAllRanges(); // a double-click also selects a word
    if (state.sel !== card.dataset.goto) select(card.dataset.goto, { from: 'claims' });
    trackReading('dblclick');
    setReading(true);
  });
  // so we can see whether people discover the reading view: which way, from which file, by button or the R key
  function trackReading(method) { track('reading_view', { action: state.reading ? 'collapse' : 'expand', method, content_type: byId.get(state.sel)?.type, item_id: state.sel }); }
  $('#panel-expand').addEventListener('click', () => { trackReading('button'); setReading(!state.reading); });
  $('#panel').addEventListener('click', e => {
    const cr = e.target.closest('.p-crumbs a[data-view]');
    if (cr) { e.preventDefault(); if (cr.dataset.shelf) shelfTab = cr.dataset.shelf; go(cr.dataset.view, { keepSel: false }); return; }
    const j = e.target.closest('[data-jump]');
    if (j) { e.preventDefault(); $('#' + j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  (() => {
    const handle = $('#panel-resize');
    let startX = 0, startW = 0;
    const move = ev => {
      const w = Math.max(320, Math.min(innerWidth - 360, startW + (startX - ev.clientX)));
      $('#app').style.setProperty('--panel-user-w', `${w}px`);
      cy?.resize(); map?.invalidateSize();
    };
    const up = () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
      document.body.classList.remove('resizing');
      store.set('panelW', parseInt($('#app').style.getPropertyValue('--panel-user-w')) || null);
      afterResize();
    };
    handle.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      startX = ev.clientX; startW = $('#panel').getBoundingClientRect().width;
      document.body.classList.add('resizing');
      document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
    });
    handle.addEventListener('dblclick', () => { store.set('panelW', null); applyPanelWidth(); afterResize(); });
  })();
  $('#panel').addEventListener('click', e => {
    const more = e.target.closest('[data-more]');
    if (more) {
      const vid = more.dataset.more, id = state.sel;
      const hits = (MENTIONS[id] || []).filter(m => m[0] === vid);
      more.parentElement.innerHTML = hits.map(([, t, s]) => `<button class="ts" data-play="${vid}@${t}" title="${esc(s)}">${fmtT(t)}</button>`).join('');
      return;
    }
    const tt = e.target.closest('[data-trace-to]');
    if (tt) { runTrace(state.sel, tt.dataset.traceTo); $('#trace-out')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    const sp = e.target.closest('[data-show-path]');
    if (sp) { showPath(sp.dataset.showPath.split(',')); return; }
    const td = e.target.closest('#trace-dd .dd-item');
    if (td) { $('#trace-dd').hidden = true; $('#trace-q').value = byId.get(td.dataset.traceTarget).name; runTrace(state.sel, td.dataset.traceTarget); return; }
    const ft = e.target.closest('[data-filter-tag]');
    if (ft) { state.tags = new Set([ft.dataset.filterTag]); filtersChanged(); return; }
    const cp = e.target.closest('[data-copy]');
    if (cp) { navigator.clipboard?.writeText(cp.dataset.copy); cp.textContent = 'copied'; }
  });

  // ───────────── videos ─────────────
  const TR = new Map();
  const trWaiters = new Map();
  window.KBT = (id, data) => { TR.set(id, data); trWaiters.get(id)?.forEach(r => r(data)); trWaiters.delete(id); };
  function loadTranscript(id) {
    if (TR.has(id)) return Promise.resolve(TR.get(id));
    if (!byId.get(id)?.transcript) return Promise.resolve(null);
    return new Promise(res => {
      if (!trWaiters.has(id)) {
        trWaiters.set(id, []);
        const s = document.createElement('script');
        s.src = `/data/transcripts/${encodeURIComponent(id)}.js${window.BUILD ? `?v=${window.BUILD}` : ''}`;
        s.onerror = () => { trWaiters.get(id)?.forEach(r => r(null)); trWaiters.delete(id); };
        document.head.append(s);
      }
      trWaiters.get(id).push(res);
    });
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-close-video]')) { e.preventDefault(); closeVideo(); } });
  $('#vid-list').addEventListener('click', e => {
    const o = e.target.closest('[data-open-video]');
    if (o) { openVideo(o.dataset.openVideo, 0, false); return; }
  });

  // the Videos search box: titles, people and cases filter the list at once; transcripts are searched after a pause
  let tqTimer, tqListTimer;
  $('#tq').addEventListener('input', () => {
    clearTimeout(tqTimer); clearTimeout(tqListTimer);
    tqListTimer = setTimeout(() => { renderVidSide(); if (!state.video) renderBrowse(); }, 150);
    tqTimer = setTimeout(runTranscriptSearch, 350);
  });
  // document full text (extracted PDFs), loaded lazily like transcripts
  const DT = new Map();
  const dtWaiters = new Map();
  window.KBD = (id, parts) => { DT.set(id, parts); dtWaiters.get(id)?.forEach(r => r(parts)); dtWaiters.delete(id); };
  function loadDocText(id) {
    if (DT.has(id)) return Promise.resolve(DT.get(id));
    return new Promise(res => {
      if (!dtWaiters.has(id)) {
        dtWaiters.set(id, []);
        const s = document.createElement('script');
        s.src = `/data/doctext/${encodeURIComponent(id)}.js${window.BUILD ? `?v=${window.BUILD}` : ''}`;
        s.onerror = () => { dtWaiters.get(id)?.forEach(r => r(null)); dtWaiters.delete(id); };
        document.head.append(s);
      }
      dtWaiters.get(id).push(res);
    });
  }
  const docEnts = ents.filter(e => e.doctext);
  // one-to-one character normalisation, so match offsets point back into the original page text
  const normCache = new Map();
  const normPage = (key, txt) => { let n = normCache.get(key); if (n === undefined) { n = txt.toLowerCase().replace(/[^\p{L}\p{N}']/gu, ' '); normCache.set(key, n); } return n; };
  let lastSearch = null;

  async function runTranscriptSearch() {
    trackSearch($('#tq').value, 'transcripts');
    const q = $('#tq').value.trim();
    if (q.length < 2) { lastSearch = null; return; }
    const vids = videos.filter(v => v.transcript && !(state.credibleOnly && v.cred === 'outside'));
    if (TR.size < vids.length) $('#tq-info').textContent = 'Loading transcripts (first search only)…';
    await Promise.all(vids.map(v => loadTranscript(v.id)));
    if ($('#tq').value.trim() !== q) return;
    const needle = q.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    // "non-human" should also match "non human" and "nonhuman" in auto-captions
    const re = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'), 'i');
    const vOut = [];
    let vTotal = 0;
    for (const v of vids) {
      const segs = TR.get(v.id)?.segments || [];
      const hits = [];
      for (let i = 0; i < segs.length; i++) {
        // join with the next line so phrases split across caption lines still match
        const win = segs[i][1] + ' ' + (segs[i + 1]?.[1] || '');
        if (re.test(win.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ')) && !(hits.length && segs[i][0] - hits[hits.length - 1][0] < 8)) hits.push([segs[i][0], win]);
      }
      if (hits.length) { vTotal += hits.length; vOut.push([v, hits]); }
    }
    vOut.sort((a, b) => b[1].length - a[1].length);
    lastSearch = { q, needle, vOut, vTotal };
    renderVidSide();
    if (!state.video && state.view === 'videos') renderBrowse();
  }
  // document full text, searched from the top search bar: one hit per matching page, with a snippet around the
  // first match
  async function searchDocuments(q) {
    // the bulk MoD UFO files are searched on their own page (/mod-files), not here
    const docs = docEnts.filter(e => !(state.credibleOnly && e.cred === 'outside') && !e.doctext.optin);
    await Promise.all(docs.map(d => loadDocText(d.id)));
    const needle = q.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const reG = new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'), 'gi');
    const dOut = [];
    let dTotal = 0;
    for (const d of docs) {
      const hits = [];
      (DT.get(d.id) || []).forEach((part, pi) => part.pages.forEach((txt, i) => {
        if (!txt) return;
        const norm = normPage(`${d.id}|${pi}|${i}`, txt);
        reG.lastIndex = 0;
        const m = reG.exec(norm);
        if (!m) return;
        let n = 1;
        while (reG.exec(norm) && n < 99) n++;
        const a = Math.max(0, m.index - 90), b = Math.min(txt.length, m.index + m[0].length + 110);
        hits.push({ file: part.file, page: i + 1, n, snip: (a ? '…' : '') + txt.slice(a, b) + (b < txt.length ? '…' : '') });
      }));
      if (hits.length) { dTotal += hits.reduce((s2, h) => s2 + h.n, 0); dOut.push([d, hits]); }
    }
    dOut.sort((a, b) => b[1].length - a[1].length);
    return { needle, dOut, dTotal };
  }


  let yt = null, ytReady = null, ytPending = null, ytReadyFlag = false, syncTimer = null, curTab = 'moments';
  const playYT = ({ id, t, autoplay }) => (autoplay ? yt.loadVideoById({ videoId: id, startSeconds: t }) : yt.cueVideoById({ videoId: id, startSeconds: t }));
  function ensureYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(res => {
      window.onYouTubeIframeAPIReady = res;
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.append(s);
    });
    return ytReady;
  }
  // X's embed script, loaded once on first use
  let xWidgets = null;
  const loadXWidgets = () => xWidgets ||= new Promise(res => {
    if (window.twttr?.widgets) return res(window.twttr);
    const sc = document.createElement('script');
    sc.src = 'https://platform.twitter.com/widgets.js'; sc.async = true;
    sc.onload = () => (window.twttr?.ready ? twttr.ready(t => res(t)) : res(window.twttr));
    sc.onerror = () => res(null);
    document.head.append(sc);
  });
  // brief non-blocking notice at the bottom of the screen
  let toastTimer;
  function toast(msg) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.append(el); }
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 4000);
  }
  const usingLocal = () => !$('#local-video').hidden;
  function currentTime() { return usingLocal() ? $('#local-video').currentTime : (yt?.getCurrentTime?.() || 0); }

  async function openVideo(id, t = 0, autoplay = true, { replace = false } = {}) {
    const v = byId.get(id);
    if (!v) return;
    const same = state.video === id;
    state.video = id;
    state.videoT = Math.floor(t) || 0; // the moment, kept in the address (?t=) so a copied link reopens it
    // phones: the file card covers the whole screen, so close it to show the player (Back reopens it)
    if (state.sel && matchMedia('(max-width: 860px)').matches) { state.sel = null; panelTransition('close', () => { if (!state.sel) closePanel(); }); }
    if (state.view !== 'videos') go('videos', { keepSel: true });
    setHash({ replace });
    $('#player-empty').hidden = true;
    $('#vid-browse').hidden = true; $('#player-col').hidden = false;
    vsShowFilters = false; renderVidSide(); // the side panel becomes the playlist
    $('#player-wrap').classList.remove('x-embed');
    $$('.vl-item').forEach(el => el.classList.toggle('on', el.dataset.openVideo === id));
    // show title, moments and transcript at once; the YouTube player loads in parallel
    if (!same) { curTab = v.moments?.length ? 'moments' : v.chapters?.length ? 'chapters' : 'transcript'; renderVideoDetail(v); }
    if (v.local || v.stream || v.dvids) {
      const el = $('#local-video');
      $('#yt').hidden = true; el.hidden = false;
      try { yt?.pauseVideo?.(); } catch { /* not ready */ }
      // dev server: local copy in media/; public site: our own copy streamed from R2 (videos with `stream:`),
      // or DVIDS's own MP4 (U.S. government media, served from DVIDS's CDN); if that fails, DVIDS's embed player
      if (!same) {
        el.src = v.local ? '/' + v.local : v.stream ? fileUrl(v.stream) : v.dvids.mp4;
        el.poster = v.thumb ? fileUrl(v.thumb) : v.dvids?.poster || '';
        el.onerror = !v.local && !v.stream && v.dvids ? () => {
          if (state.video !== id) return;
          el.hidden = true; el.removeAttribute('src');
          $('#player-empty').hidden = false;
          $('#player-empty').innerHTML = `<iframe class="dv-embed" src="https://www.dvidshub.net/video/embed/${encodeURIComponent(v.dvids.id)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(v.name)}"></iframe>`;
        } : null;
      }
      el.currentTime = t;
      if (autoplay) el.play().catch(() => {});
    } else if (!v.youtube) {
      // non-YouTube video without a local copy (e.g. on the public site): link to the original post
      $('#local-video').hidden = true; $('#yt').hidden = true;
      const src = vsource(v);
      const xId = (v.url || '').match(/(?:x|twitter)\.com\/[^/]+\/status\/(\d+)/)?.[1];
      $('#player-empty').hidden = false;
      if (xId) {
        // X posts play in place through X's official embed (X serves the video; the archive never re-hosts it).
        // The embed has no seek API, so moment timestamps show the time to skip to instead of jumping.
        $('#player-wrap').classList.add('x-embed');
        yt?.pauseVideo?.();
        if (!same || !$('#player-empty .x-post')) {
          $('#player-empty').innerHTML = `<div class="x-post" data-x="${xId}"><a href="${esc(v.url)}" target="_blank" rel="noopener">Loading the post from X… ↗</a></div>`;
          loadXWidgets().then(tw => {
            const box = $(`#player-empty .x-post[data-x="${xId}"]`);
            if (!tw || !box) return;
            tw.widgets.createTweet(xId, box, { theme: document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', dnt: true, conversation: 'none', align: 'center', width: 550 })
              .then(el => { if (el) box.querySelector('a')?.remove(); });
          });
        }
        if (t > 0) toast(`Skip to ${fmtT(t)} in the X player`);
      } else {
        $('#player-empty').innerHTML = `This video is hosted on ${esc(src.label)}.<br><br>${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">Watch it on ${esc(src.label)} ↗</a>` : ''}<br><br><span class="small">The transcript and moments below are searchable here.</span>`;
      }
    } else if (location.protocol === 'file:') {
      $('#player-empty').hidden = false;
      $('#player-empty').innerHTML = `Embedded playback needs the local server (<code>npm run dev</code>).<br><br><a href="https://www.youtube.com/watch?v=${v.youtube}&t=${Math.floor(t)}s" target="_blank" rel="noopener">Open on YouTube at ${fmtT(t)} ↗</a>`;
    } else {
      $('#local-video').hidden = true; $('#local-video').pause?.(); $('#yt').hidden = false;
      await ensureYT();
      const want = { id: v.youtube, t, autoplay };
      if (!yt) {
        ytReadyFlag = false;
        yt = new YT.Player('yt', {
          host: 'https://www.youtube-nocookie.com', // privacy-enhanced mode: no YouTube cookies until a video is played
          videoId: v.youtube, playerVars: { start: Math.floor(t), autoplay: autoplay ? 1 : 0, rel: 0, modestbranding: 1, playsinline: 1 },
          events: { onStateChange: ev => { if (ev.data === 0) videoTick(state.video, 1, 1, true); }, onReady: () => {
            ytReadyFlag = true;
            // a different video may have been requested while the player was still loading
            const p = ytPending; ytPending = null;
            if (p && p.id !== v.youtube) playYT(p);
          } },
        });
      } else if (!ytReadyFlag) {
        ytPending = want; // player still initialising: apply once ready
      } else if (same) {
        yt.seekTo(t, true); if (autoplay) yt.playVideo();
      } else playYT(want);
    }
    if (same && curTab === 'transcript') syncTranscript(true);
  }

  async function renderVideoDetail(v) {
    const vm = videoMentions.get(v.id);
    const tabs = [
      ['moments', `Moments${v.moments?.length ? ` (${v.moments.length})` : ''}`],
      ['chapters', `Chapters${v.chapters?.length ? ` (${v.chapters.length})` : ''}`],
      ['transcript', 'Transcript'],
      ['mentions', `Mentioned${vm?.size ? ` (${vm.size})` : ''}`],
      ['about', 'About'],
    ];
    const people = adj.get(v.id).filter(x => x.kind !== 'mention' && x.label !== 'mentions').map(x => x.other);
    $('#vid-detail').innerHTML = `<div class="vd-head"><button class="link vd-back" data-close-video>← All videos</button><h2>${esc(v.name)}</h2>
      <div class="vd-meta"><span>${esc([v.channel, fmtD(v.date), fmtDur(v.duration)].filter(Boolean).join(' · '))}</span>
      ${vsource(v).url ? `<a href="${esc(vsource(v).url)}" target="_blank" rel="noopener">${vsource(v).label} ↗</a>` : ''}
      <a href="${hrefOf(v.id)}" data-goto="${v.id}">Details</a></div>
      ${seriesNav(v)}
      ${people.length ? `<div class="chips" style="margin-top:8px">${[...new Set(people)].map(id => chip(id)).join('')}</div>` : ''}${signupBlock('file')}</div>
      <div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${curTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="tab-body" id="tab-body"></div>`;
    await renderTab(v);
  }

  // sessions of one recording (series: <hearing id>, part: N): previous / next, and every session on file
  function seriesNav(v) {
    if (!v.series) return '';
    const parts = videos.filter(x => x.series === v.series).sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
    const i = parts.indexOf(v), s = byId.get(v.series), prev = parts[i - 1], next = parts[i + 1];
    const btn = (x, l) => x ? `<button class="link" data-open-video="${x.id}" title="${esc(x.name)}">${l}</button>` : `<span class="muted">${l}</span>`;
    return `<div class="vd-series"><div><span class="muted small">${s ? esc(s.name) : 'Series'}${v.part ? ` · session ${v.part}${s?.parts ? ` of ${s.parts}` : ''}` : ''}${s?.parts && parts.length < s.parts ? ` · ${parts.length} on file` : ''}</span>
      ${btn(prev, '← Previous')}${btn(next, 'Next →')}</div>
      <div class="vd-parts">${parts.map(x => `<button data-open-video="${x.id}" class="${x === v ? 'on' : ''}" title="${esc(x.name)}">${x.part ?? '•'}</button>`).join('')}</div></div>`;
  }

  // YouTube descriptions: make URLs clickable (new tab) and timestamps seek the player.
  function linkifyDescription(v) {
    const text = v.description || 'No description.';
    const dur = v.duration || Infinity;
    const re = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])|((?<![\d:])(?:\d{1,2}:)?\d{1,2}:\d{2}(?![\d:]))/g;
    let out = '', last = 0;
    for (const m of text.matchAll(re)) {
      out += esc(text.slice(last, m.index));
      last = m.index + m[0].length;
      if (m[1]) {
        const url = m[1];
        const sameVideo = /(?:youtube\.com\/watch\?[^\s]*v=|youtu\.be\/)([\w-]{11})/.exec(url);
        const t = /[?&#]t=(\d+h)?(\d+m)?(\d+)s?/.exec(url);
        if (sameVideo && sameVideo[1] === v.youtube && t) {
          const secs = (parseInt(t[1]) || 0) * 3600 + (parseInt(t[2]) || 0) * 60 + (parseInt(t[3]) || 0);
          out += `<button class="ts" data-play="${v.id}@${secs}">▶ ${fmtT(secs)}</button>`;
        } else {
          out += `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`;
        }
      } else {
        const parts = m[2].split(':').map(Number);
        const secs = parts.reduce((a, p) => a * 60 + p, 0);
        const valid = parts.slice(1).every(p => p < 60) && secs <= dur + 1;
        out += valid ? `<button class="ts" data-play="${v.id}@${secs}">${esc(m[2])}</button>` : esc(m[2]);
      }
    }
    return out + esc(text.slice(last));
  }

  async function renderTab(v) {
    const body = $('#tab-body');
    if (!body) return;
    $$('#vid-detail .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === curTab));
    if (curTab === 'moments') {
      body.innerHTML = v.moments?.length ? v.moments.slice().sort((a, b) => a.t - b.t).map(m => `<div class="moment"><button class="ts" data-play="${v.id}@${m.t}">▶ ${fmtT(m.t)}</button><div><div>${esc(m.text)}</div><div class="who">${m.speaker ? chip(m.speaker) : ''}${m.refs.map(r => chip(r)).join('')}</div></div></div>`).join('')
        : `<p class="muted">No curated moments yet. Add them under <code>moments:</code> in <code>${esc(v.file)}</code> — or use the Transcript tab to find the exact time.</p>`;
    } else if (curTab === 'chapters') {
      body.innerHTML = v.chapters?.length ? v.chapters.map(c => `<div class="moment"><button class="ts" data-play="${v.id}@${c.t}">${fmtT(c.t)}</button><div>${esc(c.title)}</div></div>`).join('') : '<p class="muted">This video has no chapter markers.</p>';
    } else if (curTab === 'mentions') {
      const vm = videoMentions.get(v.id);
      body.innerHTML = vm?.size ? [...vm].sort((a, b) => b[1].length - a[1].length).map(([id, ts]) => `<div class="moment"><div>${chip(id, `<span class="n">${ts.length}</span>`)}</div><div class="mv-ts" style="display:flex;flex-wrap:wrap;gap:4px">${ts.map(t => `<button class="ts" data-play="${v.id}@${t}">${fmtT(t)}</button>`).join('')}</div></div>`).join('')
        : '<p class="muted">No known names found in this transcript.</p>';
    } else if (curTab === 'about') {
      body.innerHTML = `<div class="p-body about" style="white-space:pre-wrap;color:var(--muted);font-size:13px">${linkifyDescription(v)}</div>`;
    } else if (curTab === 'transcript') {
      body.innerHTML = '<p class="muted">Loading transcript…</p>';
      const tr = await loadTranscript(v.id);
      if (state.video !== v.id || curTab !== 'transcript') return;
      if (!tr) {
        const id = v.youtube || v.media;
        // the how-to is only useful on the dev server
        body.innerHTML = `<p class="muted">No transcript yet for this video.</p>` + (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? `<p class="small muted">Try <code>npm run fetch -- ${esc(id)}</code>. If YouTube has no captions for it, download the audio and transcribe it locally: <code>yt-dlp -f bestaudio[ext=m4a] -o media/${esc(id)}/audio.m4a -- ${esc(id)}</code> then <code>node scripts/transcribe.mjs -- ${esc(id)}</code>.</p>` : '');
        return;
      }
      // group caption lines into ~20-second paragraphs
      const paras = [];
      for (const [t, s] of tr.segments) {
        const last = paras[paras.length - 1];
        if (!last || t - last.t >= 20) paras.push({ t, text: s }); else last.text += ' ' + s;
      }
      body.innerHTML = `<div class="transcript-tools"><input id="tfind" type="search" placeholder="Find in this transcript…"><label class="check" style="margin:0"><input type="checkbox" id="tfollow" checked> Follow playback</label><span class="small muted">${({ 'youtube-auto': 'Auto-generated captions', youtube: 'Subtitles', whisper: 'Whisper transcript (local AI)', 'whisper-translated': 'Whisper translation to English (local AI)', translation: 'English translation of the published subtitles (by the archive)' })[tr.source] || 'Transcript'}</span></div>
        <div class="transcript" id="transcript">${paras.map(p => `<p data-t="${p.t}"><button class="ts">${fmtT(p.t)}</button><span>${esc(p.text)}</span></p>`).join('')}</div>`;
      $('#tfind').addEventListener('input', ev => {
        const q = ev.target.value.trim();
        const re = q.length > 1 ? new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi') : null;
        let first = null;
        $$('#transcript p').forEach((p, i) => {
          const span = p.querySelector('span');
          const text = paras[i].text;
          const has = re && re.test(text);
          if (re) re.lastIndex = 0;
          span.innerHTML = has ? esc(text).replace(re, '<mark>$1</mark>') : esc(text);
          if (has && !first) first = p;
        });
        if (first) scrollWithin($('#transcript'), first, false);
      });
      syncTranscript(true);
    }
  }
  // scroll a paragraph to the middle of its own scroll box without moving the page (keeps the player visible);
  // measured on screen, since offsetTop depends on which ancestor is positioned (the box itself is position: relative)
  function scrollWithin(box, el, smooth) {
    const top = box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + el.clientHeight / 2;
    box.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  }
  function syncTranscript(force) {
    const el = $('#transcript');
    if (!el || !state.video) return;
    const t = currentTime();
    const ps = $$('p', el);
    let cur = null;
    for (const p of ps) { if (+p.dataset.t <= t + 0.5) cur = p; else break; }
    const prev = $('p.now', el);
    if (cur !== prev || force) {
      prev?.classList.remove('now');
      cur?.classList.add('now');
      if (cur && ($('#tfollow')?.checked || force)) scrollWithin(el, cur, !force);
    }
  }
  clearInterval(syncTimer);
  syncTimer = setInterval(() => {
    if (state.view !== 'videos' || curTab !== 'transcript') return;
    const playing = usingLocal() ? !$('#local-video').paused : yt?.getPlayerState?.() === 1;
    if (playing) syncTranscript(false);
  }, 700);
  $('#vid-detail').addEventListener('click', e => {
    const o = e.target.closest('[data-open-video]');
    if (o) { openVideo(o.dataset.openVideo, 0, false); return; }
    const tab = e.target.closest('[data-tab]');
    if (tab) { curTab = tab.dataset.tab; renderTab(byId.get(state.video)); return; }
    const p = e.target.closest('#transcript p');
    if (p) { seek(+p.dataset.t); }
  });
  function seek(t) {
    if (usingLocal()) { $('#local-video').currentTime = t; $('#local-video').play().catch(() => {}); }
    else if (yt?.seekTo) { yt.seekTo(t, true); yt.playVideo(); }
    setTimeout(() => syncTranscript(true), 150);
  }


  // ───────────── home / landing ─────────────
  function homeStats() {
    const people = ents.filter(e => e.type === 'person' && e.cred === 'credible').length;
    const facts = ents.flatMap(e => e.facts);
    return [
      [people, 'official sources', 'people with an official role, on the record'],
      [KB.stats.transcriptHours, 'hours of testimony', `${KB.stats.transcripts} transcribed videos, searchable to the second`],
      [ents.filter(e => e.type === 'record').length, 'official records', 'declassified files from the PURSUE releases'],
      [ents.filter(e => e.type === 'hearing').length, 'hearings & briefings', 'from 1966 to today, with transcripts'],
      [`${facts.filter(f => f.status === 'documented').length}`, 'documented statements', `of ${facts.length} sourced statements, each with its status shown`],
    ];
  }
  const START_HERE = [
    { kicker: 'Testimony · 2023', title: 'Under oath: David Grusch', text: 'A former intelligence officer tells Congress about “a multi-decade UAP crash retrieval and reverse-engineering program”. Jump to the exact second.', action: 'data-play="v-2023-07-26-hearing-a@1926"', need: 'v-2023-07-26-hearing-a', cta: '▶ Watch at 32:06' },
    { kicker: 'Incident · 2004', title: 'The Nimitz “Tic Tac”', text: 'Pilots, radar operators and a FLIR video: one object, eight military witnesses, and two decades of testimony.', action: 'data-home-goto="inc-nimitz-2004"', need: 'inc-nimitz-2004', cta: 'Open the case file' },
    { kicker: 'Paper trail · 2008–2012', title: 'AAWSAP, in its own documents', text: 'The DIA program behind the 2017 revelations, from its Statement of Objectives to all 37 research papers, now declassified.', action: 'data-home-goto="aawsap"', need: 'aawsap', cta: 'Follow the documents' },
    { kicker: 'Pattern · 1964–2003', title: 'Nuclear sites', text: 'Missile silos, launch facilities and warheads: a recurring thread across forty years of service-member accounts.', action: `data-preset='{"view":"map","tags":["nuclear"]}'`, cta: 'See them on the map' },
    { kicker: 'Provenance · 2002', title: 'The Wilson memo', text: 'Entered into the congressional record in 2022. What that proves, and what it doesn’t: provenance kept separate from claims.', action: 'data-home-goto="doc-wilson-memo"', need: 'doc-wilson-memo', cta: 'Read the dossier' },
    { kicker: 'Official record · 1947 → 2026', title: 'From Twining to PURSUE', text: '“Something real and not visionary or fictitious.” Eighty years of official statements, from the first Air Force opinion to the 2026 releases.', action: `data-preset='{"view":"timeline","types":["document","event","program","hearing"]}'`, cta: 'Walk the timeline' },
  ];
  // The home page's first slide: the entry pinned on Latest (`featured:`) while one is pinned, since the owner pinned it
  // for a reason; otherwise a case or hearing that happened on this date (or within three days of it) in an earlier
  // year, the best connected first. With a clip when one is on file.
  function onThisDay(today) {
    const f = latestData().featured[0];
    if (f) return { e: f, label: 'Featured' };
    const y = today.slice(0, 4);
    const gap = e => Math.round(annivGap(e.date, today));
    const c = ents.filter(e => ['incident', 'hearing', 'event'].includes(e.type) && /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || '')) && e.date.slice(0, 4) < y && e.cred !== 'outside' && !resolved(e) && gap(e) <= 3)
      .sort((a, b) => gap(a) - gap(b) || adj.get(b.id).length - adj.get(a.id).length)[0];
    return c ? { e: c, label: gap(c) ? `This week in ${c.date.slice(0, 4)}` : `On this day in ${c.date.slice(0, 4)}` } : null;
  }
  // The home page's carousel: the first slide (drawn by index.html: the pinned entry, else the day's file), then an
  // anniversary this week, the latest from Congress and the featured documentary's trailer, each only when it has a picture.
  function homeSlides(today, firstId) {
    const used = new Set([firstId]), out = [];
    const pic = (e, clip) => { const v = clip && vthumb(byId.get(clip.video)); return e.image || (v !== VIDEO_PLACEHOLDER && v) || ''; }; // a real picture, not the placeholder
    const add = (e, label, clip = clipFor(e)) => { if (!e || used.has(e.id) || !pic(e, clip)) return false; used.add(e.id); out.push({ e, label: `${label} · ${fmtRange(e)}`, clip, img: pic(e, clip) }); return true; };
    const y = today.slice(0, 4), gap = e => Math.round(annivGap(e.date, today));
    const full = e => /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ''));
    ents.filter(e => ['incident', 'hearing', 'event'].includes(e.type) && full(e) && e.date.slice(0, 4) < y && e.cred !== 'outside' && !resolved(e) && gap(e) <= 7)
      .sort((a, b) => (b.type === 'incident') - (a.type === 'incident') || adj.get(b.id).length - adj.get(a.id).length) // a case before a hearing, then the best connected
      .find(e => add(e, gap(e) ? `This week in ${e.date.slice(0, 4)}` : `On this day in ${e.date.slice(0, 4)}`));
    ents.filter(e => (e.type === 'hearing' || CONGRESS_EVENTS.has(e.id)) && full(e) && e.date <= today && !e.noLatest) // as the Videos page's Congress hearings
      .sort((a, b) => b.date.localeCompare(a.date))
      .find(e => add(e, 'Latest from Congress'));
    const film = ents.find(e => e.type === 'film' && e.shelfFeatured), tr = film && trailerOf(film);
    if (film) add(film, 'Featured documentary', tr ? { video: tr.id, t: 0 } : clipFor(film));
    return out;
  }
  function clipFor(e) {
    if (e.type === 'video') { const k = (e.moments || []).find(m => m.key); return k ? { video: e.id, t: k.t, text: k.text, speaker: k.speaker } : { video: e.id, t: 0 }; } // a video plays itself, from its first key moment
    const ms = momentsFor.get(e.id) || [];
    const m = keyMoments(e, ms)[0] || ms.find(x => x.speaker && byId.get(x.speaker)?.cred === 'credible') || ms[0];
    if (m) return { video: m.video, t: m.t, text: m.text, speaker: m.speaker };
    const v = adj.get(e.id).map(x => byId.get(x.other)).find(o => o?.type === 'video');
    return v ? { video: v.id, t: 0 } : null;
  }
  function renderHome() {
    const el = $('#view-home');
    const typed = $('#hq')?.value || '', typing = document.activeElement?.id === 'hq';
    const preHero = !el.dataset.drawn && el.querySelector(':scope > .hero'); // written into index.html by scripts/pages.mjs
    const today = localToday();
    const ld = latestData(), latest = [...ld.featured, ...ld.recent].slice(0, 6);
    // the day's file comes written in index.html (scripts/pages.mjs, for the visitor's date): it is the largest thing
    // on the first screen, so it stays exactly as it was painted, for the whole visit
    const preDay = !el.dataset.drawn && el.querySelector(':scope > .home-wrap .home-day[data-pre]');
    if (preDay) homeDayPre = { date: today, html: preDay.outerHTML, id: preDay.querySelector('[data-home-file]')?.dataset.homeFile, kicker: preDay.dataset.kicker };
    const kept = homeDayPre?.date === today ? homeDayPre.html : '';
    const day = kept ? null : onThisDay(today), clip = day && clipFor(day.e);
    const firstId = day ? day.e.id : kept ? homeDayPre.id : null, kicker1 = day ? `${day.label} · ${fmtRange(day.e)}` : kept ? homeDayPre.kicker : '';
    const more = homeSlides(today, firstId), onCar = new Set([firstId, ...more.map(s => s.e.id)]);
    const badge = e => e.outcome && e.outcome !== 'open' ? `<span class="badge outcome-${e.outcome}">${OUTCOME[e.outcome].label}</span>` : e.type === 'incident' ? '<span class="badge outcome-open">Open</span>' : '';
    const quote = c => c.text ? `<span class="hd-quote">${esc(c.speaker && byId.get(c.speaker) ? byId.get(c.speaker).name + ': ' : '')}${esc(c.text.length > 150 ? c.text.slice(0, 147).replace(/\s+\S*$/, '') + '…' : c.text)}</span>` : '';
    const slide = s => `<section class="home-day hc-slide" data-kicker="${esc(s.label)}" style="--c:${TYPES[s.e.type].color}">
            ${s.clip ? `<button class="hd-clip" data-play="${esc(s.clip.video)}@${s.clip.t}" title="Play"><img src="${esc(s.img)}" alt="" fetchpriority="low"><span class="wplay">▶</span>${quote(s.clip)}</button>`
              : `<a class="hd-clip" href="${hrefOf(s.e.id)}" data-home-file="${esc(s.e.id)}"><img src="${esc(s.img)}" alt="${esc(s.e.imageCaption || s.e.name)}" fetchpriority="low"></a>`}
            <h2><a href="${hrefOf(s.e.id)}" data-home-file="${esc(s.e.id)}">${esc(s.e.name)}</a></h2>
            <p>${esc(sum(s.e))}</p>
            <div class="hd-meta">${badge(s.e)}<a class="btn small" href="${hrefOf(s.e.id)}" data-home-file="${esc(s.e.id)}">Open the file →</a></div>
          </section>`;
    const n = (kept || day ? 1 : 0) + more.length;
    const nav = n > 1 ? `<button class="dv-prev" aria-label="Previous" disabled>‹</button><span class="dv-dots">${Array.from({ length: n }, (_, i) => `<button class="dv-dot${i ? '' : ' on'}" data-dv-at="${i}" aria-label="Slide ${i + 1} of ${n}"></button>`).join('')}</span><button class="dv-next" aria-label="Next">›</button>` : '';
    const claims = ents.filter(e => e.type === 'claim').sort(claimOrder).slice(0, 3);
    const sum = e => { const t = latestSummary(e); return t.length > 190 ? t.slice(0, 187).replace(/\s+\S*$/, '') + '…' : t; };
    const html = `
      <div class="hero">
        <canvas id="hero-canvas" aria-hidden="true"></canvas>
        <div id="hero-card" class="hero-card" hidden></div>
        <div class="hero-inner">
          <div class="hero-kicker"><span class="dot-live"></span> Case archive · UAP · NHI · <b>${ents.length}</b> files</div>
          <h1>Where are they?</h1>
          <p class="hero-tagline">Connecting the dots on UAP disclosure</p>
          <p class="hero-lede">What officials, pilots, intelligence officers and scientists have said <em>on the record</em> about UAP and non-human intelligence.</p>
          <div class="hero-search">
            <input id="hq" type="search" placeholder="Search a person, program or case: Grusch, AARO, Tic Tac…" autocomplete="off" spellcheck="false">
            <div id="hq-dd" class="dropdown" hidden></div>
          </div>
          <p class="hero-su"><button class="link" data-su-jump>Get the weekly digest and PURSUE release alerts by email →</button></p>
        </div>
      </div>

      <div class="home-wrap">
        <div class="home-top">
          ${n ? `<div class="home-car dv-car" tabindex="-1"><div class="hc-head"><div class="home-kicker hc-kicker">${esc(kicker1 || more[0].label)}</div><div class="dv-nav hc-nav">${nav}</div></div><div class="dv-track hc-track">` : ''}${kept}${day ? `<section class="home-day hc-slide" data-kicker="${esc(kicker1)}" style="--c:${TYPES[day.e.type].color}">
            ${clip ? `<button class="hd-clip" data-play="${esc(clip.video)}@${clip.t}" title="Play"><img src="${vthumb(byId.get(clip.video))}" alt="" fetchpriority="high"><span class="wplay">▶</span>${clip.text ? `<span class="hd-quote">${esc(clip.speaker && byId.get(clip.speaker) ? byId.get(clip.speaker).name + ': ' : '')}${esc(clip.text.length > 150 ? clip.text.slice(0, 147).replace(/\s+\S*$/, '') + '…' : clip.text)}</span>` : ''}</button>`
              : day.e.image ? `<a class="hd-clip" href="${hrefOf(day.e.id)}" data-home-file="${esc(day.e.id)}"><img src="${esc(day.e.image)}" alt="${esc(day.e.imageCaption || day.e.name)}"></a>` : ''}
            <h2><a href="${hrefOf(day.e.id)}" data-home-file="${esc(day.e.id)}">${esc(day.e.name)}</a></h2>
            <p>${esc(sum(day.e))}</p>
            <div class="hd-meta">${day.e.outcome && day.e.outcome !== 'open' ? `<span class="badge outcome-${day.e.outcome}">${OUTCOME[day.e.outcome].label}</span>` : day.e.type === 'incident' ? '<span class="badge outcome-open">Open</span>' : ''}<a class="btn small" href="${hrefOf(day.e.id)}" data-home-file="${esc(day.e.id)}">Open the file →</a></div>
          </section>` : ''}${more.map(slide).join('')}${n ? '</div></div>' : ''}
          ${signupBlock('home')}
          <section class="home-latest">
            <div class="home-kicker">Latest on the record</div>
            <div class="latest">${latest.filter(e => !onCar.has(e.id)).slice(0, 5).map(e => `
              <a class="latest-item" href="${hrefOf(e.id)}" data-home-latest="${e.id}" style="--c:${TYPES[e.type].color}">
                <span class="li-date">${esc(fmtRange(e))}${String(e.date) > today ? ' <em>upcoming</em>' : ''}</span>
                <span class="li-type">${e.type === 'news' ? esc(NEWS_KIND[e.kind]?.label || 'News') : TYPES[e.type].label}</span><span class="li-name">${esc(e.name)}</span>
              </a>`).join('') || '<p class="muted">Nothing in the last few months yet.</p>'}</div>
            <p class="home-more"><a href="/latest" data-home-view="latest">See everything on Latest →</a> · <a href="/feed.xml" target="_blank" rel="noopener">RSS feed</a></p>
          </section>
        </div>
        ${homeBand()}

        ${(EXPLORE.stories || []).length ? `<section class="home-sec">
          <div class="home-kicker">Start with a story</div>
          <h2>Explore the top stories on record, step by step</h2>
          <div class="home-row stories">${EXPLORE.stories.map(st => `
            <a class="path-card" href="/explore?story=${esc(st.id)}" data-home-story="${esc(st.id)}">
              <div class="pc-kicker">Story · ${st.steps.length} steps</div><h3>${esc(st.title)}</h3><p>${esc(st.blurb || '')}</p><span class="pc-cta">Follow it →</span>
            </a>`).join('')}</div>
        </section>` : ''}

        ${claims.length ? `<section class="home-sec">
          <div class="home-kicker">The big questions</div>
          <h2>What is claimed, and where it stands</h2>
          <div class="home-claims">${claims.map(c => { const n = k => c.assertions.filter(a => a.stance === k).length; return `
            <a class="claim-card" href="${hrefOf(c.id)}" data-home-claim="${esc(c.id)}"><div class="cc-top"><span class="badge claim-${c.status}">${CLAIM_STATUS[c.status].label}</span><span class="muted small">${n('supports')} say so · ${n('disputes')} dispute it</span></div><div class="cc-name">${esc(c.name)}</div></a>`; }).join('')}</div>
          <p class="home-more"><a href="/claims" data-home-view="claims">All ${ents.filter(e => e.type === 'claim').length} claims →</a></p>
        </section>` : ''}

        <section class="home-sec">
          <div class="home-kicker">Or pull a thread</div>
          <h2>Six places to begin</h2>
          <div class="home-row paths">${START_HERE.filter(p => !p.need || byId.has(p.need)).map(p => `
            <a class="path-card" href="#" ${p.action}>
              <div class="pc-kicker">${esc(p.kicker)}</div><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p><span class="pc-cta">${esc(p.cta)} →</span>
            </a>`).join('')}</div>
        </section>

        <section class="home-how">
          <div class="home-kicker">How this archive works</div>
          <p>Every statement is tied to a named person with an official role, and carries one of three stamps: <span class="stamp" style="--st:var(--documented)">Documented</span> backed by an official record, <span class="stamp" style="--st:var(--claimed)">On record</span> stated publicly by a named person, <span class="stamp" style="--st:var(--unverified)">Unverified</span> not yet tied to a source. Explained cases and counter-evidence are kept. <a href="/about">More about the archive →</a></p>
          <p class="home-stats-line">${homeStats().map(([n, l]) => `<span><b>${n}</b> ${l}</span>`).join('')}</p>
        </section>

        ${siteFoot('home-footer')}
      </div>`;
    // the pre-rendered hero stays in place, untouched (same markup; replacing or even moving it would count as a new,
    // later paint): only what follows it is added
    el.dataset.drawn = '1';
    if (preHero) {
      const t = document.createElement('template'); t.innerHTML = html; t.content.querySelector('.hero').remove();
      const wrap = el.querySelector(':scope > .home-wrap'), nw = t.content.querySelector('.home-wrap');
      if (wrap && preDay) { // the rest is added around the day's file
        const preCar = wrap.querySelector('.home-car'), nCar = nw.querySelector('.home-car');
        if (preCar && nCar) { // the carousel: the other slides join the painted first one, and its ‹ dots › fill the reserved row
          preCar.querySelector('.hc-track').append(...[...nCar.querySelectorAll('.hc-track > .hc-slide')].slice(1));
          preCar.querySelector('.hc-nav').innerHTML = nCar.querySelector('.hc-nav').innerHTML;
          nCar.remove();
        }
        nw.querySelector('.home-top > .home-day')?.remove();
        wrap.querySelector('.home-top').append(...nw.querySelector('.home-top').childNodes);
        nw.querySelector('.home-top').remove();
        wrap.append(...nw.childNodes);
      } else { wrap?.remove(); el.querySelector('#home-days')?.remove(); el.append(t.content); }
      if (typed) $('#hq').dispatchEvent(new Event('input', { bubbles: true }));
    }
    else {
      el.innerHTML = html;
      if (typed || typing) { const q = $('#hq'); q.value = typed; if (typing) q.focus(); if (typed) q.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    startHero();
  }

  // hero: a live, slowly drifting rendering of the archive's own network
  let heroRaf = null, heroData = null;
  function buildHeroLayout() {
    // precomputed by the build (heroLayout in scripts/build.mjs); the loop below is only the fallback
    const H = LAYOUT?.hero;
    if (H?.ids?.length) {
      const nodes = H.ids.map(id => byId.get(id)).filter(Boolean);
      if (nodes.length === H.ids.length) {
        const idx = new Map(nodes.map((e, i) => [e.id, i]));
        const links = KB.edges.filter(x => x.kind !== 'mention' && idx.has(x.s) && idx.has(x.t)).map(x => [idx.get(x.s), idx.get(x.t)]);
        const P = nodes.map((e, i) => ({ x: H.xy[2 * i], y: H.xy[2 * i + 1], vx: 0, vy: 0 }));
        const deg = new Array(nodes.length).fill(0); for (const [a, b] of links) { deg[a]++; deg[b]++; }
        return { nodes, P, links, deg, pulses: [] };
      }
    }
    const nodes = ents.filter(e => !['record', 'news', 'video', 'source'].includes(e.type) && !(e.cred === 'outside'));
    const idx = new Map(nodes.map((e, i) => [e.id, i]));
    const links = KB.edges.filter(x => x.kind !== 'mention' && idx.has(x.s) && idx.has(x.t)).map(x => [idx.get(x.s), idx.get(x.t)]);
    // deterministic pseudo-random start so the picture is stable between visits
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const P = nodes.map(() => ({ x: rnd() * 2 - 1, y: rnd() * 2 - 1, vx: 0, vy: 0 }));
    const deg = new Array(nodes.length).fill(0); for (const [a, b] of links) { deg[a]++; deg[b]++; }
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
    // normalise so ~95% of nodes fall inside [-1, 1]; outliers just spill past the edge
    const ext = P.map(p => Math.max(Math.abs(p.x), Math.abs(p.y))).sort((a, b) => a - b)[Math.floor(P.length * .95)] || 1;
    for (const p of P) { p.x /= ext; p.y /= ext; }
    return { nodes, P, links, deg, pulses: [] };
  }
  // the most quotable thing we hold about an entry: a curated video moment, else its strongest claim, else its bio
  function bestQuote(e) {
    const ms = momentsFor.get(e.id) || [];
    const own = ms.find(m => m.speaker === e.id) || ms[0];
    if (own) return { text: own.text, play: `${own.video}@${own.t}`, meta: `${byId.get(own.video)?.name || 'video'} · ${fmtT(own.t)}` };
    const order = { documented: 0, claimed: 1, unverified: 2 };
    const f = [...e.facts].sort((a, b) => order[a.status] - order[b.status])[0];
    if (f) {
      const vidSrc = f.source?.id && byId.get(f.source.id)?.type === 'video' ? `${f.source.id}@${f.source.t || 0}` : null;
      return { text: f.text, status: f.status, play: vidSrc };
    }
    const bio = (e.bio || e.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (bio) return { text: bio.split(/(?<=\.)\s/)[0] };
    return { text: subtitle(e) || 'No notes filed yet.' };
  }
  function openHeroCard(i) {
    const e = heroData.nodes[i];
    heroData.selected = i;
    const q = bestQuote(e);
    const t = TYPES[e.type];
    const card = $('#hero-card');
    card.innerHTML = `<button class="icon-btn hc-close" aria-label="Close">✕</button>
      <div class="hc-kicker"><span class="badge type" style="--c:${t.color}">${t.label}</span>${e.cred ? `<span class="badge ${e.cred}">${CRED[e.cred].label}</span>` : ''}<span class="hc-file">File ${fileNo(e)}</span></div>
      <div class="hc-name">${esc(e.name)}</div>
      ${subtitle(e) ? `<div class="hc-sub">${esc(subtitle(e))}</div>` : ''}
      <blockquote class="hc-quote">${esc(q.text.length > 260 ? q.text.slice(0, 257) + '…' : q.text)}</blockquote>
      ${q.status ? `<span class="stamp" style="--st:var(--${q.status})">${STATUS[q.status].label}</span>` : ''}${q.meta ? `<div class="hc-meta">${esc(q.meta)}</div>` : ''}
      <div class="hc-actions">${q.play ? `<button class="btn small primary" data-play="${q.play}">▶ Play</button>` : ''}<button class="btn small" data-hc-open="${e.id}">Open file →</button><button class="link hc-random">another →</button></div>`;
    card.hidden = false;
    positionHeroCard();
  }
  function positionHeroCard() {
    const card = $('#hero-card'), cv = $('#hero-canvas');
    if (!card || card.hidden || heroData.selected == null || !heroData.pos) return;
    const [x, y] = heroData.pos[heroData.selected];
    const W = cv.clientWidth, H = cv.clientHeight, cw = card.offsetWidth, ch = card.offsetHeight;
    let left = x + 18, top = y - ch / 2;
    if (left + cw > W - 12) left = x - cw - 18;
    top = Math.max(12, Math.min(H - ch - 12, top));
    card.style.left = `${Math.max(12, left)}px`; card.style.top = `${top}px`;
  }
  function closeHeroCard() {
    heroData.selected = null;
    const c = $('#hero-card'); if (c) c.hidden = true;
  }
  $('#view-home').addEventListener('click', e => {
    if (e.target.closest('.hc-close')) { closeHeroCard(); return; }
    if (e.target.closest('.hc-random')) {
      // jump to a random well-documented entry so “another” always lands on something substantive
      const pool = heroData.nodes.map((n, i) => [n, i]).filter(([n]) => n.facts.length || momentsFor.has(n.id) || n.body);
      openHeroCard(pool[Math.floor(Math.random() * pool.length)][1]);
      return;
    }
    const o = e.target.closest('[data-hc-open]');
    if (o) { closeHeroCard(); exploreFrom(o.dataset.hcOpen); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.view === 'home') closeHeroCard(); });
  function startHero() {
    const cv = $('#hero-canvas');
    if (!cv) return;
    heroData ||= buildHeroLayout();
    const ctx = cv.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let mx = 0, my = 0, px = -1, py = -1;
    const hero = cv.parentElement;
    const nearest = (x, y, max = 12) => {
      let best = -1, bd = max * max;
      (heroData.pos || []).forEach(([nx, ny], i) => { const d = (nx - x) ** 2 + (ny - y) ** 2; if (d < bd) { bd = d; best = i; } });
      return best;
    };
    hero.onmousemove = ev => {
      const r = cv.getBoundingClientRect();
      mx = (ev.clientX - r.left) / r.width - .5; my = (ev.clientY - r.top) / r.height - .5;
      px = ev.clientX - r.left; py = ev.clientY - r.top;
      // don't steal hover from the text/search column
      const overUi = ev.target.closest('.hero-inner > *, .hero-card');
      heroData.hover = overUi ? -1 : nearest(px, py);
      cv.style.cursor = heroData.hover >= 0 ? 'pointer' : '';
      if (reduce) requestAnimationFrame(frame);
    };
    hero.onmouseleave = () => { heroData.hover = -1; };
    hero.onclick = ev => {
      if (ev.target.closest('.hero-inner > *, .hero-card')) return;
      const r = cv.getBoundingClientRect();
      const i = nearest(ev.clientX - r.left, ev.clientY - r.top, 14);
      if (i < 0) { closeHeroCard(); return; }
      openHeroCard(i);
    };
    heroData.rot ??= 0;
    let lastT = performance.now();
    const t0 = performance.now();
    cancelAnimationFrame(heroRaf);
    const frame = now => {
      if (state.view !== 'home' || !document.body.contains(cv)) return;
      const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr || cv.height !== H * dpr) {
        cv.width = W * dpr; cv.height = H * dpr;
        const s = hero.querySelector('.hero-search'); // where the text column ends: the cloud keeps clear of it
        heroData.uiRight = s ? s.getBoundingClientRect().right - cv.getBoundingClientRect().left : 0;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = (now - t0) / 1000;
      const narrow = W < 860;
      const s0 = Math.min(W * (narrow ? .45 : .27), H * .44), cy = H * .5;
      const scale = narrow ? s0 : Math.min(s0, Math.max(s0 * .75, (W - (heroData.uiRight || 0)) / 2.3)); // narrow desktops: a little smaller beside the text
      const cx = narrow ? W * .5 : Math.min(W - scale * 1.1, Math.max(W * .74, (heroData.uiRight || 0) + scale * 1.15));
      // rotation pauses while a card is open or a dot is hovered, so things stay where you're looking
      if (!reduce && heroData.selected == null && !(heroData.hover >= 0)) heroData.rot += (now - lastT) / 1000 * 0.018;
      lastT = now;
      const rot = heroData.rot, cr = Math.cos(rot), sr = Math.sin(rot);
      const { P, links, nodes, deg, pulses } = heroData;
      const pos = P.map((p, i) => {
        const wob = reduce ? 0 : Math.sin(t * .6 + i) * .004;
        const x = p.x * cr - p.y * sr + wob, y = p.x * sr + p.y * cr - wob;
        return [cx + x * scale + mx * 18 * (1 + deg[i] * .05), cy + y * scale * .82 + my * 14 * (1 + deg[i] * .05)];
      });
      heroData.pos = pos;
      const dark = isDark();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = dark ? 'rgba(243,241,234,0.10)' : 'rgba(10,10,10,0.09)';
      ctx.beginPath();
      for (const [a, b] of links) { ctx.moveTo(pos[a][0], pos[a][1]); ctx.lineTo(pos[b][0], pos[b][1]); }
      ctx.stroke();
      for (let i = 0; i < pos.length; i++) {
        const r = 1.6 + Math.min(5, Math.sqrt(deg[i]) * 1.0);
        ctx.globalAlpha = dark ? .75 : .8;
        ctx.fillStyle = TYPES[nodes[i].type].color;
        ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // signals travelling along links
      if (!reduce && Math.random() < .12 && pulses.length < 26) pulses.push({ l: links[(Math.random() * links.length) | 0], s: now });
      ctx.fillStyle = dark ? '#bff3ea' : '#0f766e';
      for (let i = pulses.length - 1; i >= 0; i--) {
        const p = pulses[i], k = (now - p.s) / 1400;
        if (k >= 1) { pulses.splice(i, 1); continue; }
        const [a, b] = p.l, x = pos[a][0] + (pos[b][0] - pos[a][0]) * k, y = pos[a][1] + (pos[b][1] - pos[a][1]) * k;
        ctx.globalAlpha = Math.sin(k * Math.PI) * .9;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const i of new Set([heroData.hover, heroData.selected].filter(i => i != null && i >= 0))) {
        const [x, y] = pos[i];
        ctx.strokeStyle = dark ? '#e4e8ee' : '#1e2124'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.stroke();
        if (i === heroData.hover && i !== heroData.selected) {
          ctx.font = '500 12px "IBM Plex Sans", system-ui, sans-serif';
          const label = nodes[i].name.length > 40 ? nodes[i].name.slice(0, 38) + '…' : nodes[i].name;
          const w = ctx.measureText(label).width;
          ctx.fillStyle = dark ? 'rgba(14,19,23,.88)' : 'rgba(250,248,242,.92)';
          ctx.fillRect(x + 13, y - 10, w + 12, 20);
          ctx.fillStyle = dark ? '#e4e8ee' : '#1e2124';
          ctx.fillText(label, x + 19, y + 4);
        }
      }
      if (heroData.selected != null) positionHeroCard();
      if (!reduce) heroRaf = requestAnimationFrame(frame);
    };
    heroRaf = requestAnimationFrame(frame);
  }
  function applyPreset(p) {
    if (p.tags) state.tags = new Set(p.tags);
    if (p.types) state.types = new Set(p.types);
    filtersChanged();
    go(p.view || 'graph');
  }
  // From the home page into Explore: start clean every time (no leftover type/theme/year filters or hidden
  // files) and make the chosen file the first step of a trail. "Official sources only" stays on unless the
  // file itself is outside the criteria, which would otherwise hide it.
  // ───────────── the sign-up block (docs/accounts.md, section 4.1) ─────────────
  // One component, drawn in place and never as a pop-up: on the home page (with a line in the masthead that scrolls
  // to it), at the top of Latest, as one quiet line under a video's title (placement "file"), on the PURSUE explainer
  // and at the foot of each PURSUE release's page (the owner's choice: not on other files). An email address, then
  // the emailed code, creates the account and switches on what the block says: on the home page, Latest and videos
  // the weekly digest and the release alert with one button (the owner's choice, 26 November; SU_BOTH), on the
  // PURSUE pages the release alert, with the digest offered after. It talks to /api only, adds no history entry, and sends nothing to Analytics. The words a person agrees to
  // are versioned: when the promise or the small print below changes, add a version here and to WORDINGS in api/app.mjs.
  const SU_WORDING = '2026-12-c';
  const SU_BOTH = new Set(['home', 'latest', 'file']);
  const SU_PITCH = "A weekly digest of what's new on the record: hearings, statements, documents. Plus an alert when the government publishes a new PURSUE release.";
  const SU_HEAD = { home: 'The UAP record, by email', file: 'The UAP record, by email', latest: 'This page, once a week, by email' };
  // shown to everyone once the build says so (SIGNUP_SHOWN); before that only on the dev server, or in a browser
  // where the owner has set localStorage "wat:signup" to true
  const SU_ON = !!KB.signup || store.get('signup', false) === true || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let suMe = null, suJust = false; // what /api/me said; whether the alert was switched on in this visit
  let su = (() => { const v = visit.get('su', null); return v && v.step === 'code' && Date.now() - v.at < 600000 ? v : { step: 'form' }; })(); // the code step survives a reload for 10 minutes
  const suKeep = () => visit.set('su', su.step === 'code' ? { step: 'code', email: su.email, placement: su.placement, at: su.at, sent: su.sent } : null);
  const suRelease = () => { const s = byId.get('pursue')?.pursueStats; return s?.releases?.length ? (s.next ? s.next.n : s.releases.at(-1).n + 1) : null; };
  const suMask = email => String(email).replace(/^(.)[^@]*/, '$1…');
  const suApi = (method, path, body) => fetch(path, { method, credentials: 'same-origin', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
    .then(async r => ({ status: r.status, body: await r.json().catch(() => null) })).catch(() => ({ status: 0, body: null }));
  const SU_ERR = { email: "That doesn't look like an email address.", 'too-many': 'Too many tries for now. Wait a few minutes and try again.', busy: 'Email is busy, try again later.',
    invalid: "That code isn't right. Check the latest email.", expired: 'That code has expired. Send a new one.', attempts: 'Too many tries with that code. Send a new one.',
    suppressed: "Alerts can't be delivered to your address.", off: "Sign-up isn't available right now. Please try again later." };
  const suSay = r => SU_ERR[r.body?.error] || SU_ERR.off;
  const suWait = () => Math.max(0, 60 - Math.floor((Date.now() - (su.sent || 0)) / 1000));
  const suClock = n => `0:${String(n).padStart(2, '0')}`;
  function suInner(placement) {
    const err = su.error ? `<p class="su-err" role="alert">${esc(su.error)}</p>` : '';
    const both = SU_BOTH.has(placement), n = suRelease();
    const head = both ? `<h4>${SU_HEAD[placement]}</h4><p class="su-p">${SU_PITCH}</p>` : '<h4>Get the next PURSUE release by email</h4><p class="su-p">Usually within a day of each release, the files that matter.</p>';
    const go = both ? 'Subscribe' : 'Alert me';
    if (suMe?.signedIn) {
      if (suMe.suppressed) return both && placement !== 'home' ? '' : `<p class="su-quiet">Alerts can't be delivered to ${esc(suMe.maskedEmail)}. <a href="/account">Your account</a></p>`;
      const t = suMe.topics || {}, hasDigest = 'digest' in t;
      if (both) {
        // a subscriber to either email sees nothing in these places (the owner's choice): the rest is on /account.
        // The confirmation right after subscribing still shows, for that visit.
        if (t.pursue || t.digest) return suJust ? `<p class="su-quiet"><span class="su-ok">✓</span> You're subscribed: ${[t.digest && 'the weekly digest', t.pursue && `an alert when ${n ? `Release ${n}` : 'the next PURSUE release'} is out`].filter(Boolean).join(', and ')}. <a href="/account">Manage your account</a></p>${err}` : '';
        if (placement === 'file' && su.open !== placement) return `<p class="su-quiet"><button class="link" data-su-open>Get the weekly digest and PURSUE release alerts by email</button></p>`;
        return `${head}<div class="su-form"><button class="btn primary" data-su-on>${go}</button><span class="su-small">Signed in as ${esc(suMe.maskedEmail)} · <a href="/account">Account</a></span></div>${err}`;
      }
      // on the PURSUE pages, right after subscribing, the weekly digest is offered with one button
      const digest = !suJust || !hasDigest ? '' : t.digest ? ' <span class="su-ok">✓</span> And the weekly digest.'
        : ' Want the weekly digest too, about one email a week? <button class="link" data-su-digest>Yes, send it</button>';
      if (t.pursue) return `<p class="su-quiet"><span class="su-ok">✓</span> ${suJust ? `You'll hear from us when ${n ? `Release ${n}` : 'the next release'} is out.` : 'You get an email when a PURSUE release is out.'}${digest} <a href="/account">Manage your account</a></p>${err}`;
      return `${head}<div class="su-form"><button class="btn primary" data-su-on>${go}</button><span class="su-small">Signed in as ${esc(suMe.maskedEmail)} · <a href="/account">Account</a></span></div>${err}`;
    }
    if (su.step === 'code') return `<h4>Enter the 8-digit code sent to ${esc(suMask(su.email))}</h4>
      <form class="su-form" data-su-form="code" novalidate><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="9" placeholder="1234 5678" aria-label="The 8-digit code" required><button class="btn primary">Confirm</button></form>${err}
      <p class="su-small">Use the latest email · <button class="link" data-su-again${suWait() ? ' disabled' : ''}>${suWait() ? `Send again in ${suClock(suWait())}` : 'Send again'}</button> · <button class="link" data-su-change>Change address</button></p>`;
    // under a video the block is one quiet line until it is asked for
    if (placement === 'file' && su.open !== placement) return `<p class="su-quiet"><button class="link" data-su-open>Get the weekly digest and PURSUE release alerts by email</button></p>`;
    return `${head}<form class="su-form" data-su-form="email" novalidate><input type="email" name="email" autocomplete="email" placeholder="you@example.com" aria-label="Your email address" required><button class="btn primary">${go}</button></form>${err}
      <p class="su-small">${both ? 'About one email a week. ' : ''}Creates your free account (16+). Unsubscribe in one click. <a href="/privacy">Privacy</a></p>`;
  }
  function signupBlock(placement) { if (!SU_ON) return ''; const inner = suInner(placement); return `<section class="su" data-su="${placement}" aria-live="polite"${inner ? '' : ' hidden'}>${inner}</section>`; }
  // redraw every block on the page after a change of state; `focus` puts the cursor in the block that was used
  function suDraw(focus) {
    suKeep(); meBadge();
    for (const el of $$('.su')) { el.innerHTML = suInner(el.dataset.su); el.hidden = !el.innerHTML; }
    if (focus?.isConnected) focus.querySelector('input')?.focus({ preventScroll: true });
  }
  let suBusy = false;
  async function suDo(el, work) { // one request at a time; the button says so
    if (suBusy) return;
    suBusy = true; su.error = '';
    const b = el.querySelector('button.primary'); if (b) b.disabled = true;
    try { await work(); } finally { suBusy = false; suDraw(el); }
  }
  const suSend = email => suApi('POST', '/api/code', { email });
  if (SU_ON) {
    document.addEventListener('submit', e => {
      const f = e.target.closest?.('[data-su-form]'); if (!f) return;
      e.preventDefault();
      const el = f.closest('.su');
      if (f.dataset.suForm === 'email') {
        const email = f.elements.email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(email)) { su.error = SU_ERR.email; return suDraw(el); }
        suDo(el, async () => {
          const r = await suSend(email);
          if (r.status === 202) su = { step: 'code', email, placement: el.dataset.su, at: Date.now(), sent: Date.now() }; else su.error = suSay(r);
        });
      } else {
        const code = f.elements.code.value.replace(/\D/g, '');
        if (code.length !== 8) { su.error = 'The code has 8 digits.'; return suDraw(el); }
        suDo(el, async () => {
          const r = await suApi('POST', '/api/session', { email: su.email, code, subscribe: true, placement: su.placement || el.dataset.su, wording: SU_WORDING, ...(SU_BOTH.has(su.placement || el.dataset.su) && { topics: ['pursue', 'digest'] }) });
          if (r.status === 200) { suMe = r.body; suJust = !!r.body.topics?.pursue; store.set('member', true); su = { step: 'form' }; } else su.error = suSay(r);
        });
      }
    });
    document.addEventListener('click', e => {
      if (e.target.closest?.('[data-su-jump]')) { // the masthead's line: to the home page's block, cursor in its field
        const b = $('.su[data-su="home"]'); if (!b) return;
        b.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
        return void b.querySelector('input')?.focus({ preventScroll: true });
      }
      const el = e.target.closest?.('.su'); if (!el) return;
      if (e.target.closest('[data-su-change]')) { su = { step: 'form' }; suDraw(el); }
      else if (e.target.closest('[data-su-again]')) suDo(el, async () => { const r = await suSend(su.email); if (r.status === 202) su.sent = Date.now(); else su.error = suSay(r); });
      else if (e.target.closest('[data-su-digest]')) suDo(el, async () => {
        const r = await suApi('PUT', '/api/subscriptions/digest', { on: true, placement: el.dataset.su, wording: SU_WORDING });
        if (r.status === 200) suMe = r.body; else if (r.status === 401) { suMe = null; store.set('member', false); } else su.error = suSay(r);
      });
      else if (e.target.closest('[data-su-open]')) { su.open = el.dataset.su; suDraw(el); }
      else if (e.target.closest('[data-su-on]')) suDo(el, async () => {
        // the block's own promise: both emails where it offers both, whichever of them is not on yet
        const t = suMe?.topics || {}, want = ['pursue', ...(SU_BOTH.has(el.dataset.su) && 'digest' in t ? ['digest'] : [])].filter(k => !t[k]);
        for (const k of want) {
          const r = await suApi('PUT', `/api/subscriptions/${k}`, { on: true, placement: el.dataset.su, wording: SU_WORDING });
          if (r.status === 200) { suMe = r.body; suJust = true; } else if (r.status === 401) { suMe = null; store.set('member', false); break; } else { su.error = suSay(r); break; }
        }
      });
    });
    // the countdown on "Send again": only its own text changes, so what is being typed stays
    setInterval(() => { if (su.step !== 'code') return; for (const b of $$('[data-su-again]')) { const w = suWait(); b.disabled = !!w; b.textContent = w ? `Send again in ${suClock(w)}` : 'Send again'; } }, 1000);
    // Pages are the same for everyone: a browser that has signed in before asks who it is after the first paint
    if (store.get('member', false)) setTimeout(() => suApi('GET', '/api/me').then(r => { if (r.status !== 200) return; suMe = r.body; if (!r.body.signedIn) store.set('member', false); suDraw(); }), 1500);
  }

  // The footer every page ends with: the copyright and where to follow the project. What the archive is belongs on
  // About; privacy and cookies are in the Account & settings dialog.
  function siteFoot(placement, cls = 'site-foot') {
    const X_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
    return `<${cls === 'site-foot' ? 'footer' : 'div'} class="${cls}"><span>© ${new Date().getFullYear()} Carlo Pascoli</span><a class="foot-social" href="https://x.com/WhereAreTheyUAP" target="_blank" rel="noopener" data-social="x" data-placement="${placement}">${X_ICON} @WhereAreTheyUAP</a><a href="https://github.com/cpascoli/wherearethey" target="_blank" rel="noopener" data-social="github" data-placement="${placement}">GitHub</a></${cls === 'site-foot' ? 'footer' : 'div'}>`;
  }
  // the views that scroll as a whole keep theirs as their last element; the home page and the timeline write it
  // with their content, and a file's page has it under the file
  for (const sel of ['#view-latest', '#view-videos', '#view-claims', '#view-shelf', '#view-index', '#panel']) $(sel)?.insertAdjacentHTML('beforeend', siteFoot('footer'));
  var homeDayPre = null; // the day's file as index.html drew it
  var homeQ = '', homeAt = 0; // the home page's search and scroll position, for Back
  function exploreFrom(id, { open = false } = {}) {
    const ent = byId.get(id);
    if (!ent) return;
    if (offGraph(ent.type)) { quiet(() => go(ent.type === 'news' ? 'latest' : ent.type === 'claim' ? 'claims' : 'graph')); select(id); return; } // records and news aren't graph nodes: just open the card
    clearFilters(ent);
    startTrail(id, { open });
  }
  function clearFilters(ent) {
    state.types = new Set(graphTypes);
    state.tags.clear();
    state.yr = [MIN_Y, MAX_Y];
    state.showMentions = false;
    state.credibleOnly = !ent || ent.cred !== 'outside';
    if (ent && resolved(ent)) state.hideExplained = false; // opening an explained case shows it
    state.hiddenIds.clear();
    filtersChanged();
  }
  $('#view-home').addEventListener('click', e => {
    const pr = e.target.closest('[data-preset]');
    if (pr) { e.preventDefault(); applyPreset(JSON.parse(pr.dataset.preset)); return; }
    const hs = e.target.closest('[data-home-story]');
    if (hs) { e.preventDefault(); track('explore_start', { item_id: hs.dataset.homeStory, method: 'home' }); startStory(hs.dataset.homeStory); return; }
    const hc = e.target.closest('[data-home-claim]');
    if (hc) { e.preventDefault(); quiet(() => go('claims')); select(hc.dataset.homeClaim, { from: 'home' }); return; }
    const hf = e.target.closest('[data-home-file]');
    if (hf) { e.preventDefault(); quiet(() => go('graph')); select(hf.dataset.homeFile, { from: 'home' }); if (innerWidth > 860) setReading(true); return; }
    const hv = e.target.closest('[data-home-view]');
    if (hv) { e.preventDefault(); go(hv.dataset.homeView); return; }
    const hl = e.target.closest('[data-home-latest]');
    if (hl) { e.preventDefault(); quiet(() => go('latest')); select(hl.dataset.homeLatest); return; }
    const hg = e.target.closest('[data-home-goto]');
    if (hg) {
      e.preventDefault();
      exploreFrom(hg.dataset.homeGoto);
    }
  });
  $('#view-home').addEventListener('input', e => {
    if (e.target.id !== 'hq') return;
    const res = searchEntities(e.target.value, 8);
    const dd = $('#hq-dd');
    dd.innerHTML = res.map(x => `<div ${ddTyped(x)} data-hq="${x.id}"><div><div class="t">${esc(x.name)} ${ddType(x)}</div><div class="s">${esc(subtitle(x))}</div></div></div>`).join('')
      + (e.target.value.trim() ? `<div class="dd-sep"></div><div class="dd-item" data-hq-d="1"><span>📄</span><div><div class="t">Search inside documents for “${esc(e.target.value)}”</div><div class="s">${KB.stats.documents} documents · ${KB.stats.documentPages.toLocaleString('en-US')} pages, opened at the page</div></div></div>`
        + `<div class="dd-item" data-hq-t="1"><span>🎥</span><div><div class="t">Search video transcripts for “${esc(e.target.value)}”</div><div class="s">${KB.stats.transcripts} videos · ${KB.stats.transcriptHours} h of speech, on the Videos page</div></div></div>` : '');
    dd.hidden = !e.target.value.trim();
    // phones: bring the search box to the top of the screen so the results have room above the bottom menu
    // (after the keystroke: the browser's own keep-the-caret-visible scroll would cancel a smooth scroll started now)
    if (!dd.hidden && innerWidth <= 860) setTimeout(() => {
      const v = $('#view-home'), off = $('#hq').getBoundingClientRect().top - v.getBoundingClientRect().top - 12;
      if (off > 40) v.scrollTo({ top: v.scrollTop + off, behavior: 'smooth' });
    }, 80);
  });
  $('#view-home').addEventListener('keydown', e => {
    if (e.target.id === 'hq' && e.key === 'Enter') $('#hq-dd .dd-item')?.click();
  });
  $('#view-home').addEventListener('mousedown', e => {
    const it = e.target.closest('[data-hq]');
    const tq = e.target.closest('[data-hq-t]');
    if (it) { e.preventDefault(); homeQ = $('#hq').value; exploreFrom(it.dataset.hq, { open: true }); } // a home search opens the file, with a clean trail behind it
    if (tq) { e.preventDefault(); searchVideosFor($('#hq').value); }
    if (e.target.closest('[data-hq-d]')) { e.preventDefault(); showDocResults($('#hq').value, $('#hq-dd'), '#hq'); }
    if (e.target.closest('#hq-dd [data-dd-back]')) { e.preventDefault(); requestAnimationFrame(() => $('#hq').dispatchEvent(new Event('input', { bubbles: true }))); }
  });
  // the header search hides on the landing page while the hero's own search box is on screen, and returns once
  // it scrolls out of view (one search box at a time)
  function heroSearchInView() {
    const box = state.view === 'home' && $('#view-home .hero-search');
    const r = box && box.getBoundingClientRect();
    document.body.classList.toggle('hero-q', !!r && r.bottom > $('.top').getBoundingClientRect().bottom && r.top < innerHeight);
  }
  $('#view-home').addEventListener('scroll', heroSearchInView, { passive: true });
  addEventListener('resize', heroSearchInView);

  // Leaving the app for the landing page: stop media and free the heavy views (rebuilt on return)
  function teardownApp() {
    try { yt?.stopVideo?.(); yt?.destroy?.(); } catch { /* player not ready */ }
    yt = null; ytReadyFlag = false; ytPending = null;
    const wrap = $('#player-wrap');
    if (!$('#yt')) wrap.insertAdjacentHTML('afterbegin', '<div id="yt"></div>');
    const lv = $('#local-video');
    lv.pause(); lv.removeAttribute('src'); lv.load(); lv.hidden = true;
    state.video = null;
    $('#vid-detail').innerHTML = '';
    $('#player-empty').hidden = false;
    if (cy) { cy.destroy(); cy = null; $('#hud')?.remove(); }
    if (map) { map.remove(); map = null; mapLayer = null; tileLayer = null; mapFitted = false; }
  }

  // ───────────── video browser (the Videos view when no video is open) ─────────────
  const NEWS = /\b(CBS|CNN|NBC|ABC|BBC|CTV|FOX ?\d*|NewsNation|7NEWS|Sky News|i24NEWS|CBC|KLAS|8 News|PBS|60 Minutes)\b/i;
  // Tabs: Congress hearings (hearing recordings, plus events with lawmakers in CONGRESS_EVENTS); the 2013 Citizen
  // Hearing; conferences (any other event recording: press conferences, forums); news (news-channel segments under
  // 20 minutes; longer ones are interviews); archive (footage from before 2005, and official sensor video)
  const CONGRESS_EVENTS = new Set(['ev-capitol-uap-press-conference-2026']);
  function vidKind(v) {
    const rels = adj.get(v.id).filter(x => x.dir === 'out');
    if (rels.some(x => x.label === 'trailer of')) return 'trailer';
    if (rels.some(x => x.label === 'recording of' && byId.get(x.other)?.type === 'record')) return 'archive'; // official records' own footage and audio (PURSUE)
    const rec = rels.filter(x => ['recording of', 'records'].includes(x.label) && ['hearing', 'event'].includes(byId.get(x.other)?.type)).map(x => x.other);
    if (v.series === 'h-2013-citizen-hearing' || rec.includes('h-2013-citizen-hearing')) return 'citizen';
    if (rec.some(id => byId.get(id).type === 'hearing' || CONGRESS_EVENTS.has(id)) || /hearing|testimony before|subcommittee|committee/i.test(v.name)) return 'congress';
    if (rec.length) return 'conference';
    if ((v.y0 && v.y0 < 2005) || /^navair-/.test(v.media || '')) return 'archive';
    if (NEWS.test(v.channel || '') || NEWS.test(v.name)) return (v.duration || 0) < 1200 ? 'news' : 'interview';
    return 'interview';
  }
  const VKINDS = [['all', 'All'], ['congress', 'Congress hearings'], ['citizen', 'Citizen Hearing'], ['conference', 'Conferences'], ['interview', 'Interviews & podcasts'], ['news', 'News'], ['archive', 'Archive & official footage']]; // trailers show under All and on their film's card
  // side-panel filters (VKINDS without All), decades, speakers, "has moments"; the search box (#tq) matches titles,
  // people and cases and, from two letters, the transcripts
  const VKIND_KEYS = VKINDS.map(([k]) => k).filter(k => k !== 'all');
  const decadeOf = v => (v.y0 ? `${Math.floor(v.y0 / 10) * 10}s` : 'undated');
  let vbKinds = new Set(VKIND_KEYS), vbDecades = null, vbPeople = new Set(), vbMoments = false, vsShowFilters = false;
  const vbBase = () => videos.filter(v => !(state.credibleOnly && v.cred === 'outside'));
  const vbDecadeKeys = () => { const ks = [...new Set(vbBase().map(decadeOf))].sort((a, b) => (a === 'undated') - (b === 'undated') || b.localeCompare(a)); vbDecades ??= new Set(ks); return ks; };
  const vbQuery = () => ($('#tq')?.value || '').trim().toLowerCase();
  // a video passes every filter except the one named in `skip` (for faceted counts); trailers count as passing
  // the category filter only when every category is on (they show under All, as before)
  const vbPass = (v, skip) => (skip === 'kind' || (vbKinds.size === VKIND_KEYS.length ? true : vbKinds.has(vidKind(v))))
    && (skip === 'dec' || vbDecades.has(decadeOf(v)))
    && (skip === 'ppl' || !vbPeople.size || vidPeople(v).some(id => vbPeople.has(id)))
    && (!vbMoments || v.moments?.length)
    && (skip === 'q' || !vbQuery() || vbQuery().split(/\s+/).every(w => vbText(v).includes(w)));
  const vbSort = (a, b) => (a.series && a.series === b.series && a.part != null && b.part != null ? b.part - a.part : 0) || String(b.date || '').localeCompare(String(a.date || ''));
  const vbFilterCount = () => (vbKinds.size < VKIND_KEYS.length) + (vbDecades && vbDecades.size < vbDecadeKeys().length) + (vbPeople.size > 0) + vbMoments;
  const vbFiltered = () => { vbDecadeKeys(); return vbBase().filter(v => vbPass(v)).sort(vbSort); };
  const vidPeople = v => [...new Set([...(v.moments || []).map(m => m.speaker), ...adj.get(v.id).filter(x => x.dir === 'out' && x.label === 'features').map(x => x.other)].filter(id => byId.get(id)?.type === 'person'))];
  // the filter box also matches the people tied to a video (speakers, features, any link), not just its own text
  const vbTextCache = new Map();
  const vbText = v => {
    if (!vbTextCache.has(v.id)) {
      const ids = new Set([...vidPeople(v), ...adj.get(v.id).map(x => x.other)]);
      vbTextCache.set(v.id, [searchText(v), ...[...ids].map(id => byId.get(id)).filter(e => e?.type === 'person').flatMap(e => [e.name, ...e.aka])].join(' \n ').toLowerCase());
    }
    return vbTextCache.get(v.id);
  };
  const vidCard = v => {
    const ppl = vidPeople(v);
    return `<div class="vb-card" data-open-video="${v.id}"><div class="vb-thumb"><img src="${vthumb(v)}" alt="" loading="lazy">${v.duration ? `<span class="wdur">${fmtDur(v.duration)}</span>` : ''}${v.moments?.length ? `<span class="vb-mom">${v.moments.length} moments</span>` : ''}</div>
      <div class="vb-t">${esc(v.name)}</div><div class="vb-s">${esc([v.channel, fmtD(v.date)].filter(Boolean).join(' · '))}</div>
      ${ppl.length ? `<div class="vb-p">${ppl.slice(0, 3).map(id => esc(byId.get(id).name)).join(' · ')}${ppl.length > 3 ? ` +${ppl.length - 3}` : ''}</div>` : ''}</div>`;
  };
  function showBrowse() {
    $('#vid-browse').hidden = false; $('#player-col').hidden = true;
    try { yt?.pauseVideo?.(); } catch { /* not ready */ }
    $('#local-video').pause?.();
    renderBrowse();
    renderVidSide();
  }
  function renderBrowse() {
    const base = vbBase(), q = vbQuery();
    vbDecadeKeys();
    let list = base.filter(v => vbPass(v)).sort(vbSort);
    // “Start here”: hand-picked (top_pick: 1, 2… in the video's frontmatter), plus the recording of the latest
    // congressional hearing, so a new hearing shows up without editing the list; at most eight (two rows).
    // Shown only when no filter or search is on.
    const picks = base.filter(v => v.topPick != null).sort((a, b) => a.topPick - b.topPick);
    const latestHearing = ents.filter(e => e.type === 'hearing' && !/citizen/i.test(e.id) && e.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .map(h => base.find(v => adj.get(v.id).some(x => x.dir === 'out' && x.label === 'recording of' && x.other === h.id))).find(Boolean);
    if (latestHearing && !picks.includes(latestHearing)) picks.splice(Math.min(2, picks.length), 0, latestHearing);
    const featured = picks.slice(0, 8);
    const filtering = vbFilterCount() > 0 || !!q;
    const showFeatured = !filtering && featured.length > 0;
    if (showFeatured) list = list.filter(v => !featured.includes(v)); // listed once, at the top
    const hits = q.length >= 2 ? transcriptHitsHTML(false) : '';
    $('#vid-browse').innerHTML = `<div class="vb-head"><h2>Videos</h2><p class="muted">Hearings, interviews and archival footage, with synced transcripts and curated moments. ${base.length} videos · ${KB.stats.transcriptHours} hours transcribed.</p>
      <button class="btn small only-mobile vb-open-side" data-open-side>Search &amp; filters${filtering ? ` · ${vbFilterCount() + !!q} on` : ''}</button>
      ${filtering ? `<p class="lt-filtering">${q ? `Matching “${esc($('#tq').value.trim())}”` : 'Filtered'}${vbFilterCount() ? ` · ${vbFilterCount()} filter${vbFilterCount() > 1 ? 's' : ''} on` : ''} <button class="link" data-vb-clear>show everything</button></p>` : ''}</div>
      ${showFeatured ? `<h3 class="vb-sec">Start here <span class="muted small">top picks and the latest hearing</span></h3><div class="vb-grid">${featured.map(vidCard).join('')}</div>` : ''}
      <h3 class="vb-sec">${showFeatured ? 'More videos' : `${list.length} video${list.length === 1 ? '' : 's'}${q ? ' by title, person or case' : ''}`}</h3>
      <div class="vb-grid">${list.map(vidCard).join('') || '<p class="muted">No videos match.</p>'}</div>
      ${hits ? `<section class="vb-hits">${hits}</section>` : ''}`;
  }
  // the transcript matches for the current search, among the videos the side-panel filters let through
  function transcriptHitsHTML(compact) {
    const q = vbQuery();
    if (!lastSearch || lastSearch.q.toLowerCase() !== q) return `<h3 class="vb-sec">In transcripts</h3><p class="muted small">Searching ${KB.stats.transcriptHours} hours of transcripts…</p>`;
    const ok = new Set(vbBase().filter(v => vbPass(v, 'q')).map(v => v.id));
    const rows = lastSearch.vOut.filter(([v]) => ok.has(v.id));
    const total = rows.reduce((n, r) => n + r[1].length, 0);
    const hl = s => esc(s).replace(new RegExp(`(${lastSearch.needle.split(' ').map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'), '<mark>$1</mark>');
    const perVideo = compact ? 3 : 6, videosShown = compact ? 8 : 20;
    return `<h3 class="vb-sec">In transcripts <span class="muted small">${total ? `${total} passage${total > 1 ? 's' : ''} in ${rows.length} video${rows.length > 1 ? 's' : ''}` : `no matches for “${esc(q)}”`}</span></h3>`
      + rows.slice(0, videosShown).map(([v, hs]) => `<div class="hit-video" data-open-video="${v.id}" style="cursor:pointer">${esc(v.name)}<span>${hs.length}</span></div>`
        + hs.slice(0, perVideo).map(([t, sn]) => `<div class="hit" data-play="${v.id}@${t}"><button class="ts">${fmtT(t)}</button><span>${hl(sn)}</span></div>`).join('')
        + (hs.length > perVideo ? `<div class="small muted hit-more">+${hs.length - perVideo} more in this video: open it and search its transcript</div>` : '')).join('')
      + (rows.length > videosShown ? `<p class="small muted">+${rows.length - videosShown} more videos</p>` : '');
  }
  // the side panel: filters while browsing; while a video plays, the videos the filters and search let through
  function renderVidSide() {
    if (state.view !== 'videos') return;
    const base = vbBase(), decs = vbDecadeKeys(), q = vbQuery();
    const playing = !!state.video && !vsShowFilters;
    $('#vs-filters').hidden = playing; $('#vs-playlist').hidden = !playing;
    const count = (skip, key) => { const m = new Map(); for (const v of base) if (vbPass(v, skip)) { const k = key(v); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const kN = count('kind', vidKind), dN = count('dec', decadeOf);
    const kColor = { congress: TYPES.hearing.color, citizen: TYPES.event.color, conference: TYPES.organization.color, interview: TYPES.video.color, news: TYPES.source.color, archive: TYPES.document.color };
    $('#vs-kinds').innerHTML = facetRows(VKINDS.filter(([k]) => k !== 'all').map(([k, l]) => ({ k, label: l, n: kN.get(k) || 0, color: kColor[k] })), vbKinds);
    $('#vs-decades').innerHTML = facetRows(decs.map(k => ({ k, label: k === 'undated' ? 'Undated' : k, n: dN.get(k) || 0, color: 'var(--accent)' })), vbDecades);
    const pN = new Map();
    for (const v of base) if (vbPass(v, 'ppl')) for (const id of vidPeople(v)) pN.set(id, (pN.get(id) || 0) + 1);
    const top = [...pN].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1] || byId.get(a[0]).name.localeCompare(byId.get(b[0]).name)).slice(0, 16).map(x => x[0]);
    for (const id of vbPeople) if (!top.includes(id)) top.push(id);
    $('#vs-people').innerHTML = top.map(id => `<button class="chip ${vbPeople.has(id) ? 'on' : ''}" data-vp="${esc(id)}">${esc(byId.get(id).name)}<span class="n">${pN.get(id) || 0}</span></button>`).join('') || '<p class="muted small">No speakers for these filters.</p>';
    $('#vs-moments').checked = vbMoments;
    $('#vs-kinds-clear').hidden = vbKinds.size === VKIND_KEYS.length;
    $('#vs-dec-clear').hidden = vbDecades.size === decs.length;
    $('#vs-people-clear').hidden = !vbPeople.size;
    const list = base.filter(v => vbPass(v)).sort(vbSort);
    $('#tq-info').textContent = q ? `${list.length} video${list.length === 1 ? '' : 's'} by title, person or case${q.length >= 2 && lastSearch?.q.toLowerCase() === q ? ` · ${lastSearch.vTotal} transcript passages` : ''}` : `${base.length} videos · ${KB.stats.transcriptHours} hours transcribed`;
    if (playing) {
      const n = vbFilterCount() + !!q;
      $('#vs-back').textContent = `‹ Filters${n ? ` (${n} on)` : ''}`;
      $('#vs-pl-info').textContent = `${list.length} video${list.length === 1 ? '' : 's'}`;
      $('#vid-list').innerHTML = (list.map(v => `<div class="vl-item ${state.video === v.id ? 'on' : ''}" data-open-video="${v.id}">
        <img src="${vthumb(v)}" alt="" loading="lazy"><div><div class="t">${esc(v.name)}</div><div class="s">${esc([v.channel, fmtD(v.date), fmtDur(v.duration)].filter(Boolean).join(' · '))}</div></div></div>`).join('') || '<p class="muted small" style="padding:8px">No videos match.</p>')
        + (q.length >= 2 ? `<div class="vs-hits">${transcriptHitsHTML(true)}</div>` : '');
    }
    $('#vs-to-list').hidden = !(state.video && vsShowFilters);
  }
  const vbChanged = () => { renderVidSide(); if (!state.video) renderBrowse(); clearTimeout(vbChanged.t); vbChanged.t = setTimeout(() => track('filter_change', { view: 'videos', kinds: [...vbKinds].sort().join(','), decades: vbDecades.size, people: [...vbPeople].join(','), moments: vbMoments }), 1500); };
  bindFacet($('#vs-kinds'), () => ({ sel: vbKinds, all: VKIND_KEYS }), sel => { vbKinds = sel; vbChanged(); });
  bindFacet($('#vs-decades'), () => ({ sel: vbDecades, all: vbDecadeKeys() }), sel => { vbDecades = sel; vbChanged(); });
  $('#vs-people').addEventListener('click', e => { const c = e.target.closest('[data-vp]'); if (!c) return; const id = c.dataset.vp; vbPeople.has(id) ? vbPeople.delete(id) : vbPeople.add(id); vbChanged(); });
  $('#vs-moments').addEventListener('change', e => { vbMoments = e.target.checked; vbChanged(); });
  $('#vs-kinds-clear').addEventListener('click', () => { vbKinds = new Set(VKIND_KEYS); vbChanged(); });
  $('#vs-dec-clear').addEventListener('click', () => { vbDecades = new Set(vbDecadeKeys()); vbChanged(); });
  $('#vs-people-clear').addEventListener('click', () => { vbPeople.clear(); vbChanged(); });
  $('#vs-back').addEventListener('click', () => { vsShowFilters = true; renderVidSide(); });
  $('#vs-to-list-btn').addEventListener('click', () => { vsShowFilters = false; renderVidSide(); });
  const vbClearAll = () => { vbKinds = new Set(VKIND_KEYS); vbDecades = new Set(vbDecadeKeys()); vbPeople.clear(); vbMoments = false; $('#tq').value = ''; lastSearch = null; vbChanged(); };
  $('#vid-browse').addEventListener('click', e => {
    if (e.target.closest('[data-vb-clear]')) { vbClearAll(); return; }
    if (e.target.closest('[data-open-side]')) { $('#side').classList.add('open'); return; }
    const c = e.target.closest('[data-open-video]'); if (c) openVideo(c.dataset.openVideo, 0, false);
  });
  function searchVideosFor(q) {
    $('#tq').value = q;
    go('videos');
    if (state.video) closeVideo(); else { renderVidSide(); renderBrowse(); }
    runTranscriptSearch();
  }
  function closeVideo() {
    state.video = null;
    $$('.vl-item').forEach(el => el.classList.remove('on'));
    showBrowse();
    setHash();
    $('#view-videos').scrollTop = 0;
  }

  // ───────────── navigation ─────────────
  // Real URLs: each view has a path (/explore) and each file its own page (/person/david-fravor), generated by
  // scripts/pages.mjs. The view a file was opened from lives in history.state, so Back/Forward restore it.
  const VIEW_PATH = { home: '/', latest: '/latest', graph: '/explore', timeline: '/timeline', map: '/world', videos: '/videos', shelf: '/documentaries', index: '/a-z', claims: '/claims' };
  const PATH_VIEW = Object.fromEntries(Object.entries(VIEW_PATH).map(([v, p]) => [p, v]));
  const SHELF_PATH = { '/documentaries': 'film', '/books': 'book' }; // one page component, two lists
  const byPath = new Map(ents.filter(e => e.path).map(e => [e.path, e.id]));
  let routing = false; // true while applying a URL, so the steps don't push history entries of their own
  // one move, one history entry: opening a file from another page changes the view first, and that step must not
  // leave an entry of its own (Back from the file would land on an empty Explore instead of where the visitor was)
  let holdHash = false;
  const quiet = fn => { const was = holdHash; holdHash = true; try { fn(); } finally { holdHash = was; } };
  function urlFor() {
    if (state.view === 'videos' && state.video) return hrefOf(state.video); // the video's page
    if (state.sel && state.view === 'latest' && state.sel === state.autoSel) return VIEW_PATH.latest; // Latest's preview, not a chosen file
    if (state.sel && state.view !== 'home') return hrefOf(state.sel);
    if (state.view === 'shelf') return shelfTab === 'book' ? '/books' : '/documentaries';
    return VIEW_PATH[state.view] || '/';
  }
  // A new deploy while this tab is open: noticed when the tab comes back into view (and every 10 minutes), by comparing
  // the build this page runs with /version.json. A small notice offers to reload; moving to another section (Latest,
  // Explore…) reloads by itself, since that address restores the whole page.
  let newBuild = false, buildChecked = 0;
  function checkBuild() {
    if (!window.BUILD || newBuild || Date.now() - buildChecked < 60000) return;
    buildChecked = Date.now();
    fetch('/version.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(v => {
      if (!v?.build || v.build === window.BUILD) return;
      newBuild = true;
      let el = $('#update');
      if (!el) { document.body.insertAdjacentHTML('beforeend', '<div class="update" id="update" role="status">The site has been updated. <button class="btn small primary" data-reload>Reload</button><button class="icon-btn" data-update-close aria-label="Dismiss">✕</button></div>'); el = $('#update'); }
      el.addEventListener('click', e => { if (e.target.closest('[data-reload]')) location.reload(); if (e.target.closest('[data-update-close]')) el.remove(); });
    }).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkBuild(); });
  setInterval(() => { if (document.visibilityState === 'visible') checkBuild(); }, 10 * 60 * 1000);
  // On the Videos page the address also carries the moment (?t=) and the file open beside the player (&file=), so a
  // copied link reopens both. Phones leave the file out: there the card would cover the player.
  function searchFor() {
    if (state.view !== 'videos' || !state.video) return '';
    const q = [];
    if (state.videoT) q.push(`t=${state.videoT}`);
    if (state.sel && byId.has(state.sel) && !matchMedia('(max-width: 860px)').matches) q.push(`file=${encodeURI(hrefOf(state.sel).slice(1))}`);
    return q.length ? `?${q.join('&')}` : '';
  }
  function setHash({ replace = false } = {}) {
    if (routing || holdHash) return;
    const target = urlFor(), st = { view: state.view, sel: state.sel, video: state.video, n: history.state?.n || 0 };
    if (newBuild && !replace && !state.sel && !state.video && target !== location.pathname) { location.assign(target); return; }
    const search = state.view === 'videos' && state.video ? searchFor() : null; // elsewhere keep what the address had (e.g. ?explore)
    if (location.pathname === target && !location.hash) { history.replaceState(sheetFields(st, false), '', target + (search ?? location.search)); syncSheetBar(); return; }
    if (!replace) st.n++; // how far into the visit this entry is
    history[replace ? 'replaceState' : 'pushState'](sheetFields(st, !replace), '', target + (search ?? ''));
    syncSheetBar();
    trackView();
  }
  // the phone sheet's fields for a new or replaced history entry (see #panel-done): prev is the entry before it
  // (pushing) or the entry it replaces
  function sheetFields(st, push) {
    const prev = history.state || {};
    if (!(state.sel || state.pair)) return st;
    st.sh = true;
    if (!push) Object.assign(st, prev.sh ? { d: prev.d ?? st.n, c: prev.c ?? true, k: !!prev.k } : { d: st.n, c: true, k: false });
    else if (prev.sh && prev.view === st.view) Object.assign(st, { d: prev.d ?? prev.n ?? 0, c: prev.c ?? true, k: true }); // another file inside the sheet
    else if (prev.view === st.view) Object.assign(st, { d: prev.n ?? 0, c: false, k: false }); // opened from the page underneath
    else Object.assign(st, { d: st.n, c: true, k: !!prev.view }); // opened from another page (the home page): Back returns there
    return st;
  }
  // Google Analytics: one page_view per in-app view, with the hash route turned into a readable path
  // (the page's own path, e.g. /person/david-fravor). Replaced history entries don't count twice.
  let lastTracked = null;
  function trackView(force) {
    if (!window.GA_ON || typeof gtag !== 'function') return; // only after consent, and once the visitor is seen (whenHuman)
    const route = location.pathname + location.search;
    if (route === lastTracked && !force) return;
    lastTracked = route;
    const [path, qs] = route.split('?');
    const title = [state.sel && byId.get(state.sel)?.name, state.view === 'videos' && state.video && byId.get(state.video)?.name, state.view !== 'home' && state.view, 'Where Are They'].filter(Boolean).join(' · ');
    gtag('event', 'page_view', { page_location: location.origin + path + (qs ? '?' + qs : ''), page_path: path + (qs ? '?' + qs : ''), page_title: title });
  }
  // Google Analytics events: sent only after consent, like page views. clickCtx records where the current click
  // happened (search box, Latest, home, panel…) so select() can report how a file was opened.
  function track(name, params = {}) { if (window.GA_ON && typeof gtag === 'function') gtag('event', name, params); }
  var clickCtx = null; // var: select() may run during start-up, before this line
  document.addEventListener('click', e => {
    const t = e.target;
    clickCtx = t.closest('#q-results, #hq-dd') ? 'search' : t.closest('#view-latest, [data-home-latest]') ? 'latest' : t.closest('#view-home') ? 'home'
      : t.closest('#panel') ? 'panel' : t.closest('#view-claims') ? 'claims' : t.closest('#view-index') ? 'a-z' : t.closest('#view-shelf') ? 'shelf' : null;
    setTimeout(() => { clickCtx = null; }, 0);
    const a = t.closest('a[href]'); if (!a) return;
    const href = a.getAttribute('href') || '';
    let url; try { url = new URL(a.href); } catch { return; }
    // our X and GitHub links: which network, and where on the page (header, more-menu, home-footer, side-footer)
    if (a.dataset.social) { track('social_click', { network: a.dataset.social, placement: a.dataset.placement || clickCtx || state.view }); return; }
    // the file the link belongs to: the card or search result it sits in (data-file: Latest, Books/Documentaries,
    // document search), else the file open in the panel, else the video playing beside its details
    const fid = a.closest('[data-file]')?.dataset.file || (t.closest('#panel') && state.sel) || (t.closest('#vid-detail') && state.video) || '';
    const file = fid ? { item_id: fid, content_type: byId.get(fid)?.type } : {};
    // file_open: a PDF of ours (the dev server, or R2 via filesBase); a PDF on another site is a link_out like any other
    const own = url.host === location.host || (KB.filesBase && a.href.startsWith(KB.filesBase));
    if (own && /\.pdf(#|$)/i.test(href)) track('file_open', { file_name: url.pathname.split('/').pop(), page: (href.match(/#page=(\d+)/) || [])[1], context: clickCtx || state.view, ...file });
    else if (/^https?:$/.test(url.protocol) && url.host !== location.host) track('link_out', { link_domain: url.host.replace(/^www\./, ''), link_url: a.href, context: clickCtx || state.view, ...file });
    // Amazon links for books (our "Buy on Amazon" buttons and any Amazon link a book file carries): which book, which store
    if (/(^|\.)amazon\.[a-z.]+$/.test(url.host) && file.content_type === 'book')
      track('amazon_click', { item_id: fid, item_name: byId.get(fid)?.name, store: url.host.replace(/^www\./, ''), link_url: a.href, context: clickCtx || state.view });
  }, true);
  // searches: reported once the visitor stops typing (≥ 3 characters), one event per distinct term and box
  var searchSent = {}, searchTimers = {};
  function trackSearch(term, type) {
    clearTimeout(searchTimers[type]);
    searchTimers[type] = setTimeout(() => {
      const q = String(term || '').trim().toLowerCase();
      if (q.length < 3 || searchSent[type] === q) return;
      searchSent[type] = q; track('search', { search_term: q, search_type: type });
    }, 1500);
  }
  document.addEventListener('input', e => {
    const id = e.target.id, type = { q: 'site', hq: 'site', cq: 'claims', iq: 'a-z', tfind: 'in-transcript' }[id];
    if (type) trackSearch(e.target.value, type);
  });
  // video engagement: start, 25/50/75% progress and completion, once per video per visit
  var vidSeen = new Map();
  function videoTick(id, cur, dur, ended) {
    if (!id) return;
    const v = vidSeen.get(id) || vidSeen.set(id, new Set()).get(id);
    const send = (k, extra = {}) => { if (!v.has(k)) { v.add(k); track(k === 'start' ? 'video_start' : k === 'complete' ? 'video_complete' : 'video_progress', { video_id: id, video_title: byId.get(id)?.name, ...extra }); } };
    send('start');
    if (dur > 0) for (const pct of [25, 50, 75]) if (cur / dur * 100 >= pct) send(`p${pct}`, { video_percent: pct });
    if (ended) send('complete');
  }
  setInterval(() => {
    if (!state.video || !window.GA_ON) return;
    const local = !$('#local-video').hidden;
    const playing = local ? !$('#local-video').paused : yt?.getPlayerState?.() === 1;
    if (!playing) return;
    const cur = local ? $('#local-video').currentTime : yt.getCurrentTime?.() || 0, dur = local ? $('#local-video').duration : yt.getDuration?.() || 0;
    videoTick(state.video, cur, dur, false);
  }, 5000);
  $('#local-video')?.addEventListener('ended', () => videoTick(state.video, 1, 1, true));
  function select(id, { from, noPanel = false, replace = false } = {}) { // noPanel: select without opening the card (phones, while exploring)
    if (from !== 'auto') state.autoSel = null; // a real selection ends Latest's preview
    state.sel = id; state.pair = null;
    if (id && !routing) track('select_content', { content_type: byId.get(id)?.type, item_id: id, method: clickCtx || from || 'link' });
    // exploring: a file opened from search or a link that isn't on screen is pinned there (no connections yet)
    if (state.trail && id && state.view === 'graph' && !offGraph(byId.get(id)?.type) && cy?.getElementById(id).hasClass('hidden') && visible.has(id)) {
      state.trail.pinned.add(id); state.hiddenIds.delete(id);
      trailChanged(id);
    }
    const panelShown = !$('#panel').hidden;
    if (id && state.view !== 'home' && !noPanel) {
      if (panelShown) openPanel(id);
      else panelTransition('open', () => { if (state.sel === id) openPanel(id); });
    } else if (panelShown) panelTransition('close', () => { if (!state.sel || state.view === 'home') closePanel(); });
    else closePanel();
    if (state.trail) renderTrailBar(); // highlight the open file's chip
    if (state.view === 'graph') highlight(id);
    if (state.view === 'map') markMapSel();
    if (state.view === 'timeline') $$('.tl-item').forEach(el => el.classList.toggle('sel', el.dataset.goto === id));
    navLit();
    setHash({ replace });
  }
  // The lit item of the bar: the view; or the file that has a place of its own in the bar (PURSUE, on desktop) while
  // it is open, instead of Explore, which is only where its page happens to sit.
  function navLit() {
    const narrow = matchMedia('(max-width: 860px)').matches, view = state.view; // the bottom tab bar folds Timeline into More
    const file = !narrow && state.sel && view !== 'home' && $(`#views [data-goto="${CSS.escape(state.sel)}"]`);
    $$('#views [data-group], #views [data-view]').forEach(a => a.classList.toggle('active', !file && [...(a.dataset.group || a.dataset.view).split(' '), ...(narrow && a.dataset.groupNarrow ? a.dataset.groupNarrow.split(' ') : [])].includes(view)));
    $$('#views [data-goto]').forEach(a => a.classList.toggle('active', a === file));
  }
  function go(view, { keepSel = true } = {}) {
    // leaving Videos pauses the player and remembers where it stopped: coming back shows the same video at that point,
    // ready to resume (its address carries ?t=); "All videos" is the way back to the grid
    if (state.view === 'videos' && view !== 'videos' && state.video) {
      state.videoT = Math.floor(currentTime()) || state.videoT;
      try { yt?.pauseVideo?.(); } catch { /* not ready */ }
      $('#local-video').pause?.();
    }
    if (view === 'timeline' && state.view !== 'timeline' && !routing) tlView = 'all'; // from the menu: the whole timeline (its address has no ?view)
    if (view === 'home' && state.view !== 'home') teardownApp();
    if (state.view === 'home' && view !== 'home') homeAt = $('#view-home').scrollTop;
    if (state.reading && view !== state.view) { state.reading = false; $('#app').classList.remove('reading'); } // e.g. ▶ from reading view
    state.view = view;
    $('#side').classList.remove('open'); // close the mobile filter drawer on navigation
    store.set('view', view);
    renderFilters(); // the Types list depends on the view (the timeline offers only the types it shows)
    for (const v of VIEWS) $('#view-' + v).hidden = v !== view;
    navLit();
    $('#app').classList.toggle('is-home', view === 'home');
    document.body.classList.toggle('is-home', view === 'home'); // the header sits outside #app
    if (state.autoSel && view !== 'latest') { if (state.sel === state.autoSel) state.sel = null; state.autoSel = null; } // Latest's preview stays on Latest
    if (view === 'home') { $('#panel').hidden = true; $('#app').classList.remove('has-panel'); document.body.classList.remove('has-panel'); }
    else if (state.sel) openPanel(state.sel);
    else if (!state.sel) closePanel();
    $('#filters').hidden = view === 'videos' || view === 'latest'; // Latest and Videos have their own side panels
    $('#lt-side').hidden = view !== 'latest';
    $('#vid-side').hidden = view !== 'videos';
    $$('.only-graph').forEach(el => el.hidden = view !== 'graph');
    if (view === 'graph' && !state.trail && !state.full) state.trail = coreTrail();
    if (!keepSel) select(null);
    setHash(); // push the new view's history entry first, so views that adjust it (e.g. default video) replace their own entry
    refreshView(false);
    requestAnimationFrame(heroSearchInView); // the header search hides behind the landing page's own
  }
  function refreshView(filtersChangedFlag) {
    if (state.view === 'graph') {
      if (!cy) ensureGraph();
      else {
        cy.resize();
        if (filtersChangedFlag) { applyGraphFilter(); clearTimeout(layoutTimer); layoutTimer = setTimeout(() => layoutGraph(true), 350); }
      }
      highlight(state.sel);
    } else if (state.view === 'timeline') renderTimeline();
    else if (state.view === 'map') renderMap();
    else if (state.view === 'index') renderIndex();
    else if (state.view === 'shelf') renderShelf();
    else if (state.view === 'claims') renderClaims();
    else if (state.view === 'latest') renderLatest();
    else if (state.view === 'home') {
      renderHome();
      // Back to the home page: where the visitor was, with their search and its results
      if (routing) {
        if (homeQ && $('#hq')) { $('#hq').value = homeQ; $('#hq').dispatchEvent(new Event('input', { bubbles: true })); }
        else $('#view-home').scrollTop = homeAt;
      } else { homeQ = ''; homeAt = 0; }
    }
    else if (state.view === 'videos') {
      renderVidSide();
      if (!state.video) showBrowse();
    }
    if (filtersChangedFlag && cy && state.view !== 'graph') applyGraphFilter();
    renderFilterNote();
  }

  // swap a DVIDS poster for a player: our <video> on DVIDS's MP4 (starts at once), or DVIDS's embed player if there is
  // no MP4 or it fails to load; the poster stays underneath, to come back to
  const dvEmbed = id => `<iframe src="https://www.dvidshub.net/video/embed/${encodeURIComponent(id)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="DVIDS video ${esc(id)}"></iframe>`;
  function playDvids(el) {
    const id = el.dataset.dvids, mp4 = el.dataset.mp4;
    track('video_play_click', { video_id: `dvids-${id}`, context: 'official_footage' });
    document.querySelectorAll('.dv-frame.playing').forEach(stopDvids); // one at a time
    el.dataset.was = id; delete el.dataset.dvids; el.classList.add('playing');
    if (!mp4) { el.insertAdjacentHTML('beforeend', dvEmbed(id)); return; }
    const v = document.createElement('video');
    Object.assign(v, { src: mp4, controls: true, autoplay: true, playsInline: true, preload: 'auto' });
    const poster = el.querySelector('img')?.src; if (poster) v.poster = poster;
    v.onerror = () => { v.remove(); if (el.classList.contains('playing')) el.insertAdjacentHTML('beforeend', dvEmbed(id)); };
    el.append(v);
    v.play().catch(() => {});
  }
  function stopDvids(el) { el.querySelector('video')?.pause(); el.querySelectorAll('video, iframe').forEach(x => x.remove()); el.dataset.dvids = el.dataset.was; delete el.dataset.was; el.classList.remove('playing'); }
  // the footage carousel: one video at a time, ‹ › and dots (or a counter), swipe on phones (scroll snap)
  const carStep = t => (t.children[1] ? t.children[1].offsetLeft - t.children[0].offsetLeft : t.clientWidth) || 1; // a slide and the gap after it
  const carAt = car => { const t = car.querySelector('.dv-track'); return Math.round(t.scrollLeft / carStep(t)); };
  function carGo(car, i) {
    const t = car.querySelector('.dv-track'), n = t.children.length;
    i = Math.max(0, Math.min(n - 1, i));
    t.scrollTo({ left: i * carStep(t), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    carMark(car, i);
  }
  function carMark(car, i) {
    const t = car.querySelector('.dv-track'), n = t.children.length;
    car.querySelectorAll('.dv-dot').forEach((d, k) => d.classList.toggle('on', k === i));
    const c = car.querySelector('.dv-count'); if (c) c.textContent = `${i + 1} / ${n}`;
    const p = car.querySelector('.dv-prev'), x = car.querySelector('.dv-next');
    if (p) p.disabled = i === 0; if (x) x.disabled = i === n - 1;
    const k = car.querySelector('.hc-kicker'), sl = t.children[i];
    if (k && sl?.dataset.kicker) k.textContent = sl.dataset.kicker; // the home carousel: the label names the slide
    if (car.classList.contains('home-car') && car._at !== i && (car._at != null || i)) track('home_carousel', { slide: i + 1, item_id: sl?.querySelector('[data-home-file]')?.dataset.homeFile });
    car._at = i;
    [...t.children].forEach((s, k) => { if (k !== i) s.querySelectorAll('.dv-frame.playing').forEach(stopDvids); }); // a video left behind stops
  }
  document.addEventListener('scroll', e => {
    const t = e.target; if (!t.classList?.contains('dv-track')) return;
    clearTimeout(t._st); t._st = setTimeout(() => carMark(t.closest('.dv-car'), carAt(t.closest('.dv-car'))), 120);
  }, true);
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('dv-frame') && e.target.dataset.dvids) { e.preventDefault(); playDvids(e.target); return; }
    const car = e.target.closest?.('.dv-car');
    if (car && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); e.stopPropagation(); carGo(car, carAt(car) + (e.key === 'ArrowRight' ? 1 : -1)); }
  }, true);
  // global click delegation for entity links / play buttons
  document.addEventListener('click', e => {
    const dv = e.target.closest('.dv-frame[data-dvids]');
    if (dv) { e.preventDefault(); playDvids(dv); return; }
    const pr = e.target.closest('#sec-pu-hl [data-pu-rel], #sec-pursue [data-pu-row]');
    if (pr && !(e.target.closest('a') && !pr.matches('a'))) { puPick(+(pr.dataset.puRel ?? pr.dataset.puRow), pr.dataset.puRow != null); return; }
    const cb = e.target.closest('.dv-prev, .dv-next, .dv-dot');
    if (cb) { const car = cb.closest('.dv-car'); carGo(car, cb.dataset.dvAt != null ? +cb.dataset.dvAt : carAt(car) + (cb.classList.contains('dv-next') ? 1 : -1)); return; }
    const play = e.target.closest('[data-play]');
    if (play) {
      e.preventDefault();
      const [vid, t] = play.dataset.play.split('@');
      track(+t > 0 ? 'moment_click' : 'video_play_click', { video_id: vid, video_title: byId.get(vid)?.name, moment_seconds: +t || 0, context: clickCtx || state.view });
      if (state.reading) setReading(false); // shrink the reading view back to the side so the player is visible
      openVideo(vid, +t || 0, true);
      return;
    }
    const st = e.target.closest('#panel [data-story-start]');
    if (st) { e.preventDefault(); track('explore_start', { item_id: st.dataset.storyStart, method: 'file' }); state.reading = false; quiet(() => select(null)); startStory(st.dataset.storyStart, 0, { push: true }); return; } // Back returns to the file
    const ex = e.target.closest('[data-explore]');
    if (ex) {
      e.preventDefault();
      // from the reading view: the panel goes back to the side so the trail is visible beside it
      if (state.reading) panelTransition('collapse', () => { state.reading = false; if (state.sel) openPanel(state.sel); afterResize(); startTrail(ex.dataset.explore); });
      else startTrail(ex.dataset.explore);
      return;
    }
    const g = e.target.closest('[data-goto]');
    if (g && g.matches('a[href^="/"]') && (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1)) return; // new tab / window
    if (g) {
      e.preventDefault();
      const fromSearch = !!g.closest('#q-results, #more-menu, #views'), ent = byId.get(g.dataset.goto); // PURSUE in the bar (on phones: under More) opens as a search pick does
      $('#q-results').hidden = true;
      // a search result picked from any page opens Explore and starts a trail from it: the first step, ready to
      // follow (filters are cleared if they would hide it)
      if (fromSearch && ent && state.view === 'map' && showOnMap(ent.id)) return;
      if (fromSearch && ent && !offGraph(ent.type)) {
        if (!visible.has(ent.id)) clearFilters(ent);
        else if (!state.types.has(ent.type)) { state.types.add(ent.type); filtersChanged(); }
        startTrail(ent.id, { open: true });
        if (window.innerWidth > 860) readFromSearch(); // desktop: the file opens full width, the trail ready behind it
        else $('#side').classList.remove('open');
        return;
      }
      if (fromSearch && ent && offGraph(ent.type)) {
        const a = graphAnchor(ent.id);
        if (a) { quiet(() => startTrail(a)); select(ent.id, { from: 'link' }); if (window.innerWidth > 860) readFromSearch(); else $('#side').classList.remove('open'); return; }
      }
      if (state.view === 'home' || (fromSearch && state.view !== 'graph')) go('graph'); // records: Explore with the card open
      // following a link from the reading view stays in the reading view: the new file opens full width
      if (state.reading && g.closest('#panel') && ent) { select(ent.id, { from: 'link' }); return; }
      select(g.dataset.goto, { from: 'link' });
      if (window.innerWidth <= 860) $('#side').classList.remove('open');
    }
  });
  // phones: the file card covers the screen, so any tap on the tab bar (or a More item) closes it first
  const narrowNav = () => matchMedia('(max-width: 860px)').matches;
  $('#views').addEventListener('click', e => {
    const a = e.target.closest('a[data-view]');
    if (!a) return;
    e.preventDefault();
    // Explore, while a file covers the graph (the reading view): the click must show the graph. A file with its own
    // item in the bar (PURSUE) is another place than Explore, so it closes and the key files show; any other file
    // shrinks to the side panel, the graph centred on it.
    if (a.dataset.view === 'graph' && state.view === 'graph' && state.reading && !narrowNav()) {
      if (state.sel && $(`#views [data-goto="${CSS.escape(state.sel)}"]`)) { select(null); enterCore(); }
      else setReading(false);
      return;
    }
    go(a.dataset.view, { keepSel: !(narrowNav() && state.sel) });
  });
  // "More": dropdown on desktop, bottom sheet on phones. Holds Index, Claims, About and site links.
  const moreMenu = $('#more-menu'), moreBtn = $('#btn-more');
  const setMore = open => {
    if (open && innerWidth > 860) moreMenu.style.right = Math.max(8, innerWidth - moreBtn.getBoundingClientRect().right) + 'px'; else moreMenu.style.right = '';
    moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', String(open)); moreBtn.classList.toggle('open', open); };
  moreBtn.addEventListener('click', e => { e.stopPropagation(); if (moreMenu.hidden && narrowNav() && state.sel) select(null); setMore(moreMenu.hidden); });
  moreMenu.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (a.dataset.view) { e.preventDefault(); if (a.dataset.shelf) shelfTab = a.dataset.shelf; go(a.dataset.view, { keepSel: !(narrowNav() && state.sel) }); }
    setMore(false);
  });
  document.addEventListener('click', e => { if (!moreMenu.hidden && !e.composedPath().includes(moreMenu)) setMore(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !moreMenu.hidden) setMore(false); });
  if (!window.GA_ID) $('.sp-consent')?.remove();
  $('#btn-side').addEventListener('click', e => { e.stopPropagation(); $('#side').classList.toggle('open'); });
  // tapping outside the open drawer closes it. Use the event path recorded at dispatch: filter clicks re-render the
  // list, so by now e.target may be detached and closest('#side') would wrongly say "outside".
  document.addEventListener('click', e => {
    const side = $('#side');
    if (!side.classList.contains('open')) return;
    const path = e.composedPath();
    if (!path.includes(side) && !path.includes($('#btn-side')) && !path.some(n => n.dataset?.openSide !== undefined)) side.classList.remove('open'); // in-page "Filters" buttons open it too
  });

  // theme
  function applyTheme(t) {
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    store.set('theme', t);
    if (cy) cy.style(graphStyle());
    setTiles();
    if (state.view === 'map') renderMap();
  }
  // theme: a choice in Settings (dark unless light was chosen)
  const syncThemeSeg = () => $$('#set-theme [data-theme-set]').forEach(b => { const on = (b.dataset.themeSet === 'light') !== isDark(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
  $('#set-theme').addEventListener('click', e => { const b = e.target.closest('[data-theme-set]'); if (!b) return; applyTheme(b.dataset.themeSet); syncThemeSeg(); });
  $('#side-close').addEventListener('click', () => $('#side').classList.remove('open'));
  // Account and settings: one dialog behind the header's top-right button (the owner's choice, 23 November). The
  // account part is the same code as /account (account.js, loaded when the dialog first opens); the settings are
  // kept in this browser by filtersChanged, never in the account, and need no sign-in. A signed-in browser shows the
  // account's initial on the button. Before sign-up is shown to everyone the button is the cog, for settings only.
  const meDlg = $('#me-modal'), meBtn = $('#btn-me');
  let meAcct = null, meLoad = null;
  function meBadge() {
    const b = meBtn.querySelector('.me-badge'), m = suMe?.signedIn ? String(suMe.maskedEmail || '') : '';
    b.hidden = !m; meBtn.classList.toggle('signed', !!m);
    if (!m) return;
    let n = 0; for (const ch of m) n = (n * 31 + ch.codePointAt(0)) % 360; // the same letter and colour as badge() in account.js
    b.textContent = (m.match(/[a-z0-9]/i)?.[0] || '?').toUpperCase(); b.style.backgroundColor = `hsl(${n} 45% 38%)`;
  }
  function meOpen() {
    if (meDlg.open) return;
    setMore(false);
    if (meDlg.showModal) meDlg.showModal(); else meDlg.setAttribute('open', '');
    meBtn.setAttribute('aria-expanded', 'true');
    if (!SU_ON) return;
    if (meAcct) return void meAcct.refresh();
    const v = window.BUILD ? `?v=${window.BUILD}` : '';
    meLoad ||= Promise.all([
      new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `/assets/account.css${v}`; l.onload = ok; l.onerror = no; document.head.append(l); }),
      new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = `/assets/account.js${v}`; sc.onload = ok; sc.onerror = no; document.head.append(sc); }),
    ]).then(() => { meAcct = window.watAccount.mount($('#me-ac'), $('#me-ac-title')); })
      .catch(() => { meLoad = null; $('#me-ac').textContent = "Accounts aren't available right now."; });
  }
  const meClose = () => { if (meDlg.close) meDlg.close(); else meDlg.removeAttribute('open'); };
  meBtn.classList.toggle('no-acct', !SU_ON);
  $('#me-acct').hidden = !SU_ON;
  if (!SU_ON) { $('#me-title').textContent = 'Settings'; for (const k of ['aria-label', 'title']) meBtn.setAttribute(k, 'Settings'); }
  meBtn.addEventListener('click', meOpen);
  $('#me-close').addEventListener('click', meClose);
  meDlg.addEventListener('click', e => { if (e.target === meDlg || e.target.closest('[data-open-consent]')) meClose(); }); // the backdrop; and the cookie banner would open under a dialog
  meDlg.addEventListener('close', () => meBtn.setAttribute('aria-expanded', 'false'));
  // On phones the dialog is a sheet, closed as sheets are on an iPhone: by dragging it down. From its header at any
  // time; from the body only when it is scrolled to the top (otherwise the finger scrolls it). Past 120 px, or a
  // quick flick, it goes; a shorter drag springs back. A browser has no gesture of its own for this.
  let meDrag = null;
  meDlg.addEventListener('touchstart', e => {
    if (innerWidth > 860 || e.touches.length !== 1) return;
    if (!e.target.closest('.me-head') && (meDlg.scrollTop > 0 || e.target.closest('input:not([type=checkbox])'))) return;
    meDrag = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), on: false, dy: 0 };
  }, { passive: true });
  meDlg.addEventListener('touchmove', e => {
    if (!meDrag) return;
    const dx = e.touches[0].clientX - meDrag.x, dy = e.touches[0].clientY - meDrag.y;
    if (!meDrag.on) {
      if (dy < -8 || Math.abs(dx) > 12) { meDrag = null; return; } // scrolling up, or sideways: not ours
      if (dy < 8) return;
      meDrag.on = true; meDlg.style.transition = 'none';
    }
    if (e.cancelable) e.preventDefault();
    meDrag.dy = Math.max(0, dy); meDlg.style.transform = `translateY(${meDrag.dy}px)`;
  }, { passive: false });
  const meDrop = () => {
    const d = meDrag; meDrag = null; if (!d?.on) return;
    const gone = d.dy > 120 || (d.dy > 40 && d.dy / Math.max(1, Date.now() - d.t) > 0.5);
    meDlg.style.transition = 'transform .18s ease-out'; meDlg.style.transform = gone ? 'translateY(100%)' : '';
    setTimeout(() => { if (gone) meClose(); meDlg.style.transition = meDlg.style.transform = ''; }, 190);
  };
  meDlg.addEventListener('touchend', meDrop);
  meDlg.addEventListener('touchcancel', meDrop);
  // what the dialog learns about who is signed in, the sign-up blocks and the button show too
  document.addEventListener('wat:me', e => { suMe = e.detail; if (!e.detail.signedIn) suJust = false; suDraw(); });
  if (SU_ON) {
    // "Manage your account" and the like open the dialog; /account stays a page for links from emails and the privacy page
    document.addEventListener('click', e => {
      const a = e.target.closest?.('a[href="/account"]');
      if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); e.stopPropagation(); meOpen();
    }, true);
    // someone who left for the mail app in the middle of signing in finds the code step open again
    try { const v = JSON.parse(sessionStorage.getItem('wat:ac')); if (v?.name === 'code' && Date.now() - v.at < 600000) setTimeout(meOpen, 0); } catch { /* no storage */ }
  }

  // the cookieless counter (netlify/edge-functions/lib/traffic.js): one anonymous "seen" signal per page load, once the
  // visitor shows a sign of life (whenHuman in templates/app.html: a scroll, tap, click or key, or 10 s in view; never
  // an automated browser), so the count can tell people from scripts that only fetch the page. Google Analytics waits
  // for the same sign. Not on the dev server or deploy previews.
  if (/(^|\.)wherearethey\.info$/.test(location.hostname)) window.whenHuman?.(() => {
    try { navigator.sendBeacon('/__seen'); } catch { /* the count simply misses this visit */ }
  });

  // live reload from the dev server
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    try { const es = new EventSource('/__events'); es.onmessage = ev => { if (ev.data === 'reload') location.reload(); }; es.onerror = () => es.close(); } catch { /* no dev server */ }
  }

  // ───────────── boot ─────────────
  const theme = store.get('theme', null);
  if (theme) document.documentElement.dataset.theme = theme;
  syncThemeSeg();
  computeVisible();
  renderFilters();
  const VIEWS = ['home', 'latest', 'graph', 'timeline', 'map', 'videos', 'shelf', 'index', 'claims'];
  function routeFromUrl() {
    const p = decodeURIComponent(location.pathname).replace(/\.html$/, '').replace(/(.)\/+$/, '$1');
    const t = +new URLSearchParams(location.search).get('t') || 0;
    if (SHELF_PATH[p]) return { view: 'shelf', sel: null, video: null, shelf: SHELF_PATH[p] };
    if (PATH_VIEW[p]) return { view: PATH_VIEW[p], sel: null, video: null };
    const id = byPath.get(p);
    if (!id) return { view: 'home', sel: null, video: null };
    const type = byId.get(id).type;
    // a shared moment: /video/<title>?t=SECONDS&file=person/<name> plays it with that file open beside (desktop only)
    const file = byPath.get('/' + (new URLSearchParams(location.search).get('file') || '').replace(/^\/+/, ''));
    return type === 'video' ? { view: 'videos', sel: file && innerWidth > 860 ? file : null, video: id, t } : { view: type === 'claim' ? 'claims' : 'graph', sel: id, video: null };
  }
  function applyRoute(initial) {
    const fromUrl = routeFromUrl();
    const r = history.state?.view && !location.hash ? { ...history.state, t: fromUrl.t } : fromUrl;
    routing = true;
    const shelfChanged = fromUrl.shelf && fromUrl.shelf !== shelfTab;
    if (initial && r.sel && r.view === 'graph') { // a file's own address covers the graph (unless ?explore or ?panel=side on desktop)
      const q0 = new URLSearchParams(location.search), ex0 = q0.has('explore') && q0.get('explore') !== '0';
      bootCover = !ex0 && (innerWidth <= 860 || q0.get('panel') !== 'side');
    }
    if (fromUrl.shelf) shelfTab = fromUrl.shelf; // the address picks Documentaries or Books
    if (r.view === 'timeline' && tlView !== tlFromUrl()) { tlView = tlFromUrl(); if (state.view === 'timeline') renderTimeline(); }
    try {
      if (r.view !== state.view || initial || shelfChanged) go(r.view);
      // a file's own address (/person/eric-davis) opens it full width on desktop, like on phones;
      // ?panel=side opens it in the side panel beside the network instead
      // ?explore starts a trail from it, as "Explore from here" would: beside the panel on desktop, the graph alone on phones
      const qs = new URLSearchParams(location.search);
      const explore = initial && r.sel && byId.has(r.sel) && !offGraph(byId.get(r.sel).type) && qs.has('explore') && qs.get('explore') !== '0';
      if (initial && r.sel && byId.has(r.sel) && innerWidth > 860) state.reading = !explore && qs.get('panel') !== 'side' && r.view !== 'videos'; // beside a video: the side panel
      if ((r.sel || null) !== state.sel) { select(r.sel && byId.has(r.sel) ? r.sel : null); if (initial && state.sel) openPanel(state.sel); }
      if (explore) { track('explore_start', { item_id: r.sel, method: 'url' }); startTrail(r.sel); }
      else if (initial && r.view === 'graph' && !r.sel && storyById(qs.get('story'))) { track('explore_start', { item_id: qs.get('story'), method: 'url' }); startStory(qs.get('story')); }
      if (r.view === 'videos' && r.video && byId.has(r.video) && (r.video !== state.video || r.t || initial)) openVideo(r.video, r.t || 0, false);
      else if (r.view === 'videos' && !r.video && state.video) closeVideo();
    } finally { routing = false; if (bootCover) { bootCover = false; if (!cy && state.view === 'graph') ensureGraph(); } }
    // store the state on this entry
    history.replaceState(sheetFields({ view: state.view, sel: state.sel, video: state.video, n: history.state?.n || 0 }, false), '', urlFor() + (state.view === 'videos' && state.video ? searchFor() : location.search));
    syncSheetBar();
  }
  window.addEventListener('popstate', () => {
    applyRoute(false);
    if (closeOnArrive) { closeOnArrive = false; select(null, { replace: true }); } // Done: back at the first file, close it in place
    if (focusOnArrive) { const id = focusOnArrive; focusOnArrive = null; focusFile(id); }
    trackView();
  }); // Back/Forward count as page views too
  // the server-rendered article is for crawlers and no-JS readers, and on a file's page it shows while the app loads:
  // the app's own view replaces it, at about the same place if the reader had scrolled
  const ssr = document.getElementById('ssr'), ssrPre = ssr?.classList.contains('ssr-pre'), ssrAt = ssrPre && ssr.scrollHeight > ssr.clientHeight ? ssr.scrollTop / (ssr.scrollHeight - ssr.clientHeight) : 0;
  // The app redraws what the early page showed. An element it paints even one row of pixels larger counts as a new,
  // later largest paint, and the same paragraph comes out a row taller or shorter depending on the fraction of a
  // pixel it starts at. So the fractions are noted here and the app's copies are put on the same ones (phaseLock).
  const phase = el => { if (!el) return null; const t = el.getBoundingClientRect().top; return t - Math.floor(t); };
  const prePhase = ssrPre ? { lead: phase(ssr.querySelector('.ssr-lead')), img: phase(ssr.querySelector('article > figure img, .ssr-head > figure img')), body: phase(ssr.querySelector('.ssr-body p')), fact: phase(ssr.querySelector('article > ul > li, article > ol > li')) } : null;
  function phaseLock() {
    if (!prePhase || $('#panel').hidden) return;
    const body = $('#panel-body');
    for (const [k, sel] of [['lead', '.p-lead'], ['img', '.p-image img'], ['body', '.p-body p'], ['fact', '.facts .fact']]) {
      const el = body.querySelector(sel); if (!el || prePhase[k] == null) continue;
      const up = (((phase(el) - prePhase[k]) % 1) + 1) % 1; // how far to lift it, under a pixel
      if (up < 0.02 || up > 0.98) continue;
      const host = k === 'img' ? el.closest('.p-image') : k === 'body' ? el.closest('.p-body') : k === 'fact' ? el.closest('.facts') : el;
      host.style.marginTop = `${parseFloat(getComputedStyle(host).marginTop) - up}px`;
    }
  }
  ssr?.remove(); document.documentElement.classList.remove('pre');
  // the logo returns home without a page reload
  $('.brand').addEventListener('click', e => { e.preventDefault(); go('home'); });
  applyRoute(true);
  phaseLock();
  if (ssrAt > 0 && !$('#panel').hidden) { const pn = $('#panel'); pn.scrollTop = ssrAt * (pn.scrollHeight - pn.clientHeight); }
  window.trackView = trackView; // the consent banner records the current page once the visitor accepts
  trackView();
})();
