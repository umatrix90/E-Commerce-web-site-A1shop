#!/usr/bin/env node
// Pexels stock photos are illustrative; review them against actual inventory.
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const report = { updated: [], alreadyAssigned: [], skipped: [], failed: [] };
const cache = new Map();
const colors = /\b(black|white|red|blue|green|yellow|pink|purple|orange|brown|grey|gray|silver|gold|beige|navy)\b/i;
const ignored = new Set('premium advanced ultra pro classic sleek durable essential luxury smart new stylish quality best high performance with for the and a an of by set pack'.split(' '));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const photoId = url => { try { const u = new URL(url); return u.hostname === 'images.pexels.com' ? u.pathname.match(/^\/photos\/(\d+)\//)?.[1] : undefined; } catch { return undefined; } };
const isHttps = value => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };

function keywords(product) {
  let name = product.name || '';
  // Remove the stored brand, whether fictional or real, from search keywords.
  if (product.brand) name = name.replace(new RegExp(product.brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
  const color = `${name} ${product.description || ''}`.match(colors)?.[1]?.toLowerCase();
  const words = name.toLowerCase().match(/[a-z]+/g)?.filter(w => !ignored.has(w) && !colors.test(w)) || [];
  if (!words.length) return null;
  return { type: words.slice(-2).join(' '), core: words[words.length - 1], color };
}

async function request(url, options = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
      if (response.status === 429 || response.status >= 500) {
        const seconds = Number(response.headers.get('retry-after'));
        if (attempt === 3 || seconds > 60) throw new Error(`Provider unavailable or rate limited (HTTP ${response.status}); resume later`);
        await pause(Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 2000 * 2 ** attempt);
        continue;
      }
      return response;
    } catch (error) {
      if (attempt === 3 || /resume later/.test(error.message)) throw error;
      await pause(1000 * 2 ** attempt);
    }
  }
}

async function search(query) {
  if (cache.has(query)) return cache.get(query);
  const url = new URL('https://api.pexels.com/v1/search');
  url.searchParams.set('query', query);
  url.searchParams.set('per_page', '80');
  const response = await request(url, { headers: { Authorization: process.env.PEXELS_API_KEY } });
  if (!response.ok) throw new Error(`Pexels search returned HTTP ${response.status}`);
  const data = await response.json();
  if (!Array.isArray(data.photos)) throw new Error('Invalid Pexels search response');
  cache.set(query, data.photos);
  return data.photos;
}

async function validImage(url) {
  if (!isHttps(url) || new URL(url).hostname !== 'images.pexels.com') return false;
  let response = await request(url, { method: 'HEAD' });
  if (response.status === 405 || response.status === 403) response = await request(url, { headers: { Range: 'bytes=0-0' } });
  const valid = response.ok && isHttps(response.url) && /^image\//i.test(response.headers.get('content-type') || '');
  if (response.body) await response.body.cancel();
  return valid;
}

async function main() {
  if (!process.env.DATABASE_URL || !process.env.PEXELS_API_KEY) throw new Error('Set DATABASE_URL and PEXELS_API_KEY in backend/.env');
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "ProductImageAttribution" (
    "productId" TEXT PRIMARY KEY REFERENCES "Product"("id") ON DELETE CASCADE,
    "photoId" TEXT NOT NULL UNIQUE, "imageUrl" TEXT NOT NULL UNIQUE,
    "photoUrl" TEXT NOT NULL, "photographer" TEXT NOT NULL, "photographerUrl" TEXT NOT NULL
  )`);
  const all = await prisma.product.findMany({ select: { id: true, numericId: true, name: true, brand: true, description: true, category: true, image: true }, orderBy: { numericId: 'asc' } });
  const usedUrls = new Set(all.map(p => p.image));
  const usedIds = new Set(all.map(p => photoId(p.image)).filter(Boolean));
  const targets = all.filter(p => p.numericId >= 9 && p.numericId <= 308);
  for (const product of targets) {
    const item = { numericId: product.numericId, name: product.name };
    // Existing Pexels assignments are preserved, including across interrupted runs.
    if (photoId(product.image)) { report.alreadyAssigned.push(item); continue; }
    try {
      const terms = keywords(product);
      if (!terms) { report.skipped.push({ ...item, reason: 'No identifiable product type' }); continue; }
      const query = [terms.color, terms.type, product.category].filter(Boolean).join(' ');
      const photos = await search(query);
      // Metadata must explicitly mention the product type and, when specified, color.
      const matches = photos.filter(p => {
        const alt = (p.alt || '').toLowerCase();
        const core = terms.core.replace(/s$/, '');
        return core.length >= 3 && alt.includes(core) && (!terms.color || alt.includes(terms.color)) &&
          p.id && isHttps(p.src?.large) && isHttps(p.url) && isHttps(p.photographer_url) && p.photographer &&
          !usedIds.has(String(p.id)) && !usedUrls.has(p.src.large);
      }).sort(() => Math.random() - 0.5);
      let selected;
      for (const candidate of matches) if (await validImage(candidate.src.large)) { selected = candidate; break; }
      if (!selected) { report.skipped.push({ ...item, reason: 'No verified, unused photo with matching type and color metadata' }); continue; }
      await prisma.$transaction(async tx => {
        // Serialize cooperating runs and re-check the database after acquiring the lock.
        await tx.$executeRawUnsafe('LOCK TABLE "Product" IN SHARE ROW EXCLUSIVE MODE');
        const current = await tx.product.findUnique({ where: { id: product.id }, select: { image: true } });
        if (!current || current.image !== product.image) throw new Error('Product image changed during processing; retry');
        const existing = await tx.product.findMany({ select: { image: true } });
        if (existing.some(p => p.image === selected.src.large || photoId(p.image) === String(selected.id))) throw new Error('Photo already assigned by another process; retry');
        await tx.$executeRaw`INSERT INTO "ProductImageAttribution" ("productId", "photoId", "imageUrl", "photoUrl", "photographer", "photographerUrl") VALUES (${product.id}, ${String(selected.id)}, ${selected.src.large}, ${selected.url}, ${selected.photographer}, ${selected.photographer_url}) ON CONFLICT ("productId") DO UPDATE SET "photoId" = EXCLUDED."photoId", "imageUrl" = EXCLUDED."imageUrl", "photoUrl" = EXCLUDED."photoUrl", "photographer" = EXCLUDED."photographer", "photographerUrl" = EXCLUDED."photographerUrl"`;
        await tx.product.update({ where: { id: product.id }, data: { image: selected.src.large, updatedAt: new Date() } });
      });
      usedIds.add(String(selected.id)); usedUrls.add(selected.src.large);
      report.updated.push({ ...item, photoId: String(selected.id), image: selected.src.large });
      console.log(`Updated ${product.numericId}: ${product.name}`);
    } catch (error) {
      report.failed.push({ ...item, reason: error.message });
      console.error(`Failed ${product.numericId}: ${error.message}`);
      if (/rate limited|HTTP 401|HTTP 403/.test(error.message)) {
        for (const remaining of targets.slice(targets.indexOf(product) + 1)) report.skipped.push({ numericId: remaining.numericId, name: remaining.name, reason: 'Stopped after API authorization or rate limit error; resume later' });
        break;
      }
    }
  }
  const final = await prisma.product.findMany({ where: { numericId: { gte: 9, lte: 308 } }, select: { image: true } });
  report.summary = { productsFound: targets.length, updated: report.updated.length, alreadyAssigned: report.alreadyAssigned.length, skipped: report.skipped.length, failed: report.failed.length, uniqueImageUrls: new Set(final.map(p => p.image)).size, uniquePexelsPhotoIds: new Set(final.map(p => photoId(p.image)).filter(Boolean)).size };
}

main().catch(error => { report.error = error.message; process.exitCode = 1; }).finally(async () => {
  await prisma.$disconnect();
  fs.writeFileSync(path.join(__dirname, 'product-image-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.summary || { error: report.error }, null, 2));
});
