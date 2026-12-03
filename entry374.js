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
  let selected = 0;
  let gesture = null;
  let suppressClick = false;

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
    if (next === 'choose') {
      delete root.dataset.modeArrival;
      selectMode(0, false);
      selector.querySelector('.wd40-selector').focus({preventScroll:true});
    }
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

  function selectMode(index, sound = true) {
    const changed = index !== selected;
    selected = index;
    buttons.forEach((button,i) => {
      const active = i === selected;
      button.classList.toggle('is-selected',active);
      button.hidden = !active;
    });
    selector.dataset.selected = buttons[selected].dataset.entryMode;
    if (changed && sound && typeof playFeedback === 'function') playFeedback('tap');
  }

  function startGesture(event) {
    if (event.button !== 0 || pressing || gesture || event.target?.closest('#wdModeSettingsOpen,#wdModeSettings')) return;
    suppressClick = false;
    gesture = {id:event.pointerId, x:event.clientX, y:event.clientY, dragging:false};
  }

  function moveGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) {
      gesture.dragging = true;
      selector.setPointerCapture?.(event.pointerId);
      selector.classList.add('is-dragging');
    }
    if (gesture.dragging) {
      selector.style.setProperty('--mode-drag', Math.max(-44,Math.min(44,dx*.34)) + 'px');
    }
  }

  function endGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const swipe = event.type === 'pointerup' && Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy)*1.2;
    suppressClick = gesture.dragging || swipe;
    gesture = null;
    selector.classList.remove('is-dragging');
    selector.style.removeProperty('--mode-drag');
    if (swipe) selectMode(dx < 0 ? 1 : 0);
  }

  function enterMode(event) {
    if (stage() !== 'choose' || pressing || document.getElementById('wdModeSettings')?.open || (suppressClick && event.detail)) return;
    pressing = true;
    const button = event.currentTarget;
    const mode = button.dataset.entryMode;
    selectMode(mode === 'world' ? 1 : 0, false);
    selector.dataset.departing = mode;
    if (typeof playFeedback === 'function') playFeedback('tap');
    setTimeout(() => {
      pressing = false;
      delete selector.dataset.departing;
      if (stage() !== 'choose') return;
      root.dataset.modeArrival = mode;
      if (mode === 'learning') enterLearning();
      else {
        show('world');
        window.WDWorld40.open();
      }
    }, reducedMotion() ? 0 : mode === 'world' ? 300 : 175);
  }

  function enable() {
    if (root.lang === 'en') {
      selector.setAttribute('aria-label','Choose a mode');
      document.getElementById('wdModeSettingsOpen')?.setAttribute('aria-label','Settings');
      studyBack.setAttribute('aria-label','Return to mode selection');
      studyBack.title = 'Return to mode selection';
    }
    // A pointer can start anywhere on the mode page, including outside the card.
    selector.addEventListener('pointerdown',startGesture);
    selector.addEventListener('pointermove',moveGesture);
    for (const name of ['pointerup','pointercancel','lostpointercapture']) selector.addEventListener(name,endGesture);
    selector.addEventListener('keydown',event => {
      if (pressing || event.target?.closest('#wdModeSettingsOpen,#wdModeSettings')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        selectMode(event.key === 'ArrowRight' ? 1 : 0);
        buttons[selected].focus();
      } else if (event.key === 'Enter' && event.target === selector.querySelector('.wd40-selector')) {
        event.preventDefault();
        buttons[selected].click();
      }
    });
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
