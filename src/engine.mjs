/**
 * Deterministic Apple App Store Reviews & Pain-Point / Version-Regression Engine
 * Zero external dependencies · Zero LLM token cost · Zero proxy required
 */

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const PAIN_RULES = [
  {
    id: 'crash_bug',
    label: 'Crashes & Bugs',
    patterns: [
      /\b(crash(?:es|ed|ing)?|freez(?:e|es|ing)|froze|glitch(?:es|y)?|bug(?:s|gy)?|broken|won't open|wont open|doesn't work|doesnt work|blank screen|black screen|white screen|stuck on|error code|failed to load|keeps closing|force close)\b/i,
      /(闪退|崩溃|卡死|白屏|黑屏|打不开|报错|死机|bug)/i,
    ],
  },
  {
    id: 'pricing_billing',
    label: 'Pricing, Subscriptions & Billing',
    patterns: [
      /\b(overpriced|too expensive|scam|rip[- ]?off|charged me|double charged|refund|cancel subscription|auto[- ]?renew|subscription|billing|greedy|price increase|money grab|unfair price)\b/i,
      /(太贵|扣费|自动续费|退款|割韭菜|乱收费|订阅费|涨价)/i,
    ],
  },
  {
    id: 'ads_paywall',
    label: 'Ads & Aggressive Paywall',
    patterns: [
      /\b(too many ads|unskippable|constant ads|paywall|pay to use|locked behind|free trial|can't do anything without paying|pop[- ]?up ads|spammy ads)\b/i,
      /(广告太多|弹窗广告|全要付费|吃相难看|强制会员)/i,
    ],
  },
  {
    id: 'login_sync_account',
    label: 'Login, Sync & Data Loss',
    patterns: [
      /\b(can't log ?in|cant log ?in|login|sign ?in|logged me out|verification code|otp|sync(?:ing|ed)?|lost my data|deleted my|missing notes|missing files|account locked|banned|password reset)\b/i,
      /(登录不上|收不到验证码|不同步|数据丢失|掉线|封号|登不上)/i,
    ],
  },
  {
    id: 'ux_performance',
    label: 'Slow Performance & UX Friction',
    patterns: [
      /\b(slow|lag(?:gy|ging|s)?|sluggish|battery drain|overheat|clunky|confusing ui|new update ruined|bring back old|hard to navigate|unusable|takes forever|loading forever)\b/i,
      /(卡顿|很慢|加载慢|发热|耗电|界面难用|改版太差|越更新越差)/i,
    ],
  },
  {
    id: 'customer_support',
    label: 'Customer Support Issues',
    patterns: [
      /\b(customer service|customer support|no response|bot support|ai support|unhelpful support|never replied|ignored my email|support ticket)\b/i,
      /(客服|人工客服|不回复|找不到客服|敷衍)/i,
    ],
  },
  {
    id: 'feature_request',
    label: 'Feature Requests & Missing Capabilities',
    patterns: [
      /\b(please add|wish it had|would be great if|needs? a feature|missing feature|offline mode|dark mode|widget|ipad support|export to|should allow|hope you add)\b/i,
      /(希望能加|建议增加|缺少|什么时候支持|离线模式|深色模式)/i,
    ],
  },
];

async function fetchJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: err?.message || String(err) };
  } finally {
    clearTimeout(timer);
  }
}

export function extractAppId(input) {
  const raw = String(input || '').trim();
  if (/^\d{5,15}$/.test(raw)) return raw;
  const urlMatch = raw.match(/\/id(\d{5,15})\b/i);
  if (urlMatch) return urlMatch[1];
  const paramMatch = raw.match(/[?&]id=(\d{5,15})\b/i);
  if (paramMatch) return paramMatch[1];
  return null;
}

