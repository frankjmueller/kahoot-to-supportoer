/**
 * Content script for create.kahoot.it
 *
 * Scrapes quiz data from the Kahoot editor/detail page.
 * Strategy: Intercepts fetch responses from the Kahoot API to capture quiz JSON,
 * with DOM scraping as fallback.
 */

(function () {
  'use strict';

  let lastScrapedQuiz = null;

  // ─── Strategy 1: Intercept Kahoot API responses ──────────────────
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    const response = await originalFetch.apply(this, args);
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';

    // Kahoot API endpoints for quiz data
    if (url.includes('/rest/kahoots/') || url.includes('/api/kahoots/')) {
      try {
        const cloned = response.clone();
        const json = await cloned.json();
        if (json && json.questions && Array.isArray(json.questions)) {
          handleQuizData(json);
        }
      } catch {
        // Not JSON or not a quiz response — ignore
      }
    }
    return response;
  };

  // Also intercept XMLHttpRequest for older Kahoot API calls
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._kahootUrl = url;
    return originalXHROpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', function () {
      if (this._kahootUrl && (this._kahootUrl.includes('/rest/kahoots/') || this._kahootUrl.includes('/api/kahoots/'))) {
        try {
          const json = JSON.parse(this.responseText);
          if (json && json.questions && Array.isArray(json.questions)) {
            handleQuizData(json);
          }
        } catch { /* ignore */ }
      }
    });
    return originalXHRSend.apply(this, args);
  };

  // ─── Strategy 2: DOM scraping fallback ───────────────────────────
  function scrapeFromDOM() {
    const titleEl = document.querySelector('[data-functional-selector="kahoot-title"]')
      || document.querySelector('h1')
      || document.querySelector('[class*="title"]');

    const title = titleEl?.textContent?.trim() || document.title.replace(' | Kahoot!', '').trim();

    // Try to find question cards in the editor
    const questionEls = document.querySelectorAll('[data-functional-selector*="question"]');
    if (questionEls.length === 0) return null;

    const questions = [];
    questionEls.forEach((qEl) => {
      const text = qEl.querySelector('[data-functional-selector*="question-content"]')?.textContent?.trim()
        || qEl.querySelector('p, span')?.textContent?.trim() || '';

      const answerEls = qEl.querySelectorAll('[data-functional-selector*="answer"]');
      const choices = [];
      answerEls.forEach((aEl) => {
        const answerText = aEl.textContent?.trim() || '';
        const isCorrect = aEl.classList.contains('correct')
          || aEl.querySelector('[data-functional-selector*="correct"]') !== null
          || aEl.getAttribute('aria-label')?.includes('correct');
        choices.push({ answer: answerText, correct: isCorrect });
      });

      if (text) {
        questions.push({
          type: 'quiz',
          question: text,
          choices,
          time: 20000,
        });
      }
    });

    if (questions.length === 0) return null;

    return {
      source: 'kahoot',
      sourceId: extractKahootId(),
      title,
      questions,
      metadata: {
        originalUrl: window.location.href,
        questionCount: questions.length,
        importedAt: new Date().toISOString(),
        scrapeMethod: 'dom',
      },
    };
  }

  function extractKahootId() {
    // URL pattern: create.kahoot.it/details/{uuid} or /creator/{uuid}
    const match = window.location.pathname.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    return match ? match[1] : `kahoot-${Date.now()}`;
  }

  // ─── Process scraped quiz data ───────────────────────────────────
  function handleQuizData(kahootJson) {
    const quizData = {
      source: 'kahoot',
      sourceId: kahootJson.uuid || kahootJson.id || extractKahootId(),
      title: kahootJson.title || 'Kahoot Quiz',
      questions: (kahootJson.questions || []).map((q) => ({
        kahootType: q.type || 'quiz',
        question: q.question || '',
        choices: (q.choices || []).map((c) => ({
          answer: c.answer || '',
          correct: !!c.correct,
        })),
        time: q.time || q.timeLimit || 20000,
        image: q.image || q.imageUrl || null,
      })),
      metadata: {
        originalUrl: window.location.href,
        questionCount: (kahootJson.questions || []).length,
        importedAt: new Date().toISOString(),
        scrapeMethod: 'api-intercept',
        kahootUuid: kahootJson.uuid || null,
        language: kahootJson.language || null,
      },
    };

    lastScrapedQuiz = quizData;

    // Send to background service worker
    chrome.runtime.sendMessage({
      type: 'QUIZ_SCRAPED',
      payload: quizData,
    });

    console.log(`[Kahoot→SupportOER] Quiz detected: "${quizData.title}" (${quizData.questions.length} questions)`);
  }

  // ─── Periodic DOM check (fallback for SPAs) ──────────────────────
  let domCheckInterval = null;
  function startDOMCheck() {
    if (domCheckInterval) return;
    domCheckInterval = setInterval(() => {
      if (!lastScrapedQuiz) {
        const data = scrapeFromDOM();
        if (data) {
          handleQuizData({ ...data, questions: data.questions });
        }
      }
    }, 3000);
  }

  // Start DOM check after a delay (give API intercept a chance first)
  setTimeout(startDOMCheck, 5000);

  // Clean up on page unload
  window.addEventListener('beforeunload', () => {
    if (domCheckInterval) clearInterval(domCheckInterval);
  });

  console.log('[Kahoot→SupportOER] Content script loaded on', window.location.href);
})();
