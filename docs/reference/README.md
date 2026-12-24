# Concept sketches

Two renders made to test the pitch for The Stationary Express. They are references for composition, colour and mood. They are not final art, and the art bible takes precedence over them once it exists.

| File | What it shows |
|---|---|
| `concept-thumbnail.png` | The selling image: a sunny train window in front, and the same land going over a wheel and home upside down. |
| `concept-window-view.png` | The view from inside the carriage, where the scenery must look like a real journey. |

## Worth keeping

- The contrast between the sunlit stage and the deep blue shed.
- Flat colour in three light steps, with grain only where light turns to shadow.
- Wheels that hold the strip by its edges, so scenery can pass between the two rims.
- Land that is recognisable upside down: sheep, roofs and trees read by silhouette alone.

## Known faults

- In the window view, the shed shows through the side windows. In the game the painted sky must cover everything a passenger can see.
- The carriage interior is one flat brown, and passengers are bare spheres and cones.
- The Flocker's bell and the Planter overlap when seen from the front.
- The stage hides most of the inverted run, which is where much of the late game happens.

## How the strip was drawn

The path of the strip is baked into a small data texture as position and tangent by arc length. Every vertex of the ground, and every instanced tree or sheep, stores its place along the strip. The vertex shader adds one offset per strip and looks up the path, so moving the land costs one uniform. The full scene took 59 draw calls at both 502 and 6,601 objects, shadow pass included. Triangles rose from 173,000 to 1.9 million, so an object cap and simpler distant models are needed. Frame rate was not measured, because the sketch ran on a software renderer.
