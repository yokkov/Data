# Data
Data service 

## Wan2GP

Install [Wan2GP](https://github.com/deepbeepmeep/Wan2GP) (AI video generation, needs an NVIDIA GPU) in its own venv:

```bash
scripts/install_wan2gp.sh                 # RTX 20XX+ (PyTorch 2.10, CUDA 13.0)
scripts/install_wan2gp.sh --torch cu128   # CUDA 12.8 driver
scripts/install_wan2gp.sh --torch cu126   # GTX 10XX (PyTorch 2.7.1)
scripts/install_wan2gp.sh --dir ~/Wan2GP  # custom install directory
```

Then launch it with `cd Wan2GP && .venv/bin/python wgp.py`.

## CLI-Anything

Install [CLI-Anything](https://github.com/HKUDS/CLI-Anything) harnesses — command-line interfaces that let an AI agent drive desktop software (Blender, GIMP, LibreOffice, Audacity, Zoom…):

```bash
scripts/install_cli_anything.sh --list                        # available apps
scripts/install_cli_anything.sh --apps blender,gimp           # install harnesses
export PATH="$PWD/CLI-Anything/.venv/bin:$PATH"
cli-anything-blender --help
```

Each CLI drives the real application, which must be installed separately.
