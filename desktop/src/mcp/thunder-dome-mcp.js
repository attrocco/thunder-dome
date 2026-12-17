#!/usr/bin/env node
'use strict';
/*
 Thunder Dome MCP server (file-based).
 Lets an AI agent create and edit .tdome course projects without the app running.
 Zero dependencies. Speaks MCP (JSON-RPC 2.0, newline-delimited) over stdio.

 Safety:
  - Only .tdome / .json files, only inside allowed folders
    (env TDOME_MCP_ROOT, ";" or ":" separated; default ~/Documents/Thunder Dome and the current folder).
  - Every write is validated first, written atomically, and the previous file is kept as <name>.bak.
  - No tool deletes files. Removing things only happens inside a project file.
*/
const fs = require('fs');
const os = require('os');
const path = require('path');

const VERSION = '0.1.0';
const KINDS_ENTITY = ['spawn', 'prop', 'model', 'hazard', 'npc', 'pickup', 'label', 'trigger'];
const PROP_MODELS = ['crate', 'pallet', 'barrel', 'cone', 'shelf', 'table', 'chair', 'extinguisher', 'door', 'plant', 'sign', 'forklift', 'ladder', 'toolbox', 'bin', 'firstaid', 'locker', 'barrier', 'lamp', 'monitor', 'sofa'];
const KINDS_OBJECT = ['text', 'button', 'meter'];
const EVENTS = ['OnClick', 'OnUse', 'OnCorrect', 'OnWrong', 'OnDialogEnd', 'OnTrigger', 'OnStart', 'OnPickUp', 'OnTimeUp', 'OnHover', 'OnHoverOut', 'OnEnter', 'OnAllPickups'];
const INPUTS = ['Show', 'Hide', 'ShowLayer', 'HideLayer', 'PlayAnim', 'AskQuiz', 'StartDialog', 'Kill', 'NextSlide', 'PrevSlide', 'GoToSlide', 'GoToScene', 'AddScore', 'SetVar', 'ShowMessage', 'Complete', 'Restart', 'GiveItem', 'DropItem', 'ResetObject', 'PlaySound', 'Enable', 'Disable', 'OpenDoor', 'ToggleDoor', 'ToggleLight'];

/* ---------- helpers ---------- */
const uid = p => p + '_' + Math.random().toString(36).slice(2, 7);
const out = (event, target, input, param = '', delay = 0) => ({ event, target, input, param: String(param), delay });
const clone = x => JSON.parse(JSON.stringify(x));
const anim = (i = 'fade', delay = 0.2, dur = 0.5) => ({ in: i, delay, dur, ease: 'smooth', loop: 'none' });

