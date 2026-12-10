#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer, withCDP } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'screenshots');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startStaticServer(ROOT);

  try {
    await withCDP(async ({ send, navigateAndWait }) => {
      await send('Page.enable');
      await send('Runtime.enable');

      // 1. Desktop (Wide) — 1280x800
      await send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 800,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await navigateAndWait(server.url);
      const wideSnap = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(OUT_DIR, 'screenshot-desktop-hero.png'),
        Buffer.from(wideSnap.data, 'base64')
      );

      // 2. Mobile (Narrow) — 390x844 @ 2x => 780x1688
      await send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await navigateAndWait(server.url);
      const narrowSnap = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(
        path.join(OUT_DIR, 'screenshot-mobile-hero.png'),
        Buffer.from(narrowSnap.data, 'base64')
      );

      console.log('Captured wide (1280x800) and narrow (780x1688) screenshots in', OUT_DIR);
    });
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
