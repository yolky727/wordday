/* Orthographic globe using the bundled Natural Earth coastline. */
(() => {
  'use strict';
  const radians = Math.PI / 180;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const textureWidth = 1024, textureHeight = 512;
  let landMask;

  function landTexture() {
    if (landMask) return landMask;
    const canvas = document.createElement('canvas');
    canvas.width = textureWidth;
    canvas.height = textureHeight;
    const ctx = canvas.getContext('2d');
    for (const coast of window.WDWorldLand || []) {
      ctx.beginPath();
      coast.forEach(([lon, lat], index) => {
        const x = (lon+180)/360*textureWidth;
        const y = (90-lat)/180*textureHeight;
        if (index) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
      });
      ctx.closePath();
      ctx.fill();
    }
    landMask = ctx.getImageData(0,0,textureWidth,textureHeight).data;
    return landMask;
  }

  function create(stage, view, controls) {
    const canvas = stage.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const pins = [...stage.querySelectorAll('[data-globe-lon]')];
    const texture = landTexture();
    let queued = 0;
    let frame;
    let previous;
    let dragged = false;
    const pointers = new Map();
    const viewport = controls?.viewport;

    function paint() {
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(1,320/Math.max(width,height));
      const w = Math.round(width*ratio), h = Math.round(height*ratio);
      const radius = .45*Math.min(w,h)*view.zoom;
      if (!frame || frame.width !== w || frame.height !== h) {
        canvas.width = w;
        canvas.height = h;
        frame = ctx.createImageData(w,h);
      }
      const pixels = frame.data;
      const lat = view.lat*radians, lon = view.lon*radians;
      const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
      let offset = 0;
      for (let py = 0; py < h; py++) {
        const y = (h/2 - py - .5)/radius;
        for (let px = 0; px < w; px++, offset += 4) {
          const x = (px+.5-w/2)/radius;
          const distance = Math.hypot(x,y);
          if (distance >= 1) { pixels[offset+3] = 0; continue; }
          const z = Math.sqrt(1-x*x-y*y);
          const latitude = Math.asin(clamp(y*cosLat+z*sinLat,-1,1));
          const longitude = lon + Math.atan2(x,z*cosLat-y*sinLat);
          const tx = Math.floor((longitude/(2*Math.PI)+1.5)*textureWidth)%textureWidth;
          const ty = clamp(Math.floor((.5-latitude/Math.PI)*textureHeight),0,textureHeight-1);
          const land = texture[(ty*textureWidth+tx)*4+3]/255;
          const light = 25*z-19*x+11*y;
          pixels[offset] = 19+96*land+light;
          pixels[offset+1] = 58+90*land+light;
          pixels[offset+2] = 74+46*land+light;
          pixels[offset+3] = Math.min(255,(1-distance)*radius*255);
        }
      }
      ctx.putImageData(frame,0,0);
      for (const pin of pins) {
        const latitude = Number(pin.dataset.globeLat)*radians;
        const delta = Number(pin.dataset.globeLon)*radians-lon;
        const cosLatitude = Math.cos(latitude), sinLatitude = Math.sin(latitude);
        const facing = sinLat*sinLatitude + cosLat*cosLatitude*Math.cos(delta);
        const x = w/2+radius*cosLatitude*Math.sin(delta);
        const y = h/2-radius*(cosLat*sinLatitude-sinLat*cosLatitude*Math.cos(delta));
        pin.hidden = facing < .04 || x < 6 || x > w-6 || y < 6 || y > h-6;
        pin.style.left = x/w*100+'%';
        pin.style.top = y/h*100+'%';
      }
      if (controls) {
        controls.out.disabled = view.zoom <= 1;
        controls.in.disabled = view.zoom >= 2.4;
        controls.reset.disabled = view.zoom === 1;
        controls.status.textContent = Math.round(view.zoom*100)+'%';
      }
    }

    function redraw() {
      if (queued) return;
      queued = requestAnimationFrame(() => { queued = 0; if (stage.isConnected) paint(); });
    }
    function centerOn(lon,lat) {
      view.lon = lon;
      view.lat = clamp(lat,-88,88);
      redraw();
    }
    function rotate(dx,dy) {
      centerOn(((view.lon+dx+540)%360)-180,view.lat+dy);
    }
    function zoomTo(value) {
      view.zoom = clamp(value,1,2.4);
      redraw();
    }
    function gesture() {
      const [a,b] = pointers.values();
      return b ? [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])] : [...a,0];
    }
    if (viewport) {
      viewport.addEventListener('pointerdown', event => {
        if (event.button !== 0 || pointers.size >= 2) return;
        if (!pointers.size) dragged = false;
        pointers.set(event.pointerId,[event.clientX,event.clientY]);
        previous = gesture();
        if (pointers.size === 2) {
          dragged = true;
          for (const id of pointers.keys()) viewport.setPointerCapture(id);
        }
      });
      viewport.addEventListener('pointermove', event => {
        if (!pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId,[event.clientX,event.clientY]);
        const next = gesture();
        const dx = next[0]-previous[0], dy = next[1]-previous[1];
        if (!dragged && Math.hypot(dx,dy) < 6) return;
        if (!dragged) viewport.setPointerCapture(event.pointerId);
        dragged = true;
        if (previous[2] > 5 && next[2] > 5) zoomTo(view.zoom*next[2]/previous[2]);
        const speed = 100/(Math.min(stage.clientWidth,stage.clientHeight)*view.zoom);
        rotate(-dx*speed,dy*speed);
        previous = next;
      });
      function release(event) {
        if (event.type === 'pointerleave' && viewport.hasPointerCapture(event.pointerId)) return;
        if (pointers.delete(event.pointerId) && pointers.size) previous = gesture();
      }
      for (const name of ['pointerup','pointercancel','lostpointercapture','pointerleave']) viewport.addEventListener(name,release);
      viewport.addEventListener('click',event => {
        if (!dragged || !event.detail) return;
        event.preventDefault();
        event.stopPropagation();
        dragged = false;
      },true);
      viewport.addEventListener('wheel',event => {
        event.preventDefault();
        zoomTo(view.zoom*Math.exp(clamp(-event.deltaY/450,-.35,.35)));
      },{passive:false});
      viewport.addEventListener('keydown',event => {
        const moves = {ArrowLeft:[-13,0],ArrowRight:[13,0],ArrowUp:[0,10],ArrowDown:[0,-10]};
        if (moves[event.key]) rotate(...moves[event.key]);
        else if (event.key === '+' || event.key === '=') zoomTo(view.zoom*1.25);
        else if (event.key === '-') zoomTo(view.zoom/1.25);
        else return;
        event.preventDefault();
      });
    }
    paint();
    return {paint,zoomTo,centerOn};
  }
  window.WDWorldGlobe412 = {create};
})();
