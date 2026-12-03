# Modder guide

This guide bridges **Casualties: Together** (sessions, culling, host authority) and **CUCoreLib** (content registration, multiplayer helpers). Read [Architecture](./architecture.md) and [Compatibility](./compatibility.md) first if terms like "parked body" or "content sync" are new.

Official CUCoreLib API reference (online):

- [Multiplayer sync](https://cucorelib.jimmyking.dev/docs/multi-mod-compatibility/)

## Mental model

1. **Register content** in CUCoreLib (items, liquids, etc.).
2. **Let Together move entities** once they exist in the world.
3. **Route gameplay changes through the host** (`MultiplayerApi.Apply`, server handlers, sync modules).
4. **Use messages** for anything that is not already covered.

Single-player mods often "just work" on the host.   
But that's the problem. They *just* work on the host.

## Custom messages

`MultiplayerApi` (namespace `CUCoreLib.Networking`) is a small event bus on top of Together. You pick a **channel name** (string) and a **payload** (string, number, or `JObject`).

### Rules of thumb

- Namespace channels: `yourmod.action`, not `attack`.
- Register handlers once in `Awake` (plugin startup).
- Prefer `BroadcastEverywhere` for cosmetic or UI events everyone should see.
- Prefer `SendToServer` **/** `RegisterServerHandler` when the host must validate.
- In single-player, `BroadcastEverywhere` usually just invokes your handler locally. Write one code path.
- **Never** call `FindObjectsOfType` (or similar full-scene searches) in tight loops, especially during gameplay. Use it once at the top of a layer to find what you need, cache it, and reuse the reference.

### Send and receive matrix (short)

| Send API | Who receives |
|----------|----------------|
| `BroadcastEverywhere` | Everyone, including sender |
| `BroadcastToPeer` | One client, from anyone |
| `SendToServer` / `RequestServer` | Host (`RequestServer` expects a reply) |
| `SendToClient` / `Broadcast` (from host) | One or all clients |

| Register API | Who runs the handler |
|--------------|----------------------|
| `RegisterHandler` | Everyone |
| `RegisterServerHandler` | Host only |
| `RegisterClientHandler` | Clients only |

Full tables live on the [CUCoreLib multiplayer page](https://cucorelib.jimmyking.dev/docs/multi-mod-compatibility/).

### Minimal alert example

```csharp
using CUCoreLib.Helpers;
using CUCoreLib.Networking;

public static class ShoutAlert
{
    // Call once when your plugin loads
    public static void Register()
    {
        MultiplayerApi.RegisterHandler("mymod.shout", payload =>
        {
            // Everyone shows the same alert
            CUCoreUtils.ShowAlert((string)payload);
        });
    }

    public static void Shout(string text)
    {
        MultiplayerApi.BroadcastEverywhere("mymod.shout", text);
    }
}
```

### Host-validated request example

Use this when a client asks "may I do X?" and only the host knows the answer.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;

public static class UnlockGate
{
    public static void Register()
    {
        MultiplayerApi.RegisterServerHandler("mymod.is-unlocked", request =>
        {
            string feature = (string)request["feature"];
            bool ok = MyModState.IsUnlocked(feature);
            return new JObject { ["unlocked"] = ok };
        });
    }

    public static void AskClient(string feature, System.Action<bool> onAnswer)
    {
        MultiplayerApi.RequestServer(
            "mymod.is-unlocked",
            new JObject { ["feature"] = feature },
            response =>
            {
                bool unlocked = (bool?)response?["unlocked"] ?? false;
                onAnswer(unlocked);
            });
    }
}
```

### When to use sync modules instead

Messages are for **events**. `RegisterSyncModule` is for **bulk state** someone needs on join. Capture JSON on the host, apply on client:

```csharp
MultiplayerApi.RegisterSyncModule(
    "mymod.markers",
    () => MarkerStore.ToJson(),
    json => MarkerStore.FromJson(json));
```

If it changes mid-session, host calls `MultiplayerApi.BroadcastSnapshot()`.

## Samples (These docs are WIP and samples have not been rigorously tested yet)

The samples below are teaching sketches. Namespaces, item ids, and attack hooks must match **your** registration code. They assume a reference to **Together** (`using Together;`) for helpers such as `GetNetBody()` and `NetBody.TryGetNetBodyFromId`. Body network ids are `ushort` values (`knetid`); use `body.GetNetBody().netId.id` in payloads, not a nonexistent `NetBody.id`. Item references use `item.TryGetSyncInfo` (Together) or `NetObjectRegistry.TryGetSyncInfo` and `SyncInfo.syncId`, not `item.syncInfo`. Always test host-only, client-only, and host+client without your mod on one peer.

### Sample 1: Custom item melee attack (host applies damage)

Your mod adds a melee weapon. The attacking player presses use. Clients tell the host who was hit. The host applies damage so everyone stays consistent.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;
using UnityEngine;

public static class StunBatNetwork
{
    const string ChannelHit = "mymod.stunbat.hit";

    public static void Register()
    {
        // Everyone plays sound / VFX when a hit is approved
        MultiplayerApi.RegisterHandler(ChannelHit, OnHitApproved);

        // Only the host validates range and applies health changes
        MultiplayerApi.RegisterServerHandler(ChannelHit + ".request", OnHitRequest);
    }

    static void OnHitRequest(JToken request)
    {
        // Host reads who swung and who they claim they hit
        uint attackerId = (uint)request["attacker"];
        uint targetBodyNetId = (uint)request["target"];

        if (!TryGetBodies(attackerId, targetBodyNetId, out Body attacker, out Body target))
            return null;

        if (!IsInMeleeRange(attacker, target))
            return null; // silently ignore bad hits

        // Host-authoritative health tweak (brain damage example)
        MultiplayerApi.Apply(target, "brainHealth", -15f);

        // Everyone (including host) plays effects; damage already applied above
        MultiplayerApi.BroadcastEverywhere(ChannelHit, new JObject
        {
            ["target"] = targetBodyNetId,
            ["attacker"] = attackerId
        });

        return new JObject { ["ok"] = true };
    }

    static void OnHitApproved(JToken payload)
    {
        // Clients run local VFX only; damage already applied on host path
        PlayStunVfx((uint)payload["target"]);
    }

  // Called from your item's local use code when player clicks
    public static void ClientReportHit(Body attacker, Body target)
    {
        if (!MultiplayerApi.IsRunning)
        {
            // Single-player: apply immediately
            MultiplayerApi.Apply(target, "brainHealth", -15f);
            PlayStunVfx(target.GetNetBody().netId.id);
            return;
        }

        if (MultiplayerApi.IsClient)
        {
            MultiplayerApi.SendToServer(ChannelHit + ".request", new JObject
            {
                ["attacker"] = attacker.GetNetBody().netId.id,
                ["target"] = target.GetNetBody().netId.id
            });
        }
        else if (MultiplayerApi.IsHost)
        {
            OnHitRequest(new JObject
            {
                ["attacker"] = attacker.GetNetBody().netId.id,
                ["target"] = target.GetNetBody().netId.id
            });
        }
    }

    static bool TryGetBodies(uint attackerId, uint targetId, out Body attacker, out Body target)
    {
        attacker = target = null;
        // Resolve NetBody -> Body using your project's helpers
        return false; // implement with Together APIs in your mod
    }

    static bool IsInMeleeRange(Body a, Body b) => Vector2.Distance(a.transform.position, b.transform.position) < 2.5f;
    static void PlayStunVfx(uint targetNetId) { /* particles, sound */ }
}
```

**Takeaway:** clients **request**, host **applies** with `MultiplayerApi.Apply`, then **broadcasts** cosmetics.

### Sample 2: Custom liquid drinking effect

**Y**ou registered a custom drink in CUCoreLib. When a player drinks, you want a custom moodle or energy spike. Drinking already routes through body logic; you add a networked follow-up.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;

public static class GlowJuiceDrink
{
    const string Channel = "mymod.glowjuice.drank";

    public static void Register()
    {
        MultiplayerApi.RegisterServerHandler(Channel, OnServerDrink);
        MultiplayerApi.RegisterHandler(Channel + ".fx", OnEveryoneFx);
    }

    // Call from your liquid's use handler after the game accepted the drink locally
    public static void NotifyDrank(Body body, string liquidId)
    {
        if (liquidId != "mymod.glow_juice")
            return;

        var payload = new JObject
        {
            ["bodyNetId"] = body.GetNetBody().netId.id,
            ["liquid"] = liquidId
        };

        if (!MultiplayerApi.IsRunning)
        {
            ApplyEffect(body);
            return;
        }

        if (MultiplayerApi.IsClient)
            MultiplayerApi.SendToServer(Channel, payload);
        else
            OnServerDrink(payload);
    }

    static JToken OnServerDrink(JToken request)
    {
        if (!TryResolveBody((uint)request["bodyNetId"], out Body body))
            return null;

        // Host sets authoritative numbers (public float fields on Body; thirst is not "hydration")
        MultiplayerApi.Apply(body, "energy", 25f);
        MultiplayerApi.Apply(body, "thirst", -10f);

        MultiplayerApi.BroadcastEverywhere(Channel + ".fx", request);
        return new JObject { ["ok"] = true };
    }

    static void OnEveryoneFx(JToken payload)
    {
        if (TryResolveBody((uint)payload["bodyNetId"], out Body body))
            PlayDrinkSparkles(body);
    }

    static void ApplyEffect(Body body)
    {
        body.energy += 25f;
        body.thirst -= 10f;
        PlayDrinkSparkles(body);
    }

    static bool TryResolveBody(uint netId, out Body body) { body = null; return false; }
    static void PlayDrinkSparkles(Body body) { }
}
```