function roots() {
  const env = process.env.TDOME_MCP_ROOT;
  const list = env ? env.split(path.delimiter) : [path.join(os.homedir(), 'Documents', 'Thunder Dome'), process.cwd()];
  return list.filter(Boolean).map(p => path.resolve(p));
}
function safePath(p, mustExist) {
  if (typeof p !== 'string' || !p) throw new Error('path is required');
  const abs = path.resolve(p.replace(/^~(?=$|[\\/])/, os.homedir()));
  if (!/\.(tdome|json)$/i.test(abs)) throw new Error('Only .tdome or .json files are allowed.');
  const ok = roots().some(r => abs === r || abs.startsWith(r + path.sep));
  if (!ok) throw new Error('Path is outside the allowed folders: ' + roots().join(', ') + '. Set TDOME_MCP_ROOT to change this.');
  if (mustExist && !fs.existsSync(abs)) throw new Error('File not found: ' + abs);
  return abs;
}
function readProject(p) {
  const abs = safePath(p, true);
  let P;
  try { P = JSON.parse(fs.readFileSync(abs, 'utf8')); } catch (e) { throw new Error('Not a valid project file: ' + e.message); }
  if (!P || !Array.isArray(P.scenes)) throw new Error('Not a Thunder Dome project (no scenes).');
  return { abs, P };
}
function writeProject(abs, P) {
  const issues = validate(P);
  const errs = issues.filter(i => i.level === 'error');
  if (errs.length) throw new Error('Refusing to save, the project would be invalid:\n' + errs.map(e => '- ' + e.where + ': ' + e.msg).join('\n'));
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  if (fs.existsSync(abs)) fs.copyFileSync(abs, abs + '.bak');
  const tmp = abs + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(P, null, 1));
  fs.renameSync(tmp, abs);
  return issues.filter(i => i.level === 'warning');
}
function newSlideObj(world, name) {
  const s = { id: uid('s'), name: name || (world ? 'New 3D slide' : 'New slide'), type: world ? 'world' : 'slide', bg: world ? '#000' : '#16191c', outputs: [], layers: [{ id: uid('ly'), name: '', objects: [] }] };
  if (world) s.world = { size: 24, sky: '#b9c6cf', skyPreset: 'day', walls: { on: true, h: 4, tex: 'concrete', color: '#b9b8b2' }, floor: '#9a9a96', floorTex: 'concrete', ground: '#5d5850', entities: [{ id: uid('e'), name: 'Start', kind: 'spawn', pos: [0, 0, 8], yaw: 0 }] };
  return s;
}
function blankProject(title, lang) {
  return { title: title || 'New course', settings: { passScore: 60, maxScore: 100, lang: lang || 'en', size: { w: 960, h: 540 }, sizeKey: 'desktop', trans: 'fade' }, vars: { score: 0 }, mods: [], scenes: [{ id: uid('sc'), name: 'Scene 1', slides: [newSlideObj(false, 'Start')] }], cid: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) };
}
function allSlides(P) { const a = []; P.scenes.forEach((sc, i) => sc.slides.forEach((s, j) => a.push({ s, sc, i, j }))); return a; }
function findSlide(P, ref) {
  const all = allSlides(P);
  if (ref === undefined || ref === null || ref === '') throw new Error('slide is required (slide id, name, or "scene.slide" number like "1.2")');
  let f = all.find(x => x.s.id === ref) || all.find(x => x.s.name === ref);
  if (!f && /^\d+\.\d+$/.test(String(ref))) { const [a, b] = String(ref).split('.').map(Number); f = all.find(x => x.i === a - 1 && x.j === b - 1); }
  if (!f) throw new Error('Slide not found: ' + ref + '. Available: ' + all.map(x => `${x.i + 1}.${x.j + 1} "${x.s.name}" (${x.s.id})`).join(', '));
  return f;
}
function findScene(P, ref) {
  if (ref === undefined || ref === null || ref === '') return P.scenes[P.scenes.length - 1];
  const f = P.scenes.find(s => s.id === ref) || P.scenes.find(s => s.name === ref) || (/^\d+$/.test(String(ref)) ? P.scenes[Number(ref) - 1] : null);
  if (!f) throw new Error('Scene not found: ' + ref);
  return f;
}
function findObject(sl, id) {
  for (const l of sl.layers) { const i = l.objects.findIndex(o => o.id === id || o.name === id); if (i >= 0) return { list: l.objects, i, o: l.objects[i] }; }
  return null;
}
function findEntity(sl, id) {
  const E = (sl.world || {}).entities || [];
  const i = E.findIndex(o => o.id === id || o.name === id);
  return i >= 0 ? { list: E, i, o: E[i] } : null;
}
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
function vec3(v, d) { return Array.isArray(v) && v.length === 3 && v.every(x => typeof x === 'number') ? v : d; }
function outputsOf(arr) {
  return (arr || []).map(o => {
    if (!o || !o.event || !o.input) throw new Error('Each output needs "event" and "input". Events: ' + EVENTS.join(', ') + '. Inputs: ' + INPUTS.join(', '));
    return out(o.event, o.target || '!game', o.input, o.param == null ? '' : o.param, num(o.delay, 0));
  });
}

