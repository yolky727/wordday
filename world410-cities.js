/* Art direction and pre-reveal clues for the existing 30-city route. */
(() => {
  'use strict';
  const directions = {
    london:['cinema','#253944','#abc9d4','55% 42%','platform','广播提醒乘客留意车门与站台之间的空隙。','“Mind the gap,” says the announcement.'],
    'new-york':['cinema','#372f46','#efb89d','54% 45%','crossing','赶车之前，可以先买一片披萨。','Grab a slice before you catch the train.'],
    melbourne:['editorial','#6b3932','#eac7a1','53% 46%','crossing','从大街拐进巷子，咖啡馆就在里面。','The café is just off the main street, down a laneway.'],
    edinburgh:['journal','#515446','#d7c6a3','42% 48%','wind','主街旁的小巷入口，地址里写着 Close。','The address ends in “Close”. Look for a narrow entrance.'],
    dublin:['editorial','#476251','#cad6b5','49% 51%','crossing','朋友同意六点见面，回了一句 “That’s grand.”','“That’s grand.” Your friend has agreed to meet at six.'],
    manchester:['editorial','#793e38','#efc7aa','53% 52%','crossing','比赛前，有人问你要不要喝杯茶。','“Fancy a brew before we head to the match?”'],
    liverpool:['route','#315a66','#c7dfe0','46% 50%','harbour','“Sound.” 对方用一个词答应了见面安排。','“Sound.” One word agrees to the plan.'],
    glasgow:['route','#49465b','#d4c6db','52% 50%','platform','顺路买牛奶，有人说去 “get the messages”。','Milk is on the list when someone goes to “get the messages”.'],
    cardiff:['journal','#764c43','#e4c1a6','49% 49%','harbour','见面时只说 “the Bay”，可能还要补一个具体地点。','“The Bay” is a start. Pick an exact place to meet.'],
    belfast:['editorial','#465750','#cdd6bd','44% 45%','harbour','街头的招呼听起来像 “Bout ye?”','A greeting in the street starts with “Bout ye?”'],
    boston:['route','#545e78','#c5cbe2','49% 50%','platform','当地人建议搭 “the T”，你还得问坐哪条线。','Someone says to take the T. Which line do you need?'],
    philadelphia:['journal','#65444d','#e2c0c4','52% 47%','crossing','熟食店里可以点一个 Italian hoagie。','Order an Italian hoagie at the deli.'],
    washington:['editorial','#5d626a','#dce0e5','49% 47%','platform','有人约在 Mall 附近的博物馆门口。','The meeting point is a museum entrance near the Mall.'],
    chicago:['cinema','#354c67','#bacddf','50% 47%','platform','要去 Loop，可以坐 “the L”。','For the Loop, take the L.'],
    'san-francisco':['route','#754d43','#ebc8a8','58% 47%','wind','问路时，先确认对方说的是 Muni 还是 BART。','For directions, check whether they mean Muni or BART.'],
    'los-angeles':['cinema','#4e3e5e','#e3b99f','50% 52%','crossing','高速路堵了，有人建议走 “surface streets”。','Traffic is bad on the freeway. Try surface streets.'],
    seattle:['cinema','#354e56','#b8d2cc','51% 43%','wind','有人说去 “the Market”，你可以问在哪个入口见。','If they say “the Market”, ask which entrance.'],
    'new-orleans':['journal','#6b5459','#dcb5aa','50% 49%','crossing','去老城区的路上，可以听到有人说 “streetcar”。','On the way to the old quarter, listen for “streetcar”.'],
    miami:['editorial','#764f4d','#f3c5aa','53% 50%','harbour','经过街边咖啡窗口时，可以点一小杯 cafecito。','Order a little cafecito at the street-side coffee window.'],
    toronto:['route','#4d516a','#d4c9df','54% 50%','platform','等红色有轨电车时，可以问 “Which stop?”','Waiting for the red streetcar? Ask “Which stop?”'],
    vancouver:['cinema','#3f5b59','#b4d2cb','48% 51%','harbour','沿海慢跑或散步时，先问怎么走到 the seawall。','For a walk by the water, ask how to get to the seawall.'],
    montreal:['editorial','#76514c','#e7c7b0','53% 49%','platform','问站名时，先听听对方怎么说 métro。','Listen for “métro” when you ask about the station.'],
    sydney:['cinema','#38586b','#bee0e3','37% 52%','harbour','港边的路线，可以从问一班渡轮开始。','Start at the harbour and ask which ferry to take.'],
    brisbane:['journal','#6a6147','#e6d6a5','48% 49%','harbour','约在河的另一边时，先确认是哪一处码头。','Meeting across the river? Check which ferry stop.'],
    perth:['editorial','#53615e','#d3ddbf','55% 47%','harbour','地图上是 Fremantle，朋友嘴里是 “Freo”。','The map says Fremantle. A friend says “Freo”.'],
    auckland:['route','#42636e','#c1dce0','52% 46%','harbour','买小东西时，对方说可以去附近的 dairy。','A friend suggests the dairy for something you’ve run out of.'],
    wellington:['journal','#516357','#d9d7b3','51% 51%','wind','海湾旁刮起冷风，有人说来了一阵 southerly。','“That’s a southerly.” A cold wind has picked up by the water.'],
    singapore:['route','#45665e','#bddec9','54% 51%','crossing','去小贩中心吃饭，有人先去 “chope” 一个座位。','At a hawker centre, someone offers to chope a seat.'],
    'hong-kong':['cinema','#583a56','#edc9ad','52% 55%','harbour','出门前先给 Octopus 加点余额，坐地铁就能用。','Top up your Octopus before heading to the station.'],
    'cape-town':['journal','#6c5543','#e8c4a0','53% 45%','wind','说 “the Mountain” 时，当地人常指眼前那座平顶山。','“The Mountain” could mean the flat-topped one right ahead.']
  };

  window.WDWorldDirections410 = Object.fromEntries(Object.entries(directions).map(([city, values]) => {
    const [layout, accent, paper, focus, sound, zhClue, enClue] = values;
    return [city,{layout,accent,paper,focus,sound,zhClue,enClue}];
  }));
})();