**Takeaway:** register the **liquid content** in CUCoreLib so everyone sees the drink. Use messages for **custom on-drink bonuses** that are not automatic.

### Sample 3: Projectile changes player health

Your mod fires a custom bullet. On impact, apply limb or body damage through the host.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;
using UnityEngine;

public static class FoamDartHit
{
    const string Channel = "mymod.foamdart.impact";

    public static void Register()
    {
        MultiplayerApi.RegisterServerHandler(Channel, OnImpactServer);
    }

    // Call when your projectile collider hits a body (usually on shooting client first)
    public static void ReportImpact(Body shooter, Body victim, Vector2 hitPoint, int limbIndex)
    {
        var msg = new JObject
        {
            ["shooter"] = shooter.GetNetBody().netId.id,
            ["victim"] = victim.GetNetBody().netId.id,
            ["limb"] = limbIndex,
            ["x"] = hitPoint.x,
            ["y"] = hitPoint.y
        };

        if (!MultiplayerApi.IsRunning)
        {
            ApplyImpact(victim, limbIndex);
            return;
        }

        if (MultiplayerApi.IsClient)
            MultiplayerApi.SendToServer(Channel, msg);
        else
            OnImpactServer(msg);
    }

    static JToken OnImpactServer(JToken request)
    {
        if (!TryResolve((uint)request["victim"], (int)request["limb"], out Body victim, out Limb limb))
            return null;

        // Small bleed, short stun via health fields that MultiplayerApi supports
        MultiplayerApi.Apply(limb, "bleedAmount", 0.4f);
        MultiplayerApi.Apply(victim, "stamina", -20f);

        MultiplayerApi.BroadcastEverywhere(Channel + ".fx", request);
        return new JObject { ["ok"] = true };
    }

