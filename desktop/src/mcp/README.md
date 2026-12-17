# Thunder Dome MCP server

Lets an AI agent (Claude Desktop, Claude Code, Cursor, any MCP client) create and edit Thunder Dome courses.
It works on `.tdome` files directly, so the app does not need to be running. Open the saved file in Thunder Dome to play or refine it.

No dependencies. Needs Node 18 or newer.

## Connect it

Claude Desktop (`claude_desktop_config.json`) or any client with an `mcpServers` block:

```json
{
  "mcpServers": {
    "thunder-dome": {
      "command": "node",
      "args": ["C:/path/to/thunder-dome-mcp.js"],
      "env": { "TDOME_MCP_ROOT": "C:/Users/you/Documents/Thunder Dome" }
    }
  }
}
```

Claude Code: `claude mcp add thunder-dome -e TDOME_MCP_ROOT="$HOME/Documents/Thunder Dome" -- node /path/to/thunder-dome-mcp.js`

Without Node installed: the installed app contains the same file. Use the app executable as the runtime:
`"command": "C:/Users/you/AppData/Local/Programs/Thunder Dome/Thunder Dome.exe"`, `"args": ["<app folder>/resources/app.asar/src/mcp/thunder-dome-mcp.js"]`, `"env": { "ELECTRON_RUN_AS_NODE": "1" }`.
(The exact install path depends on how you installed it.)

## Safety

- Only `.tdome` and `.json` files, and only inside `TDOME_MCP_ROOT` (default: `Documents/Thunder Dome` and the current folder).
- Every edit is validated first. An invalid project is never saved.
- The previous file is kept next to it as `<name>.bak`.
- No tool deletes files.
- Nothing is sent anywhere. The server only reads and writes local files.

## Tools

Project: `create_project`, `get_project`, `set_settings`, `validate_project`, `list_catalog`
Structure: `add_scene`, `add_slide` (flat or 3D), `remove_slide`, `get_slide`
Flat slides: `add_object` (text, button, meter), `update_object`, `remove_object`
3D slides: `set_world`, `add_prop`, `add_hazard` (with a multiple-choice question), `add_npc` (with a dialog), `add_pickup`, `add_label`, `add_trigger_zone`, `update_entity`, `remove_entity`

Also a resource (`tdome://catalog`) and a prompt (`build_safety_course`).

## Try it

Ask your agent: "Use the build_safety_course prompt for fire safety in a kitchen and save it as Documents/Thunder Dome/fire.tdome", then open the file in Thunder Dome.
