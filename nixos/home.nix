{ pkgs, ... }:

{
  # Keep this at the version used when Home Manager was first installed.
  home.stateVersion = "26.11";

  # Add user packages and program settings here when you need them.
  home.packages = with pkgs; [
    nh
  ];
}
