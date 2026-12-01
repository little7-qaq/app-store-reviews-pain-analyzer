import { Actor, log } from 'apify';
import {
  resolveAppMetadata,
  fetchAppStoreReviews,
  buildExecutiveSummary,
} from './engine.mjs';

await Actor.init();

try {
  const input = (await Actor.getInput()) || {};
  const apps = Array.isArray(input.apps) && input.apps.length > 0 ? input.apps : ['Notion'];
  const countries =
    Array.isArray(input.countries) && input.countries.length > 0
      ? input.countries.map((c) => String(c).trim().toLowerCase().slice(0, 2)).filter(Boolean)
      : ['us'];
  const maxReviewsPerAppCountry = Math.min(Math.max(Number(input.maxReviewsPerAppCountry) || 100, 1), 1000);
  const sortBy = input.sortBy === 'mosthelpful' ? 'mosthelpful' : 'mostrecent';
  const minRating = Math.min(Math.max(Number(input.minRating) || 1, 1), 5);
  const maxRating = Math.min(Math.max(Number(input.maxRating) || 5, minRating), 5);
  const includePainAnalysis = input.includePainAnalysis !== false;

  const summaries = [];
  let totalPushed = 0;

  for (const appQuery of apps) {
    for (const country of countries) {
      log.info(`Resolving iOS App "${appQuery}" in storefront [${country}]...`);
      const appMeta = await resolveAppMetadata(appQuery, country);
      if (!appMeta) {
        log.warning(`Could not resolve App Store app for query "${appQuery}" in storefront "${country}". Skipping.`);
        continue;
      }

      log.info(
        `Fetching up to ${maxReviewsPerAppCountry} reviews (${minRating}★-${maxRating}★, ${sortBy}) for ${appMeta.appName} (ID: ${appMeta.appId}) [${country}]...`
      );

      const reviews = await fetchAppStoreReviews({
        appMeta,
        country,
        maxReviews: maxReviewsPerAppCountry,
        sortBy,
        minRating,
        maxRating,
        includePainAnalysis,
      });

      if (reviews.length > 0) {
        // Push reviews & gracefully report PPE event if Pay-Per-Event pricing is active
        try {
          await Actor.pushData(reviews, 'review-extracted');
        } catch {
          await Actor.pushData(reviews);
        }
        totalPushed += reviews.length;
      }

      if (includePainAnalysis) {
        const summary = buildExecutiveSummary(appMeta, country, reviews);
        summaries.push(summary);
      }

      log.info(`Completed ${appMeta.appName} [${country}]: ${reviews.length} reviews extracted.`);
    }
  }

  if (includePainAnalysis) {
    await Actor.setValue('SUMMARY', {
      totalAppsAnalyzed: summaries.length,
      totalReviewsExtracted: totalPushed,
      apps: summaries,
    });
  }

  log.info(`Finished! Total reviews extracted: ${totalPushed}. Executive SUMMARY saved to Key-Value Store.`);
} catch (err) {
  log.error(`Actor failed: ${err?.message || err}`);
  throw err;
} finally {
  await Actor.exit();
}
