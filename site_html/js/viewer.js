// Full-screen Studio Image Viewer: crisp full-res original loading on top of WebP,
// pinch-to-zoom (up to 6x), double-tap zoom, pan, swipe between photos, keyboard nav.
window.ALSADEEQ_VIEWER = (function () {
  var root = null;
  var images = [];
  var currentIndex = 0;
  var resolveDisplay = null;
  var resolveOriginal = null;

  var scale = 1;
  var tx = 0;
  var ty = 0;
  var minScale = 1;
  var maxScale = 6;

  // Touch & pointer gesture state
  var activePointers = {};
  var pinchStartDist = 0;
  var pinchStartScale = 1;
  var panStartX = 0;
  var panStartY = 0;
  var panOriginTx = 0;
  var panOriginTy = 0;
  var swipeStartX = 0;
  var swipeDeltaX = 0;
  var isSwiping = false;
  var lastTapTime = 0;
  var lastTapX = 0;
  var lastTapY = 0;

  function ensureInit(displayFn, origFn) {
    resolveDisplay = displayFn;
    resolveOriginal = origFn;
    root = document.getElementById('studio-viewer');
  }

  function isZoomed() {
    return scale > 1.12;
  }

  function clampPan() {
    if (scale <= 1.02) {
      scale = 1;
      tx = 0;
      ty = 0;
      return;
    }
    var stage = root.querySelector('.sv-stage');
    if (!stage) return;
    var maxX = ((scale - 1) * stage.clientWidth) / 2;
    var maxY = ((scale - 1) * stage.clientHeight) / 2;
    if (tx > maxX) tx = maxX;
    if (tx < -maxX) tx = -maxX;
    if (ty > maxY) ty = maxY;
    if (ty < -maxY) ty = -maxY;
  }

  function applyTransform(animate) {
    var wrap = root.querySelector('.sv-zoom-wrap');
    if (!wrap) return;
    wrap.style.transition = animate ? 'transform 0.22s cubic-bezier(0.22,1,0.36,1)' : 'none';
    wrap.style.transform = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + scale + ')';

    var prevBtn = root.querySelector('.sv-arrow-prev');
    var nextBtn = root.querySelector('.sv-arrow-next');
    var hideArrows = isZoomed() || images.length <= 1;
    if (prevBtn) prevBtn.style.display = (!hideArrows && currentIndex > 0) ? 'flex' : 'none';
    if (nextBtn) nextBtn.style.display = (!hideArrows && currentIndex < images.length - 1) ? 'flex' : 'none';
  }

  function resetZoom(animate) {
    scale = 1;
    tx = 0;
    ty = 0;
    applyTransform(!!animate);
  }

  function toggleDoubleTapZoom(clientX, clientY) {
    if (isZoomed()) {
      resetZoom(true);
      return;
    }
    var stage = root.querySelector('.sv-stage');
    if (!stage) return;
    var rect = stage.getBoundingClientRect();
    var targetScale = 2.8;
    var cx = clientX - (rect.left + rect.width / 2);
    var cy = clientY - (rect.top + rect.height / 2);
    scale = targetScale;
    tx = -cx * (targetScale - 1);
    ty = -cy * (targetScale - 1);
    clampPan();
    applyTransform(true);
  }

  function renderSlide() {
    var rawUrl = images[currentIndex] || '';
    var fastUrl = resolveDisplay(rawUrl);
    var origUrl = resolveOriginal(rawUrl);
    var total = images.length;

    root.innerHTML =
      '<div class="sv-topbar">' +
        (total > 1 ? '<div class="sv-counter">' + (currentIndex + 1) + ' / ' + total + '</div>' : '<span></span>') +
        '<button type="button" class="sv-close-btn" aria-label="إغلاق" title="إغلاق">&times;</button>' +
      '</div>' +
      (total > 1 ? '<button type="button" class="sv-arrow sv-arrow-prev" aria-label="الصورة السابقة" title="الصورة السابقة">&#8250;</button>' : '') +
      (total > 1 ? '<button type="button" class="sv-arrow sv-arrow-next" aria-label="الصورة التالية" title="الصورة التالية">&#8249;</button>' : '') +
      '<div class="sv-stage">' +
        '<div class="sv-zoom-wrap">' +
          '<img class="sv-img sv-img-fast" alt="معاينة المنتج" draggable="false">' +
          (origUrl && origUrl !== fastUrl ? '<img class="sv-img sv-img-orig" alt="صورة المنتج عالية الدقة" draggable="false">' : '') +
        '</div>' +
      '</div>';

    var imgFast = root.querySelector('.sv-img-fast');
    imgFast.src = fastUrl;
    var imgOrig = root.querySelector('.sv-img-orig');
    if (imgOrig) {
      imgOrig.style.opacity = '0';
      imgOrig.onload = function () {
        imgOrig.style.opacity = '1';
      };
      imgOrig.src = origUrl;
    }

    root.querySelector('.sv-close-btn').addEventListener('click', close);
    var prevBtn = root.querySelector('.sv-arrow-prev');
    var nextBtn = root.querySelector('.sv-arrow-next');
    if (prevBtn) prevBtn.addEventListener('click', function (e) { e.stopPropagation(); goTo(currentIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function (e) { e.stopPropagation(); goTo(currentIndex + 1); });

    bindStageEvents(root.querySelector('.sv-stage'));
    resetZoom(false);
  }

  function bindStageEvents(stage) {
    if (!stage) return;

    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      var delta = e.deltaY < 0 ? 1.18 : 0.85;
      var nextScale = Math.max(minScale, Math.min(maxScale, scale * delta));
      scale = nextScale;
      clampPan();
      applyTransform(false);
    }, { passive: false });

    stage.addEventListener('dblclick', function (e) {
      e.preventDefault();
      toggleDoubleTapZoom(e.clientX, e.clientY);
    });

    stage.addEventListener('pointerdown', function (e) {
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var keys = Object.keys(activePointers);
      if (keys.length === 1) {
        panStartX = e.clientX;
        panStartY = e.clientY;
        panOriginTx = tx;
        panOriginTy = ty;
        swipeStartX = e.clientX;
        swipeDeltaX = 0;
        isSwiping = !isZoomed();
      } else if (keys.length === 2) {
        isSwiping = false;
        var p1 = activePointers[keys[0]];
        var p2 = activePointers[keys[1]];
        pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        pinchStartScale = scale;
      }
      if (stage.setPointerCapture) {
        try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    stage.addEventListener('pointermove', function (e) {
      if (!activePointers[e.pointerId]) return;
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var keys = Object.keys(activePointers);
      if (keys.length >= 2) {
        var p1 = activePointers[keys[0]];
        var p2 = activePointers[keys[1]];
        var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        scale = Math.max(0.85, Math.min(maxScale, pinchStartScale * (dist / pinchStartDist)));
        clampPan();
        applyTransform(false);
      } else if (keys.length === 1) {
        var dx = e.clientX - panStartX;
        var dy = e.clientY - panStartY;
        if (isZoomed()) {
          tx = panOriginTx + dx;
          ty = panOriginTy + dy;
          clampPan();
          applyTransform(false);
        } else if (isSwiping && images.length > 1) {
          swipeDeltaX = e.clientX - swipeStartX;
          var wrap = root.querySelector('.sv-zoom-wrap');
          if (wrap) {
            wrap.style.transition = 'none';
            wrap.style.transform = 'translate3d(' + (swipeDeltaX * 0.45) + 'px,0,0)';
          }
        }
      }
    });

    function endPointer(e) {
      delete activePointers[e.pointerId];
      var keys = Object.keys(activePointers);
      if (keys.length === 0) {
        if (isSwiping && !isZoomed() && images.length > 1) {
          // RTL swipe: drag right (+dx) -> next image (from right to left), drag left (-dx) -> prev
          var thresh = Math.min(90, (stage.clientWidth || 360) * 0.16);
          if (swipeDeltaX > thresh && currentIndex < images.length - 1) {
            goTo(currentIndex + 1);
            isSwiping = false;
            return;
          } else if (swipeDeltaX < -thresh && currentIndex > 0) {
            goTo(currentIndex - 1);
            isSwiping = false;
            return;
          } else {
            resetZoom(true);
          }
        }
        isSwiping = false;
        if (scale < 1.16) {
          resetZoom(true);
        }
        // Double-tap fallback for mobile touch browsers
        if (e.pointerType === 'touch') {
          var now = Date.now();
          if (now - lastTapTime < 280 && Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY) < 40) {
            lastTapTime = 0;
            toggleDoubleTapZoom(e.clientX, e.clientY);
          } else {
            lastTapTime = now;
            lastTapX = e.clientX;
            lastTapY = e.clientY;
          }
        }
      } else if (keys.length === 1) {
        var rem = activePointers[keys[0]];
        panStartX = rem.x;
        panStartY = rem.y;
        panOriginTx = tx;
        panOriginTy = ty;
      }
    }

    stage.addEventListener('pointerup', endPointer);
    stage.addEventListener('pointercancel', endPointer);
  }

  function onKeyDown(e) {
    if (!root || root.hidden) return;
    if (e.key === 'Escape') {
      close();
    } else if (e.key === 'ArrowLeft') {
      goTo(currentIndex + 1);
    } else if (e.key === 'ArrowRight') {
      goTo(currentIndex - 1);
    }
  }

  function goTo(idx) {
    if (idx < 0 || idx >= images.length) return;
    currentIndex = idx;
    renderSlide();
  }

  function open(imgList, startIndex) {
    if (!root || !imgList || !imgList.length) return;
    images = imgList.slice();
    currentIndex = Math.max(0, Math.min(images.length - 1, startIndex || 0));
    activePointers = {};
    root.hidden = false;
    root.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    renderSlide();
  }

  function close() {
    if (!root) return;
    root.hidden = true;
    root.setAttribute('aria-hidden', 'true');
    root.innerHTML = '';
    document.body.style.overflow = '';
    window.removeEventListener('keydown', onKeyDown);
  }

  return {
    ensureInit: ensureInit,
    open: open,
    close: close
  };
})();
