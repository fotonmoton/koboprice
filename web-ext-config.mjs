// Options for web-ext. The extension itself is only manifest.json, icons/ and
// dist/index.js (with its source map); everything else in the repository stays
// out of the archive.
export default {
  ignoreFiles: [
    "ui",
    "ui/**",
    "src",
    "src/**",
    "store",
    "store/**",
    "userscript",
    "userscript/**",
    "handoff",
    "handoff/**",
    "web-ext-artifacts",
    "web-ext-artifacts/**",
    "dist/kp.css",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "tailwind.config.cjs",
    "biome.json",
    "vitest.config.ts",
    "web-ext-config.mjs",
    "README.md",
    "koboprice-source.zip",
  ],
};
