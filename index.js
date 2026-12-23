/**
 * vitepress-plugin-hitsteps — Hitsteps web analytics plugin for VitePress.
 *
 * Injects the Hitsteps tracking loader (the same loader as the snippet from
 * Settings -> Tracking code, with automatic SPA detection) into the <head>
 * of every built page through VitePress's `transformHtml` hook.
 *
 * Why transformHtml and not a Vite `transformIndexHtml` plugin:
 * VitePress renders each page with its own static-site generator and only
 * invokes `transformHtml` on that rendered HTML. Vite's `transformIndexHtml`
 * hook is not part of the VitePress build path, so it cannot reach these
 * pages. `transformHtml` runs only during `vitepress build` (the SSG render
 * loop), so the dev server never injects the tracker: no tracking in
 * development.
 *
 * Design limits, on purpose:
 * - The only options are `siteCode` and `enabled`.
 * - No network calls at build time: the plugin only builds a static string.
 *   The tracker itself loads in the visitor's browser, exactly like the
 *   manual install.
 * - No extra tracking, cookies or storage of its own.
 */

/** Canonical Hitsteps tracker loader origin (same host as the live snippet). */
const TRACKER_BASE = 'https://hitsteps.dev/code';

/**
 * Site codes are alphanumeric with dashes/underscores. The pattern also
 * guarantees the code can never break out of the injected script string
 * (no quotes, angle brackets, whitespace or HTML-sensitive characters).
 */
const SITE_CODE_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Validate and normalize plugin options.
 *
 * @param {{ siteCode?: string, enabled?: boolean }} [options]
 * @returns {{ siteCode: string, enabled: boolean }} normalized options
 * @throws {TypeError} on missing/invalid options while enabled
 */
export function normalizeOptions(options = {}) {
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    throw new TypeError('vitepress-plugin-hitsteps: options must be an object');
  }

  const enabled = options.enabled === undefined ? true : options.enabled;
  if (typeof enabled !== 'boolean') {
    throw new TypeError('vitepress-plugin-hitsteps: "enabled" must be a boolean');
  }

  if (!enabled) {
    // Disabled: nothing is injected, so no site code is needed.
    return { siteCode: '', enabled: false };
  }

  const siteCode = typeof options.siteCode === 'string' ? options.siteCode.trim() : '';
  if (!SITE_CODE_PATTERN.test(siteCode)) {
    throw new TypeError(
      'vitepress-plugin-hitsteps: "siteCode" is required and must match ' +
        '/^[A-Za-z0-9_-]{1,128}$/ (the code from your Hitsteps ' +
        'Settings -> Tracking code)',
    );
  }

  return { siteCode, enabled: true };
}

/**
 * Build the async loader script injected into every page.
 *
 * Matches the current standard Hitsteps loader. Its default SPA mode detects
 * client-side navigation without counting query-only changes as page views.
 *
 * @param {string} siteCode validated site code
 * @returns {string} pure JavaScript, safe inside a <script> element
 */
export function buildLoaderScript(siteCode) {
  const { siteCode: code } = normalizeOptions({ siteCode });
  return (
    "(function(){var hstc=document.createElement('script'); hstc.src='" +
    TRACKER_BASE +
    '?code=' +
    code +
    '\';hstc.async=true;' +
    'var htssc = document.getElementsByTagName(\'script\')[0];' +
    'htssc.parentNode.insertBefore(hstc, htssc);})();'
  );
}

/**
 * Inject the Hitsteps loader into a rendered HTML page, exactly once.
 *
 * Pure function: returns the transformed HTML. Used by the default export and
 * exported so sites with their own `transformHtml` can compose it.
 *
 * @param {string} html rendered page HTML
 * @param {string} siteCode validated site code
 * @returns {string} HTML with the loader injected into <head>
 */
export function injectHitstepsLoader(html, siteCode) {
  const { siteCode: code } = normalizeOptions({ siteCode });
  // data-cfasync="false" opts the tag out of Cloudflare Rocket Loader, which
  // would otherwise defer the loader and lose visitors who leave early.
  const tag = '<script data-cfasync="false">' + buildLoaderScript(code) + '</script>';
  const closeIndex = html.lastIndexOf('</head>');
  if (closeIndex >= 0) {
    return html.slice(0, closeIndex) + tag + html.slice(closeIndex);
  }
  // Defensive: a page without </head> still gets the loader, at the front.
  return tag + html;
}

/**
 * VitePress plugin factory.
 *
 * Spread the returned fragment into the VitePress config:
 *
 *   import hitsteps from 'vitepress-plugin-hitsteps'
 *   export default {
 *     // ...your existing config
 *     ...hitsteps({ siteCode: 'YOUR_SITE_CODE' }),
 *   }
 *
 * Options are validated when the factory runs, i.e. at config load. The
 * returned `transformHtml` hook is only invoked by `vitepress build`, so the
 * dev server never injects the tracker.
 *
 * @param {{ siteCode?: string, enabled?: boolean }} [options]
 * @returns {{ transformHtml: (html: string) => string | void }}
 */
export default function hitstepsVitepress(options = {}) {
  const normalized = normalizeOptions(options);

  return {
    /**
     * VitePress build-time hook: inject the loader into each rendered page.
     * Returns undefined (no change) when disabled.
     *
     * @param {string} html rendered page HTML
     * @returns {string | void}
     */
    transformHtml(html) {
      if (!normalized.enabled) {
        return undefined;
      }
      return injectHitstepsLoader(html, normalized.siteCode);
    },
  };
}