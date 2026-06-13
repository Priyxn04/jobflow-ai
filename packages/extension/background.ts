/**
 * Extension background service worker.
 *
 * Responsibilities:
 *   1. Store a session token scoped to the extension (user pastes it from Settings once)
 *   2. POST extracted jobs to the JobFlow API
 *   3. Show a context menu "Save to JobFlow" on any page
 *   4. Badge the icon with unsaved count (future)
 */

const API_URL = 'https://jobflow.ai'; // swap to http://localhost:3000 in dev

interface ExtractedJob {
  source: string;
  company: string | null;
  title: string | null;
  location: string | null;
  description: string | null;
  applyUrl: string;
  postedAt: string | null;
}

async function getToken(): Promise<string | null> {
  const { token } = await chrome.storage.local.get('token');
  return token ?? null;
}

async function saveJob(job: ExtractedJob): Promise<{ ok: boolean; error?: string; jobId?: string }> {
  const token = await getToken();
  if (!token) return { ok: false, error: 'Not connected. Open the extension and paste your token.' };

  try {
    const res = await fetch(`${API_URL}/api/extension/save-job`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(job),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error ?? `HTTP ${res.status}` };
    return { ok: true, jobId: data.jobId };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

// Context menu
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'jobflow-save',
    title: 'Save this job to JobFlow',
    contexts: ['page'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'jobflow-save' || !tab?.id) return;
  const [response] = await chrome.tabs.sendMessage(tab.id, { type: 'JOBFLOW_EXTRACT' })
    .then(r => [r]).catch(() => [null]);
  if (!response?.ok) {
    await showBadge('?');
    return;
  }
  const result = await saveJob(response.data);
  await showBadge(result.ok ? '✓' : '!');
});

// Message relay from popup
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'JOBFLOW_SAVE') {
    (async () => {
      const result = await saveJob(msg.job);
      sendResponse(result);
    })();
    return true;
  }
});

async function showBadge(text: string) {
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({
    color: text === '✓' ? '#10b981' : '#ef4444',
  });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2000);
}
