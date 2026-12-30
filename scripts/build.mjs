import * as esbuild from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const publicDir = path.join(rootDir, 'public');
const isWatch = process.argv.includes('--watch');

async function copyStaticAssets() {
  await fs.mkdir(distDir, { recursive: true });
  await fs.cp(publicDir, distDir, { recursive: true });
}

const sharedOptions = {
  bundle: true,
  sourcemap: false,
  target: 'chrome120',
  logLevel: 'info',
};

const entryConfigs = [
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/background/service-worker.ts')],
    outfile: path.join(distDir, 'background.js'),
    format: 'esm',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/content/index.ts')],
    outfile: path.join(distDir, 'content.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/content/player-monitor.ts')],
    outfile: path.join(distDir, 'player-monitor.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/content/disneyplus-bridge.ts')],
    outfile: path.join(distDir, 'disneyplus-bridge.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/content/plex-bridge.ts')],
    outfile: path.join(distDir, 'plex-bridge.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/content/trakt-bridge.ts')],
    outfile: path.join(distDir, 'trakt-bridge.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/popup/popup.ts')],
    outfile: path.join(distDir, 'popup/popup.js'),
    format: 'iife',
  },
  {
    ...sharedOptions,
    entryPoints: [path.join(rootDir, 'src/options/options.ts')],
    outfile: path.join(distDir, 'options/options.js'),
    format: 'iife',
  },
];

async function build() {
  await fs.rm(distDir, { recursive: true, force: true });
  await copyStaticAssets();

  if (isWatch) {
    const contexts = await Promise.all(entryConfigs.map((cfg) => esbuild.context(cfg)));
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    console.log('Watching for changes...');
    return;
  }

  await Promise.all(entryConfigs.map((cfg) => esbuild.build(cfg)));
  console.log('Build complete -> dist/');
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
