import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db/client';
import { users, resumes, resumeVersions, jobs, applications } from '@/lib/db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ResumeUploadButton } from '@/components/resumes/ResumeUploadButton';
import { SetDefaultResumeButton } from '@/components/resumes/SetDefaultResumeButton';
import { FileText, Download, Clock, GitBranch, Target, Upload } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ResumeLabPage() {
  const { userId: clerkId } = await auth();
  if (!clerkId) redirect('/sign-in');

  const user = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!user) redirect('/onboard');

  const resumeRows = await db.select({
    resume: resumes,
    latestVersion: {
      id: resumeVersions.id,
      versionLabel: resumeVersions.versionLabel,
      fileType: resumeVersions.fileType,
      createdAt: resumeVersions.createdAt,
      tailoredForJobId: resumeVersions.tailoredForJobId,
    },
    usedCount: sql<number>`(
      select count(*)::int from ${applications}
      where ${applications.resumeVersionId} = ${resumeVersions.id}
    )`,
  })
    .from(resumes)
    .leftJoin(resumeVersions, eq(resumeVersions.resumeId, resumes.id))
    .where(eq(resumes.userId, user.id))
    .orderBy(desc(resumes.isDefault), desc(resumeVersions.createdAt));

  const byResume = new Map<string, {
    resume: typeof resumes.$inferSelect;
    versions: Array<{
      id: string;
      versionLabel: string | null;
      createdAt: Date;
      tailoredForJobId: string | null;
      usedCount: number;
    }>;
  }>();

  for (const row of resumeRows) {
    if (!byResume.has(row.resume.id)) {
      byResume.set(row.resume.id, { resume: row.resume, versions: [] });
    }
    if (row.latestVersion?.id) {
      byResume.get(row.resume.id)!.versions.push({
        id: row.latestVersion.id,
        versionLabel: row.latestVersion.versionLabel,
        createdAt: row.latestVersion.createdAt,
        tailoredForJobId: row.latestVersion.tailoredForJobId,
        usedCount: row.usedCount,
      });
    }
  }

  const tailoredJobIds = Array.from(byResume.values())
    .flatMap(g => g.versions)
    .map(v => v.tailoredForJobId)
    .filter((x): x is string => !!x);

  const tailoredJobs = tailoredJobIds.length > 0
    ? await db.select({ id: jobs.id, company: jobs.company, title: jobs.title })
        .from(jobs)
        .where(sql`${jobs.id} = ANY(${tailoredJobIds})`)
    : [];
  const jobById = new Map(tailoredJobs.map(j => [j.id, j]));

  const groups = Array.from(byResume.values());

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Resume Lab</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your base resume and its tailored variants.
          </p>
        </div>
        <ResumeUploadButton />
      </header>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Upload className="h-6 w-6" />
          </div>
          <h3 className="font-semibold">No resumes yet</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            Upload your primary resume to unlock match scores, tailoring, and cover letter generation.
          </p>
          <div className="mt-5"><ResumeUploadButton /></div>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(({ resume, versions }) => (
            <section key={resume.id} className="rounded-xl border bg-card">
              <header className="flex items-start justify-between gap-3 border-b p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold">{resume.name}</h2>
                    {resume.isDefault && (
                      <Badge className="bg-primary/10 text-primary hover:bg-primary/15">Default</Badge>
                    )}
                    {resume.roleFamily && (
                      <Badge variant="outline" className="capitalize">{resume.roleFamily}</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {versions.length} {versions.length === 1 ? 'version' : 'versions'} · Created {new Date(resume.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {!resume.isDefault && <SetDefaultResumeButton resumeId={resume.id} />}
              </header>

              <ul className="divide-y">
                {versions.map(v => {
                  const tailored = v.tailoredForJobId ? jobById.get(v.tailoredForJobId) : null;
                  return (
                    <li key={v.id} className="flex items-center gap-4 p-4">
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md bg-muted">
                        {tailored
                          ? <GitBranch className="h-4 w-4 text-muted-foreground" />
                          : <FileText className="h-4 w-4 text-muted-foreground" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{v.versionLabel ?? 'Untitled version'}</span>
                          {tailored && (
                            <Badge variant="secondary" className="gap-1 text-[10px]">
                              <Target className="h-2.5 w-2.5" />
                              Tailored for {tailored.company}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(v.createdAt).toLocaleDateString()}
                          </span>
                          {v.usedCount > 0 && (
                            <span>Used in {v.usedCount} {v.usedCount === 1 ? 'application' : 'applications'}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/app/resumes/${v.id}`}>View</Link>
                        </Button>
                        <Button asChild size="sm" className="gap-1.5">
                          <a href={`/api/resumes/${v.id}/pdf`} download>
                            <Download className="h-3.5 w-3.5" /> PDF
                          </a>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
