/* City atlas: browsing and bookmarks are separate from daily Study records. */
(() => {
  'use strict';
  const cities = window.WDWorldCities;
  const photoLoads = new Map();
  const atlas = document.getElementById('wdWorld');
  const bookmarksKey = 'wordday_world40_bookmarks';
  const progress = window.WDWorldProgress41;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[ch]);
  const language = () => window.WDLocale37?.language === 'en';
  const t = (zh, en) => language() ? en : zh;
  const cityName = city => t(city[2], city[1]);
  const directionFor = city => window.WDWorldDirections410[city[0]];
  const button = (id, label) => `<button type="button" id="${id}" class="wd40-quiet">${escape(label)}</button>`;
  let bookmarks = new Set();
  let selectedCity = 0;
  let records = [];
  let account = null;
  let pendingCity = false;
  let arrival = false;
  let request = 0;
  let signingIn = null;
  const indices = new Map(cities.map((city,index) => [city[0],index]));
  const unlocked = index => !!cities[index] && records.some(entry => entry.city === cities[index][0]);
  const newest = () => indices.get(records.at(-1)?.city);
  let page = 'home';
  let cityFrom = 'home';
  let challengeFrom = 'home';
  const mapView = {lon:null,lat:24,zoom:1};
  let mapController;
  let added;
  let resizeMap;
  const validKeys = new Set(cities.flatMap(city => city[7].map((_,index) => city[0] + ':' + index)));

  try {
    const prior = JSON.parse(localStorage.getItem(bookmarksKey) || '[]');
    if (Array.isArray(prior)) bookmarks = new Set(prior.filter(key => validKeys.has(key)));
  } catch {}

  function mountGlobe() {
    resizeMap?.disconnect();
    const stage = atlas.querySelector('.wd412-globe:not(.wd42-challenge-map .wd412-globe)');
    const viewport = stage?.closest('.wd43-map-scroller');
    mapController = null;
    if (!stage) return;
    const latest = cities[newest()];
    const initial = {lon:latest?.[6] ?? -16,lat:latest?.[5] ?? 24,zoom:1};
    const controls = page === 'map' && viewport ? {
      in:atlas.querySelector('#wdWorldZoomIn'),
      out:atlas.querySelector('#wdWorldZoomOut'), reset:atlas.querySelector('#wdWorldMapReset'),
      status:atlas.querySelector('#wdWorldZoomValue')
    } : null;
    if (viewport && mapView.lon === null) Object.assign(mapView,initial);
    const view = viewport ? mapView : stage.hasAttribute('data-globe-neutral')
      ? {lon:-16,lat:24,zoom:1} : initial;
    const globe = window.WDWorldGlobe412.create(stage,view,viewport,controls);
    if (controls) mapController = globe;
    if (typeof ResizeObserver === 'function') {
      resizeMap = new ResizeObserver(() => globe.paint());
      resizeMap.observe(stage);
    }
  }

  function row(city, item, index) {
    const [phrase, meaning, zhScope, enScope, zhUsage, enUsage, example] = item;
    const key = city[0] + ':' + index;
    const saved = bookmarks.has(key);
    const listen = 'speechSynthesis' in window ? `<button type="button" class="wd43-icon wd44-listen" data-world-listen="${index}" aria-label="${escape(t('朗读例句：','Listen to example: ') + phrase)}">▷</button>` : '';
    return `<article class="wd40-entry" id="wdWorldPhrase${index}" tabindex="-1">
      <div><small>${escape(t(zhScope,enScope))}</small><h3 lang="en">${escape(phrase)}</h3>
       <p class="wd40-meaning" lang="zh-CN">${escape(meaning)}</p>
       <p>${escape(t(zhUsage,enUsage))}</p><blockquote lang="en">${escape(example)}</blockquote></div>
      <div class="wd44-entry-tools">${listen}<button type="button" class="wd40-star" data-world-save="${key}" aria-label="${escape(t('收藏 ','Save ') + phrase)}" aria-pressed="${saved}">${saved ? '★' : '☆'}</button></div>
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

  const transitFirst = new Set([
    'london','new-york','melbourne','dublin','manchester','glasgow','cardiff','boston',
    'washington','chicago','san-francisco','los-angeles','seattle','new-orleans','toronto',
    'montreal','sydney','brisbane','perth','wellington'
  ]);

  function cityPhotos(index) {
    const city = cities[index][0];
    const photos = window.WDWorldPhotos?.[city] || [];
    if (photos.length < 3 || !transitFirst.has(city)) return photos;
    const [cover,transit,local] = photos;
    return [cover,local,transit];
  }

  function mapArtwork(interactive, showPins = true) {
    const pins = (showPins ? records : []).map(({city}) => {
      const index = indices.get(city);
      const item = cities[index];
      const position = `data-globe-lon="${item[6]}" data-globe-lat="${item[5]}" hidden`;
      const current = index === newest();
      const score = added.score(city);
      const stage = score === 100 ? 'complete' : score ? 'started' : 'new';
      return interactive
        ? `<button type="button" class="wd40-pin" data-world-city="${index}" data-world-progress="${stage}" ${position} aria-current="${current}" aria-label="${escape(cityName(item))} · ${score}%" title="${escape(cityName(item))}"></button>`
        : `<i class="wd43-pin-preview ${current ? 'current' : ''}" ${position}></i>`;
    }).join('');
    return `<span class="wd40-map wd412-globe"${showPins ? '' : ' data-globe-neutral'}><canvas aria-hidden="true"></canvas>${pins}</span>`;
  }

  function header(hideSaved = false) {
    const isHome = page === 'home';
    const back = page === 'city' && cityFrom === 'map' ? t('返回地图','Back to map') : t('返回','Back');
    return `<header class="wd40-world-bar">
      <button type="button" class="wd43-icon" id="${isHome ? 'wdWorldBack' : 'wdWorldUp'}" aria-label="${isHome ? t('返回模式','Back to modes') : back}">←</button>
      <strong>WORLD</strong>
      ${hideSaved ? '' : `<button type="button" class="wd43-icon" id="wdWorldSaved" aria-label="${t('旅行手记','Travel journal')}" aria-haspopup="dialog">☆</button>`}
    </header>`;
  }

  function feature(city, photos, clickable, mainHeading = true) {
    const [, en, zh, countryEn, countryZh] = city;
    const place = t(countryZh,countryEn);
    const cover = photos[0] || window.WDWorldCovers46?.[city[0]];
    const dateLabel = records.at(-1)?.day === progress.localDate()
      ? t('今日','TODAY') : t('最近探索','LAST DISCOVERY');
    return `<article class="wd43-feature${clickable ? ' wd45-home-feature' : ''}">
      <figure class="wd43-cover">${photoMarkup(cover,true)}</figure>
      <div class="wd43-titleplate">
        <div>
          <p class="wd43-caption">${clickable ? dateLabel + ' · ' : ''}${escape(place)}</p>
          <h1 ${mainHeading ? 'id="wdWorldTitle" tabindex="-1"' : ''} lang="en">${escape(en)}</h1>
          ${!language() ? `<p class="wd45-city-zh">${escape(zh)}</p>` : ''}
        </div>
        ${clickable ? `<button type="button" class="wd45-city-action" data-world-city="${indices.get(city[0])}">${t('进入城市','Explore')} <span aria-hidden="true">↗</span></button>`
          : photos[0] ? `<button type="button" class="wd43-icon" data-world-photo="0" aria-label="${t('放大城市照片','View city photo')}">↗</button>` : ''}
      </div>
    </article>`;
  }

  function cityList() {
    return [...records].reverse().map(({city}) => {
      const index = indices.get(city), item = cities[index];
      return `<li><button type="button" data-world-city="${index}" class="wd43-listline"><span><strong>${escape(item[1])}</strong><small>${escape(t(item[2],item[3]))} · ${added.score(city)}%</small></span><span aria-hidden="true">↗</span></button></li>`;
    }).join('');
  }

  function mapPage() {
    return `<h1 class="wd43-page-title" id="wdWorldTitle" tabindex="-1">${t('城市地图','City map')}</h1>
      <div class="wd43-atlas-frame">
        <div class="wd43-map-scroller" aria-label="${t('城市地图，单指旋转，双指缩放','City map. Drag to rotate, pinch to zoom.')}" tabindex="0">${mapArtwork(true)}</div>
        <div class="wd43-map-toolbar">
          <span>${t('已解锁','Unlocked')} ${records.length} / ${cities.length}</span>
          <div>
            <button type="button" class="wd43-icon" id="wdWorldLocate" aria-label="${t('定位最新城市','Locate latest city')}">⊙</button>
            <button type="button" class="wd43-icon" id="wdWorldZoomOut" aria-label="${t('缩小地图','Zoom out')}">−</button>
            <button type="button" class="wd43-icon" id="wdWorldMapReset" aria-label="${t('重置地图','Reset map')}"><span id="wdWorldZoomValue">100%</span></button>
            <button type="button" class="wd43-icon" id="wdWorldZoomIn" aria-label="${t('放大地图','Zoom in')}">+</button>
          </div>
        </div>
      </div>
      <section class="wd43-directory" aria-label="${t('已解锁城市','Unlocked cities')}"><ul>${cityList()}</ul></section>
      <p class="wd40-credits">Natural Earth</p>`;
  }

  function sceneMarkup(city, photos) {
    const note = window.WDWorldNotes44?.[city[0]];
    if (!note) return '';
    const [zh,en,zhTip,enTip,first,second] = note;
    const listen = 'speechSynthesis' in window ? `<button type="button" class="wd43-icon wd44-listen" data-world-listen="scene" aria-label="${t('朗读对话','Listen to the dialogue')}">▷</button>` : '';
    return `<section class="wd44-fieldnote" id="wd410Street" tabindex="-1" aria-labelledby="wdWorldScene">
      <div class="wd44-dialogue">
        <header><div><span class="wd44-kicker">${t('当地一幕','IN CONTEXT')}</span><h2 id="wdWorldScene">${escape(t(zh,en))}</h2></div>${listen}</header>
        <blockquote lang="en"><span>${escape(first)}</span><span>${escape(second)}</span></blockquote>
        <p>${escape(t(zhTip,enTip))}</p>
      </div>
      ${photos[1] ? `<figure><button type="button" class="wd43-photo-button" data-world-photo="1" aria-label="${escape(t('放大照片：','View photo: ') + photos[1].desc)}">${photoMarkup(photos[1])}</button>
      <figcaption>${escape(photos[1].desc)}</figcaption></figure>` : ''}
    </section>`;
  }

  function cityRoute(photos) {
    return `<nav class="wd410-route" aria-label="${t('城中路线','City route')}">
      ${photos[0] ? `<button type="button" data-world-photo="0">${t('看地标','Landmark')}</button>` : ''}
      <button type="button" data-world-stop="street">${t('街头对话','Street dialogue')}</button>
      <button type="button" data-world-stop="words">${t('收集表达','Local English')}</button>
      ${window.WDWorldAmbience410.available ? `<button type="button" id="wdWorldAmbient" aria-label="${t('场景氛围音','Scene ambience')}" aria-pressed="${window.WDWorldAmbience410.playing}">♫</button>` : ''}
    </nav>`;
  }

  function cityPage(city, photos) {
    const expressions = [], slang = [];
    city[7].forEach((item,index) => {
      (item[7] === 'slang' ? slang : expressions).push(row(city,item,index));
    });
    return `${feature(city,photos,false)}${added.cityOverview(`
      ${cityRoute(photos)}${sceneMarkup(city, photos)}
      <div class="wd40-body">
        <section class="wd40-expressions" aria-labelledby="wdWorldExpressions">
          <h2 id="wdWorldExpressions" tabindex="-1">${t('当地怎么说','Local expressions')}</h2>
          ${expressions.slice(0,3).join('')}
          ${expressions.length > 3 ? `<details class="wd40-browser"><summary>${t('更多当地表达','More local English')}</summary>
            ${expressions.slice(3).join('')}</details>` : ''}
          ${slang.length ? `<h3 class="wd40-slang-heading">${t('俚语','Slang')}</h3>${slang.join('')}` : ''}
        </section>
        <div class="wd40-photos">${photos.slice(2).map((photo,i) => `<figure>
          <button type="button" class="wd43-photo-button" data-world-photo="${i+2}" aria-label="${escape(t('放大照片：','View photo: ') + photo.desc)}">${photoMarkup(photo)}</button>
          <figcaption lang="en">${escape(photo.desc)}</figcaption>
        </figure>`).join('')}</div>
      </div>${credits(photos)}`)}`;
  }

  function homePage(city, photos) {
    return `<div class="wd42-atlas-heading"><h1 id="wdWorldTitle" tabindex="-1">${t('世界','World')}</h1><span>${records.length} / ${cities.length}</span></div>
      <section class="wd45-home-map wd42-home-globe">
        <div class="wd43-map-scroller" tabindex="0" aria-label="${t('城市地图','City map')}">${mapArtwork(true)}</div>
        <button type="button" class="wd43-map-entry" id="wdWorldMapOpen"><span class="wd43-map-heading"><strong>${t('城市地图','City map')}</strong><span aria-hidden="true">↗</span></span></button>
      </section>${added.resumeCard()}${feature(city,photos,true,false)}${credits(photos)}`;
  }

  function arrivalCover(city) {
    const design = directionFor(city);
    return `<section class="wd46-arrival">
      <div class="wd46-arrival-art" aria-hidden="true">${mapArtwork(false,false)}</div>
      <div class="wd46-arrival-copy">
        <h1 id="wdWorldTitle" tabindex="-1">${t('下一站','Next stop')}</h1>
        <p class="wd410-clue">${escape(t(design.zhClue,design.enClue))}</p>
        <button type="button" id="wdWorldReveal">${t('揭晓城市','Reveal city')} <span aria-hidden="true">↗</span></button>
      </div>
    </section>`;
  }

  function redraw(keepScroll = false) {
    const scroll = atlas.scrollTop;
    render();
    if (keepScroll) atlas.scrollTop = scroll;
  }

  function render() {
    if (!unlocked(selectedCity)) return;
    const city = cities[selectedCity];
    const photos = cityPhotos(selectedCity);
    resizeMap?.disconnect();
    const design = directionFor(city);
    const cityTheme = page === 'city' || (page === 'home' && !pendingCity);
    const treatment = cityTheme ? ` data-world-layout="${design.layout}" style="--city-ink:${design.accent};--city-paper:${design.paper};--city-focus:${design.focus}"` : '';
    atlas.innerHTML = `<div class="wd40-world-inner" data-world-page="${page}"${treatment}${arrival ? ' data-world-arrival' : ''}>
      ${header(page === 'home' && pendingCity)}
      ${page === 'map' ? mapPage() : page === 'city' ? cityPage(city,photos)
        : page === 'explore' ? added.exploration() : page === 'challenges' ? added.challenges(photos)
        : page === 'collections' ? added.collection() : pendingCity ? arrivalCover(city) : homePage(city,photos)}
      <p id="wd42Status" class="wd42-status" role="status"></p>
      ${added.navigation()}
      <footer class="wd40-credits">WORDDAY · 4.2.0</footer>
      <dialog id="wdWorldDialog" class="wd43-dialog" aria-labelledby="wdWorldDialogTitle"></dialog>
    </div>`;
    mountGlobe();
    added.afterRender();
    arrival = false;
    if ((cityTheme || page === 'challenges') && !photos.length) refreshPhotos(selectedCity);
  }

  function switchPage(next) {
    window.WDWorldAmbience410.stop();
    page = next;
    render();
    atlas.scrollTop = 0;
    atlas.querySelector('#wdWorldTitle')?.focus({preventScroll:true});
  }

  function navigate(index, from = page, expression = null, restored = false) {
    if (!Number.isInteger(index) || !unlocked(index)) return;
    cityFrom = from === 'city' ? cityFrom : from;
    selectedCity = index;
    added.enterCity(restored,expression !== null);
    switchPage('city');
    if (expression !== null) {
      const row = atlas.querySelector('#wdWorldPhrase' + expression);
      const more = row?.closest('details');
      if (more) more.open = true;
      row?.focus({preventScroll:true});
      row?.scrollIntoView({block:'center'});
    }
  }

  function openCity(index,destination,restore = false) {
    if (!unlocked(index)) return;
    if (destination === 'challenges') selectedCity = index;
    else navigate(index,page,null,restore);
  }

  added = window.WDWorld42.create({
    atlas,cities,t,escape,session:()=>({page,account,records,selectedCity}),redraw,
    openPage(next) {
      if (next === 'home') selectedCity = newest();
      if (next === 'challenges' && page !== 'challenges') challengeFrom = page;
      switchPage(next);
    },
    openCity,dialog:showDialog,
    play(kind) { if (typeof playFeedback === 'function') playFeedback(kind); }
  });

  function showDialog(title, markup) {
    const dialog = atlas.querySelector('#wdWorldDialog');
    if (!dialog) return;
    dialog.innerHTML = `<div class="wd43-dialog-head"><h2 id="wdWorldDialogTitle">${escape(title)}</h2>
      <button type="button" class="wd43-icon" id="wdWorldDialogClose" aria-label="${t('关闭','Close')}">×</button></div>${markup}`;
    dialog.showModal();
  }

  function showSaved() {
    const rows = [];
    for (const {city} of records) {
      const cityIndex = indices.get(city);
      const item = cities[cityIndex];
      item[7].forEach((phrase,index) => {
        if (!bookmarks.has(city + ':' + index)) return;
        rows.push(`<li><button type="button" class="wd43-listline" data-world-city="${cityIndex}" data-world-phrase="${index}">
          <span><strong>${escape(phrase[0])}</strong><small>${escape(cityName(item))}</small></span><span aria-hidden="true">↗</span></button></li>`);
      });
    }
    const stamps = [...records].reverse().map(({city,day}) => {
      const index = indices.get(city);
      const item = cities[index];
      const {accent,paper} = directionFor(item);
      return `<li><button type="button" class="wd410-stamp" style="--stamp-ink:${accent};--stamp-paper:${paper}"
        data-world-city="${index}"><strong>${escape(cityName(item))}</strong><time datetime="${day}">${day}</time></button></li>`;
    });
    const phrases = rows.length ? '<ul class="wd43-saved-list">' + rows.join('') + '</ul>'
      : `<p class="wd43-empty">${t('点星号收藏喜欢的表达。','Save expressions with the star button.')}</p>`;
    showDialog(t('旅行手记','Travel journal'), `<section class="wd410-journal">
      <h3>${t('到访记录','City visits')}</h3><ul class="wd410-stamps">${stamps.join('')}</ul>
      <h3>${t('收藏的表达','Saved expressions')}</h3>${phrases}</section>`);
  }

  function showPhoto(index) {
    const photo = cityPhotos(selectedCity)[index];
    if (!photo) return;
    showDialog(cityName(cities[selectedCity]), `<figure class="wd43-lightbox">${photoMarkup(photo)}<figcaption>${escape(photo.desc)}</figcaption></figure>`);
  }

  function gate(kind, message = '') {
    resizeMap?.disconnect();
    if (kind === 'checking') {
      atlas.innerHTML = `<div class="wd40-world-inner">${header(true)}
        <section class="wd46-arrival">
          <div class="wd46-arrival-art" aria-hidden="true">${mapArtwork(false,false)}</div>
          <div class="wd46-arrival-copy"><h1>${t('下一站','Next stop')}</h1>
          <p role="status">${t('正在打开地图…','Opening the atlas…')}</p></div>
        </section>
      </div>`;
      mountGlobe();
      return;
    }
    const configured = window.WDOnline?.worldConfigured();
    const login = kind === 'login' && configured;
    const subtitle = message || (kind === 'retry'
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

  function refreshPhotos(index) {
    const city = cities[index][0];
    if (photoLoads.has(city)) return;
    const script = document.createElement('script');
    script.src = 'world-photo410-' + city + '.js';
    const current = () => selectedCity === index && unlocked(index) && window.WDEntry374.stage === 'world'
      && (page === 'city' || page === 'challenges' || (page === 'home' && !pendingCity));
    function repaint() {
      if (!current()) return;
      const scroll = atlas.scrollTop;
      arrival = !!atlas.querySelector('[data-world-arrival]');
      render();
      atlas.scrollTop = scroll;
    }
    script.onload = () => {
      photoLoads.delete(city);
      script.remove();
      if (!cityPhotos(index).length || !current()) return;
      const dialog = atlas.querySelector('dialog[open]');
      if (dialog) dialog.addEventListener('close',repaint,{once:true});
      else repaint();
    };
    script.onerror = () => { photoLoads.delete(city); script.remove(); };
    photoLoads.set(city,script);
    document.head.append(script);
  }

  async function open() {
    window.WDWorldAmbience410.stop();
    if (window.WDEntry374?.stage !== 'world') return;
    const ticket = ++request;
    const online = window.WDOnline;
    const current = () => ticket === request && window.WDEntry374.stage === 'world';
    const localAccount = online?.worldSessionAccount();
    account = localAccount;
    added.activate(localAccount);
    records = [];
    pendingCity = false;
    page = 'home';
    cityFrom = 'home';
    challengeFrom = 'home';
    Object.assign(mapView, {lon:null,lat:24,zoom:1});
    mapController = null;
    atlas.scrollTop = 0;
    if (!localAccount) { gate('login'); return; }

    function repaint() {
      if (!current()) return;
      const dialog = atlas.querySelector('dialog[open]');
      if (dialog) dialog.addEventListener('close', () => { if (current()) render(); }, {once:true});
      else render();
    }

    try { records = progress.read(localAccount); } catch {}
    if (records.length) {
      selectedCity = newest();
      render();
    } else gate('checking');

    try {
      const id = await online.worldAccount();
      if (!current()) return;
      if (!id || id !== localAccount) {
        account = null;
        added.activate(null);
        records = [];
        gate('login');
        return;
      }
      added.verify(id);
      let discovered = false;
      const claim = () => {
        if (!current()) return [];
        const previous = progress.read(id).length;
        const visits = progress.visit(id);
        discovered = visits.length > previous;
        return visits;
      };
      const visits = navigator.locks?.request
        ? await navigator.locks.request(progress.storageKey(id), claim)
        : claim();
      if (!current()) return;
      const lengthChanged = records.length !== visits.length;
      records = visits;
      if (discovered) pendingCity = true;
      if (page === 'home') selectedCity = newest();
      if (discovered || lengthChanged) repaint();
    } catch {
      if (!current()) return;
      if (!records.length) gate('retry');
      else if (!atlas.querySelector('.wd46-retry')) {
        const status = document.createElement('div');
        status.className = 'wd46-retry';
        status.innerHTML = button('wdWorldRetry', t('重试解锁今日城市','Retry today’s discovery'));
        atlas.querySelector('.wd40-world-bar')?.after(status);
      }
    }
  }

  function close() {
    window.WDWorldAmbience410.stop();
    request++;
    pendingCity = false;
    arrival = false;
    account = null;
    added.activate(null);
    records = [];
    page = 'home';
    cityFrom = 'home';
    challengeFrom = 'home';
    Object.assign(mapView, {lon:null,lat:24,zoom:1});
    mapController = null;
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

  function tapFeedback() {
    if (typeof playFeedback === 'function') playFeedback('tap');
  }

  atlas.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target || target.disabled || target.type === 'submit') return;
    if (added.onAction(target)) return;
    const dialog = atlas.querySelector('#wdWorldDialog');
    if (target.id === 'wdWorldAmbient') {
      window.WDWorldAmbience410.toggle(directionFor(cities[selectedCity]).sound);
      return;
    }
    if (target.dataset.worldListen !== undefined) {
      window.WDWorldAmbience410.stop();
      const city = cities[selectedCity];
      const note = window.WDWorldNotes44?.[city[0]];
      const value = target.dataset.worldListen === 'scene' ? note?.slice(4,6).join(' ') : city[7][Number(target.dataset.worldListen)]?.[6];
      if (!value || !('speechSynthesis' in window)) return;
      const utterance = new SpeechSynthesisUtterance(value);
      const region = {'United Kingdom':'GB','Ireland':'IE','United States':'US','Canada':'CA','Australia':'AU','New Zealand':'NZ','Singapore':'SG','China':'HK','South Africa':'ZA'}[city[3]];
      utterance.lang = 'en-' + (region || 'GB');
      utterance.rate = .92;
      speechSynthesis.cancel();
      speechSynthesis.speak(utterance);
      return;
    }
    tapFeedback();
    if (target.id === 'wdWorldBack') window.WDEntry374.toModes();
    if (target.id === 'wdWorldUp') {
      const next = page === 'city' && ['map','explore','collections'].includes(cityFrom) ? cityFrom
        : page === 'challenges' && challengeFrom === 'city' ? 'city' : 'home';
      if (next === 'home' || next === 'map') selectedCity = newest();
      switchPage(next);
    }
    if (target.id === 'wdWorldReveal' && pendingCity) {
      pendingCity = false;
      arrival = true;
      switchPage('home');
    }
    if (target.id === 'wdWorldMapOpen') switchPage('map');
    if (target.id === 'wdWorldRetry') open();
    if (target.id === 'wdWorldSaved') showSaved();
    if (target.id === 'wdWorldDialogClose') dialog?.close();
    if (target.id === 'wdWorldZoomIn') mapController?.zoomTo(mapView.zoom*1.5);
    if (target.id === 'wdWorldZoomOut') mapController?.zoomTo(mapView.zoom/1.5);
    if (target.id === 'wdWorldMapReset') mapController?.zoomTo(1);
    if (target.id === 'wdWorldLocate') {
      const city = cities[newest()];
      if (city) mapController?.centerOn(city[6],city[5]);
    }
    if (target.dataset.worldStop) {
      const section = atlas.querySelector(target.dataset.worldStop === 'street' ? '#wd410Street' : '#wdWorldExpressions');
      section?.focus({preventScroll:true});
      section?.scrollIntoView({block:'start'});
    }
    if (target.dataset.worldPhoto !== undefined) showPhoto(Number(target.dataset.worldPhoto));
    if (target.dataset.worldCity !== undefined) {
      const phrase = target.dataset.worldPhrase;
      if (dialog?.open) dialog.close();
      navigate(Number(target.dataset.worldCity), page, phrase === undefined ? null : Number(phrase));
    }
    if (target.dataset.worldSave) {
      const key = target.dataset.worldSave;
      if (!unlocked(indices.get(key.split(':')[0]))) return;
      const saved = !bookmarks.has(key);
      if (saved) bookmarks.add(key);
      else bookmarks.delete(key);
      persistBookmarks();
      target.setAttribute('aria-pressed', String(saved));
      target.textContent = saved ? '★' : '☆';
    }
  });
  atlas.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement) event.target.hidden = true;
  }, true);
  atlas.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || atlas.querySelector('dialog[open]')) return;
    if (page !== 'home') atlas.querySelector('#wdWorldUp')?.click();
    else window.WDEntry374.toModes();
  });

  function persistBookmarks() {
    try { localStorage.setItem(bookmarksKey, JSON.stringify([...bookmarks])); } catch {}
  }

  document.addEventListener('wordday:account-change', () => {
    if (window.WDEntry374?.stage !== 'world' || signingIn === request) return;
    open();
  });
  window.addEventListener('storage', event => {
    if (!account || event.key !== progress.storageKey(account)) return;
    try {
      records = progress.read(account);
      if (!unlocked(selectedCity)) selectedCity = newest();
      if (unlocked(selectedCity)) {
        if (!atlas.querySelector('dialog[open]')) render();
      }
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
