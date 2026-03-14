import type { CatalogTool, StoreData, ToolBundle, ToolProfile } from './types.js';

const now = () => new Date().toISOString();

const createTool = (
  name: string,
  description: string,
  category: string,
  required: string[] = [],
  properties: Record<string, object> = {},
  tags: string[] = []
): CatalogTool => ({
  name,
  description,
  category,
  tags,
  source: 'seed',
  inputSchema: {
    type: 'object',
    properties,
    required
  },
  annotations: {
    title: description
  }
});

export const seedCatalog: CatalogTool[] = [
  createTool('quote', 'Get the latest detailed quote for a stock symbol.', 'Market Data', ['symbol'], { symbol: { type: 'string', description: 'Ticker symbol such as AAPL.' } }, ['price', 'realtime']),
  createTool('quote-short', 'Get a compact price snapshot for a stock symbol.', 'Market Data', ['symbol'], { symbol: { type: 'string', description: 'Ticker symbol such as MSFT.' } }, ['price']),
  createTool('batch-quote', 'Get latest quotes for multiple stock symbols.', 'Market Data', ['symbols'], { symbols: { type: 'string', description: 'Comma-separated ticker symbols.' } }, ['price', 'batch']),
  createTool('historical-price-full', 'Get historical daily prices for a stock symbol.', 'Market Data', ['symbol'], { symbol: { type: 'string' }, from: { type: 'string', description: 'Start date in YYYY-MM-DD.' }, to: { type: 'string', description: 'End date in YYYY-MM-DD.' } }, ['historical', 'chart']),
  createTool('company-profile', 'Get company profile details such as sector, exchange, and CEO.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' } }, ['company']),
  createTool('key-metrics-ttm', 'Get trailing twelve month key metrics for a company.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' } }, ['valuation', 'ratios']),
  createTool('ratios-ttm', 'Get trailing twelve month financial ratios.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' } }, ['ratios']),
  createTool('income-statement', 'Get annual or quarterly income statements.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' }, period: { type: 'string', enum: ['annual', 'quarter'] }, limit: { type: 'number' } }, ['statements']),
  createTool('balance-sheet-statement', 'Get annual or quarterly balance sheet statements.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' }, period: { type: 'string', enum: ['annual', 'quarter'] }, limit: { type: 'number' } }, ['statements']),
  createTool('cash-flow-statement', 'Get annual or quarterly cash flow statements.', 'Fundamentals', ['symbol'], { symbol: { type: 'string' }, period: { type: 'string', enum: ['annual', 'quarter'] }, limit: { type: 'number' } }, ['statements']),
  createTool('earnings-calendar', 'Get recent and upcoming earnings dates.', 'Calendar', ['from', 'to'], { from: { type: 'string' }, to: { type: 'string' }, symbol: { type: 'string' } }, ['earnings']),
  createTool('dividends-calendar', 'Get dividend payment and ex-dividend dates.', 'Calendar', ['from', 'to'], { from: { type: 'string' }, to: { type: 'string' }, symbol: { type: 'string' } }, ['dividends']),
  createTool('stock-news', 'Get the latest market and company news articles.', 'News & Filings', [], { symbol: { type: 'string' }, limit: { type: 'number' } }, ['news']),
  createTool('press-releases', 'Get recent company press releases.', 'News & Filings', ['symbol'], { symbol: { type: 'string' }, limit: { type: 'number' } }, ['news', 'press']),
  createTool('sec-filings', 'Get SEC filing history for a company.', 'News & Filings', ['symbol'], { symbol: { type: 'string' }, formType: { type: 'string' }, limit: { type: 'number' } }, ['sec', 'filings']),
  createTool('analyst-estimates', 'Get analyst revenue and EPS estimates.', 'Analyst', ['symbol'], { symbol: { type: 'string' } }, ['consensus']),
  createTool('price-target-summary', 'Get analyst price target summary.', 'Analyst', ['symbol'], { symbol: { type: 'string' } }, ['analyst']),
  createTool('technical-indicator-sma', 'Calculate simple moving average values.', 'Technical Analysis', ['symbol', 'period'], { symbol: { type: 'string' }, period: { type: 'number' }, interval: { type: 'string', enum: ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] } }, ['sma', 'indicator']),
  createTool('technical-indicator-ema', 'Calculate exponential moving average values.', 'Technical Analysis', ['symbol', 'period'], { symbol: { type: 'string' }, period: { type: 'number' }, interval: { type: 'string', enum: ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] } }, ['ema', 'indicator']),
  createTool('technical-indicator-rsi', 'Calculate relative strength index values.', 'Technical Analysis', ['symbol', 'period'], { symbol: { type: 'string' }, period: { type: 'number' }, interval: { type: 'string', enum: ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] } }, ['rsi', 'indicator']),
  createTool('technical-indicator-macd', 'Calculate MACD values for a symbol.', 'Technical Analysis', ['symbol'], { symbol: { type: 'string' }, interval: { type: 'string', enum: ['1min', '5min', '15min', '30min', '1hour', '4hour', '1day'] } }, ['macd', 'indicator']),
  createTool('economic-calendar', 'Get upcoming macroeconomic events.', 'Economics', ['from', 'to'], { from: { type: 'string' }, to: { type: 'string' }, country: { type: 'string' } }, ['macro']),
  createTool('treasury-rates', 'Get recent treasury yield curve values.', 'Economics', [], {}, ['rates']),
  createTool('sector-performance', 'Get recent market sector performance.', 'Market Data', [], {}, ['sector']),
  createTool('search-symbol', 'Search for companies and matching ticker symbols.', 'Discovery', ['query'], { query: { type: 'string' }, exchange: { type: 'string' }, limit: { type: 'number' } }, ['search'])
];

