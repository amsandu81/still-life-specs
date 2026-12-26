---
status: approved
---

# Design brief: Still Life

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

## The one spatial moment
You sit at a small studio canvas on a wooden floor easel with your hands free for palette and brush, tap a glowing 3D mug, apple, or vase rising out of the easel, and tap the sun above it to see how light and shadow wrap around a rounded form. When you press "Start Painting", that 3D shape presses flat onto the canvas as three bold, high-contrast guides (emerald-mint Outline & Base, cool-cyan Shadow, and warm-gold Light) that soften hands-free to 45% transparency whenever you lean in to paint, so the contour stays clearly visible under your brush without glaring over your real paint.

## Why it belongs on glasses
- Uses: draws in the world, leaves your body free
- Why it's better than the phone or laptop version: Phone tracing apps make you prop a phone on a stand and look through a small flat screen while your hand works underneath. Cheap tabletop projectors cast the shadow of your own hand and brush right across the line you are trying to follow. Glasses keep both hands free, show in 3D why a shadow falls where it does before pressing it onto the canvas at real size with no hand shadow, and dim smoothly hands-free when you lean closer so you keep a clear guide without washing out your paint.

## Product or overlay
- Type: overlay: it responds to something real
- What the real version would sense: where a real hobby canvas sits on a studio easel in your room and how far back it tilts
- Stand-in for the preview: a full-height wooden A-frame floor easel anchored on the living-room floor, holding a 24 x 18 cm warm-ivory linen canvas above a wide wooden work shelf flanked by a wooden studio palette (with three paint dabs matched to the chosen object) on the left and a wooden paintbrush on a ceramic rest on the right, already placed in front of you when the Lens starts (default). Since Lens Studio's preview has no real hands, brush, or wet paint, leaning closer than 62 cm lifts the stand-in palette and sweeps the brush across the canvas to lay down each painting pass progressively (pausing if you lean back early and continuing from where it stopped when you lean in again, from bare linen, to pencil outline and base wash, to a soft shadow pass, to a finished three-tone study) and keeps that painted progress there when you step back, using high-density matte wood and mid-tone gouache strokes that stay visually solid instead of turning ghostly on the additive display (default).

## Where things live
- Where the user is looking during the main task: slightly down at the canvas on the floor easel in front of them, within comfortable arm's reach
- Floor easel, work shelf, palette, and brush: placed in the room 88 cm in front of you with the canvas center 6.5 cm below eye level, tilted back 15 degrees and turned 20 degrees toward your left so you see the 3D depth of the sculpture right away on launch. Two splayed front wooden legs, a rear support leg, and horizontal cross-braces anchor the easel down to the room floor (~140 cm below eye level), while the 24 x 18 cm canvas rests above a wide horizontal wooden work shelf with the palette resting on the left and the studio paintbrush resting on the right so the canvas, studio props, corner miniature, and bottom buttons all fit comfortably in view without clipping or blocking hand rays at 88 cm (default)
- 3D shape on the canvas (setup screen): rises 7 cm out of the center of the canvas (about 11 cm tall by 10 cm wide, with an 11.4 x 11.2 x 8.2 cm tap area (default)) and switches in place between Mug, Apple, and Vase. Warm gold lights the sunny side and cool cyan shades the shadow side and base shadow, keeping its brightness steady without flashing white as it presses flat
- Sun Orb and four symmetric light markers (setup screen): slides along a faint 18.4 cm arc about 3 cm above the top edge of the canvas across four symmetric ring markers that skip dead-center front light so every stop casts a clear form and base shadow: Far-Left, Upper-Left (default), Upper-Right, and Far-Right (4.2 x 4.0 cm tap area on the Sun Orb and 3.8 x 3.6 cm tap areas on the unoccupied markers (default))
- Small 3D reference on the frame (painting steps 1 to 3): a quiet, non-interactive 5 cm miniature of your chosen 3D shape and sun position sitting on the top-left corner of the wooden easel frame (13.5 cm left and 10.5 cm up from canvas center (default)), out of the way of your brush so you can still see how light hits the 3D form while you paint
- Canvas guides (painting steps 1 to 3): sit flat on the 24 x 18 cm canvas surface and match the exact outline of the 3D shapes across all three objects and all four sun positions, using bold dark-cased strokes so they read crisply over the light linen canvas. Step 1 draws a bold luminous emerald-mint outline and inner landmark. Step 2 outlines the curved shadow inside the object (with curved ticks showing which way to curve your brush) plus the oval shadow under its base in bold cool cyan, leaving the inside empty and transparent so the glasses do not shine light over the area you are painting dark. Step 3 marks the bright highlight on the sunny side in bold warm gold
- Bottom easel ledge controls: sit on the 27 cm wooden tray just below the canvas. On the setup screen, one centered 16 x 5 cm "Start Painting" button rests on the ledge. During Steps 1 to 3, a clear 26 x 3.4 cm step label ("1/3 - Outline & Base" with a 1.4 cm base-color dot, "2/3 - Shadow", "3/3 - Light") sits above an 11 x 5 cm "Back" button on the left and a 14 x 5 cm next-action button on the right with a 2.0 cm gap between them (default)

