#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startStaticServer, withCDP } from './cdp.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const targetArg = process.argv[2];

async function main() {
  const server = targetArg ? null : await startStaticServer(ROOT);
  const url = targetArg || server.url;

  try {
    await withCDP(async ({ send, navigateAndWait }) => {
      await send('Page.enable');
      await send('Runtime.enable');
      await navigateAndWait(url);

      const result = await send('Page.getAppManifest');
      const errors = result.errors || [];
      console.log(`Audited: ${url}`);
      console.log(`Manifest URL: ${result.url || '(none)'}`);

      if (!result.url || !result.data) {
        console.error('❌ No manifest was loaded by Chrome!');
        process.exit(1);
      }

      if (errors.length > 0) {
        console.error('❌ Manifest audit failed with errors:');
        console.error(JSON.stringify(errors, null, 2));
        process.exit(1);
      }

      console.log('✅ 0 manifest errors or warnings in Chrome DevTools!');
    });
  } finally {
    if (server) await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
