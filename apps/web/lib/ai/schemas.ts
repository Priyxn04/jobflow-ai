import { z } from 'zod';

export const parsedResumeSchema = z.object({
  personal: z.object({
    fullName: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    linkedin: z.string().nullable(),
    github: z.string().nullable(),
    portfolio: z.string().nullable(),
    location: z.string().nullable(),
  }),
  education: z.array(z.object({
    school: z.string(),
    degree: z.string().nullable(),
    fieldOfStudy: z.string().nullable(),
    gpa: z.string().nullable(),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(), // May be "Expected May 2027"
    relevantCourses: z.array(z.string()).default([]),
    honors: z.array(z.string()).default([]),
  })),
  experience: z.array(z.object({
    company: z.string(),
    role: z.string(),
    location: z.string().nullable(),
    startDate: z.string().nullable(),
    endDate: z.string().nullable(),
    current: z.boolean().default(false),
    bullets: z.array(z.object({
      text: z.string(),
      hasMetric: z.boolean(),
      technologies: z.array(z.string()).default([]),
    })),
  })),
  projects: z.array(z.object({
    name: z.string(),
    description: z.string().nullable(),
    url: z.string().nullable(),
    technologies: z.array(z.string()).default([]),
    bullets: z.array(z.string()).default([]),
  })),
  skills: z.object({
    languages: z.array(z.string()).default([]),
    frameworks: z.array(z.string()).default([]),
    tools: z.array(z.string()).default([]),
    other: z.array(z.string()).default([]),
  }),
  certifications: z.array(z.object({
    name: z.string(),
    issuer: z.string().nullable(),
    date: z.string().nullable(),
  })).default([]),
});
export type ParsedResume = z.infer<typeof parsedResumeSchema>;

export const matchAnalysisSchema = z.object({
  score: z.number().int().min(0).max(100),
  verdict: z.enum(['strong_match', 'good_match', 'stretch', 'poor_fit']),
  summary: z.string().max(300),
  matchedRequirements: z.array(z.object({
    requirement: z.string(),
    evidence: z.string(), // Which resume item supports it
  })),
  missingRequirements: z.array(z.object({
    requirement: z.string(),
    severity: z.enum(['hard', 'soft']),
    suggestion: z.string().nullable(),
  })),
  keywordGaps: z.object({
    present: z.array(z.string()),
    missing: z.array(z.string()),
    weak: z.array(z.string()),
  }),
  dealBreakers: z.array(z.string()).default([]),
});
export type MatchAnalysis = z.infer<typeof matchAnalysisSchema>;

export const bulletRewriteSchema = z.object({
  rewrites: z.array(z.object({
    originalIndex: z.number().int(),
    original: z.string(),
    improved: z.string().nullable(),
    unchanged: z.boolean(),
    reason: z.string(),
    confidence: z.enum(['high', 'medium', 'low']),
    fabricationRisk: z.boolean(),
  })),
});
export type BulletRewrites = z.infer<typeof bulletRewriteSchema>;

export const coverLetterSchema = z.object({
  variants: z.array(z.object({
    label: z.string(), // e.g., "Enthusiastic", "Direct"
    body: z.string(),
    wordCount: z.number().int(),
  })).length(2),
});
export type CoverLetterOutput = z.infer<typeof coverLetterSchema>;
