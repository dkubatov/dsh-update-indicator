# Installation and rollback

This bundle is published as the public npm package `dsh-update-indicator`.
It needs no build step.

## Requirements

- A DSH Web profile in the supported range declared by `engines.dsh` in
  `package.json`.
- The local checkout of this repository, or a tarball produced with
  `npm pack`.

## Install from npm

Install the package into a DSH Web profile:

```sh
dsh plugin --profile <profile> add dsh-update-indicator
```

The package's `dsh` metadata registers the Web bundle when the profile is
recomposed. Reload the page or restart DSH if the new entry is not visible.

## Install from a local directory

The recommended development path is a disposable profile. Never point these
commands at a live profile unless you intentionally want to install the plugin
there.

```sh
DSH_HOME="$PWD/.tmp/dsh-home" dsh --profile isolated --from-default-profile web --dump-config
DSH_HOME="$PWD/.tmp/dsh-home" dsh plugin --profile isolated add "$PWD"
```

The first command creates an isolated Web profile named `isolated` under the
disposable `DSH_HOME`. The second links this checkout into that profile.

For a profile you actually intend to use, run the same `plugin add` command
with that profile's name:

```sh
dsh plugin --profile <profile> add /absolute/path/to/dsh-update-indicator
```

If pnpm's default store is not writable, pass a local store directory:

```sh
dsh plugin --profile <profile> add /absolute/path/to/dsh-update-indicator --store-dir /absolute/path/to/pnpm-store
```

## Install from a tarball

Create a local tarball without publishing:

```sh
npm pack
dsh plugin --profile <profile> add ./dsh-update-indicator-0.1.0-rc.4.tgz
```

The package's `files` list includes the Host entry, Client entry, Cordis patch,
locales, icon, and documentation.

## Verify

After installation, reload DSH Web. If the new profile was just created, start
that profile with `dsh --profile <profile>` and check that
**Settings → General** contains **DSH updates**.

- The sidebar footer shows the update action above Settings.
- Both the expanded sidebar and the collapsed rail keep the action reachable.
- **Plugins** lists `dsh-update-indicator` with its localized title,
  description, and icon.

Installing or removing a plugin may require reloading the page or restarting
DSH so the profile recomposition is visible. If a restart is needed,
**DSH RESTART REQUIRED**: restart the DSH Web process that owns the profile, not
the machine. To verify, reload the page and inspect **Settings → General** and
the sidebar footer. To roll back, use the removal steps below.

## Rollback

Using the DSH CLI:

```sh
dsh plugin --profile <profile> remove dsh-update-indicator
```

Using the Web UI, disable or remove the bundle on the **Plugins** page. If the
profile has a manual `cordis.patch.yml` layer, remove only the
`dsh-update-indicator` row you added; leave other profile rows untouched.

After rollback, reload DSH Web. The sidebar action and **DSH updates** row
should disappear, and no automatic update or restart should occur.

## Development without touching the live profile

The repository's local checks do not modify the live profile:

```sh
npm test
npm run check
```

An isolated profile verification can be performed under a temporary
`DSH_HOME`, as shown above. Clean up that temporary directory after the check.