/* ---------- validation ---------- */
function validate(P) {
  const I = [];
  const err = (where, msg) => I.push({ level: 'error', where, msg });
  const warn = (where, msg) => I.push({ level: 'warning', where, msg });
  if (!P || typeof P !== 'object') { err('project', 'not an object'); return I; }
  if (typeof P.title !== 'string') err('project', 'title must be a string');
  if (!P.settings || typeof P.settings !== 'object') err('project', 'settings missing');
  if (!Array.isArray(P.scenes) || !P.scenes.length) { err('project', 'needs at least one scene'); return I; }
  const ids = new Map();
  const reg = (id, where) => { if (!id) { err(where, 'missing id'); return; } if (ids.has(id)) err(where, 'duplicate id ' + id + ' (also ' + ids.get(id) + ')'); else ids.set(id, where); };
  const slideIds = new Set(), sceneIds = new Set();
  P.scenes.forEach(sc => { sceneIds.add(sc.id); (sc.slides || []).forEach(s => slideIds.add(s.id)); });
  const checkOuts = (arr, where, own) => (arr || []).forEach((o, k) => {
    const w = where + ' output ' + (k + 1);
    if (!o.event) err(w, 'missing event'); else if (!EVENTS.includes(o.event)) warn(w, 'unknown event ' + o.event);
    if (!o.input) err(w, 'missing input'); else if (!INPUTS.includes(o.input)) warn(w, 'unknown input ' + o.input);
    if (o.target && o.target !== '!game' && o.target !== '!self' && !own.has(o.target) && !ids.has(o.target)) warn(w, 'target ' + o.target + ' not found on this slide');
    if (o.input === 'GoToSlide' && o.param && !slideIds.has(o.param) && ![...slideIds].length) warn(w, 'GoToSlide param is not a slide id');
    if (o.input === 'GoToSlide' && o.param && !slideIds.has(o.param)) warn(w, 'GoToSlide param ' + o.param + ' is not a known slide id');
    if (o.input === 'GoToScene' && o.param && !sceneIds.has(o.param)) warn(w, 'GoToScene param ' + o.param + ' is not a known scene id');
  });
  P.scenes.forEach((sc, si) => {
    reg(sc.id, 'scene ' + (si + 1));
    if (!Array.isArray(sc.slides) || !sc.slides.length) { err('scene ' + (si + 1), 'needs at least one slide'); return; }
    sc.slides.forEach((s, sj) => {
      const W = `slide ${si + 1}.${sj + 1} "${s.name}"`;
      reg(s.id, W);
      if (s.type !== 'slide' && s.type !== 'world') err(W, 'type must be "slide" or "world"');
      if (!Array.isArray(s.layers) || !s.layers.length) { err(W, 'needs at least one layer'); return; }
      const own = new Set();
      s.layers.forEach(l => { own.add(l.id); (l.objects || []).forEach(o => own.add(o.id)); });
      ((s.world || {}).entities || []).forEach(e => own.add(e.id));
      s.layers.forEach((l, li) => {
        reg(l.id, W + ' layer ' + (li + 1));
        (l.objects || []).forEach(o => {
          const w = W + ' object "' + (o.name || o.id) + '"';
          reg(o.id, w);
          if (!KINDS_OBJECT.includes(o.kind)) warn(w, 'unusual kind ' + o.kind);
          ['x', 'y', 'w', 'h'].forEach(k => { if (typeof o[k] !== 'number') err(w, k + ' must be a number'); });
          checkOuts(o.outputs, w, own);
        });
      });
      checkOuts(s.outputs, W, own);
      if (s.type === 'world') {
        const Wd = s.world;
        if (!Wd || !Array.isArray(Wd.entities)) { err(W, 'world slide needs world.entities'); return; }
        if (!Wd.entities.some(e => e.kind === 'spawn')) err(W, 'world slide needs a spawn entity');
        Wd.entities.forEach(e => {
          const w = W + ' entity "' + (e.name || e.id) + '"';
          reg(e.id, w);
          if (!KINDS_ENTITY.includes(e.kind)) err(w, 'unknown kind ' + e.kind);
          if (!(Array.isArray(e.pos) && e.pos.length === 3 && e.pos.every(x => typeof x === 'number'))) err(w, 'pos must be [x,y,z]');
          if (e.kind === 'prop' && e.model && !PROP_MODELS.includes(e.model)) warn(w, 'unknown prop model ' + e.model);
          if (e.quiz) {
            if (!Array.isArray(e.quiz.options) || e.quiz.options.length < 2) err(w, 'quiz needs 2+ options');
            else if (!Number.isInteger(e.quiz.correct) || e.quiz.correct < 0 || e.quiz.correct >= e.quiz.options.length) err(w, 'quiz.correct must be a valid option index');
          }
          if (e.dialog) (e.dialog.steps || []).forEach((st, k) => {
            if (!st.text) err(w, 'dialog step ' + (k + 1) + ' has no text');
            (st.choices || []).forEach(c => { if (!c.text) err(w, 'dialog choice without text'); });
          });
          checkOuts(e.outputs, w, own);
        });
      }
    });
  });
  const ps = (P.settings || {}).passScore, ms = (P.settings || {}).maxScore;
  if (typeof ps === 'number' && typeof ms === 'number' && ps > ms) warn('settings', 'passScore is higher than maxScore');
  return I;
}

