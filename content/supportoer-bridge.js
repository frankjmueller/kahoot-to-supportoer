/**
 * Bridge content script — runs on SupportOER pages.
 *
 * When the /quiz-import page loads and there is a pending import,
 * this script sends the quiz data to the page via window.postMessage.
 */

(function () {
  'use strict';

  // Only act on quiz-import pages
  if (!window.location.pathname.includes('/quiz-import')) return;

  // Check for pending import data
  chrome.storage.local.get(['pendingImport'], (result) => {
    const pending = result.pendingImport;
    if (!pending || !pending.quizData) return;

    console.log('[Kahoot→SupportOER] Bridge: sending quiz data to SupportOER page');

    // Wait a moment for the React app to mount and set up the message listener
    setTimeout(() => {
      window.postMessage({
        type: 'SOER_QUIZ_IMPORT',
        version: 1,
        payload: pending.quizData,
      }, window.location.origin);
    }, 1500);

    // Listen for acknowledgment from SupportOER
    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'SOER_QUIZ_IMPORT_ACK') return;

      console.log('[Kahoot→SupportOER] Bridge: received ACK:', event.data.status);

      if (event.data.status === 'saved') {
        chrome.runtime.sendMessage({ type: 'IMPORT_COMPLETE' });
      }
    });
  });
})();
