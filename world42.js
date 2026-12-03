/* Exploration, interactive journeys, challenges and the account's travel archive. */
(() => {
  'use strict';
  const store = window.WDWorld42Progress;
  const content = window.WDWorld42Content;
  const tabs = [
    ['home','世界','World','M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zm0 0c3 3 3 15 0 18-3-3-3-15 0-18zM3 12h18'],
    ['explore','探索','Explore','m15 8-2 5-5 3 2-6 5-2zM12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z'],
    ['challenges','挑战','Challenges','m12 3 2.3 5.6L20 11l-5.7 2.4L12 19l-2.3-5.6L4 11l5.7-2.4L12 3z'],
    ['collections','收藏','Collection','M4 5h6q2 0 2 2 0-2 2-2h6v14h-6q-2 0-2 2 0-2-2-2H4zM12 7v14']
  ];
  const names = {
    history:['历史','History'], architecture:['建筑','Architecture'], culture:['人文与艺术','Culture & art'], everyday:['美食与生活','Food & daily life'],
    photo:['世界寻踪','World Trace'], timeline:['文明时间线','Timeline'], quiz:['文化碰撞','Culture Quiz']
  };
  const chapterSubjects = ['history','architecture','culture','everyday'];
  const modes = ['photo','timeline','quiz'];
  const continent = city => ({
    'United Kingdom':'Europe', Ireland:'Europe', 'United States':'North America', Canada:'North America',
    Australia:'Oceania', 'New Zealand':'Oceania', Singapore:'Asia', China:'Asia', 'South Africa':'Africa'
  })[city[3]];
  const continents = {'Europe':'欧洲','North America':'北美洲','Oceania':'大洋洲','Asia':'亚洲','Africa':'非洲'};

  function create(ctx) {
    const {atlas,cities,t,escape,session,redraw,openPage,openCity,dialog,play} = ctx;
    const pair = value => t(...value);
    const label = city => t(city[2],city[1]);
    let record = {cities:{}};
    let section = 'overview', kind = 'photo', gallery = 'objects', order = 'date';
    let passportOpen = false, filter = '', passportPage = 0;
    let alternate = null, navSwipe = null;
    let quizOrder = [], result = '';
    let retry = new Set();
    let reading = new Set();
    let targetAccount = null;
    let verified = null;
    let challengeGlobe, resize;
    const local = id => record.cities[id] || store.empty();
    const score = id => store.percent(local(id));
    const selected = () => cities[session().selectedCity];
    const currentCity = () => selected()[0];
    const isOpen = id => session().records.some(x => x.city === id);
    const feedback = () => result ? `<p class="wd42-feedback" role="status">${escape(result)}</p>` : '';
    function action(text, attrs, primary = false) {
      return `<button type="button" class="wd42-action${primary ? ' wd42-primary' : ''}" ${attrs}>${escape(text)}</button>`;
    }
    function title(text, tag = 'h1', id = '') {
      return `<${tag} ${id ? `id="${id}" tabindex="-1"` : ''} class="wd42-title">${escape(text)}</${tag}>`;
    }
    function openTitle(text) { return title(text,'h1','wdWorldTitle'); }
    function miniProgress(p) {
      return `<div class="wd42-meter"><progress value="${p}" max="100" aria-label="${t('探索度','Exploration')}"></progress><span>${p}%</span></div>`;
    }
    function signal(text) {
      const live = atlas.querySelector('#wd42Status');
      if (live) live.textContent = text;
    }
    function activate(account) {
      if (account === targetAccount) return;
      targetAccount = account;
      verified = null;
      record = {cities:{}};
      if (account) {
        try { record = store.read(account); }
        catch { /* The original remains available for recovery or export. */ }
      }
      section = 'overview';
      result = '';
      passportOpen = false;
      passportPage = 0;
      retry = new Set();
      reading = new Set();
    }
    function verify(account) {
      if (targetAccount === account) verified = account;
    }
    let saving = false;
    async function save(type,value,id = currentCity(),after) {
      if ((saving && type !== 'resume') || !isOpen(id)) return;
      if (!verified || verified !== targetAccount) {
        signal(t('连接账号后再保存。','Reconnect to save your progress.'));
        return;
      }
      const account = targetAccount;
      if (type !== 'resume') saving = true;
      try {
        const data = await store.update(account,id,type,value);
        if (targetAccount !== account) return;
        record = data.record;
        if (after) after();
        if (type === 'resume') return;
        const {page} = session();
        if (page !== 'city' && page !== 'challenges' && page !== 'collections') return;
        redraw(true);
        if (data.rewards.length) reward(id,data.rewards.at(-1));
      } catch {
        signal(t('保存失败，原档案仍保留。','Could not save. Your archive is still intact.'));
      } finally { if (type !== 'resume') saving = false; }
    }
    function load(id) {
      if (!id || content.get(id) || reading.has(id) || retry.has(id)) return;
      const account = targetAccount;
      reading.add(id);
      content.load(id).catch(() => { if (account === targetAccount) retry.add(id); }).finally(() => {
        if (account !== targetAccount) return;
        reading.delete(id);
        const {page} = session();
        if ((['city','challenges'].includes(page) && currentCity() === id) || page === 'collections') {
          if (!atlas.querySelector('dialog[open]')) redraw(true);
        }
      });
    }
    function loadingMarkup(id) {
      return retry.has(id)
        ? action(t('重新加载','Retry'),`data-wd42-retry="${id}"`)
        : `<p role="status" class="wd42-muted">${t('正在打开城志…','Opening the field guide…')}</p>`;
    }
    function navigation() {
      const {page} = session();
      const active = ['city','explore'].includes(page) ? 'explore' : page === 'map' ? 'home' : page;
      return `<nav class="wd42-nav" aria-label="${t('世界模式导航','World navigation')}">${tabs.map(([id,zh,en,path]) =>
        `<button type="button" data-wd42-nav="${id}" ${active === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="${path}"/></svg>${t(zh,en)}</button>`).join('')}</nav>`;
    }
    function resumeCard() {
      const last = record.last;
      if (!last || !isOpen(last) || score(last) === 100) return '';
      const city = cities.find(x => x[0] === last);
      return `<section class="wd42-resume"><div><small>${t('上次探索','LAST VISIT')}</small><h2>${escape(label(city))}</h2>${miniProgress(score(last))}</div>
        ${action(t('继续探索 ↗','Resume ↗'),`data-wd42-resume="${last}"`,true)}</section>`;
    }
    function exploration() {
      const {records} = session();
      return `<main class="wd42-index">${openTitle(t('城市探索','Explore'))}${resumeCard()}
        <div class="wd42-index-list">${[...records].reverse().map(entry => {
          const i = cities.findIndex(x => x[0] === entry.city);
          const city = cities[i];
          return `<button type="button" data-world-city="${i}"><span><strong>${escape(label(city))}</strong><small>${escape(t(city[4],city[3]))}</small></span>
            ${miniProgress(score(entry.city))}<span aria-hidden="true">↗</span></button>`;
        }).join('')}</div></main>`;
    }
    function cityOverview(legacy) {
      const c = selected(), id = c[0], pack = content.get(id), state = local(id), p = score(id);
      if (!pack) return `<div class="wd42-sheet">${loadingMarkup(id)}</div>${legacy}`;
      const formats = chapterSubjects.map((key,i) => [key,pair(names[key]),pair(pack.chapters[i][0])]);
      formats.push(['journey',t('沉浸旅程','Journey'),pair(pack.journey[0])],
        ['language',t('地道表达','Local English'),t('例句与俚语','Expressions & slang')]);
      return `<main class="wd42-sheet" id="wd42FieldGuide">
        <div class="wd42-progress-head"><h2>${t('探索度','Exploration')}</h2>${miniProgress(p)}</div>
        <div class="wd42-milestones"><span class="${state.souvenir ? 'is-earned' : ''}">50% · ${t('纪念品','Souvenir')}</span><span class="${state.stamp ? 'is-earned' : ''}">100% · ${t('护照印章','Passport stamp')}</span></div>
        <div class="wd42-chapters">${formats.map(([key,heading,kicker],i) => `<button type="button" data-wd42-section="${key}">
          <span class="wd42-chapter-num" aria-hidden="true">${state.done[key] ? '✓' : String(i+1).padStart(2,'0')}</span>
          <span><small>${escape(heading)}</small><strong>${escape(kicker)}</strong></span><span aria-hidden="true">↗</span></button>`).join('')}</div>
        <div class="wd42-city-actions">
          ${store.available(state,'journal') && !state.done.journal ? action(t('收录城志','Archive field notes'),'data-wd42-complete="journal"',true) : ''}
          ${action(t('本城挑战 ↗','City challenges ↗'),'data-wd42-nav="challenges"')}
          ${store.available(state,'finish') ? action(t('完成探索 · 盖章','Complete & stamp passport'),'data-wd42-complete="finish"',true) : ''}
        </div>
        ${section !== 'overview' && section !== 'language' ? chapter(pack,state) : ''}
      </main><div id="wd42CityLanguage" class="wd42-language"${section === 'language' ? '' : ' hidden'}>${legacy}</div>`;
    }
    function chapter(pack,state) {
      if (section === 'journey') return journey(pack,state);
      const i = chapterSubjects.indexOf(section);
      if (i < 0) return '';
      const [heading,body] = pack.chapters[i];
      const complete = !!state.done[section];
      return `<article id="wd42Read" class="wd42-reading" tabindex="-1">
        <small>${pair(names[section])}</small>${title(pair(heading),'h3')}
        <p>${escape(pair(body))}</p>
        <div class="wd42-reading-actions">${complete ? `<span>${t('已记录','Recorded')} ✓</span>`
          : action(t('记入行程','Mark explored'),`data-wd42-complete="${section}"`,true)}
          <a href="${escape(pack.source)}" target="_blank" rel="noopener noreferrer">${t('城市资料 ↗','City reference ↗')}</a></div></article>`;
    }
    function journey(pack,state) {
      const [heading,[direct,localLine,directAnswer,localAnswer]] = pack.journey;
      const branch = alternate || state.branch || state.journey;
      const parts = branch === 'direct' ? [direct,directAnswer] : [localLine,localAnswer];
      const finished = state.journey === 'end';
      const started = state.journey !== 'start';
      const canSpeak = 'speechSynthesis' in window && started;
      return `<article class="wd42-reading wd42-journey" id="wd42Read" tabindex="-1"><small>${t('沉浸旅程','Journey')}</small>
        ${title(pair(heading),'h3')}
        ${started ? `<div class="wd42-dialogue" lang="en"><p>${escape(parts[0])}</p><p>${escape(parts[1])}</p></div>
          <p class="wd42-muted">${branch === 'direct' ? t('先问最直接的信息，对方给了一个明确答案。','A direct question gives you a clear first step.') : t('追问具体细节，对方给了你一个更可执行的建议。','A more specific follow-up gives you something to act on.')}</p>`
          : `<div class="wd42-choices" lang="en">${action(direct,'data-wd42-journey="direct"')}${action(localLine,'data-wd42-journey="local"')}</div>`}
        <div class="wd42-reading-actions">${canSpeak ? action(t('▷ 听对话','▷ Listen'),'data-wd42-listen') : ''}
        ${started && !finished ? action(t('完成旅程','Finish journey'),'data-wd42-journey="end"',true) : ''}
        ${finished ? action(t('重听另一条路线','Hear the other route'),'data-wd42-alternate') : ''}</div></article>`;
    }
    function challenges(photos) {
      const {records} = session();
      const city = selected(), id = city[0], pack = content.get(id), state = local(id);
      const eligible = isOpen(id);
      return `<main class="wd42-index wd42-challenges">
        ${openTitle(t('世界挑战','World Challenges'))}
        <div class="wd42-switches" aria-label="${t('挑战项目','Challenge')}" role="group">
          ${modes.map(mode => action(pair(names[mode]),`data-wd42-kind="${mode}" aria-pressed="${mode === kind}"`)).join('')}</div>
        <label class="wd42-picker"><span>${t('城市','City')}</span><select id="wd42ChallengeCity">
          ${[...records].reverse().map(x => `<option value="${x.city}" ${id === x.city ? 'selected' : ''}>${escape(label(cities.find(c => c[0] === x.city)))}</option>`).join('')}</select></label>
        <section class="wd42-challenge-plate" id="wd42ChallengePlate">
          ${eligible && pack ? challenge(pack,city,photos,state) : loadingMarkup(id)}
        </section></main>`;
    }
    function permute(items,seed) {
      const order = seed % items.length;
      const copy = [...items.slice(order),...items.slice(0,order)];
      return seed % 2 === 0 ? copy.reverse() : copy;
    }
    function challengeMarkers(city) {
      const index = cities.indexOf(city);
      const points = [[city[6],city[5],true],
        [wrapLon(city[6]+28),Math.max(-74,city[5]-17),false],
        [wrapLon(city[6]-31),Math.min(76,city[5]+13),false]];
      return permute(points,index+2).map((point,i) => ({point,code:['A','B','C'][i]}));
    }
    function wrapLon(lon) { return ((lon+540)%360)-180; }
    function challenge(pack,city,photos,state) {
      const done = !!state.done[kind];
      const i = cities.indexOf(city);
      const mark = done ? `<span class="wd42-ok">${t('已完成','Complete')} ✓</span>` : '';
      if (kind === 'photo') {
        const image = photos[0] || window.WDWorldCovers46?.[city[0]];
        return `<div class="wd42-challenge-head"><h2>${t('照片在哪拍的？','Where was this taken?')}</h2>${mark}</div>
          ${image ? `<img class="wd42-clue-photo" src="${escape(image.src)}" alt="${t('城市照片线索','City photograph clue')}" decoding="async">` : ''}
          <p lang="en">${escape(window.WDWorldDirections410[city[0]].enClue)}</p>
          <div class="wd43-map-scroller wd42-challenge-map" tabindex="0" aria-label="${t('选择地图上的标记','Choose a marker on the map')}">
            <span class="wd40-map wd412-globe"><canvas aria-hidden="true"></canvas>${challengeMarkers(city).map(({point:[lon,lat],code}) =>
              `<button type="button" class="wd40-pin wd42-answer-pin" data-globe-lon="${lon}" data-globe-lat="${lat}" data-wd42-map-answer="${code}" aria-label="${t('地图标记','Map marker')} ${code}" hidden>${code}</button>`).join('')}</span></div>
          ${feedback()}`;
      }
      if (kind === 'timeline') {
        const events = pack.timeline;
        const ordered = quizOrder.map(j => events[j]);
        return `<div class="wd42-challenge-head"><h2>${t('由早到晚','Earliest to latest')}</h2>${mark}</div>
          <ol class="wd42-timeline">${ordered.map(item => `<li>${escape(pair(item[1]))}${result ? ` <small>${item[0]}</small>` : ''}</li>`).join('')}</ol>
          <div class="wd42-choices">${permute([0,1,2],i+1).map(j => action(pair(events[j][1]),`data-wd42-time="${j}" ${quizOrder.includes(j) ? 'disabled' : ''}`)).join('')}</div>
          <div class="wd42-reading-actions">${quizOrder.length ? action(t('重新排序','Reset order'),'data-wd42-time-reset') : ''}
          ${quizOrder.length === 3 && !result ? action(t('检查顺序','Check order'),'data-wd42-time-check',true) : ''}</div>${feedback()}`;
      }
      const [question,...options] = pack.quiz;
      return `<div class="wd42-challenge-head"><h2>${escape(pair(question))}</h2>${mark}</div>
        <div class="wd42-choices">${permute([0,1,2],i+2).map(j => action(pair(options[j]),`data-wd42-quiz="${j}"`)).join('')}</div>${feedback()}`;
    }
    function collection() {
      const {records} = session();
      const field = gallery === 'objects' ? 'souvenir' : 'stamp';
      const earned = records.filter(x => local(x.city)[field]).map(x => {
        const i = cities.findIndex(c => c[0] === x.city);
        return {city:cities[i],i,when:local(x.city)[field]};
      });
      const groups = [...new Set(earned.map(x => order === 'continent' ? continent(x.city) : x.city[3]))].sort();
      const rows = earned.filter(x => !filter || (order === 'continent' ? continent(x.city) : x.city[3]) === filter)
        .sort((a,b) => (order === 'date' ? 0 : (order === 'continent' ? continent(a.city).localeCompare(continent(b.city)) : a.city[3].localeCompare(b.city[3]))) || b.when.localeCompare(a.when));
      const groupLabel = value => order === 'continent' ? t(continents[value],value)
        : t(cities.find(x=>x[3]===value)?.[4] || value,value);
      const spreads = Math.max(1,Math.ceil(rows.length/6));
      passportPage = Math.min(passportPage,spreads-1);
      const visible = gallery === 'stamps' ? rows.slice(passportPage*6,passportPage*6+6) : rows;
      const digitalDate = value => new Intl.DateTimeFormat(t('zh-CN','en-GB'),{dateStyle:'medium'}).format(new Date(value));
      return `<main class="wd42-index wd42-collection">
        ${openTitle(t('环球收藏','World Collection'))}
        <div class="wd42-switches">${action(t('纪念品','Souvenirs'),`data-wd42-gallery="objects" aria-pressed="${gallery === 'objects'}"`)}
          ${action(t('世界护照','Passport'),`data-wd42-gallery="stamps" aria-pressed="${gallery === 'stamps'}"`)}
          ${action(t('表达手记 ☆','Phrase journal ☆'),'id="wdWorldSaved"')}</div>
        ${gallery === 'stamps' && !passportOpen ? `<button type="button" class="wd42-leather" data-wd42-passport aria-label="${t('打开世界护照','Open passport')}">
            <span>WORDDAY</span><i aria-hidden="true">◎</i><strong>${t('世界护照','WORLD PASSPORT')}</strong><span>${earned.length} / ${cities.length}</span></button>` :
          `<div class="${gallery === 'stamps' ? 'wd42-pages' : 'wd42-shelves'}">
            ${gallery === 'stamps' ? `<div class="wd42-passport-bar">
              ${action(t('‹ 合上','‹ Close'),'data-wd42-passport')}
              <label class="wd42-picker"><span>${t('排序','Sort')}</span><select id="wd42StampOrder">
                ${[['date','获得时间','Date'],['continent','洲际','Continent'],['country','国家或地区','Country or region']]
                  .map(([id,zh,en])=>`<option value="${id}" ${order === id ? 'selected' : ''}>${t(zh,en)}</option>`).join('')}</select></label>
              ${order === 'date' ? '' : `<label class="wd42-picker"><span>${t('地区','Region')}</span><select id="wd42StampFilter">
                <option value="">${t('全部','All')}</option>${groups.map(g=>`<option value="${escape(g)}" ${g===filter?'selected':''}>${escape(groupLabel(g))}</option>`).join('')}</select></label>`}
            </div>` : `<div class="wd42-shelf-head"><h2>${t('纪念品陈列馆','Souvenir gallery')}</h2><span>${earned.length} / ${cities.length}</span></div>`}
            ${rows.length ? `<div class="wd42-gallery-grid">${visible.map(({city,i,when}) => {
              const pack = content.get(city[0]);
              return `<button type="button" class="wd42-art-tile" data-wd42-art="${i}" ${pack ? '' : 'aria-busy="true"'}>
                ${pack ? window.WDWorld42Art.render(city,pack,i,field === 'stamp') : '<span class="wd42-inventory-blank" aria-hidden="true">·</span>'}
                <strong>${escape(pack && field === 'souvenir' ? pair(pack.object) : label(city))}</strong>
                <time datetime="${when}">${escape(digitalDate(when))}</time></button>`;
            }).join('')}</div>` : `<p class="wd42-muted">${field === 'stamp' ? t('完成一座城市的探索，即可获得印章。','Complete a city to earn its passport stamp.') : t('探索一座城市至 50%，即可获得纪念品。','Reach 50% in a city to collect its souvenir.')}</p>`}
            ${gallery === 'stamps' && spreads > 1 ? `<div class="wd42-spread-controls">
              ${action(t('‹ 上一页','‹ Previous'),`data-wd42-spread="-1" ${passportPage === 0 ? 'disabled' : ''}`)}
              <span>${passportPage+1} / ${spreads}</span>
              ${action(t('下一页 ›','Next ›'),`data-wd42-spread="1" ${passportPage === spreads-1 ? 'disabled' : ''}`)}</div>` : ''}
          </div>`}
      </main>`;
    }
    function artifactCard(city,pack,index,field) {
      const state = local(city[0]), when = state[field];
      const date = new Intl.DateTimeFormat(t('zh-CN','en-GB'),{dateStyle:'medium'}).format(new Date(when));
      const context = field === 'stamp' ? pair(pack.chapters[0][1]) : pair(pack.objectContext);
      return `<div class="wd42-object-detail">${window.WDWorld42Art.render(city,pack,index,field === 'stamp')}
        <div class="wd42-object-date"><span>${escape(label(city))}</span><time datetime="${when}">${escape(date)}</time></div>
        <p>${escape(context)}</p>${action(t('前往城市 ↗','Visit city ↗'),`data-world-city="${index}"`)}</div>`;
    }
    function reward(id,field) {
      const index = cities.findIndex(x=>x[0]===id);
      const city = cities[index], pack = content.get(id);
      if (!pack) return;
      play('achievement');
      navigator.vibrate?.(field === 'stamp' ? [16,35,22] : 14);
      dialog(field === 'souvenir' ? pair(pack.object) : t('护照已盖章','Passport stamped'),
        `<div class="wd42-reward wd42-reward-${field}">${artifactCard(city,pack,index,field)}</div>`);
    }
    function inspect(index) {
      const city = cities[index], field = gallery === 'objects' ? 'souvenir' : 'stamp';
      if (!city || !isOpen(city[0]) || !local(city[0])[field]) return;
      const account = targetAccount;
      const render = pack => {
        if (targetAccount === account && session().page === 'collections')
          dialog(field === 'souvenir' ? pair(pack.object) : label(city),artifactCard(city,pack,index,field));
      };
      const pack = content.get(city[0]);
      if (pack) render(pack);
      else content.load(city[0]).then(render).catch(()=>signal(t('藏品加载失败','Could not load the collection item')));
    }
    function focus(id) {
      const node = atlas.querySelector(id);
      node?.focus({preventScroll:true});
      node?.scrollIntoView({block:'nearest'});
    }
    function selectSection(value) {
      section = value;
      alternate = null;
      redraw(true);
      if (verified) save('resume',value);
      requestAnimationFrame(() => focus(value === 'language' ? '#wdWorldExpressions' : '#wd42Read'));
    }
    function correct(mode,ok) {
      result = ok ? t('答对了','Correct') : t('再试一次','Try again');
      play(ok ? 'correct' : 'wrong');
      if (ok && !local(currentCity()).done[mode] && verified) save('complete',mode);
      else redraw(true);
    }
    function afterRender() {
      resize?.disconnect();
      const {page,records} = session();
      if (page === 'city' || page === 'challenges') load(currentCity());
      if (page === 'collections') for (const x of records) {
        const c = local(x.city);
        if (c.souvenir || c.stamp) load(x.city);
      }
      const viewport = atlas.querySelector('.wd42-challenge-map');
      if (!viewport) { challengeGlobe = null; return; }
      const c = selected(), stage = viewport.querySelector('.wd412-globe');
      if (challengeGlobe?.id !== c[0]) {
        challengeGlobe = {id:c[0],view:{lat:Math.max(-62,Math.min(62,c[5] - 4)),lon:wrapLon(c[6]+(cities.indexOf(c)%2?14:-14)),zoom:1}};
      }
      const globe = window.WDWorldGlobe412.create(stage,challengeGlobe.view,viewport,null);
      if (typeof ResizeObserver === 'function') {
        resize = new ResizeObserver(globe.paint);
        resize.observe(stage);
      }
    }
    function resetChallenge() { quizOrder = []; result = ''; }
    function openChallenges() {
      resetChallenge();
      openPage('challenges');
    }
    function enterCity(restored = false, expression = false) {
      alternate = null;
      section = expression ? 'language' : restored ? local(currentCity()).resume || 'overview' : 'overview';
    }
    function resume(id) {
      const index = cities.findIndex(c=>c[0]===id);
      if (!isOpen(id)) return;
      const saved = local(id).resume;
      if (saved?.startsWith('challenge:') && modes.includes(saved.slice(10))) {
        openCity(index,'challenges');
        kind = saved.slice(10);
        openChallenges();
      } else {
        openCity(index,'city',true);
        requestAnimationFrame(() => focus(section === 'language' ? '#wdWorldExpressions' : '#wd42Read'));
      }
    }
    function openNav(page) {
      if (page === 'challenges') {
        openChallenges();
        if (verified) save('resume','challenge:' + kind);
      } else openPage(page);
    }
    function listen() {
      const city = selected(), pack = content.get(city[0]);
      const state = local(city[0]);
      if (!pack || !state.branch || !('speechSynthesis' in window)) return;
      window.WDWorldAmbience410.stop();
      const region = {'United Kingdom':'GB',Ireland:'IE','United States':'US',Canada:'CA',Australia:'AU','New Zealand':'NZ',Singapore:'SG',China:'HK','South Africa':'ZA'}[city[3]];
      const lines = pack.journey[1];
      const direct = (alternate || state.branch) === 'direct';
      speechSynthesis.cancel();
      const voices = speechSynthesis.getVoices().filter(v=>v.lang.replace('_','-') === 'en-'+region);
      [lines[direct ? 0 : 1],lines[direct ? 2 : 3]].forEach((line,i) => {
        const utterance = new SpeechSynthesisUtterance(line);
        utterance.lang = 'en-'+region;
        if (voices[i]) utterance.voice = voices[i];
        utterance.rate = .92;
        speechSynthesis.speak(utterance);
      });
    }
    function onAction(target) {
      const data = target.dataset;
      if (!Object.keys(data).some(key=>key.startsWith('wd42'))) return false;
      const id = currentCity();
      const state = local(id);
      play('tap');
      if (data.wd42Nav) {
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('wd26-reduced')) navigator.vibrate?.(8);
        openNav(data.wd42Nav);
      }
      if (data.wd42Resume) resume(data.wd42Resume);
      if (data.wd42Section) selectSection(data.wd42Section);
      if (data.wd42Complete && store.available(state,data.wd42Complete))
        save('complete',data.wd42Complete);
      if (data.wd42Journey) save('journey',data.wd42Journey,id,()=>{section='journey';});
      if (data.wd42Listen !== undefined) listen();
      if (data.wd42Alternate !== undefined && state.journey === 'end') {
        alternate = (alternate || state.branch) === 'direct' ? 'local' : 'direct';
        redraw(true);
      }
      if (data.wd42Kind) {
        kind = data.wd42Kind;
        resetChallenge();
        redraw(true);
        if (verified) save('resume','challenge:' + kind);
      }
      if (data.wd42MapAnswer) correct('photo',challengeMarkers(selected()).some(x=>x.code===data.wd42MapAnswer && x.point[2]));
      if (data.wd42Quiz !== undefined) correct('quiz',data.wd42Quiz==='0');
      if (data.wd42Time !== undefined) {
        const number = Number(data.wd42Time);
        if (!quizOrder.includes(number)) quizOrder.push(number);
        result = '';
        redraw(true);
      }
      if (data.wd42TimeReset !== undefined) {resetChallenge();redraw(true);}
      if (data.wd42TimeCheck !== undefined) correct('timeline',quizOrder.join('')==='012');
      if (data.wd42Gallery) {gallery = data.wd42Gallery;redraw(true);}
      if (data.wd42Passport !== undefined) {
        passportOpen = !passportOpen;
        redraw(true);
      }
      if (data.wd42Spread) {passportPage += Number(data.wd42Spread);redraw(true);}
      if (data.wd42Art !== undefined) inspect(Number(data.wd42Art));
      if (data.wd42Retry) {retry.delete(data.wd42Retry);load(data.wd42Retry);redraw(true);}
      return true;
    }
    atlas.addEventListener('touchstart',event=>{
      if (!event.target.closest('.wd42-nav') || event.touches.length !== 1) {navSwipe = null;return;}
      const touch = event.touches[0];
      navSwipe = {x:touch.clientX,y:touch.clientY};
    },{passive:true});
    atlas.addEventListener('touchcancel',()=>{navSwipe = null;},{passive:true});
    atlas.addEventListener('touchend',event=>{
      if (!navSwipe) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - navSwipe.x, dy = touch.clientY - navSwipe.y;
      navSwipe = null;
      if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy)*1.4) return;
      const current = atlas.querySelector('.wd42-nav [aria-current="page"]')?.dataset.wd42Nav;
      const position = tabs.findIndex(item=>item[0]===current);
      const next = tabs[position + (dx < 0 ? 1 : -1)];
      if (!next) return;
      if (event.cancelable) event.preventDefault();
      play('tap');
      openNav(next[0]);
    },{passive:false});
    atlas.addEventListener('change',e=>{
      const {id,value} = e.target;
      if (id === 'wd42StampOrder') {order = value;filter = '';passportPage=0;redraw(true);}
      if (id === 'wd42StampFilter') {filter = value;passportPage=0;redraw(true);}
      if (id === 'wd42ChallengeCity' && isOpen(value)) {
        openCity(cities.findIndex(c=>c[0]===value),'challenges');
        openChallenges();
        if (verified) save('resume','challenge:' + kind);
      }
    });
    window.addEventListener('storage',e=>{
      if (!targetAccount || e.key !== store.localKey(targetAccount)) return;
      try { record = store.read(targetAccount); } catch { return; }
      if (!atlas.querySelector('dialog[open]')) redraw(true);
    });
    return {activate,verify,navigation,resumeCard,cityOverview,exploration,challenges,collection,afterRender,onAction,enterCity,score};
  }
  window.WDWorld42 = {create};
})();