/* ---------- tools ---------- */
const S = (props, required) => ({ type: 'object', properties: props, required: required || [], additionalProperties: false });
const str = d => ({ type: 'string', description: d });
const numt = d => ({ type: 'number', description: d });
const P_PATH = str('Absolute path to a .tdome file inside an allowed folder.');
const P_SLIDE = str('Slide id, slide name, or "scene.slide" number such as "1.2".');
const OUTPUT_SCHEMA = { type: 'array', description: 'Triggers: [{event, target, input, param, delay}]. target is "!game", "!self" or an object/entity id.', items: { type: 'object', properties: { event: { type: 'string', enum: EVENTS }, target: { type: 'string' }, input: { type: 'string', enum: INPUTS }, param: { type: 'string' }, delay: { type: 'number' } }, required: ['event', 'input'] } };
const VEC = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: '[x, y, z] in meters. y is height; the floor is y=0.' };

const TOOLS = [
  { name: 'create_project', description: 'Create a new .tdome project (blank, or a copy of the built-in warehouse sample). Fails if the file exists unless overwrite is true.', inputSchema: S({ path: P_PATH, title: str('Course title'), lang: str('Course language code, e.g. en or he'), overwrite: { type: 'boolean' } }, ['path']),
    run(a) { const abs = safePath(a.path); if (fs.existsSync(abs) && !a.overwrite) throw new Error('File exists. Pass overwrite:true to replace it (a .bak copy is kept).'); const P = blankProject(a.title, a.lang); const w = writeProject(abs, P); return { saved: abs, slides: listSlides(P), warnings: w }; } },
  { name: 'get_project', description: 'Summary of a project: title, settings, scenes and slides with object/entity counts.', inputSchema: S({ path: P_PATH }, ['path']),
    run(a) { const { abs, P } = readProject(a.path); return { path: abs, title: P.title, settings: P.settings, vars: P.vars, slides: listSlides(P), issues: validate(P) }; } },
  { name: 'get_slide', description: 'Full JSON of one slide (objects, layers, world entities).', inputSchema: S({ path: P_PATH, slide: P_SLIDE }, ['path', 'slide']),
    run(a) { const { P } = readProject(a.path); return findSlide(P, a.slide).s; } },
  { name: 'set_settings', description: 'Change the course title and settings (pass score, max score, language).', inputSchema: S({ path: P_PATH, title: str('New title'), passScore: numt('Score needed to pass'), maxScore: numt('Maximum score'), lang: str('Language code') }, ['path']),
    run(a) { const { abs, P } = readProject(a.path); if (a.title) P.title = a.title; ['passScore', 'maxScore'].forEach(k => { if (typeof a[k] === 'number') P.settings[k] = a[k]; }); if (a.lang) P.settings.lang = a.lang; return done(abs, P); } },
  { name: 'add_scene', description: 'Add a scene (a group of slides, like a chapter).', inputSchema: S({ path: P_PATH, name: str('Scene name') }, ['path']),
    run(a) { const { abs, P } = readProject(a.path); P.scenes.push({ id: uid('sc'), name: a.name || 'Scene ' + (P.scenes.length + 1), slides: [newSlideObj(false, 'Slide 1')] }); return done(abs, P); } },
  { name: 'add_slide', description: 'Add a slide. type "slide" is a flat 2D slide; "world" is a 3D first-person scene with a spawn point.', inputSchema: S({ path: P_PATH, type: { type: 'string', enum: ['slide', 'world'] }, name: str('Slide name'), scene: str('Scene id, name or number. Default: the last scene.'), index: numt('Position inside the scene (0-based). Default: end.'), bg: str('Background colour for 2D slides, e.g. #16191c') }, ['path']),
    run(a) { const { abs, P } = readProject(a.path); const sc = findScene(P, a.scene); const s = newSlideObj(a.type === 'world', a.name); if (a.bg && s.type === 'slide') s.bg = a.bg; const i = Number.isInteger(a.index) ? Math.max(0, Math.min(a.index, sc.slides.length)) : sc.slides.length; sc.slides.splice(i, 0, s); return Object.assign({ slideId: s.id }, done(abs, P)); } },
  { name: 'remove_slide', description: 'Remove a slide from the project file (the last remaining slide of the last scene cannot be removed).', inputSchema: S({ path: P_PATH, slide: P_SLIDE }, ['path', 'slide']),
    run(a) { const { abs, P } = readProject(a.path); const f = findSlide(P, a.slide); if (allSlides(P).length === 1) throw new Error('Cannot remove the only slide.'); f.sc.slides.splice(f.j, 1); if (!f.sc.slides.length) P.scenes.splice(f.i, 1); return done(abs, P); } },
  { name: 'add_object', description: 'Add a 2D object (text, button or score meter) to a flat slide or the screen layer of a 3D slide. Canvas is 960x540 by default. Buttons take triggers, e.g. [{event:"OnClick",input:"NextSlide"}].', inputSchema: S({ path: P_PATH, slide: P_SLIDE, kind: { type: 'string', enum: KINDS_OBJECT }, text: str('Text or label'), name: str('Name'), x: numt('Left'), y: numt('Top'), w: numt('Width'), h: numt('Height'), size: numt('Font size'), color: str('Text colour'), bg: str('Background colour (buttons, panels)'), align: { type: 'string', enum: ['left', 'center', 'right'] }, max: numt('Meter maximum (kind meter)'), outputs: OUTPUT_SCHEMA }, ['path', 'slide', 'kind']),
    run(a) {
      const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide);
      const isB = a.kind === 'button', isM = a.kind === 'meter';
      const o = { id: uid('o'), name: a.name || (isB ? 'Button' : isM ? 'Meter' : 'Text'), kind: a.kind, x: num(a.x, 120), y: num(a.y, isB ? 424 : 110), w: num(a.w, isB ? 200 : isM ? 240 : 720), h: num(a.h, isB ? 56 : isM ? 58 : 80), text: a.text != null ? String(a.text) : (isB ? 'Next' : isM ? 'Score' : 'Text'),
        style: isB ? { bg: a.bg || '#BA0020', color: a.color || '#ffffff', size: num(a.size, 20), radius: 10 } : isM ? { bg: a.bg || 'rgba(10,12,14,.84)', color: a.color || '#ffffff', size: num(a.size, 15), radius: 12 } : { color: a.color || '#ffffff', size: num(a.size, 28), align: a.align || 'left' }, anim: anim() };
      if (!isB && !isM && a.bg) o.style.bg = a.bg;
      if (isM) o.max = num(a.max, (P.settings || {}).maxScore || 100);
      if (a.outputs) o.outputs = outputsOf(a.outputs); else if (isB) o.outputs = [out('OnClick', '!game', 'NextSlide')];
      s.layers[0].objects.push(o); return Object.assign({ objectId: o.id }, done(abs, P)); } },
  { name: 'update_object', description: 'Change fields of a 2D object. patch is merged shallowly; "style" and "anim" are merged one level deeper. Pass outputs to replace its triggers.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, object: str('Object id or name'), patch: { type: 'object' } }, ['path', 'slide', 'object', 'patch']),
    run(a) { const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide); const f = findObject(s, a.object); if (!f) throw new Error('Object not found: ' + a.object); mergePatch(f.o, a.patch); if (a.patch.outputs) f.o.outputs = outputsOf(a.patch.outputs); return done(abs, P); } },
  { name: 'remove_object', description: 'Remove a 2D object from a slide.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, object: str('Object id or name') }, ['path', 'slide', 'object']),
    run(a) { const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide); const f = findObject(s, a.object); if (!f) throw new Error('Object not found: ' + a.object); f.list.splice(f.i, 1); return done(abs, P); } },
  { name: 'add_prop', description: 'Place a decorative 3D prop in a 3D slide. Models: ' + PROP_MODELS.join(', ') + '.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, model: { type: 'string', enum: PROP_MODELS }, name: str('Name'), pos: VEC, rot: numt('Rotation in degrees around the vertical axis'), scale: numt('Uniform scale, default 1') }, ['path', 'slide', 'model', 'pos']),
    run(a) { return addEntity(a, { kind: 'prop', name: a.name || a.model, model: a.model, pos: vec3(a.pos), size: [1, 1, 1], scale: num(a.scale, 1), rot: num(a.rot, 0) }); } },
  { name: 'add_hazard', description: 'Add a hazard to a 3D slide. The learner inspects it with E and answers a multiple-choice question. A correct answer adds points and removes the hazard; a wrong answer shows a message. options[correct] is the right answer.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, name: str('Name'), pos: VEC, size: VEC, color: str('Colour, e.g. #2f8ff0'), solid: { type: 'boolean', description: 'Blocks walking while present' }, useText: str('Prompt shown near it, e.g. Inspect spill'), question: str('The question'), options: { type: 'array', items: { type: 'string' }, minItems: 2 }, correct: numt('Index of the correct option (0-based)'), points: numt('Points for a correct answer, default 10'), fixedMessage: str('Message after a correct answer'), wrongMessage: str('Message after a wrong answer') }, ['path', 'slide', 'pos', 'question', 'options', 'correct']),
    run(a) { const pts = num(a.points, 10); return addEntity(a, { kind: 'hazard', name: a.name || 'Hazard', pos: vec3(a.pos), size: vec3(a.size, [1.5, 0.5, 1.5]), color: a.color || '#e8a317', useText: a.useText || 'Inspect', solid: !!a.solid, quiz: { question: a.question, options: a.options, correct: a.correct },
      outputs: [out('OnUse', '!self', 'AskQuiz'), out('OnCorrect', '!game', 'AddScore', pts), out('OnCorrect', '!game', 'ShowMessage', a.fixedMessage || 'Hazard fixed, +' + pts), out('OnCorrect', '!self', 'Kill', '', 0.5), out('OnWrong', '!game', 'ShowMessage', a.wrongMessage || 'Not quite. Try again')] }); } },
  { name: 'add_npc', description: 'Add a character the learner can talk to. dialog is a list of steps; each step has speaker, text and optional choices [{text, points, correct, feedback}]. A step without choices just shows text and a Continue button.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, name: str('Name shown above the character'), pos: VEC, rot: numt('Facing, degrees'), model: str('Character model, default k:q-worker'), useText: str('Prompt, e.g. Talk to Avi'), dialog: { type: 'array', items: { type: 'object', properties: { speaker: { type: 'string' }, text: { type: 'string' }, choices: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, points: { type: 'number' }, correct: { type: 'boolean' }, feedback: { type: 'string' } }, required: ['text'] } } }, required: ['text'] } } }, ['path', 'slide', 'pos', 'dialog']),
    run(a) { const name = a.name || 'Guide'; return addEntity(a, { kind: 'npc', name, model: a.model || 'k:q-worker', pos: vec3(a.pos), rot: num(a.rot, 0), text: name, useText: a.useText || 'Talk to ' + name,
      outputs: [out('OnUse', '!self', 'StartDialog')], dialog: { steps: (a.dialog || []).map(st => ({ speaker: st.speaker || name, text: st.text, choices: (st.choices || []).map(c => ({ text: c.text, points: num(c.points, 0), correct: !!c.correct, feedback: c.feedback || '' })) })) } }); } },
  { name: 'add_pickup', description: 'Add an item to collect (walk into it). Optionally gives points and shows a message.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, name: str('Name'), pos: VEC, item: str('Item icon id, e.g. i-hardhat'), color: str('Colour'), points: numt('Points, default 5'), message: str('Message shown on pickup') }, ['path', 'slide', 'pos']),
    run(a) { const o = [out('OnTrigger', '!game', 'AddScore', num(a.points, 5))]; if (a.message) o.push(out('OnTrigger', '!game', 'ShowMessage', a.message)); return addEntity(a, { kind: 'pickup', name: a.name || 'Item', item: a.item || 'i-hardhat', pos: vec3(a.pos), color: a.color || '#f5c400', outputs: o }); } },
  { name: 'add_label', description: 'Add a floating text label in the 3D world (for example an EXIT sign).', inputSchema: S({ path: P_PATH, slide: P_SLIDE, text: str('Label text'), pos: VEC, color: str('Colour') }, ['path', 'slide', 'text', 'pos']),
    run(a) { return addEntity(a, { kind: 'label', name: a.text, pos: vec3(a.pos), size: [1, 3.1, 1], text: a.text, color: a.color || '#7dffb0' }); } },
  { name: 'add_trigger_zone', description: 'Add an invisible zone that fires triggers when the learner walks in. Default: go to the next slide (use it as the exit).', inputSchema: S({ path: P_PATH, slide: P_SLIDE, name: str('Name'), pos: VEC, size: VEC, outputs: OUTPUT_SCHEMA }, ['path', 'slide', 'pos']),
    run(a) { return addEntity(a, { kind: 'trigger', name: a.name || 'Zone', pos: vec3(a.pos), size: vec3(a.size, [1.6, 3, 0.8]), outputs: a.outputs ? outputsOf(a.outputs) : [out('OnTrigger', '!game', 'NextSlide')] }); } },
  { name: 'update_entity', description: 'Change fields of a 3D entity (prop, hazard, npc, pickup, label, trigger, spawn). patch is merged shallowly. Pass patch.outputs to replace triggers.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, entity: str('Entity id or name'), patch: { type: 'object' } }, ['path', 'slide', 'entity', 'patch']),
    run(a) { const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide); const f = findEntity(s, a.entity); if (!f) throw new Error('Entity not found: ' + a.entity); mergePatch(f.o, a.patch); if (a.patch.outputs) f.o.outputs = outputsOf(a.patch.outputs); return done(abs, P); } },
  { name: 'remove_entity', description: 'Remove a 3D entity from a 3D slide (the spawn point cannot be removed).', inputSchema: S({ path: P_PATH, slide: P_SLIDE, entity: str('Entity id or name') }, ['path', 'slide', 'entity']),
    run(a) { const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide); const f = findEntity(s, a.entity); if (!f) throw new Error('Entity not found: ' + a.entity); if (f.o.kind === 'spawn') throw new Error('The spawn point cannot be removed.'); f.list.splice(f.i, 1); return done(abs, P); } },
  { name: 'set_world', description: 'Change the look of a 3D slide: room size, sky colour, floor colour, wall height.', inputSchema: S({ path: P_PATH, slide: P_SLIDE, size: numt('Room size in meters'), sky: str('Sky colour'), floor: str('Floor colour'), wallHeight: numt('Wall height'), walls: { type: 'boolean', description: 'Walls on or off' } }, ['path', 'slide']),
    run(a) { const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide); if (s.type !== 'world') throw new Error('Not a 3D slide.'); const W = s.world; if (a.size) W.size = a.size; if (a.sky) { W.sky = a.sky; W.skyPreset = 'custom'; } if (a.floor) W.floor = a.floor; W.walls = W.walls || { on: true, h: 4 }; if (a.wallHeight) W.walls.h = a.wallHeight; if (typeof a.walls === 'boolean') W.walls.on = a.walls; return done(abs, P); } },
  { name: 'validate_project', description: 'Check a project file for errors and warnings without changing it.', inputSchema: S({ path: P_PATH }, ['path']),
    run(a) { const { P } = readProject(a.path); const i = validate(P); return { ok: !i.some(x => x.level === 'error'), issues: i }; } },
  { name: 'list_catalog', description: 'What can be used in projects: prop models, entity kinds, object kinds, trigger events and inputs.', inputSchema: S({}),
    run() { return { propModels: PROP_MODELS, entityKinds: KINDS_ENTITY, objectKinds: KINDS_OBJECT, events: EVENTS, inputs: INPUTS, characters: ['k:q-worker'], pickupItems: ['i-hardhat'], notes: ['Flat slide canvas is 960x540.', 'World units are meters, y is up.', 'target "!game" acts on the course, "!self" on the object that fires.'] }; } },
];
const TOOL_MAP = new Map(TOOLS.map(t => [t.name, t]));

