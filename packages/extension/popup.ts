/**
 * Extension popup controller.
 * Flow: on open, check token → extract from active tab → show preview → user clicks Save.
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

const $ = (id: string) => document.getElementById(id)!;
const connection = $('connection');
const main = $('main');
const setup = $('setup');
const saveBtn = $('save') as HTMLButtonElement;
const configureBtn = $('configure') as HTMLButtonElement;
const cancelSetupBtn = $('cancel-setup') as HTMLButtonElement;
const saveTokenBtn = $('save-token') as HTMLButtonElement;
const tokenInput = $('token') as HTMLInputElement;
const toast = $('toast');

let currentJob: ExtractedJob | null = null;

async function init() {
  const { token } = await chrome.storage.local.get('token');
  if (token) {
    connection.className = 'status connected';
    connection.textContent = 'Connected';
    await extractFromActiveTab();
  } else {
    connection.className = 'status disconnected';
    connection.textContent = 'Not connected';
    showSetup();
  }
}

async function extractFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    showToast('No active tab', 'error');
    saveBtn.disabled = true;
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'JOBFLOW_EXTRACT' });
    if (!response?.ok) throw new Error('Extraction failed');
    currentJob = response.data;
    renderPreview(currentJob);
  } catch (err) {
    // Content script not injected on this page
    showToast("Can't read this page. Visit a job posting to save it.", 'error');
    saveBtn.disabled = true;
    currentJob = null;
  }
}

function renderPreview(job: ExtractedJob) {
  $('f-company').textContent = job.company || '—';
  $('f-title').textContent = job.title || '—';
  $('f-location').textContent = job.location || 'Not specified';
  $('f-description').textContent = job.description
    ? job.description.slice(0, 400).trim() + (job.description.length > 400 ? '…' : '')
    : 'No description found';

  saveBtn.disabled = !job.title || !job.company;
}

function showSetup() {
  main.style.display = 'none';
  setup.classList.add('show');
  setTimeout(() => tokenInput.focus(), 50);
}

function hideSetup() {
  setup.classList.remove('show');
  main.style.display = 'block';
}

function showToast(msg: string, kind: 'success' | 'error') {
  toast.className = `toast ${kind}`;
  toast.textContent = msg;
  setTimeout(() => { toast.className = ''; toast.textContent = ''; }, 3000);
}

saveBtn.addEventListener('click', async () => {
  if (!currentJob) return;
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  const result: { ok: boolean; error?: string; jobId?: string } =
    await chrome.runtime.sendMessage({ type: 'JOBFLOW_SAVE', job: currentJob });

  if (result.ok) {
    showToast('Saved to tracker', 'success');
    saveBtn.textContent = 'Saved ✓';
    setTimeout(() => window.close(), 1200);
  } else {
    showToast(result.error ?? 'Save failed', 'error');
    saveBtn.textContent = 'Save to JobFlow';
    saveBtn.disabled = false;
  }
});

configureBtn.addEventListener('click', showSetup);
cancelSetupBtn.addEventListener('click', hideSetup);

saveTokenBtn.addEventListener('click', async () => {
  const token = tokenInput.value.trim();
  if (!token.startsWith('jft_')) {
    showToast('Token should start with jft_', 'error');
    return;
  }
  await chrome.storage.local.set({ token });
  connection.className = 'status connected';
  connection.textContent = 'Connected';
  hideSetup();
  showToast('Connected', 'success');
  await extractFromActiveTab();
});

tokenInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveTokenBtn.click();
});

init();
