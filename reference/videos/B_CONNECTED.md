# "Connected to the snow": what video B's narrator says, and how to build it

**Source:** video B narration (Jimmy Cruck on Jibbers, https://www.youtube.com/watch?v=RBqQ1jU90tU).

**What the narration does and doesn't contain:** it's a first-impressions review, not a technical breakdown. The narrator never explains *how* the game simulates edges, flex, pressure or sound. What he describes is the result and why it feels connected. So each rule below pairs his point (short quote + timestamp) with what the footage itself shows (frame-by-frame numbers from `VIDEO_NOTES.md`). That pairing is what turns it into something we can build.

## His points, and the rule each one becomes

### 1. No gliding: the skier must not float over the terrain (1:09–1:25)
> "your character kind of glides over the mountain" (1:15)
- **What he means:** in arcade games the skier slides over the surface, and invisible assistance smooths everything, so the skier doesn't feel attached to the snow.
- **Footage:** the skis stay seated in the snow, with a groove and spray, through every carve and landing; there's never visible air under the skis while riding.
- **Rule:** the skis are always in contact on the ground, or clearly in the air. Never hovering in between. Draw the skis slightly *into* the snow, with a contact shadow, tracks, and spray proportional to edge angle and speed.

### 2. The skier, the skis and the terrain react together (0:54–1:03)
> "The skier, the skis, and the terrain all react together" (0:54)
- **Footage:** bumps move the knees and hips. Compressions push the body down and rollers lift it. The upper body stays quieter than the legs.
- **Rule:** terrain curvature drives the leg springs. Concave ground compresses, convex ground extends, and the upper body is damped relative to the legs, so the legs absorb and the torso stays stable. Ski flex and edge angle respond to load, not to button presses.

### 3. Body movement, not triggered animations (0:42–0:52, 3:34–3:38)
> "instead of just triggering animations" (0:46)
> "tricks come from movement and timing" (3:34)
- **Footage:** a ≈0.5 s wind-up (arms swing across, a crouch) before every spin or butter, a pop released at the lip, and arms tucked to spin faster.
- **Rule:** spins and flips come from wind-up plus release timing, with rotation speed set by body shape (tucked is faster, open is slower). No fixed trick animations. The pose is the physics state made visible.

### 4. The skis react to the ground, and landings matter (3:29–3:34)
> "The skis react to the ground, landings matter" (3:32)
- **Footage:** landings compress the hips by ⅓–½ of standing height for 0.2–0.3 s, with a spray burst whose size follows the impact. A bad angle slides out or ejects the skis. You're carving again within ≈0.5 s after a clean landing.
- **Rule:** the landing result depends on the angle between the skis and the slope, plus the impact speed. Clean landings get a strong but short absorb and spray. Off-angle landings get a skid, a butter-out, or a crash. No auto-straightening to the slope beyond a small assist window.

### 5. It feels alive: you can see the physics working (1:25–1:31)
> "everything feels more alive. You can actually see the physics working" (1:25)
- **Footage:** constant small balance wobbles on rails, ski flex on hard turns, snow spray and tracks.
- **Rule:** keep small, visible secondary motion that's always running: balance wobble on rails, ski flex under load, spray and tracks, slight arm counter-motion in turns. Never a frozen pose.

### 6. Minimal hidden assistance (1:17–1:19, 3:38–3:45)
> "the game helps you a lot in the background" (1:17), said of *other* games
- **Rule:** keep landing and rotation assists small and visible as settings, defaulting low for "pro" feel. This is what Kyle already wants: every assist is a slider.

### 7. Ease the first hours, not the physics (2:20–3:10, 4:20–4:30)
- **His suggestion:** a better tutorial, beginner-friendly slopes, clear control explanations, and early challenges that teach one thing at a time.
- **Rule for Baldy Freeride:** keep the connected physics, but add onboarding. A short "carve / pop / land" tutorial on Dollar Mountain's beginner area, an optional assist preset for newcomers, and step-by-step early goals in the career phone.

### 8. Clip potential (4:35–5:02)
- **His point:** clean runs look like real ski edits, and people grind one line and use replays.
- **Rule:** a replay camera and MP4 clips (roadmap step 7) matter for this feel. Make clean lines look good on replay.

## Numbers to go with the rules (from the footage, see VIDEO_NOTES.md)
- Carve cycle ≈1.0–1.2 s, edge change ≈0.25 s
- Pre-load ≈0.5 s, pop at the lip
- Park spin ≈360–450°/s; big-air flips ≈180–300°/s
- Landing absorb: hips drop ⅓–½ of standing height for 0.2–0.3 s, ≈0.5 s back to carving
- Chase cam ≈6–8 m back, 2–3 m up, FOV 75–80°, no roll, ≈0.25 s yaw lag
