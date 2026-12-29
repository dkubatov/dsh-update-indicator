# Checks and CI

## Current limitation

The authenticated GitHub CLI token for this repository currently has the
`repo`, `project`, and `read:org` scopes, but not the `workflow` scope. GitHub
rejects pushes that create or modify `.github/workflows` without that scope.
Therefore no workflow file is committed yet; GitHub Actions automation is
tracked separately in issue #6 and remains blocked until the token is
authorized.

Do not create or push `.github/workflows` with the current token.

## Local equivalent checks

Run the same checks that CI will run once the scope is available:

```sh
npm test
npm run check
```

`npm test` runs the Node test suite covering:

- SemVer comparison for stable, prerelease, and build-metadata versions.
- Update classification, including a host newer than npm `latest`.
- Fetching only the npm `latest` manifest and classifying HTTP, invalid,
  network, and timeout failures.
- Cache loading, successful writes, stale cache behavior, corrupt storage, and
  manual retry behavior.
- Polling on page load, the bounded interval, and disposal.
- Sidebar and General Settings indicator states, accessibility labels,
  localized copy, npm links, and slot registration.

`npm run check` validates:

- JavaScript syntax for the Host and Client entries.
- Package, bundle, and Client manifests and their exported files.
- The Cordis patch registers only this plugin.
- Locale metadata is present for every language supported by DSH: English,
  Chinese, Japanese, Spanish, French, German, Russian, and Portuguese; the
  Client registers all eight dictionaries, selects the active interface
  language, and falls back to English for other interface languages.
- The icon is a valid bounded SVG without scripts or external references.
- The Client registers `sidebar.footer.action` and never
  `sidebar.toggle.badge`.
- The npm pack file list contains the runtime files, locales, documentation,
  and license, with no `node_modules` or `.env` files.
- Repository hygiene finds no machine-specific paths or secret patterns in the
  tracked source and documentation.

## Isolated host verification

Use a disposable `DSH_HOME` and the `web` profile template, not the live
profile:

```sh
export DSH_HOME="$PWD/.tmp/dsh-home"
dsh --profile isolated --from-default-profile web --dump-config
dsh plugin --profile isolated add "$PWD" --store-dir "$PWD/.tmp/pnpm-store"
dsh --profile isolated --dump-config
```

Launch that isolated profile and confirm its boot HTML includes the
`dsh-update-indicator` Client entry and that the served bundle returns HTTP
200. Record the exact DSH version and outcome in the compatibility table in
the README. Remove the disposable directory after verification.

Visual rendering in a browser is not part of the local shell checks; when
browser control is unavailable, report that visual verification remains
unperformed rather than claiming it.

## Recorded isolated verification

The following isolated results were observed with a disposable `DSH_HOME` and a
`web` profile template:

| DSH version | Profile | Result |
| --- | --- | --- |
| `0.2.2-rc.5` | `testweb022` | Plugin row present in `--dump-config`; boot HTML contained the `dsh-update-indicator` Client entry; served bundle returned HTTP 200 and passed `node --check`. |
| `0.3.0-rc.4` | `testweb` | Plugin row present in `--dump-config`; boot HTML contained the `dsh-update-indicator` Client entry; served bundle returned HTTP 200 and passed `node --check`. |
| `0.4.0-rc.1` | `testweb040` | Latest DSH profile composed the plugin row; boot HTML contained the `dsh-update-indicator` Client entry; served bundle returned HTTP 200 and passed `node --check`. |
| `0.4.0-rc.2` | `currenttest` | Published npm `dsh-update-indicator@0.1.0-rc.4` installed into an isolated current DSH profile; plugin row composed, boot HTML contained the Client entry, served bundle returned HTTP 200 and passed `node --check`. |

The live profile was not modified. Browser-based visual and rendered-slot
verification were not performed because browser control was unavailable;
the rendering functions and state output are covered by the unit tests.
