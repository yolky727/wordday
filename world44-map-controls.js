/* A local atlas viewport. The coastlines and city pins share one projection. */
(() => {
  'use strict';
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
  window.WDAtlasMap44 = function attach(viewport, view, controls) {
    const stage = viewport.firstElementChild;
    const points = new Map();
    let dragging = false;
    let suppressClick = false;
    let previous;
    const width = () => viewport.clientWidth || 1;
    const height = () => viewport.clientHeight || 1;

    function paint() {
      view.x = clamp(view.x, 1-view.zoom, 0);
      view.y = clamp(view.y, 1-view.zoom, 0);
      stage.style.transform = 'translate(' + view.x*width() + 'px,' + view.y*height() + 'px) scale(' + view.zoom + ')';
      viewport.style.setProperty('--atlas-pin-size', 1/view.zoom);
      controls.out.disabled = view.zoom <= 1;
      controls.in.disabled = view.zoom >= 6;
      controls.reset.disabled = view.zoom === 1;
      controls.status.textContent = Math.round(view.zoom*100) + '%';
    }

    function zoomTo(scale,from=[.5,.5],to=from) {
      const next = clamp(scale,1,6);
      const ratio = next/view.zoom;
      view.x = to[0] - (from[0]-view.x)*ratio;
      view.y = to[1] - (from[1]-view.y)*ratio;
      view.zoom = next;
      paint();
    }

    function centerOn(x,y,scale = Math.max(view.zoom,2.5)) {
      view.zoom = scale;
      view.x = .5 - x*scale;
      view.y = .5 - y*scale;
      paint();
    }

    function touchFrame() {
      const [a,b] = [...points.values()];
      if (!a) return null;
      return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
        : {x:a.x,y:a.y,d:0};
    }
    function fraction(x,y) {
      const rect = viewport.getBoundingClientRect();
      return [(x-rect.left)/width(),(y-rect.top)/height()];
    }
    viewport.addEventListener('pointerdown',event => {
      if (event.button !== 0 || points.size >= 2) return;
      if (!points.size) {dragging = false; suppressClick = false;}
      points.set(event.pointerId,{x:event.clientX,y:event.clientY});
      previous = touchFrame();
      if (points.size > 1) {
        dragging = true;
        for (const id of points.keys()) viewport.setPointerCapture(id);
      }
    });
    viewport.addEventListener('pointermove',event => {
      if (!points.has(event.pointerId)) return;
      points.set(event.pointerId,{x:event.clientX,y:event.clientY});
      const current = touchFrame();
      if (!dragging && Math.hypot(current.x-previous.x,current.y-previous.y) > 5) {
        dragging = true;
        viewport.setPointerCapture(event.pointerId);
      }
      if (!dragging) return;
      if (previous.d > 5 && current.d > 5) {
        zoomTo(view.zoom*current.d/previous.d, fraction(previous.x,previous.y), fraction(current.x,current.y));
      } else if (!current.d) {
        view.x += (current.x-previous.x)/width();
        view.y += (current.y-previous.y)/height();
        paint();
      }
      previous = current;
    });
    function finish(event) {
      if (!points.delete(event.pointerId)) return;
      previous = touchFrame();
      if (!points.size) suppressClick = dragging;
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture','pointerleave']) {
      viewport.addEventListener(event, e => {
        if (event !== 'pointerleave' || !viewport.hasPointerCapture(e.pointerId)) finish(e);
      });
    }
    viewport.addEventListener('click',event => {
      if (!suppressClick || !event.detail) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },true);
    viewport.addEventListener('wheel',event => {
      event.preventDefault();
      zoomTo(view.zoom*Math.exp(clamp(-event.deltaY/360,-.6,.6)),fraction(event.clientX,event.clientY));
    },{passive:false});
    viewport.addEventListener('dblclick',event => {
      if (!event.target.closest('button')) zoomTo(view.zoom*1.6,fraction(event.clientX,event.clientY));
    });
    viewport.addEventListener('keydown',event => {
      const offsets = {ArrowLeft:[.13,0],ArrowRight:[-.13,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]};
      if (offsets[event.key]) {
        event.preventDefault();
        view.x += offsets[event.key][0]; view.y += offsets[event.key][1]; paint();
      } else if (['+','=','-','Home'].includes(event.key)) {
        event.preventDefault();
        zoomTo(event.key==='Home' ? 1 : view.zoom*(event.key==='-' ? .67 : 1.5));
      }
    });
    viewport.addEventListener('focusin',event => {
      const pin = event.target.closest('.wd40-pin');
      if (!pin?.matches(':focus-visible')) return;
      const x = parseFloat(pin.style.left)/100;
      const y = parseFloat(pin.style.top)/100;
      if ([view.x+x*view.zoom,view.y+y*view.zoom].some(n=>n < .06 || n > .94)) centerOn(x,y,view.zoom);
    });
    paint();
    return {paint,zoomTo,centerOn};
  };
})();
