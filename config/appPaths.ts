/** Public URL prefix for GitHub Pages. Keep in sync with `basePath` in next.config.ts. */
export const APP_BASE_PATH = "/impression";

const withLeadingSlash = (path: string) => (path.startsWith("/") ? path : `/${path}`);

/**
 * Path for `window.location` and raw `href` values. Next.js `Link` and
 * `useRouter` already prefix `basePath`, so do not use this with those APIs.
 */
export function appPublicPath(path = "/"): string {
  const normalized = withLeadingSlash(path);
  if (normalized === "/") return `${APP_BASE_PATH}/`;
  return `${APP_BASE_PATH}${normalized}`;
}

/** Path for Next.js router/Link. Next.js applies `basePath` automatically. */
export function appRouterPath(path = "/"): string {
  return withLeadingSlash(path);
}
