/* City milestones and resume points live in an account-scoped browser archive. */
(() => {
  'use strict';
  const weight = Object.freeze({
    history:12, architecture:12, culture:12, everyday:13, journal:1,
    journey:24, photo:10, timeline:10, quiz:5, finish:1
  });
  const chapters = Object.keys(weight).slice(0,4);
  const known = new Set(window.WDWorldCities.map(city => city[0]));
  const localKey = account => 'wordday_world42_archive:' + encodeURIComponent(account);
  const get = (obj,key) => Object.hasOwn(obj,key) ? obj[key] : undefined;
  const now = () => new Date().toISOString();
  const empty = () => ({done:{},journey:'start'});
  const percent = city => Object.keys(city?.done || {}).reduce((sum,id) => sum + (get(weight,id) || 0),0);
  const stops = new Set(['overview','language','journey',...chapters,'challenge:photo','challenge:timeline','challenge:quiz']);
  function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value) && Number.isFinite(Date.parse(value));
  }
  function decode(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !parsed.cities || typeof parsed.cities !== 'object') {
      throw new Error('Invalid World archive');
    }
    const record = {version:1,cities:{}};
    if (known.has(parsed.last)) record.last = parsed.last;
    for (const [id,value] of Object.entries(parsed.cities)) {
      if (!known.has(id) || !value?.done || typeof value.done !== 'object') continue;
      const city = empty();
      for (const [action,date] of Object.entries(value.done)) {
        if (get(weight,action) && validDate(date)) city.done[action] = date;
      }
      if (stops.has(value.resume)) city.resume = value.resume;
      if (['direct','local'].includes(value.branch)) {
        city.branch = value.branch;
        city.journey = city.done.journey ? 'end' : city.branch;
      }
      if (percent(city) >= 50 && validDate(value.souvenir)) city.souvenir = value.souvenir;
      if (percent(city) === 100 && validDate(value.stamp)) city.stamp = value.stamp;
      record.cities[id] = city;
    }
    return record;
  }
  function read(account) {
    const raw = account && localStorage.getItem(localKey(account));
    return raw ? decode(raw) : {version:1,cities:{}};
  }
  function mergedBackup(key,backup) {
    const prior = localStorage.getItem(key);
    const incoming = decode(backup);
    if (!prior) return JSON.stringify(incoming);
    const current = decode(prior);
    for (const [id,from] of Object.entries(incoming.cities)) {
      const to = current.cities[id];
      if (!to) { current.cities[id] = from; continue; }
      for (const [step,date] of Object.entries(from.done)) {
        if (!to.done[step] || date < to.done[step]) to.done[step] = date;
      }
      to.branch ||= from.branch;
      if (to.branch) to.journey = to.done.journey ? 'end' : to.branch;
      to.resume ||= from.resume;
      const byDate = Object.entries(to.done).sort((a,b)=>a[1].localeCompare(b[1]));
      let points = 0, threshold;
      for (const [step,date] of byDate) {
        points += weight[step];
        if (!threshold && points >= 50) threshold = date;
      }
      if (threshold) to.souvenir = [to.souvenir,from.souvenir,threshold].filter(Boolean).sort()[0];
      if (points === 100) to.stamp = [to.stamp,from.stamp,to.done.finish].filter(Boolean).sort()[0];
    }
    current.last ||= incoming.last;
    return JSON.stringify(current);
  }
  function available(city,id) {
    if (!get(weight,id)) return false;
    if (id === 'journal') return chapters.every(chapter => get(city.done,chapter));
    if (id === 'journey') return city.journey === 'end';
    if (id === 'finish') return percent(city) === 99;
    return true;
  }
  function update(account,cityId,action,value) {
    if (!account || !known.has(cityId)) return Promise.reject(new Error('Invalid World account or city'));
    const commit = () => {
      const record = read(account);
      const city = get(record.cities,cityId) || empty();
      const timestamp = now();
      const rewards = [];
      if (action === 'complete' && !get(city.done,value) && available(city,value)) {
        city.done[value] = timestamp;
        const score = percent(city);
        if (score >= 50 && !city.souvenir) {
          city.souvenir = timestamp;
          rewards.push('souvenir');
        }
        if (score === 100 && !city.stamp) {
          city.stamp = timestamp;
          rewards.push('stamp');
        }
      }
      if (action === 'resume' && stops.has(value)) city.resume = value;
      if (action === 'journey' && ['local','direct','end'].includes(value)) {
        const current = city.journey;
        if (current === 'start' && value !== 'end') city.branch = city.journey = value;
        if (['local','direct'].includes(current) && value === 'end') {
          city.journey = value;
          city.done.journey = timestamp;
          if (percent(city) >= 50 && !city.souvenir) {
            city.souvenir = timestamp;
            rewards.push('souvenir');
          }
        }
      }
      if (action === 'resume' || action === 'journey' || action === 'complete') record.last = cityId;
      record.cities[cityId] = city;
      record.version = 1;
      localStorage.setItem(localKey(account),JSON.stringify(record));
      return {record,rewards};
    };
    return Promise.resolve().then(() => navigator.locks?.request ? navigator.locks.request(localKey(account),commit) : commit());
  }
  window.WDWorld42Progress = {read,update,localKey,percent,available,chapters,weight,empty,mergedBackup};
})();
