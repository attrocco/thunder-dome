# Changelog

What changed in each version of Thunder Dome.

## 1.2.0 alpha (December 2026)

### Drawing and shapes

- Edit Mode, like editing shapes in Blender. Select a pen shape, box, cylinder, sphere, cone or pyramid and press Tab. Pick vertices, edges or faces (1, 2, 3), click or drag a box to select, and use G, R and S to move, rotate and scale with X, Y or Z axis locks, typed numbers and Ctrl snapping. E extrudes, X deletes, W subdivides, M merges, F fills a face and Alt+N flips normals.
- The pen works in the 3D view: draw on the floor in perspective, give every point its own height, and edit points right on the shape.
- A Curvature pen without handles for the 2D workspace, a vector panel with numeric X/Y for every point, and live point editing with no separate window.
- Transform frames with resize and rotate handles in 2D and 3D, plus height, width and depth for any object. Worlds can be rectangular.
- Top, Front and Right views with an XYZ gizmo, levels for several storeys, and real outlines in the 2D grid.

### Characters and controls

- All 20 characters remade as realistic people, with facial expressions, mouth movement while speaking, new boots and hair, and a looser walk. Characters turn toward the direction they walk.
- Smoother mouse look that works without clicking, a pause menu with controls, and controller support for 3D scenes and menus.
- Objects can have several interactions that stack, including knock over. Lifts carry the player, and motion presets cover moves, turns and doors.
- Real physics for objects: they roll, tumble, stack and slide, with weight and friction.

### Interface

- A neutral dark grey theme with PANTONE 3517 C red (#BA0020), in the app, the splash screen and the installer.
- A paged What's new window, scenes shown as soft boxes in the node map, mouse wheel zoom toward the cursor, a bigger sample project, and a new .tdome file icon.

### Agents

- A local MCP server (`desktop/src/mcp`) lets an AI client such as Claude Desktop or Claude Code build and edit .tdome projects. It runs on your machine and needs no hosted server.

## 1.1.0 alpha (December 2026)

### Import courses

- Import a published course as a .zip. Slides, layers, triggers, conditions, variables, text entry, video and pictures come over.
- Shapes, fills, outlines, hover looks and entrance timing are kept, and the course keeps its own stage size.
- Submit, Next and Previous buttons from the old player become buttons on the slide.
- After every import, a report shows what came over on each slide and what needs a look. You can copy it.

### Progress and SCORM

- Learners who leave in the middle pick up where they stopped: slide, variables and what they have seen.
- Session time, location and suspend are sent to the LMS in SCORM 1.2 and 2004. A finished course stays finished.
- Optional save slots, like in a game, for courses that run outside an LMS: autosave plus 3 slots and a Saves button.
- New Progress settings: when to offer to resume, whether to use save slots, and where the Saves button sits.

### Triggers

- Conditions: run a trigger only if variables match. All of them, or any of them.
- New events: pointer moves over, and pointer moves off.
- New actions: Enable and Disable an object. Objects can start disabled.
- Set variable can now add, subtract, multiply, divide, flip true and false, and copy from another variable.

### Slides

- New object: Text entry. What the learner types is stored in a variable.
- Fill and text color on hover for buttons, texts and shapes.
- Shrink text to fit, for text that is too long for its box.

### 3D

- New triggers for picking up and throwing: picked up, thrown, put down, landed, hit by a thrown object, stood up.
- New actions: put an object in the player's hand, drop it, reset an object, move the player, freeze and unfreeze.
- One throw aim for every camera: a dotted arc to the landing spot that turns green over a target.
- "Click to play" and the crosshair are now optional.
- Look up and down with Q and Z, or Page Up and Page Down. Name tags fade when you get close.

### Studio

- New app icon, file icon and logo animations.
- The window buttons no longer cover the file name, at any window size.
- Messages in a course no longer cover panels on screen, and the help line hides during dialogs.
- This list, which you can open again from the button next to Publish.

## 1.0.0 alpha (November 2026)

### First release

- Slides with motion, 3D scenes you walk with WASD, a node map of the course, and HTML5 and SCORM export.
- English interface, with full right-to-left support for Hebrew courses.