export async function resolveAppMetadata(input, country = 'us') {
  const cc = String(country || 'us').toLowerCase().slice(0, 2);
  const directId = extractAppId(input);
  let item = null;

  if (directId) {
    const res = await fetchJson(`https://itunes.apple.com/lookup?id=${directId}&country=${cc}&entity=software`);
    if (res.ok && Array.isArray(res.data?.results) && res.data.results.length > 0) {
      item = res.data.results[0];
    } else if (cc !== 'us') {
      const fb = await fetchJson(`https://itunes.apple.com/lookup?id=${directId}&country=us&entity=software`);
      if (fb.ok && Array.isArray(fb.data?.results) && fb.data.results.length > 0) {
        item = fb.data.results[0];
      }
    }
  } else {
    const q = encodeURIComponent(String(input || '').trim());
    const res = await fetchJson(`https://itunes.apple.com/search?term=${q}&country=${cc}&entity=software&limit=5`);
    if (res.ok && Array.isArray(res.data?.results) && res.data.results.length > 0) {
      item = res.data.results[0];
    }
  }

  if (!item) {
    if (directId) {
      return {
        appId: directId,
        appName: `App #${directId}`,
        developer: '',
        bundleId: '',
        category: '',
        price: null,
        currency: '',
        averageUserRating: null,
        userRatingCount: null,
        currentVersion: '',
        currentVersionReleaseDate: '',
        appStoreUrl: `https://apps.apple.com/${cc}/app/id${directId}`,
      };
    }
    return null;
  }

  return {
    appId: String(item.trackId),
    appName: item.trackName || `App #${item.trackId}`,
    developer: item.artistName || '',
    bundleId: item.bundleId || '',
    category: item.primaryGenreName || '',
    price: item.price ?? 0,
    currency: item.currency || 'USD',
    averageUserRating: item.averageUserRating ? Number(item.averageUserRating.toFixed(2)) : null,
    userRatingCount: item.userRatingCount ?? null,
    currentVersion: item.version || '',
    currentVersionReleaseDate: item.currentVersionReleaseDate || '',
    appStoreUrl: item.trackViewUrl || `https://apps.apple.com/${cc}/app/id${item.trackId}`,
  };
}

export function classifyReview(rating, title = '', text = '') {
  const combined = `${title} ${text}`;
  const painCategories = [];
  for (const rule of PAIN_RULES) {
    if (rule.patterns.some((re) => re.test(combined))) {
      painCategories.push(rule.id);
    }
  }
  const sentiment = rating <= 2 ? 'negative' : rating === 3 ? 'neutral' : 'positive';
  return { sentiment, painCategories };
}

export async function fetchAppStoreReviews({
  appMeta,
  country = 'us',
  maxReviews = 100,
  sortBy = 'mostrecent',
  minRating = 1,
  maxRating = 5,
  includePainAnalysis = true,
}) {
  const cc = String(country || 'us').toLowerCase().slice(0, 2);
  const normalizeSort = (s) => (String(s || '').toLowerCase() === 'mosthelpful' ? 'mostHelpful' : 'mostRecent');
  const primarySort = normalizeSort(sortBy);
  const secondarySort = primarySort === 'mostRecent' ? 'mostHelpful' : 'mostRecent';
  const sortOrderList = [primarySort, secondarySort];

  const seenIds = new Set();
  const reviews = [];

  for (const sortMode of sortOrderList) {
    if (reviews.length >= maxReviews) break;
    // Only fall back to secondary sort if primary returned fewer than maxReviews
    for (let page = 1; page <= 10; page++) {
      if (reviews.length >= maxReviews) break;
      const pageSegment = page === 1 ? '' : `page=${page}/`;
      const url = `https://itunes.apple.com/${cc}/rss/customerreviews/${pageSegment}id=${appMeta.appId}/sortBy=${sortMode}/json`;
      const res = await fetchJson(url, 15000);
      if (!res.ok || !res.data?.feed) break;

      const rawEntries = res.data.feed.entry;
      const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
      if (entries.length === 0) {
        if (page === 1) continue;
        break;
      }

      let addedThisPage = 0;
      for (const e of entries) {
        // Skip metadata entry if present (entries without im:rating)
        const ratingNum = Number(e?.['im:rating']?.label);
        if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) continue;

        const reviewId = String(e?.id?.label || '');
        if (!reviewId || seenIds.has(reviewId)) continue;
        seenIds.add(reviewId);

        if (ratingNum < minRating || ratingNum > maxRating) continue;

        const title = String(e?.title?.label || '').trim();
        const text = String(e?.content?.label || '').trim();
        const version = String(e?.['im:version']?.label || '').trim();
        const author = String(e?.author?.name?.label || '').trim();
        const updatedAt = String(e?.updated?.label || '').trim();
        const voteCount = Number(e?.['im:voteCount']?.label || 0);
        const voteSum = Number(e?.['im:voteSum']?.label || 0);
        const reviewUrl = String(e?.link?.attributes?.href || appMeta.appStoreUrl);

        const { sentiment, painCategories } = includePainAnalysis
          ? classifyReview(ratingNum, title, text)
          : { sentiment: ratingNum <= 2 ? 'negative' : ratingNum === 3 ? 'neutral' : 'positive', painCategories: [] };

        reviews.push({
          appId: appMeta.appId,
          appName: appMeta.appName,
          developer: appMeta.developer,
          country: cc,
          reviewId,
          rating: ratingNum,
          sentiment,
          painCategories,
          version,
          title,
          text,
          author,
          updatedAt,
          voteCount,
          voteSum,
          sortSource: sortMode,
          reviewUrl,
        });
        addedThisPage++;
        if (reviews.length >= maxReviews) break;
      }

      if (entries.length < 40 && addedThisPage === 0) break;
    }
  }

  return reviews;
}

