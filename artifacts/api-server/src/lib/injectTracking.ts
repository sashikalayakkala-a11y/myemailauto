/**
 * Injects an open-tracking pixel and rewrites all links for click-tracking
 * into an HTML email body.
 */
export function injectTracking(html: string, emailId: string, baseUrl: string): string {
  // Rewrite <a href="..."> links
  const tracked = html.replace(
    /<a\s([^>]*?)href=["']([^"']+)["']([^>]*?)>/gi,
    (_match, before, href, after) => {
      // Skip mailto/tel/anchor links and already-tracked links
      if (
        href.startsWith("mailto:") ||
        href.startsWith("tel:") ||
        href.startsWith("#") ||
        href.includes("/track/click/")
      ) {
        return _match;
      }
      const trackUrl = `${baseUrl}/api/track/click/${emailId}?url=${encodeURIComponent(href)}`;
      return `<a ${before}href="${trackUrl}"${after}>`;
    },
  );

  // Append tracking pixel before </body> or at the end
  const pixel = `<img src="${baseUrl}/api/track/open/${emailId}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;margin:0;padding:0;" />`;

  if (/<\/body>/i.test(tracked)) {
    return tracked.replace(/<\/body>/i, `${pixel}</body>`);
  }
  return tracked + pixel;
}

/** Returns the public base URL for this deployment. */
export function getBaseUrl(reqHost?: string): string {
  // On Replit, REPLIT_DOMAINS is a comma-separated list of public hostnames
  const replitDomain = process.env.REPLIT_DOMAINS?.split(",")[0]?.trim();
  if (replitDomain) return `https://${replitDomain}`;
  // Fallback for local dev
  if (reqHost) return `http://${reqHost}`;
  return "http://localhost:80";
}