function mergePatch(o, patch) {
  Object.keys(patch).forEach(k => {
    if (k === 'id' || k === 'outputs') return;
    if ((k === 'style' || k === 'anim') && patch[k] && typeof patch[k] === 'object') o[k] = Object.assign({}, o[k], patch[k]); else o[k] = patch[k];
  });
}
function addEntity(a, e) {
  const { abs, P } = readProject(a.path); const { s } = findSlide(P, a.slide);
  if (s.type !== 'world') throw new Error('"' + s.name + '" is a flat slide. Add a 3D slide first (add_slide with type "world").');
  e.id = uid('e'); s.world.entities.push(e);
  return Object.assign({ entityId: e.id }, done(abs, P));
}
function listSlides(P) { return allSlides(P).map(x => ({ ref: `${x.i + 1}.${x.j + 1}`, id: x.s.id, name: x.s.name, scene: x.sc.name, type: x.s.type, objects: x.s.layers.reduce((n, l) => n + (l.objects || []).length, 0), entities: x.s.type === 'world' ? x.s.world.entities.length : undefined })); }
function done(abs, P) { const w = writeProject(abs, P); return { saved: abs, warnings: w, slides: listSlides(P) }; }

/* ---------- MCP over stdio ---------- */
const RESOURCES = [
  { uri: 'tdome://catalog', name: 'Catalog', description: 'Models, kinds, events and inputs', mimeType: 'application/json', get: () => JSON.stringify(TOOL_MAP.get('list_catalog').run(), null, 1) },
];
const PROMPTS = [
  { name: 'build_safety_course', description: 'Build a short 3D safety course from a topic or a training document.', arguments: [{ name: 'topic', description: 'What the course teaches', required: true }, { name: 'path', description: 'Where to save the .tdome file', required: true }],
    text: a => `Create a Thunder Dome course about "${a.topic}" saved at ${a.path}.\n1. create_project, then set_settings (passScore about 70% of maxScore).\n2. A flat intro slide: title text, short body text, a Next button.\n3. A 3D slide: use add_prop for context, add_npc with a 2 to 3 step dialog that asks questions, 3 add_hazard with multiple-choice questions, add_pickup for gear, add_label and add_trigger_zone for the exit.\n4. A finish slide with a text and a Restart button.\n5. validate_project, fix any errors, and tell me the slide list and the maximum score.`.trim() },
];

