# Pi setup

Tracked user config from `~/.pi/agent`:

- `settings.json`
- `models.json`
- `extensions/`

These paths are symlinked from `~/.pi/agent` to this directory, so edits made by
Pi or its extensions stay in version control.

Runtime and secret files are intentionally kept out of the repo in
`~/.pi/agent`:

- `auth.json`
- `models-store.json`
- `sessions/`
- `npm/`
- `web-search-cache/`
- `bin/`
- `pi-web-access/`

Package sources are listed in `settings.json` under `packages` and installed
into `~/.pi/agent/npm`. On a fresh machine, reinstall them with `pi install`.

## Patching Pi from source

Build and test from a Pi source checkout:

```bash
cd <pi-checkout>
npm install --ignore-scripts
npm run build
npm run check
./test.sh
./pi-test.sh
```

Test a patched build on NixOS without changing the pinned flake input:

```bash
sudo nixos-rebuild switch --flake /etc/nixos#nixos \
  --override-input pi path:<pi-checkout>
```

The committed `nixos/flake.nix` keeps the upstream `github:earendil-works/pi/stable`
input; only the local rebuild overrides it.

## Submitting upstream

Read `AGENTS.md` and `CONTRIBUTING.md` in the Pi source checkout first.

New contributors' issues and PRs are auto-closed until a maintainer approves an
issue with `lgtm` in the command position. Open a concise issue using one of the
templates before submitting a PR.

When ready to publish:

```bash
cd <pi-checkout>
gh repo fork earendil-works/pi --remote --remote-name fork
git push -u fork fix/slash-arg-enter-submits
```
