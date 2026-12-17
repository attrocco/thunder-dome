# Thunder Dome

Thunder Dome is a free, open source studio for courses that play like games. Build slides with real motion. Drop learners into 3D worlds where they can walk around, grab things and throw them. Then ship it all to your LMS.

**Version 1.2.0 alpha, Windows 10 and 11.** Rough edges included.

[Download the latest release](../../releases/latest) · [What's new](CHANGELOG.md)

## What's inside

- **Story view.** Every scene, slide and layer on one map, with arrows showing where learners can go.
- **Motion.** Entrance animations that spring, unfold and type themselves in, on a timeline.
- **Triggers and variables.** Clicks, right answers, timers and pickups, wired to scores and layers without code.
- **3D worlds.** First person, third person or top down. Walk, sit, pick up and throw. Phone touch controls included.
- **Cursor movies, video and screen recording.**
- **.story import.** Scenes, slides, text and images come over.
- **Export.** HTML5, SCORM 1.2 or SCORM 2004.
- **Right to left.** Hebrew, Arabic or English, and the layout follows.

## Repository layout

| Folder | What it holds |
| --- | --- |
| `studio/` | The whole editor and player in one file, `index.html`, plus the built-in 3D models. Open it in a browser to run the studio without installing anything. |
| `desktop/` | The Electron app: window, splash screen, file system access, menus and the Windows installer script. |
| `desktop/src/mcp/` | A local MCP server that lets an AI client build and edit .tdome courses. See its README. |

## Run from source

You need Node.js 20 or newer.

```bash
cd desktop
npm install
npm start
```

`npm start` copies `studio/index.html` into `desktop/src/app`, swaps the CDN scripts, fonts and models for local copies, then opens the app.

## Build the Windows installer

```bash
cd desktop
npm run dist:win          # app folder in desktop/dist/win-unpacked
makensis installer.nsi    # installer in desktop/dist
```

The installer installs per user, upgrades an existing install in place and registers `.tdome` files with their own icon. The alpha is not code signed, so Windows SmartScreen shows a warning: click More info, then Run anyway.

## Contributing

Open an issue, send a pull request, or just build something and show us. Bug reports from the alpha are worth a lot right now.

## Credits

Built-in 3D models by Kenney, Sara Vieira and Creativetrio, all under CC0. Rendering by three.js, packaging by JSZip, fonts Poppins and Rubik (SIL Open Font License).

## License

MIT. Use it for anything, client work included. Make something great and the money is yours.
