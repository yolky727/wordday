/* WORDDAY entry flow. The stage lives on <html> so the stylesheet can gate the first paint. */
(() => {
  'use strict';
  const root = document.documentElement;
  const splash = document.getElementById('wdSplash');
  const splashButton = document.getElementById('wdEnter');
  const selector = document.getElementById('wdModes');
  const buttons = selector.querySelectorAll('button[data-entry-mode]');
  const studyBack = document.getElementById('wdStudyBack');
  const world = document.getElementById('wdWorld');
  const stage = () => root.dataset.entryStage;
  const isLearning = () => stage() === 'learning';
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let offered = false;
  let ready = false;
  let pressing = false;

  function show(next) {
    if (stage() === 'world' && next !== 'world') window.WDWorld40.close();
    root.dataset.entryStage = next;
    for (const element of document.body.children) {
      if (['SCRIPT', 'STYLE', 'LINK'].includes(element.tagName)) continue;
      const active = element === splash ? ['splash', 'entering'].includes(next)
        : element === selector ? next === 'choose'
        : element === world ? next === 'world'
        : next === 'learning';
      element.inert = !active;
    }
    splash.classList.toggle('visible', next === 'splash' || next === 'entering');
    if (next === 'splash') {
      splash.classList.remove('leaving');
      splashButton.disabled = !ready;
      splashButton.focus({preventScroll: true});
    }
    if (next === 'choose') selector.querySelector('.wd40-selector').focus({preventScroll:true});
  }

  function moveToChooser(event) {
    if (!ready || stage() !== 'splash') return;
    show('entering');
    splashButton.disabled = true;
    if (typeof playFeedback === 'function') playFeedback('finish');
    const rect = splash.getBoundingClientRect();
    const x = event.detail ? event.clientX - rect.left : rect.width / 2;
    const y = event.detail ? event.clientY - rect.top : rect.height / 2;
    splash.style.setProperty('--tap-x', x + 'px');
    splash.style.setProperty('--tap-y', y + 'px');
    splash.classList.add('leaving');
    setTimeout(() => show('choose'), reducedMotion() ? 0 : 500);
  }

  function enterLearning() {
    if (!ready || stage() !== 'choose') return;
    show('learning');
    studyBack.focus({preventScroll: true});
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!isLearning() || offered) return;
      offered = true;
      document.dispatchEvent(new CustomEvent('wordday:learning-entered', {detail: {mode: 'learning'}}));
    }));
  }

  function enterMode(event) {
    if (stage() !== 'choose' || pressing) return;
    pressing = true;
    const button = event.currentTarget;
    const mode = button.dataset.entryMode;
    button.classList.add('is-pressed');
    if (typeof playFeedback === 'function') playFeedback('tap');
    setTimeout(() => {
      pressing = false;
      button.classList.remove('is-pressed');
      if (stage() !== 'choose') return;
      if (mode === 'learning') enterLearning();
      else {
        show('world');
        window.WDWorld40.open();
      }
    }, reducedMotion() ? 0 : 170);
  }

  function enable() {
    if (root.lang === 'en') {
      selector.setAttribute('aria-label','Choose a mode');
      studyBack.setAttribute('aria-label','Return to mode selection');
      studyBack.title = 'Return to mode selection';
    }
    buttons.forEach(button => button.addEventListener('click', enterMode));
    studyBack.onclick = () => {
      if (!window.WDExpressionAudioActive && !document.querySelector('dialog[open], #wildOverlay.show')) {
        if (typeof playFeedback === 'function') playFeedback('tap');
        show('choose');
      }
    };
    splashButton.addEventListener('click', moveToChooser);
    ready = true;
    show('splash');
    window.WDLocale37?.translate(splash);
  }

  window.WDEntry374 = {
    isLearning,
    enterLearning,
    toModes: () => { if (stage() === 'world') show('choose'); },
    get stage() { return stage(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enable, {once: true});
  else enable();
})();