const PRESET_BUNDLE_DEFS = [
  {
    id: 'bundle-daily-market-pulse',
    name: 'Daily Market Pulse',
    description: 'Real-time quotes, market movers, news headlines, and earnings & event calendars for a live market overview.',
    accent: '#fb923c',
    terms: ['stock quote', 'batch quote', 'aftermarket', 'stock news', 'general news', 'press release', 'earnings calendar', 'earnings announcement', 'ipo calendar', 'economic data release', 'market hours', 'gainers', 'losers', 'most-active', 'fmp articles', 'biggest', 'dividends calendar', 'price change', 'sector performance snapshot']
  },
  {
    id: 'bundle-fundamental-research',
    name: 'Fundamental Deep Dive',
    description: 'Financial statements, key ratios, growth analysis, DCF valuation, and financial health scores for deep company analysis.',
    accent: '#818cf8',
    terms: ['income statement', 'balance sheet', 'cash flow statement', 'financial ratios', 'key metrics', 'altman', 'piotroski', 'owner earnings', 'enterprise value', 'discounted cash flow', 'dcf', 'revenue product', 'geographic segment', 'as reported', '10-k', 'dividends company', 'financial score', 'financial growth', 'levered', 'intrinsic value']
  },
  {
    id: 'bundle-technical-quant',
    name: 'Technical & Quant Trading',
    description: 'Intraday charts, technical indicators, historical price series, COT data, and volatility tools for quantitative strategies.',
    accent: '#22d3ee',
    terms: ['intraday', 'moving average', 'relative strength index', 'standard deviation', 'williams', 'average directional index', 'commitment of traders', 'cot report', 'stock split details', 'shares float', 'stock chart', 'price and volume', '1-minute interval', '5-minute interval', '15-minute interval', '4-hour interval', 'technical indicator']
  },
  {
    id: 'bundle-smart-money',
    name: 'Smart Money Tracker',
    description: 'Insider trades, institutional 13F holdings, congressional disclosures, ESG ratings, M&A activity, and fund filings.',
    accent: '#f472b6',
    terms: ['insider', 'senate', 'house member', '13f', 'esg rating', 'esg benchmark', 'merger', 'acquisition', 'institutional', 'executive compensation', 'employee count', 'mutual fund disclosure', 'crowdfunding', 'equity offering', 'beneficial ownership', 'filings extract', 'congressional']
  }
] as const;

const TARGET_BUNDLE_SIZE = 30;
const MAX_BUNDLE_SIZE = 35;
const MIN_BUNDLE_SIZE = 25;

function normalizeToolText(tool: CatalogTool): string {
  const required = tool.inputSchema?.required ?? [];
  return [
    tool.name,
    tool.title ?? '',
    tool.description ?? '',
    tool.category,
    ...tool.tags,
    ...required
  ].join(' ').toLowerCase();
}

function scoreForTerms(content: string, terms: readonly string[]): number {
  let score = 0;
  for (const term of terms) {
    if (content.includes(term)) {
      score += term.length >= 8 ? 3 : 2;
    }
  }
  return score;
}

