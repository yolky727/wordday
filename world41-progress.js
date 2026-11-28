/* Visits are recorded per verified account on this browser. Each day opens at most one city. */
(() => {
  'use strict';
  const prefix = 'wordday_world41_visits:';
  const catalog = window.WDWorldCities.map(city => city[0]);
  const storageKey = account => prefix + encodeURIComponent(account);

  function localDate(now = new Date()) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return now.getFullYear() + '-' + month + '-' + day;
  }

  function read(account) {
    const json = localStorage.getItem(storageKey(account));
    if (!json) return [];
    const saved = JSON.parse(json);
    if (!Array.isArray(saved)) throw new Error('Invalid World progress');
    const records = [];
    for (const entry of saved) {
      if (!entry || !catalog[records.length] || entry.city !== catalog[records.length] || !/^\d{4}-\d{2}-\d{2}$/.test(entry.day)
          || entry.day <= (records.at(-1)?.day || '')) break;
      records.push(entry);
    }
    return records;
  }

  function visit(account, now = new Date()) {
    if (typeof account !== 'string' || !account.trim()) return [];
    const records = read(account);
    const day = localDate(now);
    if (records.length === catalog.length || (records.at(-1)?.day || '') >= day) return records;
    records.push({city:catalog[records.length], day});
    localStorage.setItem(storageKey(account), JSON.stringify(records));
    return records;
  }

  window.WDWorldProgress41 = {read, visit, storageKey, localDate};
})();