function send(msg) { process.stdout.write(JSON.stringify(msg) + '\n'); }
function ok(id, result) { send({ jsonrpc: '2.0', id, result }); }
function fail(id, code, message) { send({ jsonrpc: '2.0', id, error: { code, message } }); }

function handle(m) {
  const { id, method, params } = m;
  const isReq = id !== undefined && id !== null;
  try {
    switch (method) {
      case 'initialize': return ok(id, { protocolVersion: (params && params.protocolVersion) || '2024-11-05', capabilities: { tools: {}, resources: {}, prompts: {} }, serverInfo: { name: 'thunder-dome', version: VERSION }, instructions: 'Create and edit Thunder Dome .tdome course projects. Start with create_project or get_project. Every edit is validated and saved immediately; the previous file is kept as .bak. Slides can be flat (2D) or world (3D first-person). Use list_catalog to see what is available.' });
      case 'notifications/initialized': case 'notifications/cancelled': return;
      case 'ping': return ok(id, {});
      case 'tools/list': return ok(id, { tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })) });
      case 'tools/call': {
        const t = TOOL_MAP.get(params && params.name);
        if (!t) return fail(id, -32602, 'Unknown tool: ' + (params && params.name));
        try { const r = t.run((params && params.arguments) || {}); return ok(id, { content: [{ type: 'text', text: JSON.stringify(r, null, 1) }] }); }
        catch (e) { return ok(id, { isError: true, content: [{ type: 'text', text: String(e.message || e) }] }); }
      }
      case 'resources/list': return ok(id, { resources: RESOURCES.map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType })) });
      case 'resources/read': { const r = RESOURCES.find(x => x.uri === (params && params.uri)); if (!r) return fail(id, -32602, 'Unknown resource'); return ok(id, { contents: [{ uri: r.uri, mimeType: r.mimeType, text: r.get() }] }); }
      case 'prompts/list': return ok(id, { prompts: PROMPTS.map(({ name, description, arguments: ar }) => ({ name, description, arguments: ar })) });
      case 'prompts/get': { const p = PROMPTS.find(x => x.name === (params && params.name)); if (!p) return fail(id, -32602, 'Unknown prompt'); return ok(id, { description: p.description, messages: [{ role: 'user', content: { type: 'text', text: p.text((params && params.arguments) || {}) } }] }); }
      default: if (isReq) return fail(id, -32601, 'Method not found: ' + method);
    }
  } catch (e) { if (isReq) fail(id, -32603, String(e.message || e)); }
}

if (require.main === module) {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', c => { buf += c; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue; let m; try { m = JSON.parse(line); } catch (e) { fail(null, -32700, 'Parse error'); continue; } if (Array.isArray(m)) m.forEach(handle); else handle(m); } });
  process.stdin.on('end', () => process.exit(0));
  process.stderr.write('Thunder Dome MCP server ' + VERSION + ' ready. Allowed folders: ' + roots().join(', ') + '\n');
}
module.exports = { validate, TOOLS };
