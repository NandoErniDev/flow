# FLOW

A browser-based Mermaid diagram editor: write Mermaid, see the diagram instantly, export SVG or PNG.
Live at **[flow.naerdev.ch](https://flow.naerdev.ch)**.

## Features

- CodeMirror 6 editor with Mermaid syntax highlighting, line numbers and error-line marking.
- Live preview rendered locally in the browser with Mermaid 11.
- Clear error states with a line reference and jump-to-line.
- Zoom, pan, fit and fullscreen preview.
- Copy Mermaid source, download SVG and PNG (2× raster).
- Example gallery for software development, networking and project planning.
- Resizable split view, dark and light themes, responsive layout.
- Supported diagrams: flowcharts, sequence, class, state, entity relationship, Gantt, pie, git graph.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # rendering + error handling tests (Vitest, jsdom)
npm run build    # typecheck + production build to dist/
```

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + Enter` | Re-render the diagram |
| `Ctrl/Cmd + Shift + C` | Copy the Mermaid source |
| `Ctrl/Cmd + S` | Download SVG |
| `Ctrl/Cmd + Shift + S` | Download PNG |
| `Ctrl/Cmd + Shift + F` | Toggle fullscreen preview |
| `Esc` | Close the gallery or fullscreen preview |
| `Ctrl/Cmd + F` | Search inside the editor |

## Security

Mermaid runs with `securityLevel: 'strict'`, so diagram labels cannot execute scripts. Diagrams are
never sent to a server — parsing, layout, rasterising and downloading all happen in the browser.
User-provided JavaScript is never evaluated.

## Stack

Vite · React · TypeScript · CodeMirror 6 · Mermaid 11 · Vitest
