/* City atlas: browsing and bookmarks are separate from daily Study records. */
(() => {
  'use strict';
  const cities = window.WDWorldCities;
  let photoLoad;
  const atlas = document.getElementById('wdWorld');
  const bookmarksKey = 'wordday_world40_bookmarks';
  const progress = window.WDWorldProgress41;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
  const language = () => window.WDLocale37?.language === 'en';
  const t = (zh, en) => language() ? en : zh;
  const cityName = city => t(city[2], city[1]);
  const button = (id, label) => `<button type="button" id="${id}" class="wd40-quiet">${escape(label)}</button>`;
  let bookmarks = new Set();
  let selectedCity = 0;
  let records = [];
  let account = null;
  let request = 0;
  let signingIn = null;
  const indices = new Map(cities.map((city,index) => [city[0],index]));
  const unlocked = index => !!cities[index] && records.some(entry => entry.city === cities[index][0]);
  const newest = () => indices.get(records.at(-1)?.city);
  let savedOpen = false;
  let resizeMap;
  const validKeys = new Set(cities.flatMap(city => city[7].map((_,index) => city[0] + ':' + index)));

  try {
    const prior = JSON.parse(localStorage.getItem(bookmarksKey) || '[]');
    if (Array.isArray(prior)) bookmarks = new Set(prior.filter(key => validKeys.has(key)));
  } catch {}

  function project(lon, lat) {
    return [(lon + 180) / 360, (82 - lat) / 142];
  }

  function drawMap() {
    const canvas = atlas.querySelector('canvas');
    if (!canvas || !canvas.clientWidth) return;
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = bounds.width;
    const height = bounds.height;
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.globalAlpha = .11;
    ctx.beginPath();
    for (const lat of [-45,-30,-15,0,15,30,45,60,75]) {
      const [, y] = project(0, lat);
      ctx.moveTo(0, y * height); ctx.lineTo(width, y * height);
    }
    for (const lon of [-150,-120,-90,-60,-30,0,30,60,90,120,150]) {
      const [x] = project(lon, 0);
      ctx.moveTo(x * width, 0); ctx.lineTo(x * width, height);
    }
    ctx.stroke();
    ctx.globalAlpha = .19;
    for (const coast of window.WDWorldLand || []) {
      ctx.beginPath();
      coast.forEach(([lon,lat], i) => {
        const [x,y] = project(lon,lat);
        if (i === 0) ctx.moveTo(x * width,y * height);
        else ctx.lineTo(x * width,y * height);
      });
      ctx.closePath();
      ctx.fill();
    }
  }

  function row(city, item, index) {
    const [phrase, meaning, zhScope, enScope, zhUsage, enUsage, example] = item;
    const key = city[0] + ':' + index;
    const saved = bookmarks.has(key);
    return `<article class="wd40-entry">
      <div><small>${escape(t(zhScope,enScope))}</small><h3 lang="en">${escape(phrase)}</h3>
       <p class="wd40-meaning" lang="zh-CN">${escape(meaning)}</p>
       <p>${escape(t(zhUsage,enUsage))}</p><blockquote lang="en">${escape(example)}</blockquote></div>
      <button type="button" class="wd40-star" data-world-save="${key}" aria-label="${escape(t('收藏 ','Save ') + phrase)}" aria-pressed="${saved}">${saved ? '★' : '☆'}</button>
    </article>`;
  }

  function photoMarkup(photo, hero = false) {
    return photo ? `<img src="${escape(photo.src)}" alt="${escape(hero ? cityName(cities[selectedCity]) : photo.title)}" ${hero ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">` : '';
  }

  function credits(photos) {
    if (!photos.length) return '';
    return `<details class="wd40-credits"><summary>${t('图片来源','Photo credits')}</summary><ul>
      ${photos.map(p => `<li><a href="${escape(p.page)}" target="_blank" rel="noopener noreferrer">${escape(p.title)}</a>
      · ${escape(p.artist)} · ${p.licenseUrl ? `<a href="${escape(p.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escape(p.license)}</a>` : escape(p.license)}
      · ${t('缩放与压缩','Resized and compressed')}</li>`).join('')}</ul></details>`;
  }

  function render() {
    if (!unlocked(selectedCity)) return;
    const city = cities[selectedCity];
    const [id, en, zh, countryEn, countryZh,,, expressions] = city;
    const daily = selectedCity === newest();
    const photos = window.WDWorldPhotos?.[id] || [];
    const pins = records.map(({city}) => {
      const index = indices.get(city);
      const item = cities[index];
      const [x,y] = project(item[6],item[5]);
      const name = escape(cityName(item));
      return `<button type="button" class="wd40-pin" data-world-city="${index}" aria-current="${index === selectedCity}" aria-label="${name}" title="${name}" style="left:${x*100}%;top:${y*100}%"></button>`;
    }).join('');
    const options = records.map(({city}) => {
      const index = indices.get(city), item = cities[index];
      return `<option value="${index}" ${index === selectedCity ? 'selected' : ''}>${escape(cityName(item))} · ${escape(t(item[4],item[3]))}</option>`;
    }).join('');
    atlas.innerHTML = `<div class="wd40-world-inner">
      <header class="wd40-world-bar">${button('wdWorldBack',t('← 模式','← Modes'))}<strong>WORLD</strong>
        ${button('wdWorldSaved',t('☆ 收藏','☆ Saved'))}</header>
      <section class="wd40-saved" id="wdWorldSavedPanel" aria-labelledby="wdWorldSavedTitle" hidden>
        <h2 id="wdWorldSavedTitle">${t('收藏的表达','Saved expressions')}</h2><div id="wdWorldSavedList"></div>
      </section>
      <section class="wd40-hero" aria-labelledby="wdWorldTitle">
       ${photoMarkup(photos[0],true)}<div class="wd40-hero-copy">
        <span>${daily ? t('最新解锁','LATEST DISCOVERY') : t('城市图鉴','CITY ATLAS')} · ${escape(t(countryZh,countryEn))}</span>
        <h1 id="wdWorldTitle" lang="en" tabindex="-1">${escape(en)}</h1>${language() ? '' : `<p>${escape(zh)}</p>`}
       </div>
       <button type="button" class="wd40-read" id="wdWorldRead" aria-label="${t('阅读当地表达','Read local expressions')}" title="${t('阅读当地表达','Read local expressions')}">↓</button>
      </section>
      <section class="wd40-map-card" aria-labelledby="wdWorldMapTitle">
       <div class="wd40-map-title"><h2 id="wdWorldMapTitle">${t('城市地图','City map')}</h2>${daily ? '' : button('wdWorldToday',t('最新城市','Latest'))}</div>
       <div class="wd40-map"><canvas aria-hidden="true"></canvas>${pins}</div>
       <p class="wd40-pin-caption">${escape(cityName(city))} · ${t('已解锁 ','Unlocked ') + records.length + ' / ' + cities.length}</p>
       <details class="wd40-browser" id="wdWorldDirectory"><summary>${t('已解锁的城市','Unlocked cities')}</summary>
         <select id="wdWorldCitySelect" aria-label="${t('选择城市','Select city')}">${options}</select>
       </details>
      </section>
      <div class="wd40-body">
       <section class="wd40-expressions" id="wdWorldExpressions" tabindex="-1"><h2>${t('当地怎么说','Local expressions')}</h2>
          ${expressions.slice(0,3).map((item,index) => row(city,item,index)).join('')}
          ${expressions.length > 3 ? `<details class="wd40-browser"><summary>${t('更多当地表达','More local English')}</summary>
            ${expressions.slice(3).map((item,index) => row(city,item,index+3)).join('')}</details>` : ''}
       </section>
       <div class="wd40-photos">${photos.slice(1).map(p => `<figure>${photoMarkup(p)}<figcaption lang="en">${escape(p.desc)}</figcaption></figure>`).join('')}</div>
      </div>
      ${credits(photos)}
      <footer class="wd40-credits">WORDDAY · 4.0.2 · ${t('地图底图','Map data')}: Natural Earth</footer>
    </div>`;
    renderSaved();
    resizeMap?.disconnect();
    if (typeof ResizeObserver === 'function') {
      resizeMap = new ResizeObserver(drawMap);
      resizeMap.observe(atlas.querySelector('.wd40-map'));
    }
    drawMap();
  }

  function renderSaved() {
    const panel = atlas.querySelector('#wdWorldSavedPanel');
    const list = atlas.querySelector('#wdWorldSavedList');
    if (!list || !panel) return;
    panel.hidden = !savedOpen;
    atlas.querySelector('#wdWorldSaved').setAttribute('aria-expanded', String(savedOpen));
    if (!savedOpen) return;
    const rows = [];
    cities.forEach((city, cityIndex) => city[7].forEach((item, index) => {
      if (unlocked(cityIndex) && bookmarks.has(city[0] + ':' + index)) {
        rows.push(`<li><button type="button" class="wd40-quiet" data-world-city="${cityIndex}">
          ${escape(item[0])} · ${escape(cityName(city))}
        </button></li>`);
      }
    }));
    list.innerHTML = rows.length ? '<ul>' + rows.join('') + '</ul>' : `<p>${t('点表达旁的星号即可收藏。','Tap the star beside an expression to save it.')}</p>`;
  }

  function navigate(index) {
    if (!Number.isInteger(index) || !unlocked(index)) return;
    selectedCity = index;
    savedOpen = false;
    render();
    atlas.scrollTop = 0;
    atlas.querySelector('#wdWorldTitle').focus({preventScroll:true});
  }

  function gate(kind, message = '') {
    resizeMap?.disconnect();
    const configured = window.WDOnline?.worldConfigured();
    const login = kind === 'login' && configured;
    const subtitle = message || (kind === 'checking'
      ? t('正在验证登录状态…','Checking your sign-in…')
      : kind === 'retry'
        ? t('现在无法验证登录或保存进度。','Could not verify your account or save progress.')
        : !configured
          ? t('请先配置 WORDDAY 的账号服务。','The WORDDAY account service needs to be configured.')
          : t('使用 WORDDAY 账号登录，每天进入 World 点亮一座城市。','Sign in with your WORDDAY account and open World each day to discover a city.'));
    atlas.innerHTML = `<div class="wd40-world-inner">
      <header class="wd40-world-bar">${button('wdWorldBack',t('← 模式','← Modes'))}<strong>WORLD</strong></header>
      <section class="wd41-gate">
        <div class="wd41-emblem wd41-globe" aria-hidden="true"><i></i></div>
        <h1>${t('每日一城','A city a day')}</h1>
        <p role="status">${escape(subtitle)}</p>
        ${login ? `<form id="wdWorldSignIn">
          <label>${t('邮箱','Email')}<input name="email" type="email" autocomplete="username" required></label>
          <label>${t('密码','Password')}<input name="password" type="password" autocomplete="current-password" required></label>
          <button type="submit">${t('登录并进入 World','Sign in to World')}</button>
          <small>${t('可使用好友功能里的账号。','Use the same account as Friends.')}</small>
        </form>` : kind === 'retry' ? button('wdWorldRetry',t('重试','Retry')) : ''}
      </section>
    </div>`;
  }

  function loadPhotos() {
    if (window.WDWorldPhotos) return Promise.resolve();
    if (!photoLoad) {
      photoLoad = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'world40-photos.js';
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error('Photo package unavailable')); };
        document.head.append(script);
      }).catch(() => { photoLoad = null; });
    }
    return photoLoad;
  }

  async function open() {
    if (window.WDEntry374?.stage !== 'world') return;
    const ticket = ++request;
    account = null;
    records = [];
    savedOpen = false;
    gate('checking');
    try {
      const id = await window.WDOnline?.worldAccount();
      if (ticket !== request || window.WDEntry374.stage !== 'world') return;
      if (!id) { gate('login'); return; }
      const claim = () => ticket === request && window.WDEntry374.stage === 'world' ? progress.visit(id) : [];
      const visits = navigator.locks?.request
        ? await navigator.locks.request(progress.storageKey(id), claim)
        : claim();
      if (ticket !== request || window.WDEntry374.stage !== 'world') return;
      account = id;
      records = visits;
      selectedCity = newest();
      render();
      if (!window.WDWorldPhotos) loadPhotos().then(() => {
        if (ticket === request && window.WDEntry374.stage === 'world') render();
      });
      atlas.scrollTop = 0;
      atlas.querySelector('#wdWorldTitle')?.focus({preventScroll:true});
    } catch {
      if (ticket === request && window.WDEntry374.stage === 'world') gate('retry');
    }
  }

  function close() {
    request++;
    account = null;
    records = [];
    savedOpen = false;
    resizeMap?.disconnect();
    atlas.replaceChildren();
  }

  atlas.addEventListener('submit', async event => {
    if (event.target.id !== 'wdWorldSignIn') return;
    event.preventDefault();
    if (signingIn === request) return;
    const form = event.target;
    const values = new FormData(form);
    const status = atlas.querySelector('[role=status]');
    const ticket = request;
    signingIn = ticket;
    form.querySelector('button').disabled = true;
    status.textContent = t('正在登录…','Signing in…');
    try {
      await window.WDOnline.worldSignIn(values.get('email'), values.get('password'));
      if (ticket === request) await open();
    } catch (error) {
      if (ticket === request) {
        status.textContent = [400,401,403].includes(error.status)
          ? t('登录失败，请检查邮箱、密码及邮箱验证。','Sign-in failed. Check your email, password and email verification.')
          : t('暂时无法连接，请重试。','Could not connect. Please try again.');
        form.querySelector('button').disabled = false;
      }
    } finally { if (signingIn === ticket) signingIn = null; }
  });

  atlas.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.id === 'wdWorldBack') window.WDEntry374.toModes();
    if (target.id === 'wdWorldToday') navigate(newest());
    if (target.id === 'wdWorldRetry') open();
    if (target.id === 'wdWorldRead') {
      const entries = atlas.querySelector('#wdWorldExpressions');
      entries.focus({preventScroll:true});
      entries.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
    if (target.id === 'wdWorldSaved') { savedOpen = !savedOpen; renderSaved(); }
    if (target.dataset.worldCity !== undefined) navigate(Number(target.dataset.worldCity));
    if (target.dataset.worldSave) {
      const key = target.dataset.worldSave;
      if (!unlocked(indices.get(key.split(':')[0]))) return;
      const saved = !bookmarks.has(key);
      if (saved) bookmarks.add(key);
      else bookmarks.delete(key);
      persistBookmarks();
      target.setAttribute('aria-pressed', String(saved));
      target.textContent = saved ? '★' : '☆';
      renderSaved();
    }
  });
  atlas.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }, true);
  atlas.addEventListener('change', event => {
    if (event.target.id === 'wdWorldCitySelect') navigate(Number(event.target.value));
  });
  atlas.addEventListener('keydown', event => { if (event.key === 'Escape') window.WDEntry374.toModes(); });

  function persistBookmarks() {
    try { localStorage.setItem(bookmarksKey, JSON.stringify([...bookmarks])); } catch {}
  }

  document.addEventListener('wordday:account-change', () => {
    if (window.WDEntry374?.stage !== 'world' || signingIn === request) return;
    close();
    gate('retry',t('账号已变更，请重新验证。','Account changed. Please verify again.'));
  });
  window.addEventListener('storage', event => {
    if (!account || event.key !== progress.storageKey(account)) return;
    try {
      records = progress.read(account);
      if (!unlocked(selectedCity)) selectedCity = newest();
      if (unlocked(selectedCity)) render();
      else gate('retry');
    } catch { gate('retry'); }
  });

  window.WDWorld40 = {
    open, close,
    snapshot: () => [...bookmarks],
    importBackup(records) {
      if (!Array.isArray(records)) return;
      records.forEach(key => { if (validKeys.has(key)) bookmarks.add(key); });
      persistBookmarks();
    }
  };
})();
