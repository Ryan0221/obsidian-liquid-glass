# Liquid Glass Display

An Apple-style Liquid Glass display plugin for Obsidian that renders adaptive frosted glassmorphism, lit specular rims, slide-over translucent sidebars, and Chromium SVG edge refraction across any theme.

## Features

- **Cross-platform (`isDesktopOnly: false`)**: Uses pure Web APIs, CSS specular glassmorphism, and progressive Chromium SVG `<feDisplacementMap>` enhancement with clean fallback to frosted blur on WebKit/iOS.
- **Theme-agnostic**: Works atop Default, Minimal, Cupertino, or custom CSS themes without requiring a specific companion theme.
- **Slide-over translucent sidebars**: Floats left and right sidebars above the editor so notes and images refract behind them.
- **Full optical suite**:
  - Clear-to-tinted adaptive opacity balance
  - Rounded-bezel Snell's law edge refraction
  - 1 px lit specular top/bottom edge rims
  - Optional RGB chromatic dispersion along curved bezels
  - Optional cursor-tracking specular highlight
- **Performance / battery saver**: Disables chromatic dispersion, pointer tracking, and high-frequency resize rebuilds while keeping smooth CSS blur.
- **Style Settings integration**: Exposes `--lg-*` CSS variables via an embedded `/* @settings */` block in `styles.css`.
- **Accessibility**: Honors `prefers-reduced-transparency` and `prefers-reduced-motion`, plus print safeguards.

## Installation

1. Copy `main.js`, `manifest.json`, and `styles.css` into `<YourVault>/.obsidian/plugins/liquid-glass-display/`.
2. Reload Community plugins in Obsidian and enable **Liquid Glass Display**.

## Development

```bash
npm install
npm run build
```

For watch mode during development:

```bash
npm run dev
```

## Privacy & Disclosures

This plugin runs 100% locally using standard Web APIs (Canvas 2D, SVG filters, CSS custom properties). It makes zero network requests, collects zero telemetry, and executes no external OS commands.
