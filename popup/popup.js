/**
 * Popup script — handles UI state, instance connection, and import trigger.
 */

const $ = (sel) => document.querySelector(sel);

let currentInstance = '';
let currentQuiz = null;

// ─── Init ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Load instance URL
  chrome.runtime.sendMessage({ type: 'GET_INSTANCE' }, (url) => {
    if (url) {
      currentInstance = url;
      showConnected(url);
    } else {
      showDisconnected();
    }
  });

  // Load quiz data
  chrome.runtime.sendMessage({ type: 'GET_QUIZ_DATA' }, (data) => {
    if (data) {
      currentQuiz = data;
      showQuiz(data);
    } else {
      showNoQuiz();
    }
    updateImportButton();
  });

  // Connect button
  $('#btn-connect').addEventListener('click', () => {
    const url = $('#instance-url').value.trim();
    if (!url) return;
    // Normalize URL
    const normalized = url.replace(/\/$/, '');
    chrome.runtime.sendMessage({ type: 'SET_INSTANCE', url: normalized }, () => {
      currentInstance = normalized;
      showConnected(normalized);
      updateImportButton();
    });
  });

  // Enter key on input
  $('#instance-url').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('#btn-connect').click();
  });

  // Disconnect button
  $('#btn-disconnect').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'SET_INSTANCE', url: '' }, () => {
      currentInstance = '';
      showDisconnected();
      updateImportButton();
    });
  });

  // Import button
  $('#btn-import').addEventListener('click', handleImport);
});

// ─── UI helpers ────────────────────────────────────────────────────
function showConnected(url) {
  $('#instance-disconnected').style.display = 'none';
  $('#instance-connected').style.display = 'flex';
  try {
    const host = new URL(url).host;
    $('#instance-label').textContent = host;
  } catch {
    $('#instance-label').textContent = url;
  }
}

function showDisconnected() {
  $('#instance-disconnected').style.display = 'flex';
  $('#instance-connected').style.display = 'none';
}

function showQuiz(data) {
  $('#quiz-found').style.display = 'block';
  $('#quiz-none').style.display = 'none';
  $('#quiz-title').textContent = data.title || 'Untitled Quiz';
  $('#quiz-count').textContent = data.questions?.length || 0;
  $('#quiz-source').textContent = data.source ? ` · ${data.source}` : '';
}

function showNoQuiz() {
  $('#quiz-found').style.display = 'none';
  $('#quiz-none').style.display = 'block';
}

function updateImportButton() {
  const btn = $('#btn-import');
  btn.disabled = !currentInstance || !currentQuiz;
}

function showStatus(text, isError = false) {
  const el = $('#status');
  el.style.display = 'block';
  el.textContent = text;
  el.className = isError ? 'status error' : 'status';
}

// ─── Import handler ────────────────────────────────────────────────
async function handleImport() {
  if (!currentInstance || !currentQuiz) return;

  const btn = $('#btn-import');
  btn.disabled = true;
  btn.textContent = 'Wird gesendet...';
  showStatus('Offne SupportOER...');

  chrome.runtime.sendMessage({ type: 'SEND_TO_SUPPORTOER' }, (response) => {
    if (response?.ok) {
      btn.textContent = '✓ Gesendet!';
      btn.classList.add('success');
      showStatus('Quiz wurde an SupportOER gesendet. Bestätige den Import im geöffneten Tab.');

      // Reset after delay
      setTimeout(() => {
        btn.textContent = 'An SupportOER senden';
        btn.classList.remove('success');
        btn.disabled = false;
        currentQuiz = null;
        showNoQuiz();
        updateImportButton();
      }, 5000);
    } else {
      btn.textContent = 'An SupportOER senden';
      btn.disabled = false;
      showStatus(response?.error || 'Fehler beim Senden', true);
    }
  });
}
