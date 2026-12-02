# Configuration

Together stores most settings in a **BepInEx config file** on disk. You can edit it while the game is closed, or flip some options in the in-game UI / console during a session.

## Where the file lives

After the first successful load, look here (paths are relative to your game install):

```
BepInEx/config/CasualtiesMP.cfg
```

The filename comes from the plugin GUID `CasualtiesMP` (plugin display name **Together**).

If the file is missing, launch the game once with BepInEx and Together enabled. BepInEx creates the file with defaults.

## Sections you will actually touch

The config is grouped into headers. These are the ones modders and server hosts care about.

### `[CpuAdv]` (performance culling)

Controls **CullWorld** distance culling (props and enemies outside camera wake distance). Works with **ChunkSleep** (always on for the chunk window).

| Key | Default | Meaning |
|-----|---------|---------|
| `Enabled` | `true` | Master switch for camera-distance culling |
| `PropWakeDistance` | `8` | How far beyond the view props can wake |
| `EnemyWakeDistance` | `60` | Same for enemies |
| `TickSeconds` | `0.1` | Seconds between cull passes |
| `MaxFlipsPerTick` | `8` | Max `SetActive` toggles per pass (spreads cost) |
| `MaxViewHalfHeight` | `0` | Cap camera half-height for cull math; `0` = use game default |

Turning `Enabled` off makes clients behave closer to "everything near chunks stays awake," at higher CPU cost. Never do this.

### `[Memory]` (optimizer)

| Key | Default | Meaning |
|-----|---------|---------|
| `CompressPooling` | `true` | Reuse compression buffers for network packets |
| `CacheImguiStyles` | `true` | Cache IMGUI styles for menus |

These are safe to leave on unless you are bisecting a rare UI bug.

### `[Probe]` (logging and diagnostics)

| Key | Default | Meaning |
|-----|---------|---------|
| `FindTheBug` | `true` | Arms evidence loggers used with **findthebuginator** (also see verbose) |
| `BugLog` | `true` | Extra lines for shower, pickup, craft, carry, revive, sim-range |
| `InvTrace` | `false` | Per-item inventory trace (very noisy) |
| `ReportSeconds` | `160` | Periodic memory counter report; `0` disables |

`FindTheBug` is detailed in [Debugging](./debugging.md).

### Language config

During boot, Together also binds language entries through `Lang.InitializeLanguageConfig`. Those entries live in the same `CasualtiesMP.cfg` once created. Locale JSON files ship inside the mod for UI strings.

## In-game rules and console (not always in the cfg)

Many gameplay knobs (hunger slowdown, voice chat, spectator rules, and similar) live in **multiplayer game rules** objects and the mod's **console commands**, not only in the cfg file.

Developers often toggle **`verbose`** with the console (`mpverbose` / related dev commands) instead of editing cfg. Verbose is runtime-only and powers deep logs (see Debugging).

## Editing tips

1. Close the game before hand-editing cfg (BepInEx overwrites on exit if values changed in memory).
2. Keep a backup before testing aggressive CpuAdv tweaks on low-end PCs.
3. For dedicated hosts, document the cfg you ship with the server profile.

## Related reading

- [Architecture](./architecture.md) (what CpuAdv and ChunkSleep do)
- [Debugging](./debugging.md) (Probe section and verbose)