/* Optional generated ambience. It starts only from an explicit user gesture. */
(() => {
  'use strict';
  const Audio = window.AudioContext || window.webkitAudioContext;
  const presets = {platform:[360,1.1,.7],crossing:[560,.64,.8],harbour:[295,.26,1],wind:[770,.19,.8]};
  let active = null;
  function sync() {
    document.getElementById('wdWorldAmbient')?.setAttribute('aria-pressed',String(Boolean(active)));
  }
  function stop() {
    if (!active) return;
    const context = active;
    active = null;
    context.close().catch(() => {});
    sync();
  }
  function toggle(preset) {
    if (active) { stop(); return; }
    if (!Audio || !presets[preset]) return;
    try {
      const context = new Audio();
      active = context;
      const [frequency,swell,volume] = presets[preset];
      const buffer = context.createBuffer(1,context.sampleRate*3,context.sampleRate);
      const samples = buffer.getChannelData(0);
      let current = 0;
      for (let i = 0; i < samples.length; i++) {
        current = current*.88 + (Math.random()*2 - 1)*.12;
        samples[i] = current * Math.min(1,i/120,(samples.length-i-1)/120);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = frequency;
      const output = context.createGain();
      const time = context.currentTime;
      output.gain.setValueAtTime(0,time);
      output.gain.linearRampToValueAtTime(.13*volume,time+.45);
      const motion = context.createOscillator();
      motion.frequency.value = swell;
      const depth = context.createGain();
      depth.gain.value = 85;
      source.connect(filter).connect(output).connect(context.destination);
      motion.connect(depth).connect(filter.frequency);
      source.start();
      motion.start();
      sync();
      context.resume().catch(() => { if (active === context) stop(); });
    } catch { stop(); }
  }
  document.addEventListener('visibilitychange',() => { if (document.hidden) stop(); });
  window.WDWorldAmbience410 = {available:Boolean(Audio),get playing(){return Boolean(active);},toggle,stop};
})();
