// Package nabu holds the files of the engine, so that the server is one program.
package nabu

import "embed"

// Files are the engine, the styles, kits and sets of figures that come with Nabu, and what the server puts around them.
//
//go:embed packages/engine/src packages/engine/schema packages/player/src packs kits figures/*/set.json figures/*/schema.json figures/*/guide.md figures/*/examples figures/*/src apps/host/src apps/site/src/stage.js apps/site/src/talk.js apps/site/src/talk.css apps/site/src/catalogue.html apps/site/src/catalogue.css apps/site/src/catalogue.ts api/guides
var Files embed.FS
