# Changelog

All notable changes to this project are documented in this file.

## 0.1.1 - 2026-12-23

- Added the Cloudflare Rocket Loader opt-out (`data-cfasync="false"`) to the Hitsteps tracking tag.

## 0.1.0 - 2026-12-16

- Initial release of the Hitsteps web analytics plugin for VitePress.
- Injects the standard Hitsteps async loader (automatic SPA route detection)
  into the `<head>` of every built page via the `transformHtml` hook.
- Options: `siteCode` (required while enabled) and `enabled` (default `true`).
- No build-time network calls; zero runtime dependencies.
- Verified against VitePress 1.6.4 on Node.js 24: static pages, docs pages
  reached by client-side navigation, `enabled: false` and uninstall cases.