{
  description = "NixOS-WSL configuration";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-26.11";

    nixos-wsl = {
      url = "github:nix-community/NixOS-WSL/release-26.11";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    home-manager = {
      url = "github:nix-community/home-manager/release-26.11";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    pi.url = "github:earendil-works/pi/stable";
  };

  outputs = { self, nixpkgs, nixos-wsl, home-manager, pi, ... }: {
    nixosConfigurations.nixos = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      specialArgs = { inherit pi; };
      modules = [
        nixos-wsl.nixosModules.default
        home-manager.nixosModules.home-manager
        {
          home-manager.useGlobalPkgs = true;
          home-manager.useUserPackages = true;
          home-manager.backupFileExtension = "hm-backup";
          home-manager.users.nixos = import ./home.nix;
        }
        ./configuration.nix
      ];
    };

    devShells.x86_64-linux.rust = let
      pkgs = nixpkgs.legacyPackages.x86_64-linux;
    in pkgs.mkShell {
      name = "rust-dev";
      nativeBuildInputs = [
        pkgs.pkg-config
        pkgs.rustc
        pkgs.cargo
        pkgs.rustfmt
        pkgs.clippy
      ];
      buildInputs = [ pkgs.zlib ];
    };
  };
}
