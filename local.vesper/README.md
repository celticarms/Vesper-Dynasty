# Vesper Dynasty 0.5.5

**By celticarms** · Public beta for Dropnauts · [Releases](https://github.com/celticarms/Vesper-Dynasty/releases) · [Report an issue](https://github.com/celticarms/Vesper-Dynasty/issues/new)

The last inhabitants of a dying star stored their memories in an army of metal shells. Every vault still believes it guards the capital.

**New in 0.5.5** · Restores Nightspire invasions, tactical aircraft, weapons, inspection cards, robotic voices and model loading on Steam build 27749666. Existing vaults and invasions keep their progress. Model files, damage, wave sizes and Cantor timing are unchanged.

**New in 0.5.4** · Restores invasions, aircraft, weapons, speech and all 17 models on Steam build 27744807. Machine portraits and glyph bubbles fit the new HUD. The movable field guide keeps **Ctrl+Shift+V** and now has a Vesper action in **Settings → Controls → Mods**. Wave sizes, damage, Cantor timing and campaign data are unchanged.

**New in 0.5.3** · Restores Nightspire invasions, tactical aircraft, equipment, models, portraits and speech on Steam build 27638004. Vesper can also start when the game provides no startup asset list. Wave sizes, damage, reconstruction timing and save data are unchanged.

**New in 0.5.2** · Restores Vesper on Steam build 27560714. The game changed how it exposes the functions that Vesper uses for invasions, combat, aircraft, speech and models. This update reconnects them and keeps the previous game versions supported. Wave sizes, damage, reconstruction timing and campaign data are unchanged.

**New in 0.5.1** · Updated for Steam build 27554675. The mod can now find the game module even when the startup asset list is empty or stale. An unavailable inspection panel no longer prevents models and speech from loading. Existing campaigns keep their vault progress, wave sizes and reconstruction rules.

**New in 0.5.0** · All five infantry types, four weapons, three ground vehicles, two tactical aircraft and three orbital craft have new Blender models. Watch the green exhaust stretch as a Razor accelerates into a strafing run. Vesper infantry no longer carry human flashlights, so their beams no longer give away their positions at night. Wave sizes, weapon damage and reconstruction rules stay the same.

## First landing

1. Keep a separate save. Extract the folder `local.vesper` into `%APPDATA%\Dropnauts\mods` if it is not already installed. Check that `local.vesper\mod.json` sits directly under the mods folder.
2. Enable **Vesper Dynasty** in **Mods**, allow **Run Code** and choose **Reload mods**. Voraxis Hive is optional. The two mods use separate campaign fields and shortcuts.
3. In a new or existing campaign, land at a temporary outdoor FOB. Get troops out of the aircraft, finish any current attack and press **Ctrl+Shift+V**. Press **Wake the vault** when your firing line is ready. The panel leaves combat running. Use the shortcut again or Escape to close it.
4. Hold through three attacks. The first approaches after 18 simulation seconds. Each subsequent group gives you 24 seconds after the last enemy and pending reconstruction are gone. The timer waits through native attack waves and while the squad is away. Return to that same site to continue an unfinished vault.

Drag the **Vesper Dynasty** header to move the panel. The position is remembered for the session. Double-click the header to reset it. Expand **Field guide** for the alphabet and combat notes.

One vault can be opened per planet. The panel shows unfinished sites and territory. No sites are added or renamed. Orbital raids and Hive attacks follow their own schedules and can overlap a vault battle.

## Vault and purge waves

Since 0.4.1, newly opened vaults and purges send more infantry in all three waves, even on an existing save. **Vaults and purges already underway keep their original wave sizes** through the final attack.

| Campaign preset | The Watch | The Choir | The Hollow Crown | Bonus credits |
| --- | ---: | ---: | ---: | ---: |
| Recruit | 6 | 9 | 12 | 180 |
| Veteran | 8 | 11 | 14 | 240 |
| Ironclad | 10 | 13 | 16 | 300 |

Opening a vault sets its difficulty. The totals include leaders, vehicles and aircraft. Each reconstruction replaces a casualty, so the same wave can fight for longer without growing. The completion bonus is unchanged and goes to the ship once, on top of any normal kill rewards.

Ordinary faction attacks still use the game's wave budget. Vesper gets a smaller budget and each infantry type costs more than in 0.1.0. Garrison troops, other attacks and any Voraxis creatures count separately.

## Stop the Nightspire

The invasion has its own clock. Open **Ctrl+Shift+V** to find the destination planet, system and time remaining. Times below use campaign time. You can still wake an ordinary vault elsewhere.

1. **Intercept.** The first Nightspire approaches from deep space in ten minutes. Be in orbit over the target at arrival. Two Razor fighters escort it. Destroy the flagship or force it to flee to prevent the landing. Losing the battle with the flagship intact lets it through. Other orbital battles do not count toward this objective.
2. **Purge.** If the ship gets through, deploy at a temporary outdoor FOB on the marked planet. Press **Purge the vault**. The breach lasts 15 minutes, followed by 30 minutes of awakening. Win all three waves to clear the invasion.
3. **Contain.** After awakening, the planet becomes a tomb world. Holding a majority can also give Vesper control of an eligible system. A tomb world can send out the next Nightspire after 45 minutes. Only one invasion ship travels at a time. A flight takes ten minutes in the same system or twenty across one connected lane.

During a purge, vehicles and aircraft replace some of the infantry. They count toward the wave totals above.

| Wave | Vehicles and aircraft in new purges |
| --- | --- |
| The Watch | One Wisp |
| The Choir | One Wisp and a Skimmer. A Prism Barge replaces the Skimmer if you start the purge on a mature tomb world. |
| The Hollow Crown | A Tomb Obelisk, a Skimmer and two Razors |

A purge cancels an outbound invasion from that world until interception has begun. It releases Vesper claims without handing back land taken by a third faction. A silenced vault cannot seed another invasion or be invaded again. When no source, landing or inbound ship remains, the invasion ends. Regular Vesper armies can still fight. The starting system and player settlements are excluded from invasion targeting.

## Field guide

- **Needle** carries a short carbine and works around your flank. Leave space behind your line.
- **Cairn Guard** fires paired armour-piercing shots. Its Splinter Array deals 28 base damage per pulse, down from 31. The Armoury version still deals 31. Pull wounded troops into hard cover.
- **Pallbearer** pins a squad with six-shot volleys from a Star Furnace. Attack from a second angle.
- **Cantor** has a forked gold crest. Up to two existing soldiers screen it while it advances. When a flanker closes in the guards turn to intercept and the Cantor can step back. Break through and kill it first. Cantors themselves stay dead.
- **Hollow Regent** commands the third wave. Look for the broken gold halo. Its Death Chime reaches 54 metres and deals 54 base damage per shot, down from 62. The Cantor keeps its 62-damage version. The Regent can repair guards, but only a Cantor can bring back the dead.
- **Vesper Skimmer** is a crescent-shaped hovercraft with a three-pulse Crescent Driver. It can cross shallow water.
- **Prism Barge** fires a Prism Lance from its rotating split crown. It appears in ordinary forces from wave 4 and in mature tomb purges.
- **Tomb Obelisk** is a heavy siege tank with 650 HP (down from 855 in 0.4.1) and 14 armour. Its Sepulchral Lance has a 49-metre reach and bursts on impact. Spread out and bring anti-armour weapons.
- **Wisp** scouts ahead of the line. The atmospheric **Razor** makes long strafing passes. Both fire green energy.
- **Nightspire** carries two guns and has 825 HP. Each of its two orbital **Razors** has 80 HP. Watch for a **Descent Gate** when an ordinary raid sends a troop lander.

All five infantry types have skeletal metal bodies and matching machine portraits. A local rifleman serving Vesper gets a Cairn Guard shell and Splinter Array. The weapons fire bright green pulses. Inspect a guard to check its assignment. You can search fallen shells. Colonists bury them and the Soylent Machine cannot use them.

**Speech** uses twelve pre-rendered robotic lines on the voice mixer. Green glyphs are English written in a 26-letter substitution alphabet. Read left to right using the A–Z key in the field guide. The game controls voice volume, subtitles and bubble placement. The script filters human chatter, pain cries and flesh impacts for Vesper infantry. Three metallic hits and three shutdown sounds cover infantry and the two tactical aircraft. Some engine sounds identify their source only by location, so a human and a machine at precisely the same coordinates may share the filter.

**Watch the green rings.** Every other tactical type, including the Regent, vehicles, Wisp and Razor, returns after 10 seconds at 40% HP if a Cantor survives. This works anywhere on the same battlefield, including ordinary garrisons. A blocked return retries until a space opens or the last Cantor dies. Killing the last Cantor immediately cancels pending returns. A later Cantor can only help with new casualties. Ships in orbit are outside the link.

**Repairs** have a shorter reach. A Cantor or Regent heals living Needles, Cairn Guards and Pallbearers within 22 metres at 2 HP per second. Multiple leaders cannot stack this bonus.

Three weapons are available through the ship's Armoury. Leaders and riflemen can issue the Splinter Array. Engineers, medics and recon can issue the Needle Driver. Gunners can issue the Star Furnace. The Death Chime stays with the Dynasty.

## Campaigns and compatibility

For an upgrade from an earlier version, keep a separate save and allow the updated code when prompted. The first invasion starts on loading an eligible campaign without an invasion record. Existing vaults keep their queued formations and reconstruction timers. Existing Vesper infantry receive Dynasty guns and portraits on load.

The faction can take up to three eligible systems on a **new** map. Existing campaigns keep their owners on load. With code enabled Vesper joins the galaxy war and remains hostile to the player and all other powers, including Voraxis. This ends any existing agreements involving Vesper. Armies can fight for territory. On the ground other armed factions and Vesper can target one another. Native protected encounters, neutrals and civilians keep their usual rules.

Without script consent, the faction, equipment, original outfits, prop recipes and weapon sounds still load. The glowing Blender models, invasions, fleet, tactical drones, vaults, escorts, reconstruction, universal hostility, machine portraits, gun correction, robotic audio, glyphs and the Soylent exclusion require **Run Code**.

This beta targets Dropnauts for Windows `0.1.0+20261229.0325.d04f608e`. The script adapts the Voraxis Hive approach to campaign tracking, permanent hostility, burial and tactical UI. It uses documented systems, events, campaign fields, sounds, actions and orders. The war module, battlefield feuds, soldier setup, movement, navigation, equipment, tracer effects, vehicle replacement, speech, inspection panels, colony jobs, snapshots and rewards use private game interfaces. Recheck them after game updates.

The 17 GLBs in `models` use the game's private Three.js renderer. The script shares geometry across units and draws green halos around luminous details. The light does not change visibility or combat. A missing model falls back to its original outfit or prop. Captured weapons on human soldiers keep the game's hand renderer. Flight slots, hover physics, orbital classes and effects, faction control and voice filtering also use private interfaces specific to this game build.

For co-op, match game build, mod files, order and script permission on every machine. The wake and purge commands go through the host order API. Live multiplayer has not been tested. Test with a separate save before a long campaign. For a clean rollback, disable Vesper, reload mods and open the pre-mod save.
