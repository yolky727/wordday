/* Orthographic globe using the bundled Natural Earth coastline. */
(() => {
  'use strict';
  const radians = Math.PI / 180;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const textureWidth = 2048, textureHeight = 1024;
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

  function create(stage, view, viewport, controls) {
    const canvas = stage.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const pins = [...stage.querySelectorAll('[data-globe-lon]')];
    const texture = landTexture();
    let queued = 0;
    let frame;
    let previous;
    let pinch;
    let dragged = false;
    const pointers = new Map();

    function paint() {
      const width = stage.clientWidth, height = stage.clientHeight;
      if (!width || !height) return;
      const longestSide = Math.max(width,height);
      const interactive = pointers.size > 0 && dragged;
      const pixelRatio = Math.min(window.devicePixelRatio || 1,2.5);
      const ratio = Math.min(pixelRatio,(interactive ? 420 : 800)/longestSide);
      const w = Math.round(width*ratio), h = Math.round(height*ratio);
      const radius = .45*Math.min(w,h)*view.zoom;
      if (!frame || frame.width !== w || frame.height !== h) {
        canvas.width = w;
        canvas.height = h;
        frame = ctx.createImageData(w,h);
      }
      const pixels = frame.data;
      const style = getComputedStyle(stage);
      const ocean = style.getPropertyValue('--globe-ocean').trim().split(/\s+/).map(Number);
      const landColor = style.getPropertyValue('--globe-land').trim().split(/\s+/).map(Number);
      const red = landColor[0]-ocean[0], green = landColor[1]-ocean[1], blue = landColor[2]-ocean[2];
      const lat = view.lat*radians, lon = view.lon*radians;
      const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
      const innerEdge = (1-1/radius)**2;
      const gridWidth = 2.1/radius;
      const gridPeriod = Math.PI/6;
      let offset = 0;
      for (let py = 0; py < h; py++) {
        const y = (h/2 - py - .5)/radius;
        for (let px = 0; px < w; px++, offset += 4) {
          const x = (px+.5-w/2)/radius;
          const distanceSquared = x*x+y*y;
          if (distanceSquared >= 1) { pixels[offset+3] = 0; continue; }
          const z = Math.sqrt(1-distanceSquared);
          const latitude = Math.asin(clamp(y*cosLat+z*sinLat,-1,1));
          const longitude = lon + Math.atan2(x,z*cosLat-y*sinLat);
          const tx = ((longitude/(2*Math.PI)+1.5)*textureWidth)%textureWidth;
          const ty = clamp((.5-latitude/Math.PI)*textureHeight,0,textureHeight-1);
          const ix = Math.floor(tx), iy = Math.floor(ty);
          const row = iy*textureWidth, below = Math.min(iy+1,textureHeight-1)*textureWidth;
          const nextX = (ix+1)%textureWidth, fx = tx-ix, fy = ty-iy;
          const a = texture[(row+ix)*4+3], b = texture[(row+nextX)*4+3];
          const c = texture[(below+ix)*4+3], d = texture[(below+nextX)*4+3];
          const land = (a+(b-a)*fx)*(1-fy)/255+(c+(d-c)*fx)*fy/255;
          const gridLon = Math.abs(longitude-Math.round(longitude/gridPeriod)*gridPeriod)*Math.cos(latitude);
          const gridLat = Math.abs(latitude-Math.round(latitude/gridPeriod)*gridPeriod);
          const grid = Math.max(0,1-Math.min(gridLon,gridLat)/gridWidth);
          const coast = 4*land*(1-land);
          const light = 25*z-19*x+11*y + 6*grid*z + 12*coast;
          pixels[offset] = ocean[0]+red*land+light;
          pixels[offset+1] = ocean[1]+green*land+light;
          pixels[offset+2] = ocean[2]+blue*land+light;
          pixels[offset+3] = distanceSquared < innerEdge ? 255
            : Math.min(255,(1-Math.sqrt(distanceSquared))*radius*255);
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
    function separation() {
      const [a,b] = pointers.values();
      return Math.hypot(a[0]-b[0],a[1]-b[1]);
    }
    if (viewport) {
      function start(id,x,y) {
        if (pointers.size >= 2) return;
        if (!pointers.size) dragged = false;
        previous = [x,y];
        pointers.set(id,previous);
        if (pointers.size === 2) {
          pinch = {distance:separation(),zoom:view.zoom};
          dragged = true;
        }
      }
      function move() {
        if (pinch) {
          if (pointers.size === 2) {
            const distance = separation();
            if (pinch.distance < 5 && distance >= 5) pinch.distance = distance;
            if (pinch.distance >= 5) zoomTo(pinch.zoom*distance/pinch.distance);
          }
          return;
        }
        const next = pointers.values().next().value;
        if (!next) return;
        const dx = next[0]-previous[0], dy = next[1]-previous[1];
        if (!dragged && Math.hypot(dx,dy) < 3) return;
        dragged = true;
        const speed = 118/(Math.min(stage.clientWidth,stage.clientHeight)*view.zoom);
        rotate(-dx*speed,dy*speed);
        previous = next;
      }
      function finish(id) {
        if (pointers.delete(id) && !pointers.size) {
          pinch = null;
          if (dragged) redraw();
        }
      }

      // Use cancelable touch events so Safari keeps single-touch movement on the globe.
      viewport.addEventListener('touchstart',event => {
        for (const touch of event.changedTouches) start(touch.identifier,touch.clientX,touch.clientY);
      },{passive:true});
      viewport.addEventListener('touchmove',event => {
        let tracking = false;
        for (const touch of event.changedTouches) {
          if (!pointers.has(touch.identifier)) continue;
          pointers.set(touch.identifier,[touch.clientX,touch.clientY]);
          tracking = true;
        }
        if (!tracking) return;
        move();
        if (dragged && event.cancelable) event.preventDefault();
      },{passive:false});
      for (const name of ['touchend','touchcancel']) viewport.addEventListener(name,event => {
        for (const touch of event.changedTouches) finish(touch.identifier);
      },{passive:true});
      viewport.addEventListener('pointerdown',event => {
        if (event.pointerType === 'touch' || event.button !== 0) return;
        start(event.pointerId,event.clientX,event.clientY);
      });
      viewport.addEventListener('pointermove',event => {
        if (event.pointerType === 'touch' || !pointers.has(event.pointerId)) return;
        pointers.set(event.pointerId,[event.clientX,event.clientY]);
        const wasDragging = dragged;
        move();
        if (!wasDragging && dragged) viewport.setPointerCapture?.(event.pointerId);
      });
      viewport.addEventListener('pointerleave',event => {
        if (event.pointerType !== 'touch' && !viewport.hasPointerCapture?.(event.pointerId)) finish(event.pointerId);
      });
      for (const name of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(name,event => {
        if (event.pointerType !== 'touch') finish(event.pointerId);
      });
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
