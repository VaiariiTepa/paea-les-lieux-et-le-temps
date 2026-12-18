/** Search keys tolerate macrons and ʻokina, never change a displayed label. */
export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[ʻ’'ʼ‘]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const words = value => normalizeSearch(value).split(' ').filter(Boolean);
const within = (field, token) => field.some(word => word === token || (token.length >= 3 && word.startsWith(token)));

export function readSearchState(url, validDistricts, validThemes) {
  const p = new URL(url).searchParams;
  const district = p.get('lieu') ?? '';
  const theme = p.get('sujet') ?? '';
  return {
    query: (p.get('q') ?? '').trim().slice(0, 160),
    district: validDistricts.includes(district) ? district : '',
    theme: validThemes.includes(theme) ? theme : ''
  };
}

export function searchUrl(original, {query, district, theme}) {
  const url = new URL(original);
  for (const [key, value] of [['q', query.trim().slice(0, 160)], ['lieu', district], ['sujet', theme]]) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  return url;
}

/** Send the same stable IDs as the Pagefind story facets. */
export function pagefindFilters({ district, theme }) {
  return { ...(district ? { district } : {}), ...(theme ? { theme } : {}) };
}

/** Ignore external URLs, fragments and spelling differences in Pagefind's static paths. */
export function pagefindStoryId(value, origin, root) {
  if (typeof value !== 'string' || !value) return null;
  try {
    const base = new URL(root, origin).pathname.replace(/\/+$/, '');
    const url = new URL(value, new URL(base + '/', origin));
    if (url.origin !== new URL(origin).origin) return null;
    const relative = base && url.pathname.startsWith(base + '/') ? url.pathname.slice(base.length) : url.pathname;
    return relative.match(/^\/recits\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/index\.html|\/)?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Favor titles, then place names (and aliases), then summaries or full text. */
export function rankStories(cards, state, bodyRanks = new Map()) {
  const query = normalizeSearch(state.query);
  const tokens = [...new Set(words(query))];
  if (state.query.trim() && !tokens.length) return [];
  return cards
    .map((card, order) => {
      if (state.district && card.district !== state.district) return null;
      if (state.theme && card.theme !== state.theme) return null;
      if (!tokens.length) return { card, score: 0, order };
      const title = normalizeSearch(card.title);
      const place = normalizeSearch(card.place + ' ' + (card.aliases ?? ''));
      const groups = [words(title), words(place), words(card.themeLabel), words(card.summary)];
      const body = bodyRanks.get(card.id);
      const allTokens = tokens.every(token => groups.some(group => within(group, token)));
      if (!allTokens && body === undefined) return null;
      const score = (allTokens ? 40 : 0) + (title === query ? 120 : 0)
        + ((' ' + title + ' ').includes(' ' + query + ' ') ? 30 : 0)
        + ((' ' + place + ' ').includes(' ' + query + ' ') ? 20 : 0)
        + tokens.reduce((sum, token) => sum + [12, 8, 4, 2].reduce((points, weight, index) => points + (within(groups[index], token) ? weight : 0), 0), 0)
        + (body === undefined ? 0 : 8 / (1 + body));
      return { card, score, order };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(x => x.card);
}
