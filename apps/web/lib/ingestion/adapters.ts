/**
 * Normalized shape every adapter returns. The ingestion pipeline dedupes,
 * upserts, and embeds downstream — adapters just emit clean data.
 */
export interface NormalizedJob {
  externalId: string;
  company: string;
  title: string;
  location: string | null;
  remoteType: 'remote' | 'hybrid' | 'onsite' | null;
  employmentType: 'intern' | 'coop' | 'newgrad' | 'fulltime' | 'parttime' | 'contract' | null;
  term: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  sponsorship: 'offered' | 'not_offered' | 'unknown';
  description: string;
  requirements: string | null;
  applyUrl: string;
  postedAt: Date | null;
  closesAt: Date | null;
  rawPayload: unknown;
}

export interface JobAdapter {
  name: string;
  fetch(config: Record<string, unknown>): Promise<NormalizedJob[]>;
}

/**
 * Adapter for curated student internship JSON lists
 * (e.g., SimplifyJobs/Summer2026-Internships, pittcsc).
 * These repos publish structured JSON we can consume directly.
 */
export const githubListAdapter: JobAdapter = {
  name: 'github_list',
  async fetch(config) {
    const { rawUrl, term } = config as { rawUrl: string; term: string };
    const res = await fetch(rawUrl, {
      headers: { 'User-Agent': 'JobFlowAI-Ingestor/1.0' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
    const data = (await res.json()) as Array<{
      company_name: string;
      title: string;
      locations: string[];
      url: string;
      date_posted: number | string;
      active: boolean;
      is_visible: boolean;
      sponsorship?: string;
      season?: string;
    }>;

    return data
      .filter(j => j.active && j.is_visible && j.url)
      .map(j => {
        const locs = j.locations ?? [];
        const remoteType = locs.some(l => /remote/i.test(l))
          ? 'remote' as const
          : locs.some(l => /hybrid/i.test(l)) ? 'hybrid' as const : 'onsite' as const;

        const postedAt = typeof j.date_posted === 'number'
          ? new Date(j.date_posted * 1000)
          : new Date(j.date_posted);

        return {
          externalId: `gh:${j.company_name}:${j.title}:${j.url}`,
          company: j.company_name.trim(),
          title: j.title.trim(),
          location: locs.join(' | ') || null,
          remoteType,
          employmentType: 'intern' as const,
          term,
          salaryMin: null,
          salaryMax: null,
          currency: 'USD',
          sponsorship: j.sponsorship === 'Offers Sponsorship' ? 'offered' as const
            : j.sponsorship === 'Does Not Offer Sponsorship' ? 'not_offered' as const
            : 'unknown' as const,
          description: `${j.title} at ${j.company_name}. Location: ${locs.join(', ')}.`,
          requirements: null,
          applyUrl: j.url,
          postedAt,
          closesAt: null,
          rawPayload: j,
        };
      });
  },
};

/**
 * Greenhouse public jobs API. Many startups publish their board at
 * https://boards-api.greenhouse.io/v1/boards/{company}/jobs?content=true
 */
export const greenhouseAdapter: JobAdapter = {
  name: 'greenhouse',
  async fetch(config) {
    const { company } = config as { company: string };
    const url = `https://boards-api.greenhouse.io/v1/boards/${company}/jobs?content=true`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`Greenhouse fetch failed: ${res.status}`);

    const { jobs } = (await res.json()) as {
      jobs: Array<{
        id: number;
        title: string;
        location: { name: string };
        absolute_url: string;
        updated_at: string;
        content: string; // HTML
        metadata?: Array<{ name: string; value: string | null }>;
      }>;
    };

    return jobs.map(j => {
      const description = stripHtml(j.content);
      const isIntern = /intern|co-?op/i.test(j.title);
      const isNewGrad = /new grad|graduate|entry.?level/i.test(j.title);

      return {
        externalId: `gh-board:${company}:${j.id}`,
        company: company.replace(/[-_]/g, ' ').replace(/\b\w/g, m => m.toUpperCase()),
        title: j.title,
        location: j.location?.name ?? null,
        remoteType: /remote/i.test(j.location?.name ?? '') ? 'remote' as const : 'onsite' as const,
        employmentType: isIntern ? 'intern' as const : isNewGrad ? 'newgrad' as const : 'fulltime' as const,
        term: extractTerm(j.title),
        salaryMin: null,
        salaryMax: null,
        currency: 'USD',
        sponsorship: 'unknown' as const,
        description,
        requirements: null,
        applyUrl: j.absolute_url,
        postedAt: new Date(j.updated_at),
        closesAt: null,
        rawPayload: j,
      };
    });
  },
};

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTerm(title: string): string | null {
  const m = title.match(/(spring|summer|fall|winter)\s+(20\d{2})/i);
  if (m) return `${capitalize(m[1])} ${m[2]}`;
  if (/new grad/i.test(title)) {
    const y = title.match(/20\d{2}/);
    return y ? `New Grad ${y[0]}` : 'New Grad';
  }
  return null;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
