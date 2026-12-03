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

**CullWorld** always runs. It turns off props, enemies, items, and buildings outside the camera, plus the pad below. **ChunkSleep** is only the list of watched items and buildings. There is no switch to turn the cull off. An old `Enabled` key in the cfg file is ignored.

| Key | Default | Meaning |
|-----|---------|---------|
| `PropWakeDistance` | `8` | How far beyond the view props, items, and buildings stay awake |
| `EnemyWakeDistance` | `60` | Same for enemies |
| `TickSeconds` | `0.1` | Seconds between cull passes |
| `MaxFlipsPerTick` | `8` | Max `SetActive` toggles per pass (spreads cost) |
| `MaxViewHalfHeight` | `0` | Cap camera half-height for cull math; `0` = use game default |

### `[Memory]` (optimizer)

| Key | Default | Meaning |
|-----|---------|---------|
| `CompressPooling` | `true` | Reuse compression buffers for network packets |
| `CacheImguiStyles` | `true` | Cache IMGUI styles for menus |

### `[Probe]` (logging and diagnostics)

| Key | Default | Meaning |
|-----|---------|---------|
| `FindTheBug` | `true` | Arms evidence loggers used with **findthebuginator** (also see verbose) |
| `BugLog` | `true` | Extra lines for shower, pickup, craft, give, carry, revive, sim-range |
| `InvTrace` | `false` | Per-item inventory trace (very noisy) |
| `ReportSeconds` | `160` | Periodic memory counter report; `0` disables |

`FindTheBug` is detailed in [Debugging](./debugging.md).

### Language config

During boot, Together also binds language entries through `Lang.InitializeLanguageConfig`. Those entries live in the same `CasualtiesMP.cfg` once created. Locale JSON files ship inside the mod for UI strings, etc.

## In-game rules and console (not always in the cfg)

Many gameplay rules (hunger slowdown, voice chat, spectator rules, and similar) live in **multiplayer game rules** objects and the mod's **console commands**, not only in the cfg file.

You can toggle`verbose` with the console (press ~ then run`mpverbose`) instead of editing cfg. Verbose is a runtime-only setting and powers deep logs (see Debugging).

## Related reading

- [Architecture](./architecture.md) (CullWorld, ChunkSleep, and the sync cheatsheet)
- [Debugging](./debugging.md) (Probe section and verbose)