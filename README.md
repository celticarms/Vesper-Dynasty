# Vesper Dynasty

**A Dropnauts faction by [celticarms](https://github.com/celticarms)** · 0.5.5 public beta

[Subscribe on Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3859730272) · [Download the Windows ZIP](https://github.com/celticarms/Vesper-Dynasty/releases/download/v0.5.5/Vesper-Dynasty-0.5.5.zip) · [Field guide](local.vesper/README.md) · [Gallery](docs/README.md) · [Release notes](RELEASE_NOTES.md)

![The Nightspire under power](docs/gallery/01-Nightspire.jpg)

You put a missile through a Tomb Obelisk. Ten seconds later, it’s firing again. Somewhere behind the rifle line, a machine with a forked gold crest is still standing.

**Kill the last Cantor.** Every other Vesper on that battlefield can return at 40% health while a Cantor survives. That includes the Hollow Regent, the armoured vehicles and the fighters strafing your squad.

## What changed in 0.5.5

On Steam build 27749666, Vesper could appear enabled while its machines, voices and invasions were missing. Version 0.5.5 restores all 17 models, Nightspire invasions, faction hostility, aircraft, green weapons, inspection cards and robotic speech. Existing vault and invasion progress carries over. Wave sizes, damage and the Cantor’s 10-second reconstruction delay are unchanged.

## What changed in 0.5.4

Restores Nightspire invasions, tactical aircraft, green weapons, robotic speech and all 17 models on Steam build 27744807. Machine portraits and glyph bubbles now fit the redesigned HUD. Press Ctrl+Shift+V for the movable field guide, or set another shortcut in Settings → Controls → Mods. Wave sizes, damage and the 10-second reconstruction delay are unchanged.

## What changed in 0.5.3

Restores Nightspire invasions, tactical aircraft, green weapons, machine portraits, robotic speech and all 17 Blender models on Steam build 27638004. Vesper 0.5.2 could appear active while these features were missing. Wave sizes, weapon damage, Cantor timing and campaign data are unchanged.

## What changed in 0.5.2

Steam build 27560714 changed the game functions that Vesper uses. Version 0.5.1 could appear to load while losing invasions, aircraft, models and robotic voices. This patch restores those connections and keeps support for the previous builds.

## What changed in 0.5.1

Vesper now finds the game module on Steam build 27554675 even when the game lists no startup assets or references an outdated file. This keeps the Blender models, aircraft, invasions and robotic voices available. A missing inspection panel no longer interrupts model and speech setup.

## What changed in 0.5.0

The Dynasty has 17 new Blender models. Watch the green exhaust stretch behind a Razor on a strafing pass and shorten as the fighter turns. The Nightspire burns through three separate nozzles. On the ground, infantry shoulder their weapons and the Obelisk tracks its target with a rotating turret. Vesper infantry no longer use human flashlights at night. Wave sizes, damage and reconstruction timing are unchanged.

![An atmospheric Razor begins its attack](docs/gallery/02-Atmospheric-Razor.jpg)

## From orbit to the landing pad

The Nightspire takes ten campaign minutes to reach its first target. Open **Ctrl+Shift+V** to track the ship. Intercept it in orbit and fight through its Razor escorts, or land at a temporary outdoor FOB on the affected planet and select **Purge the vault**. Left alone, a tomb world can send out an invasion fleet of its own.

For a local fight, choose **Wake the vault** at an eligible FOB. Each site sends three waves.

| Difficulty | The Watch | The Choir | The Hollow Crown |
| --- | ---: | ---: | ---: |
| Recruit | 6 | 9 | 12 |
| Veteran | 8 | 11 | 14 |
| Ironclad | 10 | 13 | 16 |

These totals include vehicles and aircraft in purge battles. Reconstructed units can fight again in the same wave. Look for green rings and listen for the robotic calls. Drag the field guide beside the battlefield to read the Dynasty’s 26-letter alphabet.

## Play on Windows

**Keep a separate pre-mod save.** The Dynasty fights every other faction and can take territory. To roll back, disable the mod, reload mods and open your original save.

1. Subscribe on [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3859730272) or download **Vesper-Dynasty-0.5.5.zip** from [Releases](https://github.com/celticarms/Vesper-Dynasty/releases/tag/v0.5.5). For a manual install, extract the `local.vesper` folder into `%APPDATA%\Dropnauts\mods`. Keep one copy. Manual installations take priority.
2. Open **Mods**, enable **Vesper Dynasty**, allow **Run Code** and select **Reload mods**. Reapprove updated code when prompted. Voraxis Hive is optional.
3. Load a campaign and press **Ctrl+Shift+V**. The panel leaves combat running.

This update targets Windows Steam build 27749666. Live co-op is untested. Some behaviour relies on internal game interfaces, so updates to Dropnauts may affect compatibility. See the [field guide](local.vesper/README.md) for the tested build and save details.

## Report a battle

[Open an issue](https://github.com/celticarms/Vesper-Dynasty/issues/new) with your difficulty, wave, weapons, FOB defences and what happened to the Cantor. For a bug, include your game version and other active mods.

## Test and package

Run `node --test test-vesper.mjs test-vesper-damage.mjs test-vesper-invasion.mjs test-vesper-models.mjs test-vesper-desktop.mjs` with a current Node.js installation. Run `./build-release.ps1` in PowerShell 7 to build the player ZIP. The script reads the 83 listed files and preserves their bytes. Compare the result with [SHA256SUMS.txt](SHA256SUMS.txt).
