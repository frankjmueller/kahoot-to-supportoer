/**
 * Background service worker — manages extension state and instance connections.
 *
 * Stores:
 * - supportoerUrl: the connected SupportOER instance URL
 * - lastQuizData: scraped quiz data from Kahoot (passed from content script)
 */

// Listen for messages from content scripts and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'QUIZ_SCRAPED':
      // Content script found quiz data on Kahoot
      chrome.storage.local.set({ lastQuizData: message.payload }, () => {
        // Update badge to show quiz is ready
        chrome.action.setBadgeText({ text: '!' });
        chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
        sendResponse({ ok: true });
      });
      return true; // async response

    case 'GET_QUIZ_DATA':
      // Popup requests the scraped quiz data
      chrome.storage.local.get(['lastQuizData'], (result) => {
        sendResponse(result.lastQuizData || null);
      });
      return true;

    case 'CLEAR_QUIZ_DATA':
      chrome.storage.local.remove('lastQuizData', () => {
        chrome.action.setBadgeText({ text: '' });
        sendResponse({ ok: true });
      });
      return true;

    case 'GET_INSTANCE':
      chrome.storage.local.get(['supportoerUrl'], (result) => {
        sendResponse(result.supportoerUrl || '');
      });
      return true;

    case 'SET_INSTANCE':
      chrome.storage.local.set({ supportoerUrl: message.url }, () => {
        sendResponse({ ok: true });
      });
      return true;

    case 'SEND_TO_SUPPORTOER':
      // Open the import page and pass quiz data via the bridge content script
      chrome.storage.local.get(['supportoerUrl', 'lastQuizData'], (result) => {
        const baseUrl = result.supportoerUrl;
        const quizData = result.lastQuizData;
        if (!baseUrl || !quizData) {
          sendResponse({ ok: false, error: 'No instance URL or quiz data' });
          return;
        }
        const importUrl = `${baseUrl.replace(/\/$/, '')}/quiz-import`;
        // Open the import page — the bridge content script will send postMessage
        chrome.tabs.create({ url: importUrl }, (tab) => {
          // Store the tab ID and quiz data so the bridge can pick it up
          chrome.storage.local.set({
            pendingImport: { tabId: tab.id, quizData },
          }, () => {
            sendResponse({ ok: true, tabId: tab.id });
          });
        });
      });
      return true;

    case 'IMPORT_COMPLETE':
      // Bridge content script confirms import was successful
      chrome.storage.local.remove(['lastQuizData', 'pendingImport'], () => {
        chrome.action.setBadgeText({ text: '' });
        sendResponse({ ok: true });
      });
      return true;
  }
});

// Show badge when extension is installed
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Kahoot→SupportOER] Extension installed');
});
