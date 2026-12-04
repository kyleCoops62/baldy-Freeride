# v95 ragdoll design (Opus)
- New file src/js/61c_ragdoll.js: PBD/verlet particles, world space, stepped inside crashStep (240 Hz) when CRASH.rag=1; CRASH.rag=0 keeps the v31 rigid tumble.
- Particles: pelvis, chest, neck, head, shoulder L/R, elbow L/R, hand L/R, hip L/R, knee L/R, ankle L/R, ski tip L/R, ski tail L/R (20).
- Init from the drawn procedural rider points (R.pelvis/torso/headG, A.sh/el/wr, L.hip/knee/ankle, ski ends) through skier.matrixWorld; velocity = CB.v + CB.w x r (crashStart still computes the trip/spin).
- Constraints: bones exact length (drift <2%); rigid groups (pelvis+hips+chest base, shoulders+neck, ankle+tip+tail per ski); joint limits from docs/reports/v95/joint_limits.json: knee hinge (direction vs ski forward), hip cone in pelvis frame, spine cone + twist, neck cone, shoulder cone, elbow by distance, boot (shin vs ski) fwd/side.
- Collisions per particle sphere + bone midpoints: snow H(x,z) with friction (ski ends anisotropic), tree trunks (trees[] t[3]-scaled trunk radius) as vertical cylinders, rocks (ROCKG) as ellipsoids 0.8s x 0.5s centred groundY-0.22s.
- CB filled from particles each step (p = COM, v, q from pelvis/chest frame, w estimate) so eject, camera, getup keep working.
- Drawn body: skier frame = pelvis frame; poseRider then overwrite procedural points from particles in local frame; skis/bindings/feet objects from ski triangles; driveMix. Blend out at getup over CRASH.ragOut s.
- Replay: record particle positions per frame in 84 (check docs/reports/v95/crash_audit.md).
- API for the test: RAG {on,n,x,names,t,settled,settleT}, ragAudit() {under,boneDrift,jointViol,treePen,rockPen}.

## Status 12-04 03:35 UTC (paused for HQ restart)
- src/js/61c_ragdoll.js written + wired (61 crashStart/crashStep/crashBody/crashRest, 61b ragEject, 40 ragBlendOut, 84 ragReplay, 82 __game RAG/ragAudit). Builds. tests/node/ragdoll.mjs = Sonnet's test (copied from docs/reports/v95).
- Fixed: unposed rider at crash, skier far from S.pos at crash, collision push flags for velocity clamp.
- OPEN BUG: the joint iterations inject energy (debug tests/node/_dbg3.mjs: 'iters' phase +1.2M J over 300 steps). Body bounces/flies on the 30° lane and never settles. Suspects: ragLimit moves joint opposite (non-conservative with frames recomputed), ragKnee/ragTwist move without counterweight, block+limit fight. Next: measure energy per constraint type, make limits mass-weighted + soft (k<1), maybe skip limits on contact particles.
- RAG.dbg energy hooks in ragStep: remove before ship. Delete tests/node/_dbg*.mjs.