    static void ApplyImpact(Body victim, int limbIndex)
    {
        Limb limb = victim.limbs[limbIndex];
        limb.bleedAmount += 0.4f;
        victim.stamina -= 20f;
    }

    static bool TryResolve(uint victimId, int limbIndex, out Body victim, out Limb limb)
    {
        victim = null; limb = null; return false;
    }
}
```

**Takeaway:** projectiles should report **impact events**, to ensure position desync on the host between players doesn't cause "fake hits".

### Sample 4: Custom item data (extra fields on an item)

**Y**our item stores charge in CUCoreLib **CustomData**. Registry sync shares the type; runtime charge changes need a host broadcast.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;

public static class BatteryPackSync
{
    const string Channel = "mymod.battery.charge";

    public static void Register()
    {
        MultiplayerApi.RegisterServerHandler(Channel, OnSetCharge);
        MultiplayerApi.RegisterHandler(Channel + ".push", OnClientPush);
    }

    public static void HostSetCharge(Item item, float charge)
    {
        if (!item.TryGetSyncInfo(out SyncInfo si) || si == null)
            return;

        var msg = new JObject
        {
            ["syncId"] = si.syncId.id,
            ["charge"] = charge
        };

        if (!MultiplayerApi.IsRunning)
        {
            MyBatteryData.Set(item, charge);
            return;
        }

        if (MultiplayerApi.IsHost)
        {
            MyBatteryData.Set(item, charge);
            MultiplayerApi.BroadcastEverywhere(Channel + ".push", msg);
        }
        else
        {
            MultiplayerApi.SendToServer(Channel, msg);
        }
    }

    static JToken OnSetCharge(JToken request)
    {
        if (!TryItem((ushort)request["syncId"], out Item item))
            return null;

        float charge = (float)request["charge"];
        MyBatteryData.Set(item, charge);
        MultiplayerApi.BroadcastEverywhere(Channel + ".push", request);
        return new JObject { ["ok"] = true };
    }

    static void OnClientPush(JToken payload)
    {
        if (TryItem((ushort)payload["syncId"], out Item item))
            MyBatteryData.Set(item, (float)payload["charge"]);
    }

    static bool TryItem(ushort syncId, out Item item)
    {
        item = null;
        if (!NetObjectRegistry.TryGetSyncInfo((knetid)syncId, out SyncInfo si) || si?.item == null)
            return false;
        item = si.item;
        return true;
    }
}

// Pseudocode wrapper around CUCoreLib custom data attachment
static class MyBatteryData
{
    public static void Set(Item item, float charge) { /* write CustomData field */ }
}
```

