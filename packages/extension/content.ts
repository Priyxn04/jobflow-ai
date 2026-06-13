/**
 * Extension content script. Extracts structured job data from supported sites
 * and posts it back to the extension when the user clicks the Save button.
 *
 * Site support ladder:
 *   Tier 1 (structured): Greenhouse, Lever, Ashby — DOM is stable, selectors work
 *   Tier 2 (semi-structured): LinkedIn, Indeed — DOM shifts, fallback-heavy
 *   Tier 3 (generic): any page with job-like content — user confirms before save
 */

interface ExtractedJob {
  source: string;
  company: string | null;
  title: string | null;
  location: string | null;
  description: string | null;
  applyUrl: string;
  postedAt: string | null;
}

function text(selector: string, root: ParentNode = document): string | null {
  const el = root.querySelector(selector);
  return el?.textContent?.trim() || null;
}

function extractGreenhouse(): ExtractedJob {
  return {
    source: 'greenhouse',
    company: text('.company-name, .app-title span') ?? inferCompanyFromHost(),
    title: text('.app-title, h1.posting-headline, h1'),
    location: text('.location, .posting-location'),
    description: text('#content, .section-wrapper, #main-content, .opening'),
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function extractLever(): ExtractedJob {
  return {
    source: 'lever',
    company: text('.main-header-logo img')?.toString() ?? inferCompanyFromHost(),
    title: text('.posting-headline h2, h2'),
    location: text('.posting-categories .location, .sort-by-time .posting-category'),
    description: text('.section-wrapper, .content, [data-qa="job-description"]'),
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function extractAshby(): ExtractedJob {
  return {
    source: 'ashby',
    company: text('._companyTitle_ud4nd_29, [class*="companyTitle"]'),
    title: text('h1, [class*="jobTitle"]'),
    location: text('[class*="location"]'),
    description: text('._descriptionText_12ylk_201, [class*="descriptionText"], ._content_ud4nd_71'),
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function extractLinkedIn(): ExtractedJob {
  // LinkedIn selectors change frequently — we use multiple fallbacks
  const title =
    text('.top-card-layout__title') ??
    text('.jobs-unified-top-card__job-title') ??
    text('h1');
  const company =
    text('.topcard__org-name-link') ??
    text('.jobs-unified-top-card__company-name') ??
    text('[data-test="job-details-jobs-unified-top-card__company-name"]');
  const location =
    text('.topcard__flavor--bullet') ??
    text('.jobs-unified-top-card__bullet');
  const description =
    text('.show-more-less-html__markup') ??
    text('.jobs-description__content') ??
    text('[data-test="description"]');

  return {
    source: 'linkedin',
    company,
    title,
    location,
    description,
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function extractIndeed(): ExtractedJob {
  return {
    source: 'indeed',
    company: text('[data-testid="inlineHeader-companyName"], .jobsearch-InlineCompanyRating a'),
    title: text('[data-testid="jobsearch-JobInfoHeader-title"], h1'),
    location: text('[data-testid="inlineHeader-companyLocation"]'),
    description: text('#jobDescriptionText, .jobsearch-jobDescriptionText'),
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function extractWorkday(): ExtractedJob {
  return {
    source: 'workday',
    company: inferCompanyFromHost(),
    title: text('[data-automation-id="jobPostingHeader"] h1, h1'),
    location: text('[data-automation-id="locations"] dd'),
    description: text('[data-automation-id="jobPostingDescription"]'),
    applyUrl: window.location.href,
    postedAt: null,
  };
}

function inferCompanyFromHost(): string | null {
  const host = window.location.hostname;
  const match = host.match(/^(?:boards\.|jobs\.|careers\.)?([^.]+)\./);
  if (!match) return null;
  return match[1].replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function pickExtractor(): () => ExtractedJob {
  const h = window.location.hostname;
  if (h.includes('greenhouse.io')) return extractGreenhouse;
  if (h.includes('lever.co')) return extractLever;
  if (h.includes('ashbyhq.com')) return extractAshby;
  if (h.includes('linkedin.com')) return extractLinkedIn;
  if (h.includes('indeed.com')) return extractIndeed;
  if (h.includes('myworkdayjobs.com')) return extractWorkday;
  // Generic fallback uses meta tags + heuristics
  return () => ({
    source: 'generic',
    company: text('meta[property="og:site_name"]')
      ?? document.querySelector<HTMLMetaElement>('meta[property="og:site_name"]')?.content
      ?? inferCompanyFromHost(),
    title: text('h1') ?? document.title,
    location: null,
    description: text('main') ?? text('article') ?? null,
    applyUrl: window.location.href,
    postedAt: null,
  });
}

// Listen for "save this job" messages from popup / background
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'JOBFLOW_EXTRACT') {
    const data = pickExtractor()();
    sendResponse({ ok: true, data });
    return true;
  }
});

// Expose an auto-extract for the popup on load
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  if (event.data?.type === 'JOBFLOW_AUTO_EXTRACT') {
    const data = pickExtractor()();
    window.postMessage({ type: 'JOBFLOW_EXTRACTED', data }, '*');
  }
});
