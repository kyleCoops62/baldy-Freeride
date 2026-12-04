// 37_sim_pace (v63, Kyle 11-27: "all the physics in the game including the skiing feel a little too fast ... more like a simulator").
// The physics are already real-world numbers (9.81 g, snow friction 0.03-0.05, body drag 0.22-0.62 m²); what read as fast is pacing:
// edges that bite almost at once, a body that snaps to each pose, spins that wind up quickly, skids that pivot fast, speed that builds
// with little resistance. SIM.pace (0 = the old arcade pace, 1 = full sim) slows each of those by its own share; settings group 'Sim pace'
// (registered in 50g_sim_pace_system). simF(k) = 1 - SIM[k]*SIM.pace is the multiplier the physics read.
const SIM_DEF={pace:0.6,edge:0.8,body:0.5,air:0.2,pivot:0.5,glide:0,slowFree:5,legs:0.1}; /* v75: glide 0 (extra snow resistance made the kicker run-ins, tuned on real friction, come up short; it barely slowed the build-up anyway) */
const SIM=sysStore('baldy.sim',SIM_DEF);
function simF(k){return Math.max(0.2,1-SIM[k]*SIM.pace);}
// v94 (Kyle's weak item "turning at walking speed feels too slow since Sim pace"; tests/node/slowturn.mjs failed since v63): sim pace is
// about how a heavy body and loaded edges react at speed. Standing and creeping you just step and pivot your skis round, so the pivot and
// edge pace fade out below SIM.slowFree m/s (none under half of it, full sim pace above it). slowFree 0 = sim pace at every speed.
if(SIM.slowFree==null)SIM.slowFree=SIM_DEF.slowFree; if(SIM.legs==null)SIM.legs=SIM_DEF.legs; /* v94: legs = the share of pace the turn flex/extend (40 fluidBody tT) gets */
function simSlow(k,speed){const f=simF(k), lo=SIM.slowFree*0.5, hi=SIM.slowFree; if(!(hi>0))return f; const t=Math.min(1,Math.max(0,(speed-lo)/(hi-lo))); return 1+(f-1)*t*t*(3-2*t);}
