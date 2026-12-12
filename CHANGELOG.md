# Changelog

What changed in each version of Thunder Dome.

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
