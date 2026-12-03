# Architecture

This page is a bird's-eye view of **Casualties: Together**'s culling and sync system.  
Goal: Explain the many performance optimizations baked into the mod, how they may affect your mod, and how Together syncs data.

If you only remember three ideas:

1. **The host is in charge.** Most world changes are validated or applied on the host, then sent to clients.
2. **Not everything runs like single-player.** Far away players, buildings, and props are often **parked (gameobject = off)** so Unity does not simulate them or run their scripts every frame.
3. **CUCoreLib is required by the MP mod - specifically to make your life easier.** Together moves vanilla items, bodies, and buildings over its network layer. **CUCoreLib** adds a way for mod-registered content to be present on clients games - even if they don't have all of the hosts mods (see [Compatibility](./compatibility.md)).

## Host, clients, and "who simulates what"

In a session there is one **host** (they run the world authority) and one or more **clients** (they send actions, receive state, and run a trimmed local simulation).

When you mod on top of this, treat **the host as source of truth** for anything that changes the world after join (damage, spawns, custom state). Clients should ask for data from, or actively send it to the host. The host should then ensure it's broadcast to the relevant clients.

## How syncing works (vanilla multiplayer layer)

Together uses a **LiteEntitySystem** for entity sync (often shortened to LES in logging). World objects that participate in multiplayer get a networked identity (for example `SyncInfo` for items, `SyncBody` / `NetBody` for characters) - AKA a "NetID"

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

Single-player simulates a lot every frame. Together adds **culling** so clients (and sometimes the host) do not run the full game on things you cannot see or do not need right now, and heavily simplifies some scripts that don't need to run on the clients.

### ChunkSleep

**ChunkSleep** is the list of watched items and buildings. The host sync scan reads it, and other mods can query it. It does not turn objects off.  
Want to know what objects are inside a chunk? `ChunkSleep.Report(chunk, list)` or `ChunkSleep.Report(worldPosition, list)` clears a `List<ChunkSleep.ChunkObject>` and fills it. Each entry is the object, whether that object is inactive (`Asleep`), and whether `Ignore` opted it out. Tiles and fluids are not in it.

`Ignore` tells **CullWorld** to leave that object active. There is no undo for the rest of the session. A destroyed object drops its own opt-out; a type opt-out stays.

- `ChunkSleep.Ignore(typeof(MyBehaviour))` once, at startup. Any watched object with that component on itself or a child stays on. This is the one to use when every instance of a script must keep running.
- `ChunkSleep.Ignore(gameObject)` on the item or building object itself, (usually) when that instance is spawned. A child object does not match. Remember, turning off the gameobject stops its scripts from running! This is the main case you will want to use.

### CullWorld (camera distance culling)

**CullWorld** is the cull. It parks props, enemies, items, and buildings outside the camera view, plus a configurable buffer zone (props default to 8 units, enemies to 60), by calling `SetActive(false)`. That stops physics and scripts on the object. It also turns off tilemap chunk renderers that do not overlap that view.

The labs layer (Earth) is left out of CullWorld, because that layer is easy to break. This may change.

### FarBody (remote players off-screen)

On a **client**, another player's character can be **parked** when they are outside a visibility band around your view:

- Their `Body.Update` is skipped (`FarBody.Parked`).
- Many behaviours on that `NetBody` are disabled and rigidbodies stop simulating.
- The root still moves when sync packets say they moved (so that people who hold shift will still get accurate positions).

When they walk back into range, behaviours wake up again and `Body.Update` returns.

**Your own body** always runs normal update logic (with a few multiplayer-specific performance tweaks in patches).

### BuildingEntity.Update on clients is limited.

On clients, `BuildingEntity.Update` is replaced with a **prefix that returns false** for normal ticking. Buildings still get state from sync (health, for example). The host (or local single-player) is where building simulation still matters.

Physics mode for building rigidbodies is managed when objects wake (`Dynamic` near players, `Static` when far), applied when CullWorld turns the object on.

### Other optimizations

**FrameCuts** and related optimizers spread expensive work across frames (for example some crystal effects tick on a slow schedule instead of every `Update`). 

## Vanilla vs multiplayer cheatsheet

