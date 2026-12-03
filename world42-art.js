/* Original vector engravings for the museum miniatures and passport stamps. */
(() => {
  'use strict';
  const shapes = {
    ticket:['M20 29h88v15a10 10 0 0 0 0 20v15H20V64a10 10 0 0 0 0-20z','M81 31v46M31 43h38M31 54h31M31 66h26M88 43h11m-11 11h11m-11 11h11'],
    coin:['M64 15a39 39 0 1 1 0 78 39 39 0 0 1 0-78z','M64 22a32 32 0 1 1 0 64 32 32 0 0 1 0-64zM64 31v8m0 30v8M41 54h8m30 0h8m-35 0 12-12 12 12-12 12z'],
    cup:['M23 34h66l-5 38q-15 20-49 14-9-4-10-16Z M89 41h11q18 4 8 19-6 10-21 9Z','M31 37h50M28 51q27 8 57 0M36 69q17 11 39 0M44 28q-7-8 1-13m16 12q-6-8 1-13m14 14q-6-8 1-13'],
    plaque:['M27 29q0-7 7-7h60q7 0 7 7v50q0 7-7 7H34q-7 0-7-7z','M34 31h60v46H34zm9 11h42M43 53h42M43 64h34M28 27h3m65 54h3'],
    shuttle:['M11 54Q26 27 64 31q37-4 53 23-16 27-53 23-38 4-53-23z','M29 54q13-12 35-12t35 12q-13 12-35 12T29 54zm23-11v22m7-23v24m7-24v24m7-23v22m7-20v18'],
    spoon:['M54 22q0-12 10-14 10 2 10 14l-4 30q17 7 16 24-2 20-22 21-21-3-22-21-1-18 16-24z','M64 14v41m-13 20q1-10 13-13 12 3 13 13-1 13-13 14-12-1-13-14zM56 28l8 7 8-7'],
    rivet:['M30 38q3-17 34-17t34 17l-7 13H77v35q-12 14-27 0V51H37z','M32 38q33 17 65 0M54 58l19 4m-19 5 19 4m-19 5 19 4M43 33q24-8 42 0'],
    brick:['M16 54l23-26h72v35l-21 17H16z','M16 54h74l21-26M90 54v26M25 61h56m-53 9h50M46 33h47m-54 8h47'],
    bell:['M31 73q10-11 10-32 0-19 18-23v-7h10v7q18 4 18 23 0 21 10 32l5 7H26z','M34 74h60m-46-30q0-14 12-16M52 84q12 18 24 0M70 51l-9 13 9 13'],
    obelisk:['M51 25l13-19 13 19 5 56h13v15H33V81h13z','M51 26h26m-19-1-4 55m12-53 3 53M45 85h38m-44 6h51'],
    trumpet:['M14 48h37q14 0 42-18v45Q66 57 51 57H14zM49 44v-9h5v9m7 0v-13h5v13','M95 30q14 21 0 45M53 57v12q0 12 12 12 11 0 11-11v-7M16 52h35'],
    wheel:['M64 13a41 41 0 1 1 0 82 41 41 0 0 1 0-82z','M64 20a34 34 0 1 1 0 68 34 34 0 0 1 0-68zM64 20v68M30 54h68M40 30l48 48m0-48L40 78M58 48h12v12H58z'],
    dome:['M21 78q1-49 43-54 42 5 43 54z','M32 76 64 24l33 52M24 67l40-19 42 19M38 49l26 29 25-29M45 31l18 17 19-16M24 76l14-27 26 29 25-29 15 27'],
    sail:['M17 80q23-5 54-8H111l-15 13H15zM30 71Q31 34 59 15q22 24 24 49zM59 68q11-35 33-39 12 15 13 34z','M35 67 59 15m-1 48 12-32m5 31 17-33m-70 48h76m-67-5h55'],
    ferry:['M13 63h100l-15 19H32zM30 49h63l10 14H24zM43 37h38l7 12H38z','M44 52h11v8H44zm17 0h11v8H61zm18 0h11v8H79zM59 36V20m0 0h19l-8 8H59m-28 44h69M26 88h74'],
    flag:['M35 16h5v77h-5zM40 19l66 19-66 20z','M48 27l42 12-42 10m10-9h20m-16-4 3 4-3 4M29 93h17'],
    canoe:['M9 57q13 8 30 6h54q13-1 26-9-12 27-39 27H42Q17 78 9 57zM31 56q14-25 36-21 17 1 30 22z','M25 67h79M41 55l21-13 20 13M54 57l12-10 12 10m-25 10 15 8 16-8'],
    tram:['M27 40l53-13 20 16v36H27z','M33 49l46-10 14 9v14H33zm11-2v14m13-17v17m13-20v20m12-22v22M30 69h64m-53 11v6m40-6v6M51 27l15-10 13 12m-14-12 13-6'],
    mountain:['M13 79l22-23 14-23 40 1 10 24 16 21z','M24 74l18-12 10-20h33l10 24 10 8M32 75l24-13 8-10h17l9 18 7 5M46 75l18-10h11l10 10']
  };
  const stampEdges = [
    '<circle cx="70" cy="65" r="53"/><circle cx="70" cy="65" r="47"/>',
    '<path d="M28 18h84l13 13v68l-13 13H28L15 99V31zM32 25h76l10 10v60l-10 10H32L22 95V35z"/>',
    '<rect x="17" y="16" width="106" height="97" rx="27"/><rect x="23" y="22" width="94" height="85" rx="23"/>',
    '<path d="M70 12c26 8 47 6 55 23v37c-3 24-24 35-55 50-31-15-52-26-55-50V35c8-17 29-15 55-23z"/>',
    '<ellipse cx="70" cy="65" rx="59" ry="47"/><ellipse cx="70" cy="65" rx="53" ry="41"/>',
    '<path d="M38 17h64l23 24v49l-23 23H38L15 90V41zM42 24h56l20 21v41l-20 20H42L22 86V45z"/>'
  ];
  const engravings = [
    'M8 103h112','M15 95h98m-90 7h82','M14 90q50 14 100 0',
    'M12 98l8-4m88 0 8 4','M18 91v7m12-4v8m68-8v8m12-12v7',
    'M19 94h15m60 0h15','M13 95h27m48 0h26'
  ];
  let instance = 0;
  function render(city, pack, i, stamp = false) {
    const [fill,lines] = shapes[pack.object[2]];
    const hue = pack.object[3];
    const id = 'wd42-metal-' + i + '-' + (++instance);
    const initials = city[0].split('-').map(part=>part[0]).join('').toUpperCase();
    const serial = String(i + 1).padStart(2,'0');
    if (stamp) {
      const text = city[1].replace(/[&<>]/g,'').toUpperCase();
      const size = text.length > 12 ? 8.1 : 10.5;
      return `<svg class="wd42-art wd42-ink" viewBox="0 0 140 130" aria-hidden="true" style="--wd42-hue:${hue}">
        <g stroke="currentColor" fill="none" stroke-width="1.4">${stampEdges[i%stampEdges.length]}
        <path d="M29 85h82m-82 4h82" opacity=".45"/>
        <g transform="translate(40 31) scale(.48)" stroke-width="3"><path d="${fill}"/><path d="${lines}"/><path d="${pack.engraving}" opacity=".82"/></g></g>
        <text x="70" y="37" text-anchor="middle" font-size="${size}" font-family="${i%2 ? 'sans-serif':'Georgia,serif'}" font-weight="700" letter-spacing=".6" fill="currentColor">${text}</text>
        <text x="70" y="101" text-anchor="middle" font-size="7" letter-spacing="1.8" fill="currentColor">WORLD · ${serial}</text>
      </svg>`;
    }
    return `<svg class="wd42-art" viewBox="0 0 128 114" aria-hidden="true">
      <defs><linearGradient id="${id}" x2=".8" y2="1"><stop stop-color="hsl(${hue} 43% 72%)"/><stop offset=".52" stop-color="hsl(${hue} 38% 51%)"/><stop offset="1" stop-color="hsl(${hue} 34% 33%)"/></linearGradient></defs>
      <ellipse cx="64" cy="96" rx="54" ry="8" fill="hsl(${hue} 24% 20% / .17)"/>
      <g transform="rotate(${(i%5-2)*4} 64 54)" stroke-linejoin="round">
        <path d="${fill}" fill="hsl(${hue} 30% 26%)" stroke="hsl(${hue} 27% 24%)" stroke-width="2.8" transform="translate(0 3)"/>
        <path d="${fill}" fill="url(#${id})" stroke="hsl(${hue} 27% 30%)" stroke-width="1.35"/>
        <path d="${lines} ${pack.engraving}" fill="none" stroke="hsl(${hue} 45% 90% / .92)" stroke-width="1.1" stroke-linecap="round"/>
      </g>
      <path d="${engravings[i%engravings.length]}" stroke="hsl(${hue} 31% 43% / .4)" stroke-width=".8"/>
      <text x="64" y="110" text-anchor="middle" font-family="Georgia,serif" font-size="7" letter-spacing="1.6" fill="currentColor">${initials} · ${serial}</text>
    </svg>`;
  }
  window.WDWorld42Art = {render};
})();
