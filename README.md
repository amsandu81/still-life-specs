# Still Life

I built **Still Life** for Snap SPECS to help beginners learn how light and shadow work when painting simple everyday objects. It is my entry for *Learn AR with SPECS (Round 3)*, built in Lens Studio 5.26 from the approved brief in [`devpost/design-brief.md`](devpost/design-brief.md).

## Why glasses

When you start painting still lifes, the hard part is turning 3D light on a rounded object into flat shapes on a canvas. Phone tracing apps force you to prop a phone on a stand and peer through a tiny screen while your hand works underneath. Cheap desk projectors cast the shadow of your own hand and brush right over the line you are trying to follow.

On AR glasses, both hands stay free for a palette and a brush. You sit at an easel, pinch a glowing 3D mug, apple, or vase floating out from the canvas, and move the sun around the arc above it to see where the shadow falls. Pressing **Start Painting** flattens that 3D shape onto the canvas as three simple steps:

1. **Outline and Base** in bright green, easy to see against white linen.
2. **Shadow** in light blue with curved brush hints, left hollow inside so the glasses do not shine light onto the dark paint you are adding.
3. **Light** in warm gold on the bright side.

A small 3D copy sits in the top-left corner of the easel frame while you paint. When you lean in close, the active guide dims automatically to about half brightness, leaving the contour visible without glaring over your paint. Step back to check your work and the guide brightens up again. Pressing **Finish** hides every overlay so you can look at the painting on its own.

## Try it in Lens Studio

1. Open `specs-ar-hackathon.esproj` in Lens Studio 5.26 or newer.
2. Switch the Preview panel to **Interactive** mode with **SPECS 27** and select the built-in **Evening Room** scene.
3. Left-click acts as a pinch:
   - Click the 3D shape on the canvas to cycle between the mug, apple, and vase.
   - Click any marker on the arc above the canvas to jump the sun there, or click the sun itself to step through all four positions.
   - Click **Start Painting** to begin Step 1, then use **Back**, **Next: Shadow**, **Next: Light**, **Finish**, and **Paint Another** along the bottom ledge.
4. Use **W** to lean closer and **S** to step back (and **A** / **D** or right-drag to look around the finished painting). Since Preview on a laptop has no real hands or wet paint, leaning in also animates a stand-in palette and paintbrush on the easel so each painted layer appears as you work. Step back partway with **S** to pause, then lean in again with **W** to pick up where you left off.

## Built with

Everything runs locally with no external servers or cloud APIs, and the project stays around 12.6 MB uncompressed across `Assets/` and `Packages/`, well under the 25 MB packaged Lens limit.

- Planned with the Devpost `plan-lens` skill (`devpost/design-brief.md`)
- Built in Lens Studio 5.26 using Snap CLAD skills and the Lens Studio MCP server
- Interaction Kit and UI Kit for hand-ray pinch targets and bottom easel buttons
- Custom 3D objects built in code for the floor easel, studio props, and glowing shapes, plus 2D guide textures and two quiet sound effects (`wood_tick.wav` and `linen_settle.wav`)
- Snap LEAF (`Leaf.lspkg`) for automated Preview tests and Node.js for offline logic tests

## Tests

All five done criteria from `devpost/design-brief.md` pass as automated LEAF tests in `Assets/Scripts/Tests/`:

- `c1_setup_forms_and_sun` (PASS): launch framing, switching shapes, jumping to a light marker, and stepping the sun through all four stops.
- `c2_start_painting_flatten_step1` (PASS): pressing **Start Painting** flattens the 3D shape into Step 1 and places the corner 3D reference.
- `c3_shadow_and_light_guides` (PASS): the chosen shape and light angle carry into the hollow blue shadow guide and gold highlight guide.
- `c4_hands_free_distance_fade_and_latch` (PASS): leaning in dims the guide without hiding it, stepping back pauses painting, leaning in again finishes the layer, and another lean-in after that keeps the brush parked aside.
- `c5_finish_and_paint_another_reset` (PASS): **Finish** clears all overlays and **Paint Another** resets back to bare linen.

To run them in Lens Studio, open the **LEAF** panel with the project loaded and run any scenario from the list.

The core state, distance fade, and guide math also have 16 offline unit tests (`16/16` passing). Run them with Node.js 22.18+:

```bash
node --test tests/still-life-logic.test.ts
```

## Preview vs. real glasses

I do not have physical SPECS glasses yet, so everything here was built and tested in Lens Studio Interactive Preview on a Mac.

- **Logic proven in Preview:** choosing shapes and light angles, flattening the 3D shape into aligned guides, hands-free dimming when leaning in or stepping back, and clearing or resetting the canvas.
- **Feel unproven without hardware:** detecting and locking onto a physical canvas on a studio easel (Preview uses a built-in floor easel, palette, and moving brush as stand-ins), seeing how guide brightness looks over wet paint under room lighting, judging hand and brush occlusion, checking neck and eye comfort over a 20-minute session, and single-hand pinch tracking while holding a brush.
