# Compatibility

You should think of two 'audiences' when making multiplayer compatible mods. Players, and **other mod authors**. Please.  
This page focuses on **CUCoreLib** and how it cooperates with **Casualties: Together** in order to help alleviate mod incompatibilities.

## Start here for content mods

If you are making **new items, liquids, blocks, buildings, loot, or locale strings**, read the official CUCoreLib multiplayer page first:

**[Multiplayer sync (CUCoreLib docs)](https://cucorelib.jimmyking.dev/docs/multi-mod-compatibility/)**

That doc is the maintained reference for APIs and tables of what is actually networked.  
Our doc pages here explains how Together behaves underneath - overarching explanations for understanding and troubleshooting; CUCoreLib explains how **your mod** plugs into it, and how to mod in general. Great resource!!

### Why we recommend CUCoreLib for basic item mods

For "I added a syringe / container / food item" style mods, CUCoreLib is usually the path of least pain for the most gain:

1. You **register** the item once in code (sprites, stats, categories).
2. On join, the host pushes registry data to everyone automatically (the `items`, `liquids`, `locale`, and related modules).
3. When the item exists as a world entity, Together's normal entity sync can move it around like any other synced item.

You do **not** need to hand-write packets for "please spawn item id 42" unless you are doing something exotic.  
  
Boom, you're done!

If you skip CUCoreLib and only patch the game locally, other players will not share your definitions, and clients just won't see your content - and it could even cause desync and break MP if used in multiplayer!

## "They don't have my mod installed" (visual sync vs code sync)

This confuses people the first time, so here is the plain version.

CUCoreLib splits multiplayer into two groups: Content and State.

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

- Use `RegisterSyncModule` to ship a JSON snapshot on join (and refresh when needed), or
- Send `MultiplayerApi` **messages** for events, or
- Use `Apply` **/** `ApplyAbsolute` for supported body and limb fields.

Together itself already syncs vanilla entities (items on ground, bodies, many building health values). CUCoreLib adds the mod-specific registry and helper APIs on top.

## Mixing multiple mods

| Scenario                                        | What usually happens                                                                                                                   |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Two mods register different items via CUCoreLib | Both registries merge on join. Yay!                                                                                                    |
| Client missing a dependency mod. No CCL!        | They may see content but not run logic (see above)                                                                                     |
| Two mods patch the same Harmony target          | Load order wins; test together. Making an optimization mod? Test it against other popular optimization mods so they can work together! |
| Mod keeps private static state                  | You must sync it yourself                                                                                                              |

Respect namespaces on message channels (`yourmod.event`, not `shout`).

## Related reading

- [Architecture](./architecture.md) (host authority, culling)
- [Modder guide](./modder-guide.md) (custom messages, samples)
- [Configuration](./configuration.md) (Together config file)