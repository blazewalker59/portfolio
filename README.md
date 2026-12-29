# Portfolio

This repo is the source of the live site at [blaze.red](https://blaze.red): an interactive, isometric archipelago of the things I've built. A volcano sits in the middle, and each island is one site, themed after what that app does.

Built with TypeScript, [three.js](https://threejs.org) and Vite. The result is a folder of static files, set up for Cloudflare Workers. There's a plain list for anyone without WebGL or JavaScript, and it respects reduced-motion settings.

## Run it

Needs [Bun](https://bun.sh) and Node (version in `.node-version`).

```sh
bun install
bun run dev      # http://localhost:5173
bun run build    # static site in dist/
bun run ci       # formatting, lint, types, tests and build
```

Handy URL flags: `?view=list`, `?mood=dusk|day`, `?q=high|medium|low`, `?calm` (reduced motion), `?stats`.

## Add an island

Add an entry to `src/sites.ts` with a name, link, one-line description, theme and position. Themes live in `src/scene/themes.ts`, with their colours in `src/theme-meta.ts`. `bun run thumbs` takes the card screenshot; set `thumbnail: false` to show a themed tile instead. `bun run test` catches overlapping islands and bad links.

## Deploying

This is where blaze.red is deployed from, by hand. Pushing here deploys nothing: GitHub Actions only runs the checks. `bun run ship` runs them and then deploys with your own Cloudflare login. `wrangler.toml` names the live Worker and domains, so change it before deploying a copy.

## Credits

All geometry is procedural and written for this project. Fonts are [Fredoka](https://github.com/hafontia-zz/Fredoka) and [Nunito](https://github.com/googlefonts/nunito) (SIL Open Font License 1.1). three.js is MIT. Card screenshots are of the sites' own public landing pages.

No licence has been chosen yet, so all rights are reserved.
