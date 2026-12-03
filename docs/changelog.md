# 5.5.7 (unreleased) (See related PR: https://github.com/creaturefeaturelarry/casualties-together/pull/98 )

# 5.5.6 (Latest public)

Website updated with a save editor @ Save editor
You can pick chipped or unchipped at layer select now! And you can throw your friends with the push keybind.
The next update will contain cool new features instead of just fixes. Sorry!
Optimizations:

- Steam transport layer is now multithreaded! This probably won't crash anyone! Should prevent issues with bad connections locking up FPS.
- Overall network throughput for clients (and to a lesser extent, hosts), has been reduced by ~80%.
- Lots of fields (condition, health, rotation, etc), are now quantified. No more sending useless micro-updates every tick.
- Look direction / poses no longer freak out, especially while sitting or lying down.
- `SyncInfo` passes have been optimized to no longer include culled objects, dropping updates per frame from ~6k per client to a few hundred.
- Optimization bundled with MP has been updated to latest version of CPU Optimization, improving culling.
- Entities no longer get sent repeatedly, they are sent once and then checked again the next time they change, to avoid more network spam.
- Lots of culling changes related to player bodies, etc, to improve client FPS.
- Physics steps capped to 2 per frame, with prediction for clients that are hitting this cap (40ms+ frames would trigger this.. untested, good luck people on smart fridges)

Bugfixes:

- Dune clients getting incorrect XP amounts has been fixed.
- An odd issue with containers completely locking up either individual FPS or the entire layers simulation for everyone has been fixed. (Thanks, random nexus user)
- With regards to above, one failed sync write can no longer lock up the layer simulation tick.
- Face direction being server-sided for some reason has been fixed.
- Guards / turrets being broken have been fixed. Again.
- Stretched out sprites being present have been fixed. Again.
- Odd physics lag issues have been resolved.

Small test was conducted:
average FPS in 5.5.5:

- standing together in a group: 130fps
- fanned out across the world: 55fps

average FPS in 5.5.6:

- standing together in a group: 180fps
- fanned out across the world: 115fps

average client FPS improvement while:

- standing together in a group: +18%
- fanned out across the world: +116.5%

average host FPS improvement while:

- standing together in a group: +38.5%
- fanned out across the world: +109%

There is a known bug where cargo softlocks you in wwmr under unknown circumstances. Use `skiplayer` to fix this for now.