export function buildPresetBundles(catalog: CatalogTool[]): ToolBundle[] {
  if (catalog.length === 0) {
    return PRESET_BUNDLE_DEFS.map((bundle) => ({
      id: bundle.id,
      name: bundle.name,
      description: bundle.description,
      accent: bundle.accent,
      toolNames: []
    }));
  }

  const adaptiveTarget = Math.min(TARGET_BUNDLE_SIZE, Math.max(1, Math.floor(catalog.length / PRESET_BUNDLE_DEFS.length)));
  const adaptiveMinimum = Math.min(MIN_BUNDLE_SIZE, adaptiveTarget);

  const scoresByTool = new Map<string, Map<string, number>>();
  for (const tool of catalog) {
    const text = normalizeToolText(tool);
    const scoreMap = new Map<string, number>();
    for (const bundle of PRESET_BUNDLE_DEFS) {
      scoreMap.set(bundle.id, scoreForTerms(text, bundle.terms));
    }
    scoresByTool.set(tool.name, scoreMap);
  }

  const assigned = new Map<string, string[]>();
  const unassigned = new Set<string>();
  for (const bundle of PRESET_BUNDLE_DEFS) {
    assigned.set(bundle.id, []);
  }

  for (const tool of catalog) {
    const scoreMap = scoresByTool.get(tool.name);
    if (!scoreMap) {
      unassigned.add(tool.name);
      continue;
    }

    const ranked = PRESET_BUNDLE_DEFS
      .map((bundle) => ({ bundleId: bundle.id, score: scoreMap.get(bundle.id) ?? 0 }))
      .sort((a, b) => b.score - a.score);

    const top = ranked[0];
    if (!top || top.score <= 0) {
      unassigned.add(tool.name);
      continue;
    }

    assigned.get(top.bundleId)?.push(tool.name);
  }

  const byScoreThenName = (bundleId: string) => (a: string, b: string): number => {
    const aScore = scoresByTool.get(a)?.get(bundleId) ?? 0;
    const bScore = scoresByTool.get(b)?.get(bundleId) ?? 0;
    if (aScore !== bScore) {
      return bScore - aScore;
    }
    return a.localeCompare(b);
  };

  for (const bundle of PRESET_BUNDLE_DEFS) {
    const list = assigned.get(bundle.id) ?? [];
    list.sort(byScoreThenName(bundle.id));
    while (list.length > MAX_BUNDLE_SIZE) {
      const removed = list.pop();
      if (removed) {
        unassigned.add(removed);
      }
    }
    assigned.set(bundle.id, list);
  }

  const pickBestForBundle = (bundleId: string): string | null => {
    const pool = Array.from(unassigned);
    if (pool.length === 0) {
      return null;
    }

    pool.sort((a, b) => {
      const aScore = scoresByTool.get(a)?.get(bundleId) ?? 0;
      const bScore = scoresByTool.get(b)?.get(bundleId) ?? 0;
      if (aScore !== bScore) {
        return bScore - aScore;
      }
      return a.localeCompare(b);
    });

    const selected = pool[0] ?? null;
    if (selected) {
      unassigned.delete(selected);
    }
    return selected;
  };

  for (const bundle of PRESET_BUNDLE_DEFS) {
    const list = assigned.get(bundle.id) ?? [];
    while (list.length < adaptiveMinimum) {
      const next = pickBestForBundle(bundle.id);
      if (!next) {
        break;
      }
      list.push(next);
    }
    assigned.set(bundle.id, list);
  }

  for (const bundle of PRESET_BUNDLE_DEFS) {
    const list = assigned.get(bundle.id) ?? [];
    while (list.length < adaptiveTarget && list.length < MAX_BUNDLE_SIZE) {
      const next = pickBestForBundle(bundle.id);
      if (!next) {
        break;
      }
      list.push(next);
    }
    list.sort(byScoreThenName(bundle.id));
    assigned.set(bundle.id, list);
  }

  return PRESET_BUNDLE_DEFS.map((bundle) => ({
    id: bundle.id,
    name: bundle.name,
    description: bundle.description,
    accent: bundle.accent,
    toolNames: assigned.get(bundle.id) ?? []
  }));
}

export const seedBundles: ToolBundle[] = buildPresetBundles(seedCatalog);

const defaultProfile = (): ToolProfile => ({
  id: 'profile-core-market-data',
  name: 'Core Market Data',
  description: 'Default published profile for quotes, discovery, and price history.',
  toolNames: [...seedBundles[0].toolNames],
  sourceBundleId: seedBundles[0].id,
  published: true,
  createdAt: now(),
  updatedAt: now()
});

export const createSeedStore = (): StoreData => ({
  catalog: seedCatalog,
  bundles: seedBundles,
  profiles: [defaultProfile()],
  activeProfileId: 'profile-core-market-data',
  catalogSource: 'seed',
  lastCatalogSyncAt: null
});
