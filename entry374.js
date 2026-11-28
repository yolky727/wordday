/* WORDDAY entry flow. The stage lives on <html> so the stylesheet can gate the first paint. */
(() => {
  'use strict';
  const root = document.documentElement;
  const splash = document.getElementById('wdSplash');
  const splashButton = document.getElementById('wdEnter');
  const selector = document.getElementById('wdModes');
  const track = document.getElementById('wdModeTrack');
  const enterButton = document.getElementById('wdModeEnter');
  const studyBack = document.getElementById('wdStudyBack');
  const world = document.getElementById('wdWorld');
  const cards = Array.from(track.children);
  const dots = [];
  const stage = () => root.dataset.entryStage;
  const isLearning = () => stage() === 'learning';
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let selected = 0;
  let offered = false;
  let ready = false;
  let blocked = false;
  let target = null;
  let slideTimeout;
  let settleTimeout;
  let touching = false;

  function show(next) {
    clearTimeout(settleTimeout);
    touching = false;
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
      target = null;
      jump(selected, false);
      document.getElementById('wdModeTitle').focus({preventScroll: true});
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

  function updateSelection(index) {
    selected = index;
    cards.forEach((card, i) => card.classList.toggle('selected', i === index));
    dots.forEach((dot, i) => dot.setAttribute('aria-current', i === index ? 'true' : 'false'));
    document.getElementById('wdModePrev').disabled = index === 0;
    document.getElementById('wdModeNext').disabled = index === cards.length - 1;
    const mode = index === 0 ? 'World' : 'Study';
    enterButton.firstChild.textContent = (document.documentElement.lang === 'en' ? 'Enter ' : '进入 ') + mode + ' ';
  }

  function offset(card) {
    return card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
  }

  function selectWithFeedback(index) {
    if (index === selected) return;
    updateSelection(index);
    if (typeof playFeedback === 'function') playFeedback('tap');
  }

  function jump(index, animate = true) {
    index = Math.max(0, Math.min(cards.length - 1, index));
    clearTimeout(settleTimeout);
    if (animate) selectWithFeedback(index);
    else updateSelection(index);
    clearTimeout(slideTimeout);
    const smooth = animate && !reducedMotion();
    target = smooth ? index : null;
    track.scrollTo({left: offset(cards[index]), behavior: smooth ? 'smooth' : 'instant'});
    if (smooth) slideTimeout = setTimeout(() => { target = null; sync(); }, 600);
  }

  function sync() {
    if (stage() !== 'choose') return;
    if (target !== null && Math.abs(track.scrollLeft - offset(cards[target])) > 3) return;
    target = null;
    const distances = cards.map(card => Math.abs(track.scrollLeft - offset(card)));
    selectWithFeedback(distances.indexOf(Math.min(...distances)));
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

  function enterMode() {
    if (stage() !== 'choose') return;
    if (!touching) sync();
    if (cards[selected].dataset.entryMode === 'learning') {
      enterLearning();
    } else {
      show('world');
      window.WDWorld40.open();
    }
  }

  function enable() {
    const en = root.lang === 'en';
    if (en) {
      document.getElementById('wdModeTitle').textContent = 'Choose a mode';
      document.getElementById('wdModeSplash').ariaLabel = 'Return to start screen';
      document.getElementById('wdModeSplash').title = 'Return to start screen';
      document.getElementById('wdModePrev').ariaLabel = 'Previous mode';
      document.getElementById('wdModeNext').ariaLabel = 'Next mode';
      track.ariaLabel = 'Switch modes';
      studyBack.ariaLabel = 'Return to mode selection';
      studyBack.title = 'Return to mode selection';
      cards[0].querySelector('p').textContent = 'Discover a city and collect its local English.';
      cards[1].querySelector('p').textContent = 'Words, expressions and daily practice.';
    }
    cards.forEach((card, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.ariaLabel = index === 0 ? 'World' : 'Study';
      dot.onclick = () => jump(index);
      document.getElementById('wdModeDots').append(dot);
      dots.push(dot);
      card.addEventListener('click', () => {
        if (blocked) return;
        if (!touching) sync();
        if (index === selected && target === null) enterMode();
        else jump(index);
      });
    });
    function settleAfterScroll() {
      clearTimeout(settleTimeout);
      if (!touching && stage() === 'choose') settleTimeout = setTimeout(sync, 120);
    }

    track.addEventListener('scroll', settleAfterScroll, {passive: true});
    track.addEventListener('pointerdown', () => { target = null; }, {passive: true});
    let touchX = 0;
    track.addEventListener('touchstart', event => {
      touching = true;
      clearTimeout(settleTimeout);
      touchX = event.touches[0].clientX;
      blocked = false;
    }, {passive: true});
    track.addEventListener('touchend', event => {
      touching = event.touches.length > 0;
      settleAfterScroll();
      if (Math.abs(event.changedTouches[0].clientX - touchX) > 10) {
        blocked = true;
        setTimeout(() => { blocked = false; }, 280);
      }
    }, {passive: true});
    track.addEventListener('touchcancel', () => {
      touching = false;
      settleAfterScroll();
    }, {passive: true});
    selector.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(event.key)) return;
      if (event.target.closest('button')) return;
      event.preventDefault();
      if (event.key === 'Enter' || event.key === ' ') enterMode();
      else jump(selected + (event.key === 'ArrowRight' ? 1 : -1));
    });
    document.getElementById('wdModePrev').onclick = () => jump(selected - 1);
    document.getElementById('wdModeNext').onclick = () => jump(selected + 1);
    document.getElementById('wdModeSplash').onclick = () => show('splash');
    studyBack.onclick = () => {
      if (!window.WDExpressionAudioActive && !document.querySelector('dialog[open], #wildOverlay.show')) show('choose');
    };
    enterButton.onclick = enterMode;
    splashButton.addEventListener('click', moveToChooser);
    ready = true;
    show('splash');
    updateSelection(0);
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
