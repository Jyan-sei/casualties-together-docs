# Architecture

This page is a bird's-eye view of **Casualties: Together** (the multiplayer mod). The goal is to explain what the game still runs on your PC, what the mod turns off or simplifies, and how objects stay in sync without melting everyone's CPU.

If you only remember three ideas:

1. **The host is in charge.** Most world changes are validated or applied on the host, then sent to clients.
2. **Not everything runs like single-player.** Far away players, buildings, and props are often **parked** so Unity does not simulate them every frame.
3. **Vanilla sync and mod sync are different layers.** Together moves stock items, bodies, and buildings over its network layer. **CUCoreLib** adds another path for mod-registered content (see [Compatibility](./compatibility.md)).

## Host, clients, and "who simulates what"

In a session there is one **host** (they run the world authority) and one or more **clients** (they send actions, receive state, and run a trimmed local simulation).

Together does **not** try to be a full competitive netcode stack. There is little client prediction, no strict network ownership model, and no anti-cheat story. It is built for co-op: you see your friends, share a run, and the host keeps the world consistent.

When you mod on top of this, treat **the host as source of truth** for anything that changes the world after join (damage, spawns, custom state). Clients should ask or notify, not silently assume everyone will match.

## How syncing works (vanilla multiplayer layer)

Together uses a **LiteEntitySystem** style entity sync (often shortened to LES in internal logs). World objects that participate in multiplayer get a networked identity (for example `SyncInfo` for items, `SyncBody` / `NetBody` for characters).

Rough flow for something that happens in the world:

```
Player action on a client
        |
        v
   Message to host (or host does it locally)
        |
        v
   Host validates / applies change
        |
        v
   Host broadcasts updated state
        |
        v
   Clients apply packets and refresh visuals
```

**On join**, clients receive baselines so inventories, placed items, buildings, and player bodies can line up with the host. Ongoing play sends smaller updates (movement, health fields, item changes, building damage, and so on).

This is separate from **CUCoreLib's** registry sync (items you registered in code, liquids, locales, etc.). Together handles "this item entity exists and moved"; CUCoreLib handles "everyone knows what `my_mod.super_syringe` means."

## Culling and performance (why the game feels "lighter" online)

Single-player simulates a lot every frame. Together adds **culling** so clients (and sometimes the host) do not run the full game on things you cannot see or do not need right now.

### ChunkSleep (the 3×3 chunk window)

**ChunkSleep** tracks items and buildings in world chunks. Things outside the active chunk window around players can be **deactivated** (`SetActive(false)`). Colliders go to sleep with the object, so distant loot piles and furniture stop costing physics and update time.

Think of it as: "only the neighborhood near the squad gets the full simulation."

### CullWorld (camera distance culling)

When **CpuAdv** is enabled in config, **CullWorld** also parks **props** and **enemies** that sit outside the camera view (with configurable wake distances). It works together with ChunkSleep: chunks decide broad regions; the camera pass decides fine-grained wake/sleep for things near the edge of what you see.

Labs depth (biome depth 11) is treated specially and skips some of this logic.

### FarBody (remote players off-screen)

On a **client**, another player's character can be **parked** when they are outside a visibility band around your view:

- Their `Body.Update` is skipped (`FarBody.Parked`).
- Many behaviours on that `NetBody` are disabled and rigidbodies stop simulating.
- The root still moves when sync packets say they moved (you keep a believable position for map markers and arrows).

When they walk back into range, behaviours wake up again and `Body.Update` returns.

**Your own body** always runs normal update logic (with a few multiplayer-specific tweaks in patches).

### BuildingEntity.Update on clients

On clients, `BuildingEntity.Update` is replaced with a **prefix that returns false** for normal ticking. Buildings still get state from sync (health, death FX, backgroundify, seating fixes). The host (or local single-player) is where building simulation still matters.

Physics mode for building rigidbodies is managed when objects wake (`Dynamic` near players, `Static` when far), coordinated with ChunkSleep and CullWorld.

### Other frame cuts (still "vanilla", just throttled)

**FrameCuts** and related optimizers spread expensive work across frames (for example some crystal effects tick on a slow schedule instead of every `Update`). That is not multiplayer-only, but it matters more when four people are in one world.

## Vanilla vs multiplayer: what still runs

| Area | Single-player | Together (typical client) |
|------|----------------|---------------------------|
| Your `Body.Update` | Full game logic | Full logic, plus MP overrides (pointing, some visuals) |
| Remote `Body.Update` | N/A | **Skipped** when parked (`FarBody`) |
| `BuildingEntity.Update` | Full | **Skipped** on clients; sync drives state |
| Distant items / buildings | Active if loaded | Often **deactivated** (`ChunkSleep`) |
| Off-camera props / enemies | Active | Often **culled** (`CullWorld`, if CpuAdv on) |
| Brain / dying alone scans | Always local | Host scores everyone; client mostly scores **local** body |
| World generation | Local | Host-driven; clients follow |

None of this means "multiplayer is fake." It means **clients do not replicate the entire single-player simulation for the whole map at once.** The host still advances the session; clients render and predict only what they must.

## Authority cheatsheet for modders

| You want to… | Safer pattern |
|--------------|----------------|
| Change health, bleeding, broken limb flags | Use CUCoreLib `MultiplayerApi.Apply` / `ApplyAbsolute` so clients route through host |
| Spawn a custom registered item | Register with CUCoreLib; let content sync create the definition on join |
| Run custom C# on use / attack | Clients need your mod installed; see [Compatibility](./compatibility.md) |
| Store mod progress (unlocks, markers) | `RegisterSyncModule` snapshot on join, then broadcast when it changes |
| Fire-and-forget effects (sound, chat) | Custom message handlers |

## Related reading

- [Compatibility](./compatibility.md) (CUCoreLib + clients without your mod)
- [Modder guide](./modder-guide.md) (messages, samples)
- [Debugging](./debugging.md) (`findthebuginator`, verbose logging)