**Takeaway:** **definitions** sync on join; **runtime fields** need your own messages or snapshots.

### Sample 5: Custom enemy (spawn, movement, contact damage)

You built a hostile from scratch (prefab, movement, contact damage). The **host** spawns it and runs AI plus hit logic. Clients get the same synced world entity vanilla hostiles use: movement replicates with the entity; contact damage stays consistent when the host applies it.

**Prerequisites:** **Together** (`Net`, sync ids on world objects). Register the hostile as a **CUCoreLib building** so joiners get the definition (including **sprite** over the content snapshot). Your spawn AI and damage stay **host-only** in your plugin. Complex AI and enemies will probably need both host/client to have the plugin. See [Compatibility](./compatibility.md).

The sketch has three parts you wire to your real prefab id:

1. `CustomEnemyFactory`: host creates the world object (CUCoreLib building spawn) so Together assigns a `SyncInfo`.
2. `CustomEnemyController`: lives on the prefab; only the host (or single-player) runs movement and contact damage.
3. `CustomEnemySpawn`: optional client request + cosmetic broadcast; call `Register()` once at plugin load.

```csharp
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;
using UnityEngine;

// --- Part 1: creation (your CUCoreLib building id goes here) ------------------

static class CustomEnemyFactory
{
    const string BuildingId = "mymod.custom_enemy";

    public static GameObject SpawnHostOnly(Vector2 position)
    {
        if (Net.IsRunning && !Net.IsServer)
            return null;

        // Use BuildingEntityRegistry.Place / your registry helper.
        // Returned object should already be net-registered with SyncInfo on the host.
        return null;
    }

    public static void SpawnLocal(Vector2 position)
    {
        // Single-player: same prefab path without SendToServer.
        SpawnHostOnly(position);
    }
}

// --- Part 2: behaviour on the hostile prefab ---------------------------------

// Attach to the building instance after CUCoreLib creates it.
// Clients keep the component for prefab parity but must not simulate.
public class CustomEnemyController : MonoBehaviour
{
    Rigidbody2D _rb;
    float _touchCooldown;

    void Awake() => _rb = GetComponent<Rigidbody2D>();

    void FixedUpdate()
    {
        // Multiplayer clients are viewers: Together replicates transform from the host copy.
        if (Net.IsRunning && !Net.IsServer)
            return;

        TickHost();
    }

    void TickHost()
    {
        // Replace with your AI. Pick targets on a slow timer, not every physics step.
        if (_cachedTarget == null)
            RefreshTarget();

        if (_cachedTarget != null)
            _rb.velocity = ((Vector2)_cachedTarget.position - _rb.position).normalized * 3f;
    }

    Body _cachedTarget;

    void RefreshTarget()
    {
        // e.g. nearest player from a list you built when the layer loaded
    }

    void OnTriggerStay2D(Collider2D other)
    {
        // Same rule as movement: only the authority peer applies gameplay damage.
        if (Net.IsRunning && !Net.IsServer)
            return;

        if (_touchCooldown > 0f)
            return;

        if (!other.TryGetComponent(out Limb limb) || limb.body == null)
            return;

        _touchCooldown = 0.5f;

        // Host applies; health fields replicate through normal Together / CUCore paths.
        MultiplayerApi.Apply(limb, "bleedAmount", 0.25f);
    }

    void Update()
    {
        if (_touchCooldown > 0f)
            _touchCooldown -= Time.deltaTime;
    }
}

// --- Part 3: who may spawn, and optional spawn VFX ----------------------------

public static class CustomEnemySpawn
{
    const string Channel = "mymod.customenemy.spawned";

    // Plugin Awake:
    //   CustomEnemySpawn.Register();
    public static void Register()
    {
        // Everyone can play particles/sound when the host announces a new spawn.
        MultiplayerApi.RegisterHandler(Channel, payload =>
        {
            PlaySpawnFx((ushort)payload["syncId"]);
        });

        // Clients ask the host to create the entity; host never trusts client Instantiate.
        MultiplayerApi.RegisterServerHandler("mymod.customenemy.spawn.request", request =>
        {
            var pos = new Vector2((float)request["x"], (float)request["y"]);
            SpawnOnHost(pos);
            return new JObject { ["ok"] = true };
        });
    }

    // Cheats, world events, or your building's spawn callback.
    public static void SpawnAt(Vector2 position)
    {
        if (!Net.IsRunning)
        {
            CustomEnemyFactory.SpawnLocal(position);
            return;
        }

        if (!Net.IsServer)
        {
            MultiplayerApi.SendToServer("mymod.customenemy.spawn.request",
                new JObject { ["x"] = position.x, ["y"] = position.y });
            return;
        }

        SpawnOnHost(position);
    }

    static void SpawnOnHost(Vector2 position)
    {
        GameObject go = CustomEnemyFactory.SpawnHostOnly(position);
        if (go == null)
            return;

        // Need syncId for VFX lookup and for debugging "which entity just appeared".
        if (!NetObjectRegistry.TryGetSyncInfo(go, out SyncInfo si) || si == null)
            return;

        MultiplayerApi.BroadcastEverywhere(Channel, new JObject
        {
            ["syncId"] = si.syncId.id,
            ["x"] = position.x,
            ["y"] = position.y
        });
    }

    static void PlaySpawnFx(ushort syncId)
    {
        // Resolve go from syncId if you want world-locked particles.
    }
}
```

