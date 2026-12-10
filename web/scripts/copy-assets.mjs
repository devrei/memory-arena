// Copies the committed WebP images from the repo's assets/ into public/, so
// the art has one home (assets/images/) and the site still serves it.
import { cpSync, mkdirSync, readdirSync } from "node:fs";

const from = new URL("../../assets/images/", import.meta.url);
const to = new URL("../public/images/", import.meta.url);
mkdirSync(to, { recursive: true });
const files = readdirSync(from).filter((f) => f.endsWith(".webp"));
for (const f of files) cpSync(new URL(f, from), new URL(f, to));
console.log(`copied ${files.length} images`);
