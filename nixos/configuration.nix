# Edit this configuration file to define what should be installed on
# your system. Help is available in the configuration.nix(5) man page
# and on https://search.nixos.org/options and in the NixOS manual (`nixos-help`).

# NixOS-WSL specific options are documented on the NixOS-WSL repository:
# https://github.com/nix-community/NixOS-WSL

{ config, lib, pkgs, pi, ... }:

{
  wsl.enable = true;
  wsl.defaultUser = "nixos";

  # This value determines the NixOS release from which the default
  # settings for stateful data, like file locations and database versions
  # on your system were taken. It's perfectly fine and recommended to leave
  # this value at the release version of the first install of this system.
  # Before changing this value read the documentation for this option
  # (e.g. man configuration.nix or on https://nixos.org/nixos/options.html).
  system.stateVersion = "26.11"; # Did you read the comment?

  nix.settings.experimental-features = [
    "nix-command"
    "flakes"
  ];

  # Allow unpatched prebuilt Linux binaries (e.g. pip/uv wheels) to run.
  programs.nix-ld.enable = true;

  programs.neovim = {
    enable = true;
    viAlias = true; # provides a `vi` alias for `nvim`
    vimAlias = true; # provides a `vim` alias for `nvim`
  };

  # Installed declaratively, pinned by flake.lock.
  environment.systemPackages = [
    pi.packages.x86_64-linux.default
    pkgs.jq
    pkgs.yq-go # provides the `yq` command
    pkgs.fd
    pkgs.fx
    pkgs.fzf
    pkgs.ripgrep # provides `rg`
    pkgs.python315 # latest stable Python (3.15.x)
    pkgs.nodejs_26 # provides `node`, `npm`, `npx`
    pkgs.git
    pkgs.gh # GitHub CLI
    pkgs.rustc
    pkgs.cargo
    pkgs.gcc # C compiler and `cc` linker required by Rust native build scripts
    pkgs.gnumake
    pkgs.binutils
    pkgs.pkg-config
    pkgs.cmake
    pkgs.zig
    pkgs.pulseaudio # parecord/pactl for WSLg PulseAudio microphone capture
    pkgs.whisper-cpp # local speech-to-text (`whisper-cli`)
    pkgs.rtk # CLI proxy used by pi-rtk-optimizer for command rewriting
  ];
}