export function buildExecutiveSummary(appMeta, country, reviews) {
  const starDist = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  const painCounts = {};
  const painQuotes = {};
  const versionMap = {};

  for (const r of reviews) {
    starDist[String(r.rating)] = (starDist[String(r.rating)] || 0) + 1;
    const ver = r.version || 'unknown';
    if (!versionMap[ver]) versionMap[ver] = { version: ver, total: 0, negative: 0, ratingSum: 0 };
    versionMap[ver].total++;
    versionMap[ver].ratingSum += r.rating;
    if (r.rating <= 2) versionMap[ver].negative++;

    for (const cat of r.painCategories || []) {
      painCounts[cat] = (painCounts[cat] || 0) + 1;
      if (!painQuotes[cat]) painQuotes[cat] = [];
      if (painQuotes[cat].length < 3) {
        painQuotes[cat].push({
          rating: r.rating,
          version: r.version,
          title: r.title,
          excerpt: r.text.slice(0, 180),
        });
      }
    }
  }

  const total = reviews.length;
  const negativeCount = starDist['1'] + starDist['2'];
  const avgSampledRating = total
    ? Number((reviews.reduce((s, r) => s + r.rating, 0) / total).toFixed(2))
    : null;

  const topPainPoints = PAIN_RULES.map((rule) => ({
    category: rule.id,
    label: rule.label,
    count: painCounts[rule.id] || 0,
    shareOfSamplePct: total ? Number((((painCounts[rule.id] || 0) / total) * 100).toFixed(1)) : 0,
    sampleQuotes: painQuotes[rule.id] || [],
  }))
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count);

  const versionBreakdown = Object.values(versionMap)
    .map((v) => ({
      version: v.version,
      sampledReviews: v.total,
      negativeReviews: v.negative,
      negativeRatePct: Number(((v.negative / v.total) * 100).toFixed(1)),
      avgRating: Number((v.ratingSum / v.total).toFixed(2)),
    }))
    .sort((a, b) => b.negativeReviews - a.negativeReviews || b.sampledReviews - a.sampledReviews)
    .slice(0, 10);

  return {
    app: appMeta,
    country,
    sampledReviewsCount: total,
    sampledAverageRating: avgSampledRating,
    negativeReviewsCount: negativeCount,
    negativeSharePct: total ? Number(((negativeCount / total) * 100).toFixed(1)) : 0,
    starDistribution: starDist,
    topPainPoints,
    versionRegressionWatch: versionBreakdown,
    generatedAt: new Date().toISOString(),
  };
}
