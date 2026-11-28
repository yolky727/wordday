/* City atlas: browsing and bookmarks are separate from daily Study records. */
(() => {
  'use strict';
  const cities = window.WDWorldCities;
  const images = window.WDWorldPhotos || {};
  const atlas = document.getElementById('wdWorld');
  const bookmarksKey = 'wordday_world40_bookmarks';
  const launchDay = Date.UTC(2026, 10, 28);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
  const language = () => window.WDLocale37?.language === 'en';
  const t = (zh, en) => language() ? en : zh;
  const cityName = city => t(city[2], city[1]);
  const button = (id, label) => `<button type="button" id="${id}" class="wd40-quiet">${escape(label)}</button>`;
  let bookmarks = new Set();
  let selectedCity = 0;
  let selectedDay = -1;
  let savedOpen = false;
  let resizeMap;
  const validKeys = new Set(cities.flatMap(city => city[7].map((_,index) => city[0] + ':' + index)));

  try {
    const prior = JSON.parse(localStorage.getItem(bookmarksKey) || '[]');
    if (Array.isArray(prior)) bookmarks = new Set(prior.filter(key => validKeys.has(key)));
  } catch {}

  function dailyCity() {
    const now = new Date();
    const localDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.round((localDay - launchDay) / 86400000)) % cities.length;
  }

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
    const city = cities[selectedCity];
    const [id, en, zh, countryEn, countryZh,,, expressions] = city;
    const daily = selectedCity === dailyCity();
    const photos = images[id] || [];
    const pins = cities.map((item,index) => {
      const [x,y] = project(item[6],item[5]);
      const name = escape(cityName(item));
      return `<button type="button" class="wd40-pin" data-world-city="${index}" aria-current="${index === selectedCity}" aria-label="${name}" title="${name}" style="left:${x*100}%;top:${y*100}%"></button>`;
    }).join('');
    const options = cities.map((item,index) => `<option value="${index}" ${index === selectedCity ? 'selected' : ''}>${escape(cityName(item))} · ${escape(t(item[4],item[3]))}</option>`).join('');
    atlas.innerHTML = `<div class="wd40-world-inner">
      <header class="wd40-world-bar">${button('wdWorldBack',t('← 模式','← Modes'))}<strong>WORLD</strong>
        ${button('wdWorldSaved',t('☆ 收藏','☆ Saved'))}</header>
      <section class="wd40-saved" id="wdWorldSavedPanel" aria-labelledby="wdWorldSavedTitle" hidden>
        <h2 id="wdWorldSavedTitle">${t('收藏的表达','Saved expressions')}</h2><div id="wdWorldSavedList"></div>
      </section>
      <section class="wd40-hero" aria-labelledby="wdWorldTitle">
       ${photoMarkup(photos[0],true)}<div class="wd40-hero-copy">
        <span>${daily ? t('每日一城','CITY OF THE DAY') : t('城市图鉴','CITY ATLAS')} · ${escape(t(countryZh,countryEn))}</span>
        <h1 id="wdWorldTitle" lang="en" tabindex="-1">${escape(en)}</h1>${language() ? '' : `<p>${escape(zh)}</p>`}
       </div>
       <button type="button" class="wd40-read" id="wdWorldRead" aria-label="${t('阅读当地表达','Read local expressions')}" title="${t('阅读当地表达','Read local expressions')}">↓</button>
      </section>
      <section class="wd40-map-card" aria-labelledby="wdWorldMapTitle">
       <div class="wd40-map-title"><h2 id="wdWorldMapTitle">${t('城市地图','City map')}</h2>${daily ? '' : button('wdWorldToday',t('回到今日','Today'))}</div>
       <div class="wd40-map"><canvas aria-hidden="true"></canvas>${pins}</div>
       <p class="wd40-pin-caption">${escape(cityName(city))} · ${t('首发 30 城','30 cities')}</p>
       <details class="wd40-browser" id="wdWorldDirectory"><summary>${t('浏览全部城市','Browse all cities')}</summary>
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
      <footer class="wd40-credits">WORDDAY · 4.0 · ${t('地图底图','Map data')}: Natural Earth</footer>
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
      if (bookmarks.has(city[0] + ':' + index)) {
        rows.push(`<li><button type="button" class="wd40-quiet" data-world-city="${cityIndex}">
          ${escape(item[0])} · ${escape(cityName(city))}
        </button></li>`);
      }
    }));
    list.innerHTML = rows.length ? '<ul>' + rows.join('') + '</ul>' : `<p>${t('点表达旁的星号即可收藏。','Tap the star beside an expression to save it.')}</p>`;
  }

  function navigate(index) {
    if (!Number.isInteger(index) || !cities[index]) return;
    selectedCity = index;
    savedOpen = false;
    render();
    atlas.scrollTop = 0;
    atlas.querySelector('#wdWorldTitle').focus({preventScroll:true});
  }

  function open() {
    const daily = dailyCity();
    if (selectedDay !== daily) {
      selectedCity = daily;
      selectedDay = daily;
    }
    render();
    atlas.scrollTop = 0;
    atlas.querySelector('#wdWorldTitle').focus({preventScroll:true});
  }

  atlas.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.id === 'wdWorldBack') window.WDEntry374.toModes();
    if (target.id === 'wdWorldToday') navigate(dailyCity());
    if (target.id === 'wdWorldRead') {
      const entries = atlas.querySelector('#wdWorldExpressions');
      entries.focus({preventScroll:true});
      entries.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
    if (target.id === 'wdWorldSaved') { savedOpen = !savedOpen; renderSaved(); }
    if (target.dataset.worldCity !== undefined) navigate(Number(target.dataset.worldCity));
    if (target.dataset.worldSave) {
      const key = target.dataset.worldSave;
      const saved = !bookmarks.has(key);
      if (saved) bookmarks.add(key);
      else bookmarks.delete(key);
      persistBookmarks();
      target.setAttribute('aria-pressed', String(saved));
      target.textContent = saved ? '★' : '☆';
      renderSaved();
    }
  });
  atlas.addEventListener('change', event => {
    if (event.target.id === 'wdWorldCitySelect') navigate(Number(event.target.value));
  });
  atlas.addEventListener('keydown', event => { if (event.key === 'Escape') window.WDEntry374.toModes(); });

  function persistBookmarks() {
    try { localStorage.setItem(bookmarksKey, JSON.stringify([...bookmarks])); } catch {}
  }

  function updateCover() {
    const cover = images[cities[dailyCity()][0][0]]?.[0]?.src || images.london?.[0]?.src;
    if (!cover) return;
    const card = document.querySelector('#wdModes .wd40-travel');
    card.style.setProperty('--wd40-cover', 'url("' + cover + '")');
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    updateCover();
    if (window.WDEntry374?.stage === 'world' && selectedDay !== dailyCity()) open();
  });

  const cover = images[cities[dailyCity()][0][0]]?.[0]?.src || images.london?.[0]?.src;
  if (cover) {
    const image = new Image();
    image.src = cover;
    updateCover();
  }
  window.WDWorld40 = {
    open,
    snapshot: () => [...bookmarks],
    importBackup(records) {
      if (!Array.isArray(records)) return;
      records.forEach(key => { if (validKeys.has(key)) bookmarks.add(key); });
      persistBookmarks();
    }
  };
})();
