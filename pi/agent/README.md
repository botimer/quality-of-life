# Pi setup

`~/.pi/agent` is a symlink to this directory. Pi's configuration, local
runtime state, and credentials therefore live here together. The `.gitignore`
uses an allowlist: only explicitly listed configuration and extension files are
visible to Git; add new files to the allowlist when you intend to track them.

Ignored files include `auth.json`, session history, caches, installed packages,
and local state. They remain physically inside the checkout: do not publish or
archive the whole directory without excluding them. Git ignores are not a
security boundary; review changes before committing, including tracked config.

On a fresh machine, back up any existing agent directory first, then link it:

```bash
ln -s /path/to/quality-of-life/pi/agent ~/.pi/agent
```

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