| Area                       | Vanilla          | Multiplayer                                               |
| -------------------------- | ---------------- | --------------------------------------------------------- |
| Your `Body.Update`         | Full game logic  | Full logic, plus MP overrides (pointing, some visuals)    |
| Remote `Body.Update`       | N/A              | **Skipped** when parked (`FarBody`)                       |
| `BuildingEntity.Update`    | Full             | **Skipped** on clients; sync drives state                 |
| Distant items / buildings  | Active if loaded | Often **deactivated** (`CullWorld`)                       |
| Off-camera props / enemies | Active           | Often **culled** (`CullWorld`)                            |
| Brain / dying alone scans  | Always local     | Host checks everyone; client mostly checks **local** body |
| World generation           | Local            | Host-driven; clients follow                               |

Essentially, **clients do not replicate the entire single-player simulation for the whole map at once.** The host handles most of the work; clients render and predict only what they must. All of the above culling fixes and other optimizations give the host the FPS required in order to take on this load without lagging horribly.

## Authority cheatsheet for modders

| You want to…                               | Safer pattern                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Change health, bleeding, broken limb flags | Use CUCoreLib `MultiplayerApi.Apply` / `ApplyAbsolute` so clients route through host |
| Spawn a custom registered item             | Register with CUCoreLib; let content sync create the definition on join              |
| Run custom C# on use / attack              | Clients need your mod installed; see [Compatibility](./compatibility.md)             |
| Store mod progress (unlocks, markers)      | `RegisterSyncModule` snapshot on join, then broadcast when it changes                |
| Fire-and-forget effects (sound, vfx)       | Custom message handlers                                                              |

The host's copy of the world is the one that counts. A client draws what it is told and can ask for something to happen. Damage, a spawn, or a saved flag is applied on the host, then sent back out so every machine matches.

For modders, Together works in tandem with CCL to make your life easier.

An item, a character, or a building that has a network id is updated by the host: where it is, and the usual state the game already knows how to send. Clients keep a matching object and follow those updates. A player who joins mid-game first receives a snapshot of what already exists, then the smaller updates after that.

**CUCoreLib** shares definitions. Your item, liquid, or locale has to mean the same thing on every machine before Together can spawn it. Registering it, and the content sync that runs on join, does precisely that. A changing number you invented (a charge meter, a quest step, a marker) is not part of that definition - custom methods will not run! But, CCL has pre-made systems you can use to sync things like tool damage, durability, custom containers, sprites, and so on - even if clients dont have your mod!

That gap is what the authority cheatsheet table above is for.

- A one-shot event, such as a sound, a flash, or "this swing hit that body," is a message. The client tells the host. The host checks it and applies the real change. Everyone else only plays the result.
- Health and limbs go through `MultiplayerApi.Apply`, so a client does not write them on its own copy.
- Something that must already be true when a player joins (unlocks, markers, world flags) is a sync module. The host keeps the snapshot, sends it on join, and sends it again when it changes.
- Spawn the world object on the host. A client `Instantiate` stays on that client and likely breaks. Ask the host to create it, and Together will hand the new object a network id automagically.
- Again, your C# still has to be installed on any machine that should run it. A client without your plugin can see a registered item and will not run your use or attack code. **DO NOT** make a mod that automatically syncs your mods code with other players, this is highly dangerous!

### Crafting

The crafting menu is already networked. One click reserves the ingredients on that player, then the host spends them and spawns the result. If the host denies the craft, it writes nothing. You do not send your own craft message for the normal menu.

To start a craft from code, call `CraftCommit.Request(camera, recipe)`. It uses the local body and that recipe's index in `Recipes.recipes`, so every machine that can craft it needs the same recipe list.

- On the host, the call finishes before it returns. `CraftStep.Accepted` says whether it worked, and `CraftStep.Reason` says why not.
- On a client, the first call returns `Pending`. Call `Request` again, with any recipe, to poll that same attempt. When the host's receipt arrives, that call returns the result and clears the step. Only one attempt is open at a time.

`CraftReason` is `Ok`, `Missing`, `Unreachable`, `Taken`, `Unconscious`, `BadRecipe`, `SpawnFailed`, or `StillSyncing`.

## Related reading

- [Compatibility](./compatibility.md) (CUCoreLib + clients without your mod)
- [Modder guide](./modder-guide.md) (messages, samples)
- [Debugging](./debugging.md) (`findthebuginator`, verbose logging)