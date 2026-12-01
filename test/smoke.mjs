import { resolveAppMetadata, fetchAppStoreReviews, buildExecutiveSummary } from '../src/engine.mjs';

const meta = await resolveAppMetadata('Notion', 'us');
if (!meta || !meta.appId) throw new Error('Failed to resolve Notion metadata');
console.log('Resolved App:', { appId: meta.appId, appName: meta.appName, rating: meta.averageUserRating, count: meta.userRatingCount });

const reviews = await fetchAppStoreReviews({
  appMeta: meta,
  country: 'us',
  maxReviews: 60,
  sortBy: 'mostrecent',
  minRating: 1,
  maxRating: 5,
  includePainAnalysis: true,
});
if (reviews.length < 30) throw new Error(`Expected >= 30 reviews, got ${reviews.length}`);

const summary = buildExecutiveSummary(meta, 'us', reviews);
console.log('Smoke Test Summary:', JSON.stringify({
  sampledReviewsCount: summary.sampledReviewsCount,
  sampledAverageRating: summary.sampledAverageRating,
  negativeSharePct: summary.negativeSharePct,
  starDistribution: summary.starDistribution,
  topPainPoints: summary.topPainPoints.map((p) => ({ category: p.category, count: p.count, pct: p.shareOfSamplePct })),
  topVersions: summary.versionRegressionWatch.slice(0, 3),
}, null, 2));
console.log('SMOKE TEST PASSED!');
