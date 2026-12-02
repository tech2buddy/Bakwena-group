// Cloudflare adapter settings (OpenNext). See README → "Deploying to Cloudflare".
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Pre-rendered pages are served from the deployed files. Nothing on this site is revalidated on a timer,
// so no R2 bucket is needed (R2 would require a card on the Cloudflare account).
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
