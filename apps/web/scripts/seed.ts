/**
 * Database seed script for local development.
 * Run with: pnpm db:seed
 * Idempotent — safe to run repeatedly.
 */
import 'dotenv/config';
import { db } from '../lib/db/client';
import { jobSources } from '../lib/db/schema';
import { eq } from 'drizzle-orm';

const SEED_SOURCES = [
  {
    name: 'SimplifyJobs — Summer 2026 Internships',
    type: 'github_list',
    config: {
      type: 'github_list',
      rawUrl: 'https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json',
      term: 'Summer 2026',
    },
  },
  {
    name: 'SimplifyJobs — New Grad Positions',
    type: 'github_list',
    config: {
      type: 'github_list',
      rawUrl: 'https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json',
      term: 'New Grad 2026',
    },
  },
  {
    name: 'Greenhouse — Shopify',
    type: 'greenhouse',
    config: { type: 'greenhouse', company: 'shopify' },
  },
  {
    name: 'Greenhouse — Stripe',
    type: 'greenhouse',
    config: { type: 'greenhouse', company: 'stripe' },
  },
] as const;

async function main() {
  console.log('🌱 Seeding job sources...');
  let added = 0;
  for (const source of SEED_SOURCES) {
    const existing = await db.query.jobSources.findFirst({
      where: eq(jobSources.name, source.name),
    });
    if (existing) {
      console.log(`  ✓ exists: ${source.name}`);
      continue;
    }
    await db.insert(jobSources).values({
      name: source.name,
      type: source.type,
      config: source.config,
      isActive: true,
    });
    console.log(`  + added: ${source.name}`);
    added++;
  }
  console.log(`\n✅ Done. Added ${added} new sources.`);
  console.log('   Sign up at http://localhost:3000 to create your user account.');
}

main().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
