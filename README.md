# vitepress-plugin-hitsteps

Hitsteps web analytics for [VitePress](https://vitepress.dev). Adds the Hitsteps
tracker to every page of your site with your Hitsteps site code — one option,
no build-time network calls.

New to Hitsteps? [Start your 7-day Pro trial](https://www.hitsteps.com/register.php?utm_source=vitepress&utm_medium=plugin&utm_campaign=vitepress_integration),
add your website and copy its tracking code from **Settings → Tracking code**.

## Install

```sh
npm install vitepress-plugin-hitsteps
```

Remove any existing manual Hitsteps loader from your site before enabling
the plugin, so the tracker loads exactly once.

Then spread the plugin into `.vitepress/config.js` (or `.mjs` / `.ts`):

```js
import { defineConfig } from 'vitepress';
import hitsteps from 'vitepress-plugin-hitsteps';

export default defineConfig({
  // ...your existing config
  ...hitsteps({
    siteCode: 'YOUR_SITE_CODE',
  }),
});
```

Find your site code in Hitsteps under **Settings → Tracking code** (it is the
`code=` value of the tracking snippet there).

## Options

| Option     | Type    | Default | Description                                      |
| ---------- | ------- | ------- | ------------------------------------------------ |
| `siteCode` | string  | —       | Your Hitsteps site code, required while enabled. |
| `enabled`  | boolean | `true`  | Set to `false` to stop injecting the tracker.    |

`enabled: false` keeps the plugin installed but injects nothing, which is
the quick way to pause tracking without touching the config structure.

## What it injects

The same async loader as the Hitsteps manual tracking snippet, pointing at
`https://hitsteps.dev/code?code=<your code>`, injected into the `<head>`
of every built page through VitePress's `transformHtml` hook.

The loader uses Hitsteps' automatic SPA route detection, so client-side
navigation between VitePress pages is counted without extra configuration.
Query-only URL changes are not counted as page views.

The plugin is **build only**: `transformHtml` runs only during
`vitepress build` (the static-site render loop), so the `vitepress dev` server
never injects the tracker and there is no tracking during development.

If your site already defines its own `transformHtml`, compose with the exported
`injectHitstepsLoader(html, siteCode)` helper instead of spreading.

The manual snippet you paste into a CMS also carries an identification comment
and a `<noscript>` 1×1 image fallback. Those are properties of the paste-in
snippet; this package injects the loader script itself.

## Privacy and build behaviour

- No network calls at build time: the plugin builds a static string from
  your options. The plugin makes no HTTP requests during a VitePress build.
- No extra tracking: only the standard Hitsteps tracker loads in the visitor's
  browser, exactly as with a manual install.
- The site code is validated against `^[A-Za-z0-9_-]{1,128}$`, so it can never
  break out of the injected script string.

## Compatibility

Verified against VitePress 1.6.4 on Node.js 24: static pages, docs pages
reached by client-side navigation, Back traversal, `enabled: false` and
uninstall. Requires Node.js 20 or newer.

## Uninstall

Remove the `...hitsteps({ ... })` spread from `.vitepress/config.js`,
then run `npm uninstall vitepress-plugin-hitsteps` and rebuild your site.

## License

MIT © Hitsteps. See [LICENSE](LICENSE).