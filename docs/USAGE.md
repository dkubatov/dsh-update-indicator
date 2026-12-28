# Usage

## Where it appears

The plugin contributes two additive surfaces:

1. **Sidebar footer action** — above Settings in the expanded sidebar and as a
   compact icon in the collapsed rail. It has an accessible label, a tooltip
   on hover and keyboard focus, a state-specific glyph in addition to the
   status color, and opens the update details dialog.
2. **Settings → General → DSH updates** — shows the current version, latest
   version, last successful check time, and a **Check now** button.

In DSH 0.3 the row is placed in the **Version and updates** group of General
Settings. In DSH 0.2.2 it is placed in the General preferences list from the
legacy `settings.general.item` slot. The sidebar action is registered in
`sidebar.footer.action`; the plugin never claims `sidebar.toggle.badge`.

## Localization

The plugin ships dictionaries for every language supported by DSH: English,
Chinese, Japanese, Spanish, French, German, Russian, and Portuguese. It
follows the active DSH interface language for any of those languages and
falls back to English for other interface languages. Date formatting follows
the same selection. The plugin metadata resources are `locale/en.json`,
`locale/zh.json`, `locale/ja.json`, `locale/es.json`, `locale/fr.json`,
`locale/de.json`, `locale/ru.json`, and `locale/pt.json`.

The details dialog shows the same state, the npm link for
`@deepseek-ai/dsh`, a **Check now** action, and the manual update command.

## What is checked

The Client reads the installed host version from
`window.__DSH_BOOT__.release.version` with a safe fallback when the field is
missing or malformed.

It then requests only:

```text
https://registry.npmjs.org/@deepseek-ai%2fdsh/latest
```

The response's `version` field is compared with the installed version using
SemVer precedence, including prerelease identifiers and ignoring build
metadata. Only the npm `latest` dist-tag is consulted. The `next` channel is
intentionally out of scope and is never inspected or notified about.

If the installed host is newer than npm `latest`, the state is **Up to date**;
the plugin does not show a false update badge.

## State meanings

| State | Meaning |
| --- | --- |
| **Checking…** | A check is in progress. |
| **Update available** | npm `latest` is newer than the installed host version. |
| **Up to date** | The installed host version is equal to or newer than npm `latest`. |
| **Update check failed** | The request failed because of network, timeout, HTTP, or invalid response. The last successful result remains visible when available. |
| **Status unavailable** | The installed version is missing or invalid, so no update decision can be made. No false badge is shown. |

Registry, network, timeout, HTTP, and malformed-response failures are reported
as errors rather than as “no update”.

## Cadence and cache

- The plugin checks on page load.
- While the page remains open, it polls at the bounded interval of every 6
  hours.
- **Check now** in Settings or the details dialog starts an immediate check.
- The last successful `{ latest, checkedAt }` result is cached in browser
  `localStorage` under `dsh-update-indicator:last-success:v1`.
- A failed request does not erase the last successful result. The UI still
  shows the error and marks the cached result as stale after 24 hours.
- Corruption, private browsing, or unavailable storage is handled without
  breaking the indicator.

The plugin sends no telemetry and makes no request other than the npm `latest`
manifest check.

## Manual update

The plugin never downloads, installs, updates, or restarts DSH. To update
manually, run the command appropriate for the installation method, for
example:

```sh
npm install -g @deepseek-ai/dsh@latest
```

Then restart DSH yourself. The npm package page is
<https://www.npmjs.com/package/@deepseek-ai/dsh>.
The dialog labels the `npm install -g` command as applying to a global npm
installation; other installation methods should follow the official DSH
installation guidance.
