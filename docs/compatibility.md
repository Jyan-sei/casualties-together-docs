# Compatibility

Multiplayer modding has two audiences: players in your lobby, and **other mod authors** trying not to break each other. This page focuses on **CUCoreLib** and how it cooperates with **Casualties: Together**.

## Start here for content mods

If you are making **new items, liquids, blocks, buildings, loot, or locale strings**, read the official CUCoreLib multiplayer page first:

**[Multiplayer sync (CUCoreLib docs)](https://cucorelib.jimmyking.dev/docs/multi-mod-compatibility/)**

That doc is the maintained reference for APIs and tables of what crosses the wire. This site explains how Together behaves underneath; CUCoreLib explains how **your mod** plugs into it.

### Why we recommend CUCoreLib for basic item mods

For "I added a syringe / gun / food item" style mods, CUCoreLib is usually the path of least pain:

1. You **register** the item once in code (sprites, stats, categories).
2. On join, the host pushes registry data to everyone automatically (the `items`, `liquids`, `locale`, and related modules).
3. When the item exists as a world entity, Together's normal entity sync can move it around like any other synced item.

You do **not** need to hand-write packets for "please spawn item id 42" unless you are doing something exotic.

If you skip CUCoreLib and only patch the game locally, other players will not share your definitions, and the host cannot reason about your content.

## "They don't have my mod installed" (visual sync vs code sync)

This confuses people the first time, so here is the plain version.

CUCoreLib splits multiplayer into two buckets (names from their docs):

### Content (definitions)

**Content** is the static description: name, sprite, weight rules, liquid color, building footprint, and so on. When a player joins, the host sends registered content modules so everyone's game knows what `yourmod.cool_knife` **means**.

A player **without your mod** can still **see** many custom items and buildings spawned in the world, because the definition arrived from the host. They get the art and basic data CUCoreLib already knows how to serialize.

They **do not** run your DLL. That means:

- Custom **use actions**, Harmony patches, and scripted behaviour tied to your assembly **do not execute** on their machine.
- Anything that only lives in your code (not in CUCoreLib registries) is invisible to them.

So: **looks and registry-backed fields can sync; your C# logic does not.**

### State (runtime snapshots and messages)

**State** is "what changed after everyone loaded in": quest flags, your custom counters, minigame progress, one-off building states, and so on.

That does **not** magically replicate. You either:

- Use **`RegisterSyncModule`** to ship a JSON snapshot on join (and refresh when needed), or
- Send **`MultiplayerApi` messages** for events, or
- Use **`Apply` / `ApplyAbsolute`** for supported body and limb fields.

Together itself already syncs vanilla entities (items on ground, bodies, many building health values). CUCoreLib adds the mod-specific registry and helper APIs on top.

## Together version pairing

CUCoreLib releases track specific Together versions (see their GitHub releases). If versions mismatch, you may get load errors or missing API bridges.

Practical rule for modders:

- Pin **Together** and **CUCoreLib** versions your mod was built against.
- Tell players the pair in your readme.
- Test join with **host has mod / client does not** and **both have mod** for every release.

## Mixing multiple mods

| Scenario | What usually happens |
|----------|-------------------------|
| Two mods register different items via CUCoreLib | Both registries merge on join if both are loaded on the host |
| Client missing a dependency mod | They may see content but not run logic (see above) |
| Two mods patch the same Harmony target | Load order wins; test together |
| Mod keeps private static state | You must sync it yourself |

There is no global mod sandbox. Respect namespaces on message channels (`yourmod.event`, not `shout`).

## When *not* to use automatic content sync

Stick to custom messages or sync modules when:

- You mutate game singletons Harmony-style without registering content.
- You store large procedural worlds per session.
- You need client-specific secrets or auth.
- You depend on timing that only exists in your patch.

## Related reading

- [Architecture](./architecture.md) (host authority, culling)
- [Modder guide](./modder-guide.md) (custom messages, samples)
- [Configuration](./configuration.md) (Together config file)