## Hands and input
- Pick a 3D shape (setup screen): pinch the 3D shape on the canvas to cycle through Mug, Apple, and Vase in place
- Change light direction (setup screen): pinch any unoccupied ring marker along the arc above the canvas to move the Sun Orb directly to that position, or pinch the Sun Orb itself to step sequentially through Far-Left, Upper-Left, Upper-Right, and Far-Right
- Move through the painting steps: pinch "Start Painting" to press the 3D shape flat onto the canvas and begin Step 1, then use the two wide bottom buttons ("Back" on the left; "Next: Shadow" on Step 1, "Next: Light" on Step 2, "Finish" on Step 3, and "Paint Another" when done) so you move step by step without menus or accidental resets
- Hands-free fade while painting: lean toward the canvas and lean back (WASD in preview, based on the 3D distance from your head to the center of the canvas (default)) without touching anything
- Targets are big and highlight when aimed at.
- Voice (if any) and the button that does the same job: none (every control uses large single-hand pinch targets that work with a mouse click from 88 cm in preview)

## When things show
- 3D shape and Sun Orb: show on launch; hide when you pinch "Start Painting" as the 3D shape presses smoothly flat onto the canvas over 350 ms (default)
- Small 5 cm corner miniature and step label: show at full brightness during Steps 1 to 3 from 75 cm or farther, dim to 40% inside 62 cm, and hide when you press "Finish" (default)
- Step 1 ("1/3 - Outline & Base"), Step 2 ("2/3 - Shadow"), and Step 3 ("3/3 - Light") guides: show at full 100% brightness from 75 cm or farther, dim smoothly to 45% transparency once you lean inside 62 cm painting reach (keeping the contour clearly visible under your brush without glaring over your paint, accompanied by 25% corner registration ticks) while the stand-in palette and brush progressively lay down that step's painted layer on the stand-in canvas (pausing if you lean back early, resuming from where it stopped when you lean in again, and holding quietly aside once finished), and return to 100% brightness when you step back past 75 cm with your painted progress still on the canvas (default)
- Finished view ("Finish"): hides all AR guides and the corner miniature so you see the completed three-tone study on its own; the stand-in canvas resets to bare linen only when you press "Paint Another" or change the shape or sun on the setup screen
- If something needs attention out of view: none

## Done criteria
Each one can be checked in Lens Studio's preview.
1. When Interactive Preview opens, the 20-degree angled wooden floor easel (anchored to the floor below with its work shelf, 24 x 18 cm canvas, resting palette, and paintbrush), the lit 3D Mug (warm gold on the sunny side, cool cyan on the shaded side), the Sun Orb on its four-marker arc above it, and "Start Painting" are all visible without clipping. Clicking the 3D shape cycles through Mug, Apple, and Vase (updating the palette dabs), clicking an unoccupied light marker moves the Sun Orb directly to that marker, and clicking the Sun Orb cycles sequentially through the four symmetric sun stops with matching 3D light and shadow changes.
2. Clicking "Start Painting" hides the Sun Orb, presses the 3D shape flat onto the canvas in 350 ms without flashing white into "1/3 - Outline & Base" (bold emerald-mint outline and 1.4 cm base-color dot), places the 5 cm 3D miniature on the top-left frame corner, and shows "Back" and "Next: Shadow".
3. Clicking "Next: Shadow" shows "2/3 - Shadow" (bold cool-cyan shadow border with curved brush-direction ticks inside the shape plus the oval base shadow border, both empty and transparent inside and matched to the chosen shape and sun position). Clicking "Next: Light" shows "3/3 - Light" (bold warm-gold highlight marks on the sunny side).
4. Moving closer than 62 cm to the canvas with W dims the active AR guide smoothly from 100% down to a clearly visible 45% transparency across Steps 1 to 3 (never disappearing to 0% while painting) and animates the stand-in palette and brush to paint that step's pass progressively onto the stand-in canvas (pausing if you step back early and continuing from where it left off when you lean in again). Stepping back past 75 cm with S rests the brush and restores the AR guide to 100% while keeping the painted layers on the canvas.
5. Clicking "Finish" on Step 3 clears all AR guides and the 5 cm corner miniature to reveal the solid completed three-tone painting with no dark areas turning invisible, and clicking "Paint Another" resets the canvas to bare linen and returns to the 3D setup screen.

## Out of scope
- Automatic camera detection, tracking, or manual corner calibration of a real physical canvas in this preview build.
- Freehand virtual drawing with the mouse or hand ray, interactive color-mixing menus, stroke scoring, or multi-screen lessons.
- Freeform 3D drag-and-drop placement, tool-mode menus, or voice commands.
- Uploading or generating custom 3D still-life objects from a laptop browser over cloud sync (left for future Wi-Fi glasses so this preview build stays self-contained and small).

## Risks and open questions
- In preview, the 24 x 18 cm canvas on the easel is already placed in front of you at launch; snapping or tracking onto a real hobby canvas in your room can only be tested on physical SPECS glasses (feel unproven; 3D-to-canvas guide projection is logic proven in preview).
- Leaving out-of-view guidance set to "none" keeps the narrow view clean, assuming the real wooden easel on your table makes it obvious where to look back (feel unproven on physical glasses).
- Exact lean-in fade distances (48 cm close pencil check and 62 cm brush reach), real hand and brush occlusion, and guide brightness over real wet acrylic or watercolor paint under room lighting can only be tuned on physical SPECS glasses (the wooden board, palette, and moving paintbrush are preview stand-ins: feel unproven on hardware; 3D-to-canvas projection and distance fade logic are logic proven in preview).

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
