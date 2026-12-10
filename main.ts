// Entry point for "When the Mountain Calls".
//
// Running this file stages the playable game and its screenshots into the
// output directory, then asks the vendored make.fun library to describe
// that staged tree as dossier.json. The staging step is a plain byte copy:
// nothing is transformed, renamed, or timestamped, so two runs over the
// same inputs produce byte-identical output.

import { copyFileSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The limits the scorer rebuilds the dossier under. Only the text cap
// shapes the bytes; the rest make this program refuse exactly where the
// scorer would refuse.
const DOSSIER_CAPS = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
};

// The two trees that make up the entry, relative to this file.
const STAGED_TREES = ["game", "screenshots"];

/**
 * Copy one directory tree byte for byte.
 *
 * Entries are visited in sorted name order so the walk is deterministic
 * even on filesystems that hand back directory listings in arbitrary
 * order. Symbolic links and special files are refused outright: the
 * dossier builder rejects them in the staged tree, and silently
 * following a link here would hide that problem instead of surfacing it.
 */
function stageTree(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const names = readdirSync(sourceDir).sort();
  for (const name of names) {
    const from = join(sourceDir, name);
    const to = join(targetDir, name);
    const info = lstatSync(from);
    if (info.isDirectory()) {
      stageTree(from, to);
    } else if (info.isFile()) {
      copyFileSync(from, to);
    } else {
      throw new Error(`cannot stage ${from}: not a plain file or directory`);
    }
  }
}

/** True when `child` is `parent` itself or sits somewhere beneath it. */
function isWithin(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith(`..${sep}`) && rel !== "..");
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  // A blank override counts as unset rather than as the working directory.
  const requested = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir = resolve(requested ? requested : "/output");

  // Staging must never read from and write to overlapping trees: copying
  // game/ into itself (or into a directory inside it) would corrupt the
  // source and make the dossier describe its own half-written output.
  for (const tree of STAGED_TREES) {
    const source = join(here, tree);
    if (isWithin(source, outputDir) || isWithin(outputDir, source)) {
      throw new Error(`output directory ${outputDir} overlaps the source tree ${source}`);
    }
  }

  mkdirSync(outputDir, { recursive: true });
  for (const tree of STAGED_TREES) {
    stageTree(join(here, tree), join(outputDir, tree));
  }

  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}

main();
