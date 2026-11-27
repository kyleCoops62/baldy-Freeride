// 37_sim_pace (v63, Kyle 11-27: "all the physics in the game including the skiing feel a little too fast ... more like a simulator").
// The physics are already real-world numbers (9.81 g, snow friction 0.03-0.05, body drag 0.22-0.62 m²); what read as fast is pacing:
// edges that bite almost at once, a body that snaps to each pose, spins that wind up quickly, skids that pivot fast, speed that builds
// with little resistance. SIM.pace (0 = the old arcade pace, 1 = full sim) slows each of those by its own share; settings group 'Sim pace'
// (registered in 50g_sim_pace_system). simF(k) = 1 - SIM[k]*SIM.pace is the multiplier the physics read.
const SIM_DEF={pace:0.6,edge:0.8,body:0.5,air:0.2,pivot:0.5,glide:0}; /* v75: glide 0 (extra snow resistance made the kicker run-ins, tuned on real friction, come up short; it barely slowed the build-up anyway) */
const SIM=sysStore('baldy.sim',SIM_DEF);
function simF(k){return Math.max(0.2,1-SIM[k]*SIM.pace);}
