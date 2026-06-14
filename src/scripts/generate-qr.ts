/**
 * Generate a printable QR code (PNG + SVG) for a location's review page.
 *
 *   npx tsx src/scripts/generate-qr.ts sugar-story-bhopal https://reviews.thesugarstory.in
 *
 * Put the resulting PNG on a table tent / receipt / packaging sticker.
 */
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';

async function main() {
  const slug = process.argv[2];
  const base = process.argv[3] ?? 'http://localhost:3000';
  if (!slug) {
    console.error('Usage: tsx generate-qr.ts <slug> [baseUrl]');
    process.exit(1);
  }

  const url = `${base.replace(/\/$/, '')}/r/${slug}`;
  const outDir = path.join(process.cwd(), 'qr-codes');
  fs.mkdirSync(outDir, { recursive: true });

  const opts = {
    errorCorrectionLevel: 'H' as const, // survives a logo in the centre
    margin: 2,
    width: 1200,
    color: { dark: '#17100E', light: '#F5EDE4' },
  };

  await QRCode.toFile(path.join(outDir, `${slug}.png`), url, opts);
  const svg = await QRCode.toString(url, { ...opts, type: 'svg' });
  fs.writeFileSync(path.join(outDir, `${slug}.svg`), svg);

  console.log(`QR ready for ${url}`);
  console.log(`  → qr-codes/${slug}.png`);
  console.log(`  → qr-codes/${slug}.svg`);
}

main();
