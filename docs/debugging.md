# Debugging

Together ships a lot of optional logging. None of it should be required for normal play. It exists so hosts, testers, and modders can answer: "did the packet arrive, who applied it, and why is this body parked?"

## Two layers: `verbose` and findthebuginator

### Multiplayer `verbose`

Many systems gate logs behind **`Multiplayer.verbose`** (toggled from the mod console, for example dev / `mpverbose` style commands). When verbose is on:

- Network send/receive paths log more often.
- Inventory and medical code may print client vs server lines.
- **FindTheBugReports** runs its periodic scans.

Verbose is **runtime only**. It is not the same as setting a cfg key (though the two can overlap).

### findthebuginator (evidence logging)

**findthebuginator** is the community nickname for the probe stack in **KrokV5Optimization** (bundled with Together). In code you will see:

- `FindTheBugInator` (timing scopes, frame budgets)
- `FindTheBugReports` (world evidence, bags, layers)
- `FindTheBug` / `ICallThisMyFindTheBug-inator` (config + Harmony arms)

Log lines are prefixed with:

```
[findthebuginator] ...
```

#### Turning it on

1. **Config:** `BepInEx/config/CasualtiesMP.cfg`

   ```ini
   [Probe]
   FindTheBug = true
   BugLog = true
   InvTrace = false
   ReportSeconds = 160
   ```

2. **Runtime:** enable **`verbose`** in the multiplayer console. Evidence hooks also treat verbose as "on" even if `FindTheBug` was false.

`FindTheBug = false` skips installing some Harmony evidence hooks until verbose forces them back on.

#### What you get

When armed, findthebuginator can:

- Print **layer / depth changes** when the biome layer changes.
- Log **suspicious world evidence** (density, turrets, pours, timers) on a throttle.
- Record **10-second frame timing windows** split by subsystem (transport, LES, plugin, chunk sleep, UI, etc.).
- Emit optional **inventory / pickup** traces when `BugLog` or `InvTrace` is on.

Many `FindTheBugInator.Mark(...)` call sites are intentionally empty stubs; the heavy lifting lives in **FindTheBugReports** and the evidence Harmony patches installed by `FindTheBug.Install`.

#### Reading a timing window

Every ~10 seconds (while active), you may see bands like `steamcb`, `transport`, `les`, `plugin`, `chunks`, `opt`, `game`. Each line is average and max milliseconds spent in that bucket for recent frames. Use it to see whether lag is net, entity sync, or vanilla game time.

## Hooking your own optional MP logging

You do not need to fork Together to add logs. Prefer **wrapping the same gates** so players are not spammed by default.

### Example A: respect `Multiplayer.verbose`

```csharp
using Together;

public static class MyModLog
{
    public static void Net(string msg)
    {
        // Same gate most Together sync code uses
        if (!Multiplayer.verbose)
            return;

        Plugin.log.LogInfo($"[MyMod] {msg}");
    }
}
```

### Example B: piggyback findthebuginator throttling

`FindTheBugReports.Say(topic, detail)` already rate-limits and prefixes lines. Only call it when verbose is on (it checks `log.verbose` internally):

```csharp
using Together;

public static class MyModEvidence
{
    public static void NoteCraft(string recipeId, string result)
    {
        // Avoid spam: FindTheBugReports already throttles topics
        FindTheBugReports.Say("mymod.craft", $"{recipeId} -> {result}");
    }
}
```

Use a **unique topic prefix** (`mymod.*`) so grep is easy.

### Example C: CUCoreLib custom messages for live telemetry

For cross-mod tooling, prefer CUCoreLib channels instead of patching Together logs. See [Custom messages](./modder-guide.md#custom-messages) in the modder guide.

### Example D: Harmony postfix with a config entry

If you need always-available diagnostics in your own plugin:

```csharp
using BepInEx.Configuration;

internal static class MyModDiag
{
    internal static ConfigEntry<bool> LogSync;

    internal static void Bind(ConfigFile cfg)
    {
        LogSync = cfg.Bind("Debug", "LogSync", false, "Extra multiplayer traces from MyMod");
    }

    internal static void MaybeLog(string msg)
    {
        if (LogSync?.Value == true)
            Plugin.Log.LogInfo(msg);
    }
}
```

Ship it **off by default**. Tell your evil tester minions to enable it when reproducing bugs.

## Common investigation flows

| Symptom | What to check |
|---------|----------------|
| Remote player frozen but arrow moves | `FarBody` parking; walk closer or spectate them |
| Item exists on host, invisible on client | Missing CUCoreLib content sync or entity not spawned on client |
| Building health stuck | Client does not run full `BuildingEntity.Update`; verify host sync packets |
| Desync after fast travel | ChunkSleep wake lag; wait a moment or move camera |
| Nothing logs | `verbose` off and `FindTheBug` false |

## Log locations

- **BepInEx console** (in-game overlay) for most `log.l` / `LogInfo` output.
- **BepInEx LogOutput.log** in the game folder for full session history.
- Filter for `[findthebuginator]`, `[MyMod]`, or CUCoreLib channel names.

## Related reading

- [Configuration](./configuration.md) (`[Probe]` keys)
- [Architecture](./architecture.md) (FarBody, ChunkSleep)
- [Modder guide](./modder-guide.md) (custom messages)