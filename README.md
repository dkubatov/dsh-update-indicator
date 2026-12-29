# dsh-update-indicator

A DeepSeek Harness Web UI bundle that indicates when a newer DSH release is
available on npm's `latest` channel.

Status: release candidate `0.1.0-rc.4`. The Web UI is localized in every
language supported by DSH: English, Chinese, Japanese, Spanish, French,
German, Russian, and Portuguese. It follows the DSH interface language and
falls back to English for interface languages outside that set.

Published on npm as [`dsh-update-indicator`](https://www.npmjs.com/package/dsh-update-indicator)
under the `latest` dist-tag.

## Overview

The bundle adds an additive action to the sidebar footer and a **DSH updates**
row to **Settings → General**. Activating the sidebar action opens a details
dialog with the current and latest versions, the last check time, a **Check
now** button, an npm link, and manual update guidance.

In DSH 0.3 and later the General row appears in the **Version and updates**
group; in DSH 0.2.2 it appears in the General preferences list.

The plugin only reads the npm `latest` manifest for `@deepseek-ai/dsh` and
compares it with the installed host version from
`window.__DSH_BOOT__.release.version`. It never monitors the `next` channel,
downloads packages, installs updates, changes DSH, or restarts DSH. Manual
updates always remain the user's action.

## Documentation

- Installation and rollback: [docs/INSTALL.md](docs/INSTALL.md)
- States, cadence, cache, localization, and manual update guidance:
  [docs/USAGE.md](docs/USAGE.md)
- Checks and CI scope limitation: [docs/CI.md](docs/CI.md)

## Compatibility

Only versions actually loaded in an isolated DSH profile are listed here.

| DSH version | Result |
| --- | --- |
| `0.2.2-rc.5` | Verified: isolated profile composed the plugin row and the boot page served the Client bundle (HTTP 200). |
| `0.3.0-rc.4` | Verified: host config loaded, plugin row composed, and Client bundle served. |
| `0.4.0-rc.1` | Verified: latest DSH profile composed the plugin row and served the Client bundle (HTTP 200). |
| `0.4.0-rc.2` | Verified with the published npm package: DSH profile composed the plugin row and served the Client bundle (HTTP 200). |

The bundle declares its supported range in `package.json` under `engines.dsh`.

## License

MIT. See [LICENSE](LICENSE).