**Movement and contact:** Drive motion and overlap checks on the **host** only. Together already syncs the entity's transform for clients; you do not need a per-frame position channel. Apply damage from host contact the same way as Samples 1 and 3 (`MultiplayerApi.Apply` on limbs/bodies).

**Late join:** Host-owned entities already in the world stream to joining clients. Extra mod state (phase, aggro) needs `RegisterSyncModule` or a one-shot message after load.

**Common mistakes:**

- `Instantiate` on a client (duplicates or invisible peers).
- AI or contact damage on every peer. No need! Host simulates for everyone.
- `FindObjectsOfType` every frame for targets (see [Rules of thumb](#rules-of-thumb)).

### Sample 6: List players and lower one mood

The living players are already on `ScavPlayer.AllLivingPlayers`. Return a copy so your code does not edit Together's list. Mood is `Body.happiness`. The medical sync already carries that field, so the host writes it with `MultiplayerApi.Apply` and the other machines follow.

```csharp
using System.Collections.Generic;
using CUCoreLib.Networking;
using Newtonsoft.Json.Linq;
using Together;

public static class MoodDesk
{
    const string Channel = "mymod.mood.lower";

    public static void Register()
    {
        MultiplayerApi.RegisterServerHandler(Channel, OnLower);
    }

    // A copy of the players who are currently alive.
    public static List<ScavPlayer> LivingPlayers()
    {
        return new List<ScavPlayer>(ScavPlayer.AllLivingPlayers);
    }

    public static ScavPlayer FindLiving(string name)
    {
        foreach (ScavPlayer player in ScavPlayer.AllLivingPlayers)
        {
            if (player != null && player.playerName == name)
                return player;
        }
        return null;
    }

    // Call from a button or console command. The host applies the mood change.
    public static void LowerMood(string playerName)
    {
        if (!MultiplayerApi.IsRunning || MultiplayerApi.IsHost)
        {
            ScavPlayer player = FindLiving(playerName);
            if (player != null && player.body != null)
                MultiplayerApi.Apply(player.body, "happiness", -10f);
            return;
        }

        MultiplayerApi.SendToServer(Channel, new JObject { ["name"] = playerName });
    }

    static JToken OnLower(JToken request)
    {
        ScavPlayer player = FindLiving((string)request["name"]);
        if (player == null || player.body == null)
            return new JObject { ["ok"] = false };

        MultiplayerApi.Apply(player.body, "happiness", -10f);
        return new JObject { ["ok"] = true };
    }
}
```

**Takeaway:** read the player list anywhere. Write mood on the host. `Apply` with `"happiness"` and `-10` is the ten-point drop, and the medical sync sends the new value out.

## Testing checklist

- [ ] Host + one client, both with your mod
- [ ] Host with mod, client without (visuals vs logic)
- [ ] Late join mid-session
- [ ] FarBody case: stand far apart, confirm damage still applies when you reunite

## Related reading

- [Compatibility](./compatibility.md)
- [Debugging](./debugging.md)
- [Configuration](./configuration.md)