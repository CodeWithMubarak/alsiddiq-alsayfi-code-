// Storefront SPA (HTML5 + CSS3 + Vanilla JS) with 1:1 Flutter visual/behavioral parity
(function () {
  var CACHE_KEYS = {
    cats: 'alsadeeq_html_cats_v1',
    subs: 'alsadeeq_html_subs_v1',
    site: 'alsadeeq_html_site_v1',
    prods: 'alsadeeq_html_prods_v1',
    compare: 'alsadeeq_html_compare_v1'
  };
  var FIRESTORE_BASE = 'https://firestore.googleapis.com/v1/projects/unti1-4dadd/databases/(default)/documents';

  function loadInitialCompareState() {
    try {
      var raw = localStorage.getItem(CACHE_KEYS.compare);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        return {
          air_conditioners: Array.isArray(parsed.air_conditioners) ? parsed.air_conditioners.slice(0, 3) : [],
          refrigerators: Array.isArray(parsed.refrigerators) ? parsed.refrigerators.slice(0, 3) : []
        };
      }
    } catch (_) {}
    return { air_conditioners: [], refrigerators: [] };
  }

  var state = {
    categories: [],
    subcategories: [],
    productsById: {},
    verifiedCategories: {},
    verifiedProducts: {},
    categoriesReady: false,
    texts: Object.assign({}, window.ALSADEEQ_DEFAULTS.texts),
    media: JSON.parse(JSON.stringify(window.ALSADEEQ_DEFAULTS.mediaSlots)),
    activeCarouselIndex: 0,
    selectedSubcategoryId: null,
    isDescExpanded: false,
    isStoryExpanded: false,
    drawerOpen: false,
    compareByCategory: loadInitialCompareState(),
    compareDiffOnly: false,
    comparePickerOpen: false,
    selectedOptionsByProduct: {},
    activeHotspotProductId: '',
    activeHotspotIdx: 0,
    hotspotsMap: {},
    hotspotsLoaded: false,
    dealers: [],
    dealersLoaded: false,
    dealersGov: '',
    dealersDist: '',
    dealersSearch: '',
    roomFinder: { length: '4', width: '4', height: '3', wall: 'musallah', result: null },
    customOrder: {
      type: 'neck',
      depth: '30',
      height: '35',
      width: '53',
      lengthM: '3',
      thickness: '1.2',
      finish: 'صاج مجلفن بطلاء حراري',
      accessory: 'قياسي',
      qty: '1',
      notes: ''
    }
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getText(key, fallback) {
    if (Object.prototype.hasOwnProperty.call(state.texts, key) && state.texts[key] != null) {
      return state.texts[key];
    }
    return fallback != null ? fallback : (window.ALSADEEQ_DEFAULTS.texts[key] || '');
  }

  function getNonEmptyText(key, fallback) {
    var val = String(getText(key, fallback) || '').trim();
    if (val) return val;
    return fallback != null ? fallback : (window.ALSADEEQ_DEFAULTS.texts[key] || '');
  }

  function getMedia(key) {
    return state.media[key] || window.ALSADEEQ_DEFAULTS.mediaSlots[key] || { url: '', alt: '' };
  }

  function fastAsset(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    var map = (window.ALSADEEQ_ASSETS && window.ALSADEEQ_ASSETS.fastDisplayMap) || {};
    if (map[u]) return map[u];
    if (u.indexOf('fs_media://') === 0 || u.indexOf('sc_media://') === 0) return '';
    return u;
  }

  function originalAsset(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    var origMap = (window.ALSADEEQ_ASSETS && window.ALSADEEQ_ASSETS.originalAssetMap) || {};
    if (origMap[u]) return origMap[u];
    return u;
  }

  function sortCategories(list) {
    var order = {
      air_conditioners: 0,
      large_air_conditioners: 1,
      refrigerators: 2,
      boxes: 3,
      electrical_industries: 4,
      cable_trays: 5
    };
    return list.slice().sort(function (a, b) {
      var sa = (a.sortOrder > 0) ? a.sortOrder : (1000 + (order[a.id] != null ? order[a.id] : 999));
      var sb = (b.sortOrder > 0) ? b.sortOrder : (1000 + (order[b.id] != null ? order[b.id] : 999));
      if (sa !== sb) return sa - sb;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function sortProducts(list) {
    var cmp = window.ALSADEEQ_COMPARE;
    return list.slice().sort(function (a, b) {
      var sa = cmp ? cmp.getProductSortRank(a) : ((a.sortOrder > 0) ? a.sortOrder : 1000);
      var sb = cmp ? cmp.getProductSortRank(b) : ((b.sortOrder > 0) ? b.sortOrder : 1000);
      if (sa !== sb) return sa - sb;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function showToast(msg) {
    var toast = document.getElementById('toast-banner');
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(function () { toast.hidden = true; }, 3500);
  }

  function saveCompareState() {
    writeStorage(CACHE_KEYS.compare, state.compareByCategory);
  }

  function getCompareIds(categoryId) {
    if (!categoryId || !state.compareByCategory[categoryId]) return [];
    return state.compareByCategory[categoryId];
  }

  function isProductCompared(product) {
    if (!product || !window.ALSADEEQ_COMPARE || !window.ALSADEEQ_COMPARE.isComparableProduct(product)) return false;
    return getCompareIds(product.categoryId).indexOf(product.id) !== -1;
  }

  function toggleCompareProduct(product) {
    if (!product || !window.ALSADEEQ_COMPARE || !window.ALSADEEQ_COMPARE.isComparableProduct(product)) return;
    var list = state.compareByCategory[product.categoryId] || [];
    var idx = list.indexOf(product.id);
    if (idx !== -1) {
      list.splice(idx, 1);
      state.compareByCategory[product.categoryId] = list;
      saveCompareState();
      showToast('تمت إزالة «' + product.name + '» من المقارنة');
    } else {
      if (list.length >= 3) {
        showToast('الحد الأقصى للمقارنة 3 منتجات من نفس القسم فقط');
        return;
      }
      list.push(product.id);
      state.compareByCategory[product.categoryId] = list;
      saveCompareState();
      showToast('تمت إضافة «' + product.name + '» للمقارنة (' + list.length + ' / 3)');
    }
    renderCurrentRoute();
  }

  function removeCompareProductId(categoryId, productId) {
    var list = getCompareIds(categoryId);
    var idx = list.indexOf(productId);
    if (idx !== -1) {
      list.splice(idx, 1);
      state.compareByCategory[categoryId] = list;
      saveCompareState();
      renderCurrentRoute();
    }
  }

  function clearCompareCategory(categoryId) {
    if (!state.compareByCategory[categoryId]) return;
    state.compareByCategory[categoryId] = [];
    saveCompareState();
    renderCurrentRoute();
  }

  function resolveCompareProducts(categoryId) {
    var ids = getCompareIds(categoryId);
    var fbProds = (window.ALSADEEQ_FALLBACK_CATALOG && window.ALSADEEQ_FALLBACK_CATALOG.products) || [];
    var cmp = window.ALSADEEQ_COMPARE;
    var res = [];
    ids.forEach(function (id) {
      var p = state.productsById[id] || fbProds.find(function (x) { return x.id === id; });
      if (p && p.categoryId === categoryId && (!cmp || cmp.isComparableProduct(p))) res.push(p);
    });
    return res;
  }

  function activeDockCategory(route) {
    if (!route || route.type === 'compare' || route.type === 'room_finder' || route.type === 'custom_order' || route.type === 'dealers' || route.type === 'about' || route.type === 'contact') return null;
    if (route.type === 'category' && window.ALSADEEQ_COMPARE.isSupportedCategory(route.categoryId)) {
      return getCompareIds(route.categoryId).length ? route.categoryId : null;
    }
    if (route.type === 'product') {
      var p = state.productsById[route.productId];
      if (p && window.ALSADEEQ_COMPARE.isComparableProduct(p) && getCompareIds(p.categoryId).length) {
        return p.categoryId;
      }
    }
    if (getCompareIds('air_conditioners').length) return 'air_conditioners';
    if (getCompareIds('refrigerators').length) return 'refrigerators';
    return null;
  }

  function renderCompareDock() {
    var dock = document.getElementById('compare-dock');
    if (!dock) return;
    var route = parseRoute();
    var cid = activeDockCategory(route);
    if (!cid) {
      dock.hidden = true;
      dock.innerHTML = '';
      return;
    }
    var prods = resolveCompareProducts(cid);
    if (!prods.length) {
      dock.hidden = true;
      dock.innerHTML = '';
      return;
    }
    var count = prods.length;
    var ready = count >= 2;
    var catLabel = (window.ALSADEEQ_COMPARE.SUPPORTED_CATEGORIES[cid] && window.ALSADEEQ_COMPARE.SUPPORTED_CATEGORIES[cid].shortLabel) || '';
    var chipsHtml = prods.map(function (p) {
      return '<span class="cmp-dock-chip">' +
        '<span>' + escapeHtml(p.name) + '</span>' +
        '<button type="button" class="cmp-dock-chip-rm" data-dock-rm="' + escapeHtml(p.id) + '" title="إزالة">×</button>' +
      '</span>';
    }).join('');

    dock.innerHTML =
      '<div class="cmp-dock-inner">' +
        '<div class="cmp-dock-info">' +
          '<div class="cmp-dock-title-row">' +
            '<span class="cmp-dock-badge">' + count + ' / 3</span>' +
            '<strong>مقارنة ' + escapeHtml(catLabel) + '</strong>' +
            '<span class="cmp-dock-hint">' + (ready ? 'جاهز للمقارنة' : 'اختر منتجاً آخر للمقارنة') + '</span>' +
          '</div>' +
          '<div class="cmp-dock-chips">' + chipsHtml + '</div>' +
        '</div>' +
        '<div class="cmp-dock-actions">' +
          '<button type="button" class="btn-primary cmp-dock-go" id="cmp-dock-go-btn">' +
            svgIcon('compare', 16) +
            '<span>قارن المنتجات المختارة</span>' +
          '</button>' +
          '<button type="button" class="cmp-dock-clear" id="cmp-dock-clear-btn" title="إزالة الكل">إزالة الكل</button>' +
        '</div>' +
      '</div>';
    dock.hidden = false;

    dock.querySelectorAll('[data-dock-rm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        removeCompareProductId(cid, btn.getAttribute('data-dock-rm'));
      });
    });
    document.getElementById('cmp-dock-clear-btn').addEventListener('click', function () {
      clearCompareCategory(cid);
    });
    document.getElementById('cmp-dock-go-btn').addEventListener('click', function () {
      if (prods.length < 2) {
        showToast('يرجى اختيار منتجين على الأقل (حتى 3 منتجات) لبدء المقارنة');
        return;
      }
      navigate('/compare/' + cid);
    });
  }

  function visibleCategories() {
    return state.categories.filter(function (c) { return c.isVisible !== false; });
  }

  function getCategoryById(id) {
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i];
    }
    return null;
  }

  function getProductsByCategory(cid) {
    var res = [];
    for (var id in state.productsById) {
      if (state.productsById[id] && state.productsById[id].categoryId === cid) {
        res.push(state.productsById[id]);
      }
    }
    return sortProducts(res);
  }

  function getSubcategoriesByCategory(cid) {
    return state.subcategories
      .filter(function (s) { return s.parentCategoryId === cid && s.isVisible !== false; })
      .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
  }

  function getSubcategoryById(id) {
    for (var i = 0; i < state.subcategories.length; i++) {
      if (state.subcategories[i].id === id) return state.subcategories[i];
    }
    return null;
  }

  function readStorage(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function applySiteContentDoc(doc) {
    if (!doc) return;
    if (doc.texts && typeof doc.texts === 'object') {
      var defs = window.ALSADEEQ_DEFAULTS.texts;
      for (var k in defs) {
        state.texts[k] = typeof doc.texts[k] === 'string' ? doc.texts[k] : defs[k];
      }
      for (var extra in doc.texts) {
        if (typeof doc.texts[extra] === 'string') state.texts[extra] = doc.texts[extra];
      }
    }
    if (doc.media && typeof doc.media === 'object') {
      var mDefs = window.ALSADEEQ_DEFAULTS.mediaSlots;
      for (var mk in mDefs) {
        var item = doc.media[mk];
        if (item && typeof item === 'object') {
          var rawUrl = item.url || mDefs[mk].url;
          var hasLocal = fastAsset(rawUrl).indexOf('assets/') === 0;
          var resolved = rawUrl.indexOf('sc_media://') === 0 ? (hasLocal ? rawUrl : mDefs[mk].url) : rawUrl;
          state.media[mk] = { url: resolved, alt: item.alt || mDefs[mk].alt };
        }
      }
    }
    writeStorage(CACHE_KEYS.site, doc);
  }

  function mergeScopedProducts(list, categoryId) {
    if (categoryId) {
      var ids = {};
      list.forEach(function (p) { ids[p.id] = true; });
      for (var eid in state.productsById) {
        if (state.productsById[eid].categoryId === categoryId && !ids[eid]) {
          delete state.productsById[eid];
        }
      }
    }
    list.forEach(function (p) {
      if (p && p.id) state.productsById[p.id] = p;
    });
    writeStorage(CACHE_KEYS.prods, Object.keys(state.productsById).map(function (k) { return state.productsById[k]; }));
  }

  function activateFallbackCategories() {
    if (state.categoriesReady) return;
    var cachedCats = readStorage(CACHE_KEYS.cats);
    var cachedSubs = readStorage(CACHE_KEYS.subs);
    var fb = window.ALSADEEQ_FALLBACK_CATALOG;
    state.categories = sortCategories((cachedCats && cachedCats.length) ? cachedCats : fb.categories);
    state.subcategories = (cachedSubs && cachedSubs.length) ? cachedSubs : fb.subcategories;
    state.categoriesReady = true;
    renderCurrentRoute();
  }

  function activateFallbackCategoryProducts(cid) {
    if (state.verifiedCategories[cid]) return;
    var cachedProds = readStorage(CACHE_KEYS.prods) || [];
    var fromCache = cachedProds.filter(function (p) { return p.categoryId === cid; });
    var fromFb = window.ALSADEEQ_FALLBACK_CATALOG.products.filter(function (p) { return p.categoryId === cid; });
    mergeScopedProducts(fromCache.length ? fromCache : fromFb, cid);
    state.verifiedCategories[cid] = true;
    renderCurrentRoute();
  }

  function activateFallbackSingleProduct(pid) {
    if (state.verifiedProducts[pid]) return;
    var cachedProds = readStorage(CACHE_KEYS.prods) || [];
    var match = cachedProds.find(function (p) { return p.id === pid; }) ||
                window.ALSADEEQ_FALLBACK_CATALOG.products.find(function (p) { return p.id === pid; });
    if (match) mergeScopedProducts([match]);
    state.verifiedProducts[pid] = true;
    renderCurrentRoute();
  }

  // Current Route Parsing (supports #/route and /route seamlessly)
  function parseRoute() {
    var raw = (window.location.hash && window.location.hash.length > 1)
      ? window.location.hash.slice(1)
      : window.location.pathname;
    if (!raw || raw === '/index.html') raw = '/';
    var parts = raw.split('?');
    var path = parts[0] || '/';
    var query = {};
    if (parts[1]) {
      parts[1].split('&').forEach(function (kv) {
        var idx = kv.indexOf('=');
        if (idx > -1) query[decodeURIComponent(kv.slice(0, idx))] = decodeURIComponent(kv.slice(idx + 1));
      });
    }
    var catMatch = path.match(/^\/category\/([^/]+)/);
    if (catMatch) return { type: 'category', categoryId: decodeURIComponent(catMatch[1]), path: path };
    var cmpMatch = path.match(/^\/compare\/([^/]+)/);
    if (cmpMatch) return { type: 'compare', categoryId: decodeURIComponent(cmpMatch[1]), path: path };
    var prodMatch = path.match(/^\/product\/([^/]+)/);
    if (prodMatch) return { type: 'product', productId: decodeURIComponent(prodMatch[1]), photo: parseInt(query.photo || '', 10) || null, path: path };
    if (path === '/about') return { type: 'about', path: '/about' };
    if (path === '/room-finder') return { type: 'room_finder', path: '/room-finder' };
    if (path === '/custom-order') return { type: 'custom_order', path: '/custom-order' };
    if (path === '/dealers') return { type: 'dealers', path: '/dealers' };
    if (path === '/contact') return { type: 'contact', path: path };
    return { type: 'home', path: '/' };
  }

  function navigate(route) {
    closeDrawer();
    if (route === '#categories') {
      if (parseRoute().type !== 'home') {
        window.location.hash = '#/';
      }
      setTimeout(function () {
        var el = document.getElementById('categories-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
      return;
    }
    var targetHash = route.indexOf('#') === 0 ? route : ('#' + route);
    if (window.location.hash === targetHash) {
      window.scrollTo(0, 0);
      renderCurrentRoute();
    } else {
      window.location.hash = targetHash;
    }
  }

  // SVG Icon Helper matching Material Icons cleanly without external icon font dependency
  function svgIcon(name, size) {
    var s = size || 20;
    var paths = {
      home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
      grid: 'M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z',
      contact: 'M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z',
      phone: 'M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
      pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
      email: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
      time: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm.5 5v5.25l4.5 2.67-.75 1.23L11 13V7h1.5z',
      arrow_right: 'M8.59 16.59 13.17 12 8.59 7.41 10 6l6 6-6 6-1.41-1.41z',
      arrow_left: 'M15.41 16.59 10.83 12l4.58-4.59L14 6l-6 6 6 6 1.41-1.41z',
      arrow_forward: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z',
      verified: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z',
      factory: 'M22 22H2V10l7-3v2l5-2v3h8v12zm-10-4h2v-2h-2v2zm4 0h2v-2h-2v2zm-8 0h2v-2H8v2z',
      security: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
      support: 'M12 1a9 9 0 0 0-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7a9 9 0 0 0-9-9z',
      park: 'M17 12h2L12 2 5.05 12H7l-3.9 6h6.92v4h3.96v-4H21z',
      chat: 'M12 2a10 10 0 0 0-8.66 15l-1.3 4.74 4.86-1.27A10 10 0 1 0 12 2zm5.1 13.7c-.22.61-1.28 1.18-1.76 1.24-.47.06-1.06.09-1.71-.11-.4-.13-.91-.3-1.56-.59-2.75-1.19-4.55-3.96-4.69-4.14-.14-.18-1.12-1.49-1.12-2.84 0-1.35.71-2.01.96-2.29.25-.27.55-.34.73-.34h.53c.17 0 .4-.06.62.48.23.56.79 1.93.86 2.07.07.14.11.3.02.48-.09.18-.14.3-.27.46-.14.16-.29.36-.41.48-.14.14-.28.29-.12.57.16.27.71 1.17 1.53 1.9 1.05.94 1.94 1.23 2.21 1.37.27.14.43.11.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.61-.14.25.09 1.6.75 1.87.89.27.14.46.2.52.32.07.11.07.66-.15 1.27z',
      camera: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4zm8-3.8h-3.17L15 3H9L7.17 5H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-8 12a5 5 0 1 1 0-10 5 5 0 0 1 0 10z',
      facebook: 'M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.23.2 2.23.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z',
      share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7l-7.05 4.11a3 3 0 1 0 0 4.38l7.05 4.11A2.99 2.99 0 0 0 18 22a3 3 0 1 0 0-5.92z',
      gallery: 'M22 16V4c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2zm-11-4 2.03 2.71L16 11l4 5H8l3-4zM2 6v14c0 1.1.9 2 2 2h14v-2H4V6H2z',
      tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
      book: 'M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z',
      up: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
      send: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
      campaign: 'M18 11v2h4v-2h-4zm-2 6.61c.96.71 2.21 1.65 3.2 2.39.4-.53.8-1.07 1.2-1.6-.99-.74-2.24-1.68-3.2-2.4-.4.54-.8 1.08-1.2 1.61zM20.4 5.6c-.4-.53-.8-1.07-1.2-1.6-.99.74-2.24 1.68-3.2 2.4.4.53.8 1.07 1.2 1.6.96-.72 2.21-1.65 3.2-2.4zM4 9c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h1v4h2v-4h1l5 3V6L8 9H4zm11.5 3c0-1.33-.58-2.53-1.5-3.35v6.69c.92-.81 1.5-2.01 1.5-3.34z',
      check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
      close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
      plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
      compare: 'M10 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h5v2h2V1h-2v2zm0 15H5l5-6v6zm9-15h-5v2h5v13l-5-6v9h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z',
      eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
      flag: 'M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z',
      trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z'
    };
    if (name === 'instagram') {
      return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.4" cy="6.6" r="1.2" fill="currentColor" stroke="none"/></svg>';
    }
    var d = paths[name] || paths.verified;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="currentColor" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  function renderDrawer() {
    var drawer = document.getElementById('app-drawer');
    var label = document.getElementById('corner-menu-label');
    if (label) label.textContent = getText('menuButtonLabel', 'القائمة');
    if (!drawer) return;

    var route = parseRoute();
    var heroLogo = getMedia('heroLogo');
    var logoUrl = fastAsset(heroLogo.url || window.ALSADEEQ_ASSETS.logo);
    var cats = visibleCategories();

    var catsHtml = cats.map(function (c) {
      return '<button type="button" class="drawer-subtile" data-nav="/category/' + escapeHtml(c.id) + '">' +
        '<span>' + escapeHtml(c.title) + '</span>' +
        svgIcon('arrow_left', 14) +
      '</button>';
    }).join('');

    drawer.innerHTML =
      '<div class="drawer-header">' +
        '<img class="drawer-logo" src="' + escapeHtml(logoUrl) + '" alt="' + escapeHtml(heroLogo.alt) + '">' +
        '<div>' +
          '<div class="drawer-title">' + escapeHtml(getText('appTitle')) + '</div>' +
          '<div class="drawer-slogan">' + escapeHtml(getText('appSlogan')) + '</div>' +
        '</div>' +
      '</div>' +
      '<nav class="drawer-nav">' +
        '<button type="button" class="drawer-tile ' + (route.type === 'home' ? 'active' : '') + '" data-nav="/">' +
          svgIcon('home', 22) + '<span>' + escapeHtml(getText('navHome')) + '</span>' +
        '</button>' +
        '<button type="button" class="drawer-tile" data-nav="#categories">' +
          svgIcon('grid', 22) + '<span>' + escapeHtml(getText('navCategories')) + '</span>' +
        '</button>' +
        '<div class="drawer-sublist">' + catsHtml + '</div>' +
        '<button type="button" class="drawer-tile ' + (route.type === 'room_finder' ? 'active' : '') + '" data-nav="/room-finder">' +
          svgIcon('tune', 22) + '<span>اعثر على المكيف المناسب</span>' +
        '</button>' +
        '<button type="button" class="drawer-tile ' + (route.type === 'custom_order' ? 'active' : '') + '" data-nav="/custom-order">' +
          svgIcon('book', 22) + '<span>تصميم طلب حسب المقاس</span>' +
        '</button>' +
        '<button type="button" class="drawer-tile ' + (route.type === 'dealers' ? 'active' : '') + '" data-nav="/dealers">' +
          svgIcon('pin', 22) + '<span>أين تجد منتجاتنا؟</span>' +
        '</button>' +
        '<button type="button" class="drawer-tile ' + (route.type === 'about' ? 'active' : '') + '" data-nav="/about">' +
          svgIcon('factory', 22) + '<span>' + escapeHtml(getText('homeAboutBtn', 'تعرّف على المصنع')) + '</span>' +
        '</button>' +
        '<button type="button" class="drawer-tile ' + (route.type === 'contact' ? 'active' : '') + '" data-nav="/contact">' +
          svgIcon('contact', 22) + '<span>' + escapeHtml(getText('navContact')) + '</span>' +
        '</button>' +
      '</nav>' +
      '<div class="drawer-footer">' +
        '<div class="drawer-footer-title">' + escapeHtml(getText('drawerContactHeading')) + '</div>' +
        '<div class="drawer-footer-row">' + svgIcon('phone', 16) + '<span>' + escapeHtml(getText('drawerShortPhone')) + '</span></div>' +
        '<div class="drawer-footer-row muted">' + svgIcon('pin', 16) + '<span>' + escapeHtml(getText('drawerShortLocation')) + '</span></div>' +
      '</div>';

    drawer.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-nav'));
      });
    });
  }

  function openDrawer() {
    var overlay = document.getElementById('drawer-overlay');
    var drawer = document.getElementById('app-drawer');
    var btn = document.getElementById('corner-menu-btn');
    state.drawerOpen = true;
    overlay.hidden = false;
    requestAnimationFrame(function () {
      overlay.classList.add('open');
      drawer.classList.add('open');
    });
    drawer.setAttribute('aria-hidden', 'false');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    var overlay = document.getElementById('drawer-overlay');
    var drawer = document.getElementById('app-drawer');
    var btn = document.getElementById('corner-menu-btn');
    state.drawerOpen = false;
    overlay.classList.remove('open');
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    setTimeout(function () {
      if (!state.drawerOpen) overlay.hidden = true;
    }, 240);
  }

  function renderFooter() {
    var footer = document.getElementById('app-footer');
    if (!footer) return;
    var heroLogo = getMedia('heroLogo');
    var logoUrl = fastAsset(heroLogo.url || window.ALSADEEQ_ASSETS.logo);
    var cats = visibleCategories();

    footer.innerHTML =
      '<div class="footer-top-bar"></div>' +
      '<div class="footer-inner">' +
        '<div class="footer-grid">' +
          '<div class="footer-col-brand">' +
            '<div class="footer-brand-row">' +
              '<img class="footer-logo" src="' + escapeHtml(logoUrl) + '" alt="' + escapeHtml(heroLogo.alt) + '">' +
              '<div>' +
                '<div class="footer-brand-name">' + escapeHtml(getText('appTitle')) + '</div>' +
                '<div class="footer-brand-slogan">' + escapeHtml(getText('appSlogan')) + '</div>' +
              '</div>' +
            '</div>' +
            '<p class="footer-brand-desc">' + escapeHtml(getText('brandSubtitle')) + '</p>' +
            '<div class="footer-social-icons">' +
              '<a class="footer-social-icon ig" href="' + escapeHtml(getText('instagramUrl')) + '" target="_blank" rel="noopener" aria-label="' + escapeHtml(getText('socialInstagramBtn')) + '" title="' + escapeHtml(getText('socialInstagramBtn')) + '">' + svgIcon('instagram', 19) + '</a>' +
              '<a class="footer-social-icon fb" href="' + escapeHtml(getText('facebookUrl')) + '" target="_blank" rel="noopener" aria-label="' + escapeHtml(getText('socialFacebookBtn')) + '" title="' + escapeHtml(getText('socialFacebookBtn')) + '">' + svgIcon('facebook', 19) + '</a>' +
              '<a class="footer-social-icon wa" href="' + escapeHtml(getText('whatsappCatalogUrl')) + '" target="_blank" rel="noopener" aria-label="' + escapeHtml(getText('socialWhatsappBtn')) + '" title="' + escapeHtml(getText('socialWhatsappBtn')) + '">' + svgIcon('chat', 19) + '</a>' +
            '</div>' +
          '</div>' +

          '<div class="footer-col-cats">' +
            '<h4 class="footer-heading">' + escapeHtml(getText('footerCategoriesTitle')) + '</h4>' +
            cats.map(function (c) {
              return '<button type="button" class="footer-link" data-nav="/category/' + escapeHtml(c.id) + '">' + escapeHtml(c.title) + '</button>';
            }).join('') +
          '</div>' +

          '<div class="footer-col-links">' +
            '<h4 class="footer-heading">' + escapeHtml(getText('footerQuickLinksTitle')) + '</h4>' +
            '<button type="button" class="footer-link" data-nav="/">' + escapeHtml(getText('navHome')) + '</button>' +
            '<button type="button" class="footer-link" data-nav="/room-finder">اعثر على المكيف المناسب</button>' +
            '<button type="button" class="footer-link" data-nav="/custom-order">تصميم طلب حسب المقاس</button>' +
            '<button type="button" class="footer-link" data-nav="/dealers">أين تجد منتجاتنا؟</button>' +
            '<button type="button" class="footer-link" data-nav="/about">' + escapeHtml(getText('homeAboutBtn', 'تعرّف على المصنع')) + '</button>' +
            '<button type="button" class="footer-link" data-nav="/contact">' + escapeHtml(getText('navContact')) + '</button>' +
            '<button type="button" class="footer-link" data-nav="#categories">' + escapeHtml(getText('navCategories')) + '</button>' +
          '</div>' +

          '<div class="footer-col-contact">' +
            '<h4 class="footer-heading">' + escapeHtml(getText('footerContactTitle')) + '</h4>' +
            '<div class="footer-contact-row">' + svgIcon('pin', 18) + '<span>' + escapeHtml(getText('factoryLocation')) + '</span></div>' +
            '<div class="footer-contact-row">' + svgIcon('phone', 18) + '<span>' + escapeHtml(getText('factoryPhone')) + '</span></div>' +
            '<div class="footer-contact-row">' + svgIcon('email', 18) + '<span>' + escapeHtml(getText('factoryEmail')) + '</span></div>' +
            '<div class="footer-contact-row">' + svgIcon('time', 18) + '<span>' + escapeHtml(getText('workingHours')) + '</span></div>' +
          '</div>' +
        '</div>' +

        '<div class="footer-bottom">' +
          '<div class="footer-copyright">' + escapeHtml(getText('footerCopyright')) + '</div>' +
          '<div class="footer-bottom-slogan">' + escapeHtml(getText('appSlogan')) + '</div>' +
        '</div>' +
      '</div>';

    footer.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () { navigate(btn.getAttribute('data-nav')); });
    });
  }

  function renderSocialCardHtml() {
    return '<div class="social-card">' +
      '<div class="social-card-head">' +
        '<span style="color:var(--primary-green);display:inline-flex">' + svgIcon('share', 22) + '</span>' +
        '<h3 class="social-card-title">' + escapeHtml(getText('socialCardHeading')) + '</h3>' +
      '</div>' +
      '<div class="social-buttons">' +
        '<a class="social-btn ig" href="' + escapeHtml(getText('instagramUrl')) + '" target="_blank" rel="noopener">' + svgIcon('instagram', 19) + '<span>' + escapeHtml(getText('socialInstagramBtn')) + '</span></a>' +
        '<a class="social-btn fb" href="' + escapeHtml(getText('facebookUrl')) + '" target="_blank" rel="noopener">' + svgIcon('facebook', 19) + '<span>' + escapeHtml(getText('socialFacebookBtn')) + '</span></a>' +
        '<a class="social-btn wa" href="' + escapeHtml(getText('whatsappCatalogUrl')) + '" target="_blank" rel="noopener">' + svgIcon('chat', 19) + '<span>' + escapeHtml(getText('socialWhatsappBtn')) + '</span></a>' +
      '</div>' +
    '</div>';
  }

  function renderGlassCardHtml(cat, idx) {
    var imgs = (cat.trioImages && cat.trioImages.length) ? cat.trioImages : [cat.imageUrl];
    var showcaseTitle = (cat.showcaseTitle && cat.showcaseTitle.trim()) ? cat.showcaseTitle.trim() : cat.title;
    var ldAttr = (idx < 2 ? 'eager' : 'lazy');
    var showcaseHtml = '';
    if (imgs.length === 1) {
      showcaseHtml = '<div class="glass-showcase-top single"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[0])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>';
    } else if (imgs.length === 2) {
      showcaseHtml =
        '<div class="glass-showcase-top pair"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[0])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>' +
        '<div class="glass-showcase-top pair"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[1])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>';
    } else {
      showcaseHtml =
        '<div class="glass-showcase-top"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[0])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>' +
        '<div class="glass-showcase-bottom">' +
          '<div class="glass-showcase-bottom-item"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[1])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>' +
          '<div class="glass-showcase-bottom-item"><img class="glass-showcase-img" src="' + escapeHtml(fastAsset(imgs[2])) + '" alt="' + escapeHtml(cat.title) + '" loading="' + ldAttr + '" decoding="async"></div>' +
        '</div>';
    }

    return '<article class="glass-card ' + (idx === state.activeCarouselIndex ? 'active' : '') + '" data-cat-id="' + escapeHtml(cat.id) + '" tabindex="0" role="button">' +
      '<div class="glass-card-outer">' +
        '<div class="glass-card-inner">' +
          '<div class="glass-card-copy">' +
            '<h3 class="glass-card-title">' + escapeHtml(showcaseTitle) + '</h3>' +
            '<span class="glass-card-btn">' + escapeHtml(getText('homeCardActionLabel')) + '</span>' +
          '</div>' +
          '<div class="glass-card-showcase">' + showcaseHtml + '</div>' +
        '</div>' +
        '<div class="glass-shimmer"></div>' +
      '</div>' +
    '</article>';
  }

  function renderHome(main) {
    var announcement = String(getText('homeAnnouncement') || '').trim();
    var promo = getMedia('homePromoBannerImage');
    var heroLogo = getMedia('heroLogo');
    var storyMedia = getMedia('palmStoryImage');
    var photoMedia = getMedia('palmOriginalPhoto');
    var storyUrl = storyMedia.url || window.ALSADEEQ_ASSETS.originalPalmStory;
    var photoUrl = photoMedia.url || window.ALSADEEQ_ASSETS.originalPalmPhoto;
    var cats = visibleCategories();

    var particlesHtml = '';
    for (var i = 0; i < 12; i++) {
      var angle = (i / 12) * Math.PI * 2;
      var dist = 115 + (i % 4) * 28;
      var px0 = Math.round(Math.cos(angle) * dist);
      var py0 = Math.round(Math.sin(angle) * dist * 0.65);
      var px1 = Math.round(Math.cos(angle + 0.35) * (dist + 14));
      var py1 = Math.round(Math.sin(angle + 0.35) * (dist + 14) * 0.65);
      var size = 3 + (i % 3) * 1.5;
      var color = (i % 3 === 0) ? '#F59E0B' : '#10B981';
      particlesHtml += '<span class="hero-particle" style="width:' + size + 'px;height:' + size + 'px;background:' + color + ';box-shadow:0 0 6px ' + color + ';--px0:' + px0 + 'px;--py0:' + py0 + 'px;--px1:' + px1 + 'px;--py1:' + py1 + 'px;animation-delay:' + (i * 0.3) + 's"></span>';
    }

    var catsListHtml = (!state.categoriesReady && !cats.length)
      ? '<div class="empty-state" style="width:100%"><div class="spinner-ring"></div></div>'
      : cats.map(renderGlassCardHtml).join('');

    var chaptersHtml = '';
    if (state.isStoryExpanded) {
      chaptersHtml =
        '<div class="palm-expanded-wrap">' +
          '<div class="palm-orig-photo-card" id="palm-orig-btn">' +
            '<img src="' + escapeHtml(fastAsset(photoUrl)) + '" alt="' + escapeHtml(photoMedia.alt) + '">' +
            '<div class="palm-orig-caption">' + escapeHtml(getText('storyPhotoCaption')) + '</div>' +
          '</div>' +
          window.ALSADEEQ_DEFAULTS.storyChapters.map(function (ch) {
            return '<div class="chapter-card">' +
              '<div class="chapter-header">' +
                '<div class="chapter-icon">' + svgIcon('park', 22) + '</div>' +
                '<h4 class="chapter-title">' + escapeHtml(ch.title) + '</h4>' +
              '</div>' +
              ch.paragraphs.map(function (p) { return '<p class="chapter-p">' + escapeHtml(p) + '</p>'; }).join('') +
              (ch.highlightQuote ? '<div class="chapter-quote">' + escapeHtml(ch.highlightQuote) + '</div>' : '') +
            '</div>';
          }).join('') +
        '</div>';
    }

    main.innerHTML =
      (announcement ? '<div class="announcement-bar">' + svgIcon('campaign', 18) + '<span>' + escapeHtml(announcement) + '</span></div>' : '') +
      (promo.url && promo.url.trim() ? '<div class="promo-banner-wrap"><div class="promo-banner-inner"><img src="' + escapeHtml(fastAsset(promo.url)) + '" alt="' + escapeHtml(promo.alt) + '"></div></div>' : '') +

      '<section class="hero-section">' +
        '<div class="hero-inner">' +
          '<div class="hero-logo-stage" id="hero-logo-stage" role="button" tabindex="0" aria-label="' + escapeHtml(heroLogo.alt) + '">' +
            '<div class="hero-aura"></div>' +
            '<div class="hero-particles">' + particlesHtml + '</div>' +
            '<div class="hero-logo-wrap" id="hero-logo-wrap">' +
              '<img class="hero-logo-img" src="' + escapeHtml(fastAsset(heroLogo.url || window.ALSADEEQ_ASSETS.logo)) + '" alt="' + escapeHtml(heroLogo.alt) + '">' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="categories-band" id="categories-section">' +
        '<div class="categories-glow-tr"></div>' +
        '<div class="categories-glow-bl"></div>' +
        '<div class="categories-inner">' +
          '<div class="categories-header">' +
            '<div>' +
              '<span class="categories-badge">' + escapeHtml(getText('homeCategoriesBadge')) + '</span>' +
              '<h1 class="categories-title">' + escapeHtml(getText('homeCategoriesTitle')) + '</h1>' +
              '<p class="categories-subtitle">' + escapeHtml(getText('homeCategoriesSubtitle')) + '</p>' +
            '</div>' +
            '<div class="carousel-controls">' +
              '<button type="button" class="carousel-arrow-btn" id="carousel-right" title="التمرير لليمين" aria-label="التمرير لليمين">' + svgIcon('arrow_right', 18) + '</button>' +
              '<span class="carousel-divider"></span>' +
              '<button type="button" class="carousel-arrow-btn next" id="carousel-left" title="التمرير لليسار" aria-label="التمرير لليسار">' + svgIcon('arrow_left', 18) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="categories-scroll-track" id="categories-track">' + catsListHtml + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="home-tools-section">' +
        '<div class="home-tools-grid">' +
          '<article class="tool-glass-card interactive" data-tool-nav="/room-finder" tabindex="0" role="button">' +
            '<div class="tool-glass-icon">' + svgIcon('tune', 22) + '</div>' +
            '<h3 class="tool-glass-title">اعثر على المكيف المناسب لغرفتك</h3>' +
            '<p class="tool-glass-desc">أدخل أبعاد غرفتك ونوع الجدار (مسلح أو طين) لترشيح المكيف المعتمد وفق مساحات المصنع.</p>' +
            '<span class="tool-glass-link">ابدأ الاختيار الآن ' + svgIcon('arrow_left', 16) + '</span>' +
          '</article>' +
          '<article class="tool-glass-card interactive" data-tool-nav="/custom-order" tabindex="0" role="button">' +
            '<div class="tool-glass-icon brown">' + svgIcon('book', 22) + '</div>' +
            '<h3 class="tool-glass-title">تصميم طلب حسب المقاس</h3>' +
            '<p class="tool-glass-desc">أداة مخصصة للمهندسين والمشاريع لتجهيز مواصفات الرقاب والدكتات والطبلونات والكيبل تري عبر واتساب.</p>' +
            '<span class="tool-glass-link">صمّم طلبك ' + svgIcon('arrow_left', 16) + '</span>' +
          '</article>' +
          '<article class="tool-glass-card interactive" data-tool-nav="/dealers" tabindex="0" role="button">' +
            '<div class="tool-glass-icon">' + svgIcon('pin', 22) + '</div>' +
            '<h3 class="tool-glass-title">أين تجد منتجاتنا؟</h3>' +
            '<p class="tool-glass-desc">استعرض الوكلاء المعتمدين ونقاط البيع المتوفرة حسب المحافظة والمديرية مع أرقام التواصل والموقع.</p>' +
            '<span class="tool-glass-link">دليل نقاط البيع ' + svgIcon('arrow_left', 16) + '</span>' +
          '</article>' +
        '</div>' +
      '</section>' +

      '<section class="palm-section">' +
        '<div class="palm-inner">' +
          '<div class="palm-hero-grid">' +
            '<div class="palm-visual-pair">' +
              '<div class="palm-visual-card clickable" id="palm-story-img-btn">' +
                '<div class="palm-visual-media"><img src="' + escapeHtml(fastAsset(photoUrl)) + '" alt="' + escapeHtml(photoMedia.alt) + '"></div>' +
                '<div class="palm-visual-cap"><strong>' + escapeHtml(getText('storyPalmCardTitle')) + '</strong><span>' + escapeHtml(getText('storyPalmCardSubtitle')) + '</span></div>' +
              '</div>' +
              '<div class="palm-visual-card">' +
                '<div class="palm-visual-media logo-box"><img src="' + escapeHtml(fastAsset(heroLogo.url || window.ALSADEEQ_ASSETS.logo)) + '" alt="' + escapeHtml(heroLogo.alt) + '"></div>' +
                '<div class="palm-visual-cap"><strong>' + escapeHtml(getText('storyLogoCardCaption', 'شعار المصنع')) + '</strong><span>' + escapeHtml(getText('appSlogan')) + '</span></div>' +
              '</div>' +
            '</div>' +
            '<div>' +
              '<span class="palm-story-badge">' + escapeHtml(getText('storyBadge')) + '</span>' +
              '<h2 class="palm-story-heading">' + escapeHtml(getText('storyHeading')) + '</h2>' +
              '<p class="palm-story-intro">' + escapeHtml(getText('storyIntro')) + '</p>' +
              '<p class="palm-story-quote">' + escapeHtml(getText('storyQuote')) + '</p>' +
              '<div class="palm-actions">' +
                '<button type="button" class="btn-primary" id="story-toggle-btn">' +
                  svgIcon(state.isStoryExpanded ? 'up' : 'book', 18) +
                  '<span>' + escapeHtml(state.isStoryExpanded ? getText('storyHideBtn') : getText('storyReadMoreBtn')) + '</span>' +
                '</button>' +
                '<a class="btn-outline-green" href="' + escapeHtml(getText('whatsappCatalogUrl')) + '" target="_blank" rel="noopener">' +
                  svgIcon('chat', 18) +
                  '<span>' + escapeHtml(getText('socialWhatsappBtn')) + '</span>' +
                '</a>' +
              '</div>' +
            '</div>' +
          '</div>' +
          chaptersHtml +
          renderSocialCardHtml() +
        '</div>' +
      '</section>' +

      '<section class="home-about-section">' +
        '<div class="home-about-card">' +
          '<div class="home-about-copy">' +
            '<span class="palm-story-badge">' + escapeHtml(getText('homeAboutBadge', 'من نحن')) + '</span>' +
            '<h2 class="home-about-title">' + escapeHtml(getText('homeAboutTitle', 'مصنع الصديق الصيفي')) + '</h2>' +
            '<p class="home-about-desc">' + escapeHtml(getText('homeAboutSummary')) + '</p>' +
            '<div>' +
              '<button type="button" class="btn-primary" id="home-about-more-btn">' +
                svgIcon('factory', 18) +
                '<span>' + escapeHtml(getText('homeAboutBtn', 'تعرّف على المصنع')) + '</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="home-about-year-box">' +
            '<span class="home-about-since">' + escapeHtml(getText('homeAboutSinceLabel', 'خبرة صناعية منذ')) + '</span>' +
            '<strong class="home-about-year">' + escapeHtml(getText('homeAboutSinceYear', '1999')) + '</strong>' +
            '<span class="home-about-city">' + escapeHtml(getText('homeAboutCity', 'حضرموت، تريم')) + '</span>' +
            '<span class="home-about-district">' + escapeHtml(getText('homeAboutDistrict', 'دمون')) + '</span>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="cta-section">' +
        '<div class="cta-card">' +
          '<div>' +
            '<h2 class="cta-title">' + escapeHtml(getText('homeCtaTitle')) + '</h2>' +
            '<p class="cta-subtitle">' + escapeHtml(getText('homeCtaSubtitle')) + '</p>' +
          '</div>' +
          '<button type="button" class="cta-btn-white" id="home-cta-contact">' + escapeHtml(getText('homeCtaButton')) + '</button>' +
        '</div>' +
      '</section>';

    // Bind Home interactions
    var stage = document.getElementById('hero-logo-stage');
    var wrap = document.getElementById('hero-logo-wrap');
    if (stage && wrap) {
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        var nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        var ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
        wrap.style.transform = 'rotateX(' + (-ny * 9).toFixed(2) + 'deg) rotateY(' + (nx * 9).toFixed(2) + 'deg) scale(1.06)';
      });
      stage.addEventListener('pointerleave', function () {
        wrap.style.transform = 'rotateX(0) rotateY(0) scale(1)';
      });
      stage.addEventListener('click', function () {
        var ripple = document.createElement('span');
        ripple.className = 'hero-ripple';
        stage.appendChild(ripple);
        setTimeout(function () { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 650);
      });
    }

    var track = document.getElementById('categories-track');
    var btnRight = document.getElementById('carousel-right');
    var btnLeft = document.getElementById('carousel-left');
    if (track && btnRight && btnLeft) {
      btnRight.addEventListener('click', function () { track.scrollBy({ left: 800, behavior: 'smooth' }); });
      btnLeft.addEventListener('click', function () { track.scrollBy({ left: -800, behavior: 'smooth' }); });
      track.addEventListener('scroll', function () {
        if (window.innerWidth >= 1080) return;
        var cards = track.querySelectorAll('.glass-card');
        if (!cards.length) return;
        var trackRect = track.getBoundingClientRect();
        var centerX = trackRect.left + trackRect.width * 0.5;
        var bestIdx = 0;
        var bestDist = Infinity;
        cards.forEach(function (card, idx) {
          var r = card.getBoundingClientRect();
          var dist = Math.abs((r.left + r.width / 2) - centerX);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });
        if (bestIdx !== state.activeCarouselIndex) {
          state.activeCarouselIndex = bestIdx;
          cards.forEach(function (card, idx) {
            card.classList.toggle('active', idx === bestIdx);
          });
        }
      }, { passive: true });
    }

    main.querySelectorAll('.glass-card').forEach(function (card) {
      card.addEventListener('click', function () {
        navigate('/category/' + card.getAttribute('data-cat-id'));
      });
    });

    main.querySelectorAll('[data-tool-nav]').forEach(function (el) {
      el.addEventListener('click', function () {
        navigate(el.getAttribute('data-tool-nav'));
      });
    });

    var palmImgBtn = document.getElementById('palm-story-img-btn');
    if (palmImgBtn) palmImgBtn.addEventListener('click', function () { window.ALSADEEQ_VIEWER.open([storyUrl, photoUrl], 0); });
    var palmOrigBtn = document.getElementById('palm-orig-btn');
    if (palmOrigBtn) palmOrigBtn.addEventListener('click', function () { window.ALSADEEQ_VIEWER.open([storyUrl, photoUrl], 1); });
    var storyToggle = document.getElementById('story-toggle-btn');
    if (storyToggle) storyToggle.addEventListener('click', function () { state.isStoryExpanded = !state.isStoryExpanded; renderCurrentRoute(); });
    var ctaBtn = document.getElementById('home-cta-contact');
    if (ctaBtn) ctaBtn.addEventListener('click', function () { navigate('/contact'); });
    var aboutBtn = document.getElementById('home-about-more-btn');
    if (aboutBtn) aboutBtn.addEventListener('click', function () { navigate('/about'); });
  }

  function renderAbout(main) {
    var goals = (window.ALSADEEQ_DEFAULTS && window.ALSADEEQ_DEFAULTS.aboutGoals) || [];
    var goalsHtml = goals.map(function (g, idx) {
      return '<article class="about-goal-card">' +
        '<div class="about-goal-top">' +
          '<div class="about-goal-icon">' + svgIcon(g.icon || 'verified', 24) + '</div>' +
          '<span class="about-goal-num">0' + (idx + 1) + '</span>' +
        '</div>' +
        '<h3>' + escapeHtml(g.title) + '</h3>' +
        '<p>' + escapeHtml(g.text) + '</p>' +
      '</article>';
    }).join('');

    main.innerHTML =
      '<div class="cat-banner">' +
        '<div class="cat-banner-inner">' +
          '<div class="breadcrumbs">' +
            '<button type="button" class="crumb-btn" id="about-crumb-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
            '<span class="crumb-sep">/</span>' +
            '<span class="crumb-current">' + escapeHtml(getText('aboutPageTitle', 'تعرّف على المصنع')) + '</span>' +
          '</div>' +
          '<div class="cat-title-row">' +
            '<h1 class="cat-title">' + escapeHtml(getText('homeAboutTitle', 'مصنع الصديق الصيفي')) + '</h1>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="about-wrap">' +
        '<section class="about-who-card">' +
          '<div class="about-who-head">' +
            '<span class="palm-story-badge">' + escapeHtml(getText('aboutWhoWeAreTitle', 'من نحن')) + '</span>' +
            '<span class="about-since-pill">' + escapeHtml(getText('homeAboutSinceLabel', 'خبرة صناعية منذ') + ' ' + getText('homeAboutSinceYear', '1999')) + '</span>' +
          '</div>' +
          '<h2>' + escapeHtml(getText('homeAboutTitle', 'مصنع الصديق الصيفي')) + ' — ' + escapeHtml(getText('appSlogan')) + '</h2>' +
          '<p>' + escapeHtml(getText('aboutWhoWeAreBody1')) + '</p>' +
          '<p>' + escapeHtml(getText('aboutWhoWeAreBody2')) + '</p>' +
          '<div class="about-location-bar">' +
            '<span>' + svgIcon('pin', 18) + ' ' + escapeHtml(getText('factoryLocation')) + '</span>' +
            '<span>' + svgIcon('phone', 18) + ' ' + escapeHtml(getText('factoryPhone')) + '</span>' +
          '</div>' +
        '</section>' +

        '<section class="about-mv-grid">' +
          '<article class="about-mv-card">' +
            '<div class="about-mv-icon">' + svgIcon('flag', 24) + '</div>' +
            '<h3>' + escapeHtml(getText('aboutMissionTitle', 'رسالتنا')) + '</h3>' +
            '<p>' + escapeHtml(getText('aboutMissionBody')) + '</p>' +
          '</article>' +
          '<article class="about-mv-card">' +
            '<div class="about-mv-icon brown">' + svgIcon('eye', 24) + '</div>' +
            '<h3>' + escapeHtml(getText('aboutVisionTitle', 'رؤيتنا')) + '</h3>' +
            '<p>' + escapeHtml(getText('aboutVisionBody')) + '</p>' +
          '</article>' +
        '</section>' +

        '<section class="about-goals-sec">' +
          '<div class="section-header-center" style="margin-bottom:28px">' +
            '<span class="sh-tag">' + escapeHtml(getText('homeAboutTitle', 'مصنع الصديق الصيفي')) + '</span>' +
            '<h2 class="sh-title">' + escapeHtml(getText('aboutGoalsTitle', 'أهدافنا')) + '</h2>' +
            '<div class="sh-line"></div>' +
          '</div>' +
          '<div class="about-goals-grid">' + goalsHtml + '</div>' +
        '</section>' +

        '<div class="about-bottom-cta">' +
          '<button type="button" class="btn-primary about-browse-btn" id="about-browse-products">' +
            svgIcon('grid', 20) +
            '<span>' + escapeHtml(getText('aboutBrowseProductsBtn', 'استعرض منتجاتنا')) + '</span>' +
          '</button>' +
        '</div>' +
      '</div>';

    document.getElementById('about-crumb-home').addEventListener('click', function () { navigate('/'); });
    document.getElementById('about-browse-products').addEventListener('click', function () { navigate('#categories'); });
  }

  function renderCategory(main, categoryId) {
    if (!state.categoriesReady || !state.verifiedCategories[categoryId]) {
      main.innerHTML = '<div class="empty-state" style="padding:120px 20px"><div class="spinner-ring"></div></div>';
      return;
    }

    var cat = getCategoryById(categoryId);
    if (!cat || cat.isVisible === false) {
      main.innerHTML =
        '<div class="empty-state">' +
          '<h2 style="margin:0">' + escapeHtml(getText('categoryNotFoundMsg')) + '</h2>' +
          '<button type="button" class="btn-primary" id="cat-back-home">' + escapeHtml(getText('backToHome')) + '</button>' +
        '</div>';
      document.getElementById('cat-back-home').addEventListener('click', function () { navigate('/'); });
      return;
    }

    var subs = getSubcategoriesByCategory(categoryId);
    var effectiveSub = subs.some(function (s) { return s.id === state.selectedSubcategoryId; }) ? state.selectedSubcategoryId : null;
    var allProds = getProductsByCategory(categoryId);
    var products = effectiveSub ? allProds.filter(function (p) { return p.subcategoryId === effectiveSub; }) : allProds;

    var desc = String(cat.description || '').trim();
    var descHeading = String(getText('categoryDescriptionHeading', 'وصف منتجات القسم') || '').trim();
    var descBlockHtml = '';
    if (desc) {
      var singlePreview = desc.replace(/\s+/g, ' ');
      var headingHtml = descHeading ? '<div class="cat-desc-heading">' + escapeHtml(descHeading) + '</div>' : '';
      if (state.isDescExpanded) {
        descBlockHtml = headingHtml +
          '<p class="cat-desc-full">' + escapeHtml(desc) + '</p>' +
          '<button type="button" class="cat-desc-action" id="cat-desc-collapse">عرض أقل</button>';
      } else {
        descBlockHtml = headingHtml +
          '<div class="cat-desc-collapsed" id="cat-desc-expand">' +
            '<span class="cat-desc-snippet">' + escapeHtml(singlePreview) + '</span>' +
            '<button type="button" class="cat-desc-action">قراءة المزيد</button>' +
          '</div>';
      }
    }

    var subHtml = '';
    if (subs.length) {
      subHtml = '<div class="subcat-title">' + escapeHtml(getText('subcategoriesSectionTitle')) + '</div>' +
        '<div class="subcat-chips">' +
          '<button type="button" class="subcat-chip ' + (!effectiveSub ? 'selected' : '') + '" data-sub="">الكل</button>' +
          subs.map(function (s) {
            return '<button type="button" class="subcat-chip ' + (effectiveSub === s.id ? 'selected' : '') + '" data-sub="' + escapeHtml(s.id) + '">' + escapeHtml(s.title) + '</button>';
          }).join('') +
        '</div>';
    }

    var rawAcHead = String(getText('airConditionersHeading') || '').trim();
    var acHeadingText = (!rawAcHead || rawAcHead.indexOf('الأحجام') !== -1 || rawAcHead.indexOf('الاحجام') !== -1)
      ? ('اقسام المنتج (' + products.length + ')')
      : rawAcHead;
    var sectionTitleHtml = (categoryId === 'air_conditioners')
      ? '<h2 class="cat-ac-heading">' + escapeHtml(acHeadingText) + '</h2>'
      : '<div class="cat-products-head"><h2 class="cat-products-heading">' + escapeHtml(getText('categoryProductsHeadingPrefix')) + ' (' + products.length + ')</h2><span class="cat-products-sub">' + escapeHtml(getText('categoryShowAllPrefix')) + ' ' + escapeHtml(cat.title) + '</span></div>';

    var btnLabel = getText('productCardGalleryBtn', 'عرض كافة صور المنتج او الاستفسار');
    var cardsHtml = products.map(function (p) {
      var title = (p.name && p.name.trim()) ? p.name.trim() : 'مكيف ثلث جدار مسلح';
      return '<article class="product-card" data-prod-id="' + escapeHtml(p.id) + '">' +
        '<div class="product-card-head">' + escapeHtml(title) + '</div>' +
        '<div class="product-card-media"><img src="' + escapeHtml(fastAsset(p.imageUrl)) + '" alt="' + escapeHtml(title) + '" loading="lazy"></div>' +
        '<div class="product-card-spacer"></div>' +
        '<div class="product-card-foot"><button type="button" class="product-card-btn">' + svgIcon('gallery', 16) + '<span>' + escapeHtml(btnLabel) + '</span></button></div>' +
      '</article>';
    }).join('');

    var isCmpSupported = window.ALSADEEQ_COMPARE && window.ALSADEEQ_COMPARE.isSupportedCategory(categoryId);
    var cmpSectionHtml = '';
    if (isCmpSupported) {
      var cmpSelected = resolveCompareProducts(categoryId);
      var cmpCount = cmpSelected.length;
      var cmpChipsHtml = cmpCount
        ? cmpSelected.map(function (sp) {
            return '<span class="cmp-cat-chip">' +
              '<span>' + escapeHtml(sp.name) + '</span>' +
              '<button type="button" class="cmp-cat-chip-rm" data-cat-cmp-rm="' + escapeHtml(sp.id) + '" title="إزالة">×</button>' +
            '</span>';
          }).join('')
        : '<span class="cmp-cat-empty">افتح صفحة تفاصيل أي منتج واضغط «إضافة للمقارنة» لاختيار من منتجين إلى 3 منتجات.</span>';

      cmpSectionHtml =
        '<div class="cmp-cat-bar">' +
          '<div class="cmp-cat-bar-copy">' +
            '<div class="cmp-cat-bar-head">' +
              '<h3>المنتجات المختارة للمقارنة</h3>' +
              '<span class="cmp-cat-count">' + (cmpCount ? ('تم اختيار ' + cmpCount + ' من أصل 3') : 'حتى 3 منتجات من نفس القسم') + '</span>' +
            '</div>' +
            '<div class="cmp-cat-chips">' + cmpChipsHtml + '</div>' +
          '</div>' +
          '<div class="cmp-cat-bar-actions">' +
            '<button type="button" class="btn-primary" id="cat-compare-go"' + (cmpCount < 2 ? ' data-need-more="1"' : '') + '>' +
              svgIcon('compare', 18) +
              '<span>قارن المنتجات المختارة</span>' +
            '</button>' +
          '</div>' +
        '</div>';
    }

    var contextBannerHtml = '';
    if (categoryId === 'air_conditioners' || categoryId === 'large_air_conditioners') {
      contextBannerHtml =
        '<div class="context-tool-banner tool-glass-card">' +
          '<div>' +
            '<h3>غير متأكد من المقاس المناسب لغرفتك؟</h3>' +
            '<p>استخدم أداة «اعثر على المكيف المناسب لغرفتك» لحساب الترشيح المعتمد حسب الطول والعرض ونوع الجدار.</p>' +
          '</div>' +
          '<button type="button" class="btn-primary" id="cat-go-room-finder">' + svgIcon('tune', 18) + '<span>حاسبة اختيار المكيف</span></button>' +
        '</div>';
    } else if (categoryId === 'boxes' || categoryId === 'electrical_industries' || categoryId === 'cat_1798021839008') {
      contextBannerHtml =
        '<div class="context-tool-banner tool-glass-card">' +
          '<div>' +
            '<h3>هل لديك مقاسات هندسية خاصة لمشروعك؟</h3>' +
            '<p>جهّز طلب عرض سعر حسب المقاس والسماكة والكمية عبر أداة المهندسين والمشاريع.</p>' +
          '</div>' +
          '<button type="button" class="btn-primary" id="cat-go-custom-order">' + svgIcon('book', 18) + '<span>تصميم طلب حسب المقاس</span></button>' +
        '</div>';
    }

    main.innerHTML =
      '<div class="cat-banner">' +
        '<div class="cat-banner-inner">' +
          '<div class="breadcrumbs">' +
            '<button type="button" class="crumb-btn" id="crumb-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
            '<span class="crumb-sep">/</span>' +
            '<span class="crumb-muted">' + escapeHtml(getText('navCategories')) + '</span>' +
            '<span class="crumb-sep">/</span>' +
            '<span class="crumb-current">' + escapeHtml(cat.title) + '</span>' +
          '</div>' +
          '<div class="cat-title-row">' +
            '<div style="flex:1;min-width:0">' +
              '<h1 class="cat-title">' + escapeHtml(cat.title) + '</h1>' +
              descBlockHtml +
            '</div>' +
            (cat.badge ? '<span class="cat-badge">' + escapeHtml(cat.badge) + '</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="cat-products-section">' +
        subHtml +
        sectionTitleHtml +
        '<div class="products-grid">' + cardsHtml + '</div>' +
        cmpSectionHtml +
        contextBannerHtml +
        '<div class="back-home-wrap"><button type="button" class="btn-back-outline" id="cat-footer-home">' + svgIcon('arrow_forward', 18) + '<span>' + escapeHtml(getText('backToHomeFull')) + '</span></button></div>' +
      '</div>';

    var catRfBtn = document.getElementById('cat-go-room-finder');
    if (catRfBtn) catRfBtn.addEventListener('click', function () { navigate('/room-finder'); });
    var catCoBtn = document.getElementById('cat-go-custom-order');
    if (catCoBtn) catCoBtn.addEventListener('click', function () {
      state.customOrder.type = (categoryId === 'electrical_industries') ? 'panel' : ((categoryId === 'cat_1798021839008') ? 'tray' : 'box');
      navigate('/custom-order');
    });

    if (isCmpSupported) {
      main.querySelectorAll('[data-cat-cmp-rm]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          removeCompareProductId(categoryId, btn.getAttribute('data-cat-cmp-rm'));
        });
      });
      var catCmpBtn = document.getElementById('cat-compare-go');
      if (catCmpBtn) {
        catCmpBtn.addEventListener('click', function () {
          if (getCompareIds(categoryId).length < 2) {
            showToast('يرجى اختيار منتجين على الأقل من صفحات تفاصيل المنتجات لبدء المقارنة');
            return;
          }
          navigate('/compare/' + categoryId);
        });
      }
    }

    document.getElementById('crumb-home').addEventListener('click', function () { navigate('/'); });
    document.getElementById('cat-footer-home').addEventListener('click', function () { navigate('/'); });
    var expBtn = document.getElementById('cat-desc-expand');
    if (expBtn) expBtn.addEventListener('click', function () { state.isDescExpanded = true; renderCurrentRoute(); });
    var colBtn = document.getElementById('cat-desc-collapse');
    if (colBtn) colBtn.addEventListener('click', function () { state.isDescExpanded = false; renderCurrentRoute(); });
    main.querySelectorAll('[data-sub]').forEach(function (ch) {
      ch.addEventListener('click', function () {
        var v = ch.getAttribute('data-sub');
        state.selectedSubcategoryId = v || null;
        renderCurrentRoute();
      });
    });
    main.querySelectorAll('.product-card').forEach(function (card) {
      card.addEventListener('click', function () { navigate('/product/' + card.getAttribute('data-prod-id')); });
    });
  }

  function collectProductImages(product) {
    var list = [];
    if (product.imageUrl && product.imageUrl.trim()) list.push(product.imageUrl.trim());
    (product.galleryImages || []).forEach(function (g) {
      var clean = String(g || '').trim();
      if (clean && list.indexOf(clean) === -1) list.push(clean);
    });
    if (!list.length) list.push('assets/images/ac_side.png');
    return list;
  }

  function renderProductDetails(main, productId, initialPhoto) {
    var product = state.productsById[productId];
    if (!product && !state.verifiedProducts[productId]) {
      main.innerHTML = '<div class="empty-state" style="padding:120px 20px"><div class="spinner-ring"></div></div>';
      return;
    }

    if (!product) {
      main.innerHTML =
        '<div class="empty-state">' +
          '<h2 style="margin:0">' + escapeHtml(getText('productNotFoundMsg')) + '</h2>' +
          '<button type="button" class="btn-primary" id="pd-back-home">' + escapeHtml(getText('backToHome')) + '</button>' +
        '</div>';
      document.getElementById('pd-back-home').addEventListener('click', function () { navigate('/'); });
      return;
    }

    var cat = getCategoryById(product.categoryId);
    var sub = getSubcategoryById(product.subcategoryId);
    var images = collectProductImages(product);
    var tools = window.ALSADEEQ_TOOLS;
    var optionGroups = tools ? tools.getProductOptionGroups(product) : [];

    if (optionGroups.length && !state.selectedOptionsByProduct[product.id]) {
      var initSel = {};
      optionGroups.forEach(function (grp) {
        if (grp.options && grp.options.length) initSel[grp.id] = grp.options[0].id;
      });
      state.selectedOptionsByProduct[product.id] = initSel;
    }
    var curSelMap = state.selectedOptionsByProduct[product.id] || {};
    var selectedOptionsList = [];
    var highlightedSpecKeys = {};
    var previewPhotoHint = null;
    var previewOptionNote = '';

    var effectiveSpecs = (window.ALSADEEQ_COMPARE && window.ALSADEEQ_COMPARE.isComparableProduct(product))
      ? window.ALSADEEQ_COMPARE.getEffectiveSpecsMap(product)
      : Object.assign({}, product.specifications || {});

    optionGroups.forEach(function (grp) {
      var chosenId = curSelMap[grp.id];
      var opt = (grp.options || []).find(function (o) { return o.id === chosenId; }) || (grp.options && grp.options[0]);
      if (opt) {
        selectedOptionsList.push({ label: grp.label, value: opt.label, specKey: grp.specKey, photoIndex: opt.photoIndex });
        if (grp.specKey && opt.specValue) {
          effectiveSpecs[grp.specKey] = opt.specValue;
          highlightedSpecKeys[grp.specKey] = true;
        }
        if (opt.photoIndex != null && opt.photoIndex < images.length) {
          previewPhotoHint = opt.photoIndex;
        }
        if (opt.sideNote) previewOptionNote = opt.sideNote;
      }
    });

    var wa1 = getNonEmptyText('whatsappPrimary', '777416219');
    var wa2 = getNonEmptyText('whatsappSecondary', '780461000');
    var tel1 = getNonEmptyText('landlinePrimary', '05 416219');
    var tel2 = getNonEmptyText('landlineSecondary', '05 461000');
    var cleanWa1 = wa1.replace(/\s+/g, '');
    var cleanWa2 = wa2.replace(/\s+/g, '');
    var cleanTel1 = tel1.replace(/\s+/g, '');
    var cleanTel2 = tel2.replace(/\s+/g, '');
    var optsSummary = selectedOptionsList.length
      ? (' (' + selectedOptionsList.map(function (o) { return o.label + ': ' + o.value; }).join(' • ') + ')')
      : '';
    var genericWaMsg = encodeURIComponent('السلام عليكم ورحمة الله وبركاته، أود الاستفسار وطلب ' + product.name + optsSummary + ' من الصديق الصيفي.');

    var optionsHtml = '';
    if (optionGroups.length) {
      optionsHtml = '<div class="pd-options-card tool-glass-card" id="pd-options-box">' +
        '<div class="pd-options-head"><span style="color:var(--primary-green);display:inline-flex">' + svgIcon('tune', 20) + '</span><h3>خيارات المنتج</h3></div>' +
        optionGroups.map(function (grp) {
          var activeId = curSelMap[grp.id] || (grp.options[0] && grp.options[0].id);
          return '<div class="pd-opt-group">' +
            '<span class="pd-opt-label">' + escapeHtml(grp.label) + '</span>' +
            '<div class="pd-opt-pills">' +
              (grp.options || []).map(function (opt) {
                var isAct = opt.id === activeId;
                return '<button type="button" class="pd-opt-pill' + (isAct ? ' active' : '') + '" data-opt-grp="' + escapeHtml(grp.id) + '" data-opt-id="' + escapeHtml(opt.id) + '">' +
                  (isAct ? svgIcon('check', 15) : '') +
                  '<span>' + escapeHtml(opt.label) + '</span>' +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        }).join('') +
        (previewOptionNote || previewPhotoHint != null
          ? '<div class="pd-opt-preview-note">' +
              '<span>' + escapeHtml(previewOptionNote || ('تم تحديث المواصفات ورسالة واتساب للخيار: ' + selectedOptionsList.map(function (o) { return o.value; }).join(' / '))) + '</span>' +
              (previewPhotoHint != null ? '<button type="button" class="link-btn" id="pd-opt-view-photo" style="background:none;border:none;color:var(--primary-green);font-weight:800;cursor:pointer;">عرض الصورة التوضيحية للخيار ←</button>' : '') +
            '</div>'
          : '') +
      '</div>';
    }

    var galleryHtml = images.map(function (img, idx) {
      var loadingAttr = (idx < 2 || initialPhoto === idx + 1) ? 'eager' : 'lazy';
      return '<div class="pd-photo-block" id="photo-block-' + (idx + 1) + '">' +
        '<div class="pd-photo-trigger" data-zoom-idx="' + idx + '">' +
          '<img src="' + escapeHtml(originalAsset(img)) + '" alt="' + escapeHtml(product.name) + ' - ' + (idx + 1) + '" loading="' + loadingAttr + '" decoding="async">' +
        '</div>' +
        '<div class="pd-wa-center">' +
          '<button type="button" class="compact-wa-btn" data-wa-idx="' + idx + '">' +
            svgIcon('chat', 15) + '<span>استفسر عبر واتساب</span>' +
          '</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var hsConfig = tools ? tools.resolveHotspotsForProduct(product, state.hotspotsMap) : null;
    var hotspotsHtml = '';
    if (hsConfig && Array.isArray(hsConfig.points) && hsConfig.points.length) {
      if (state.activeHotspotProductId !== product.id) {
        state.activeHotspotProductId = product.id;
        state.activeHotspotIdx = 0;
      }
      var curPtIdx = Math.min(state.activeHotspotIdx || 0, hsConfig.points.length - 1);
      var activePt = hsConfig.points[curPtIdx];
      hotspotsHtml =
        '<section class="hotspot-section tool-glass-card" id="pd-hotspots-section">' +
          '<div class="hotspot-head">' +
            '<h3>' + escapeHtml(hsConfig.title || 'استكشاف المنتج من الداخل') + '</h3>' +
            '<span>اضغط على أي علامة (+) لاستعراض تفاصيل الجزء ومميزاته</span>' +
          '</div>' +
          '<div class="hotspot-layout">' +
            '<div class="hotspot-stage">' +
              '<img src="' + escapeHtml(originalAsset(hsConfig.imageUrl)) + '" alt="' + escapeHtml(hsConfig.title || product.name) + '" loading="lazy" decoding="async">' +
              hsConfig.points.map(function (pt, idx) {
                return '<button type="button" class="hotspot-pin' + (idx === curPtIdx ? ' active' : '') + '" data-hs-idx="' + idx + '" style="left:' + Number(pt.x || 50) + '%;top:' + Number(pt.y || 50) + '%" aria-label="' + escapeHtml(pt.title) + '">+</button>';
              }).join('') +
            '</div>' +
            '<div class="hotspot-detail-panel">' +
              '<span class="tool-tag-pill">نقطة رقم ' + (curPtIdx + 1) + ' من ' + hsConfig.points.length + '</span>' +
              '<h4 class="hotspot-detail-title">' + escapeHtml(activePt.title) + '</h4>' +
              '<p class="hotspot-detail-desc">' + escapeHtml(activePt.desc) + '</p>' +
              '<div class="hotspot-list-nav">' +
                hsConfig.points.map(function (pt, idx) {
                  return '<button type="button" class="hotspot-nav-btn' + (idx === curPtIdx ? ' active' : '') + '" data-hs-idx="' + idx + '">' + escapeHtml(pt.title) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>';
    }

    var hasTextInfo = (product.shortDescription && product.shortDescription.trim()) ||
                      (product.detailedDescription && product.detailedDescription.trim()) ||
                      (product.code && product.code.trim()) ||
                      (product.badge && product.badge.trim());

    var infoStackHtml = '';
    if (hasTextInfo) {
      var descCard = '<div class="pd-desc-card">' +
        ((product.code || product.badge) ? '<div class="pd-tags">' +
          (product.code ? '<span class="pd-code-chip">' + escapeHtml(getText('productCodePrefix') + product.code) + '</span>' : '') +
          (product.badge ? '<span class="pd-badge-chip">' + escapeHtml(product.badge) + '</span>' : '') +
        '</div>' : '') +
        (product.shortDescription ? '<p class="pd-short-desc">' + escapeHtml(product.shortDescription) + '</p>' : '') +
        (product.detailedDescription ? '<p class="pd-detailed-desc">' + escapeHtml(product.detailedDescription) + '</p>' : '') +
      '</div>';
      infoStackHtml = '<div class="pd-info-stack">' + descCard + '</div>';
    }

    var pdCustomBannerHtml = '';
    if (product.id === 'prod_1798270216917' || product.categoryId === 'electrical_industries' || product.categoryId === 'cat_1798021839008') {
      pdCustomBannerHtml =
        '<div class="context-tool-banner tool-glass-card">' +
          '<div>' +
            '<h3>اطلب التفصيل حسب المقاسات الهندسية لموقعك</h3>' +
            '<p>استخدم أداة تصميم الطلب حسب المقاس لإدخال الطول والعرض والارتفاع والسماكة وإرسالها مباشرة إلى الواتساب.</p>' +
          '</div>' +
          '<button type="button" class="btn-primary" id="pd-go-custom-order">' + svgIcon('book', 18) + '<span>تصميم طلب حسب المقاس</span></button>' +
        '</div>';
    }

    var canCompare = window.ALSADEEQ_COMPARE && window.ALSADEEQ_COMPARE.isComparableProduct(product);
    var isCompared = canCompare && isProductCompared(product);
    var pdHeaderHtml = canCompare
      ? '<div class="pd-header-row">' +
          '<h1 class="pd-title pd-title-inline">' + escapeHtml(product.name) + '</h1>' +
          '<button type="button" class="compare-glass-btn' + (isCompared ? ' active' : '') + '" id="pd-compare-toggle" aria-pressed="' + (isCompared ? 'true' : 'false') + '">' +
            '<span class="compare-check-box">' + (isCompared ? svgIcon('check', 14) : '') + '</span>' +
            '<span>' + (isCompared ? 'تمت الإضافة للمقارنة' : 'إضافة للمقارنة') + '</span>' +
          '</button>' +
        '</div>'
      : '<h1 class="pd-title">' + escapeHtml(product.name) + '</h1>';

    main.innerHTML =
      '<div class="pd-wrap">' +
        '<div class="breadcrumbs">' +
          '<button type="button" class="crumb-btn" id="pd-home">' + escapeHtml(getText('backToHome')) + '</button>' +
          '<span class="crumb-sep">/</span>' +
          (cat ? '<button type="button" class="crumb-btn" id="pd-cat">' + escapeHtml(cat.title) + '</button><span class="crumb-sep">/</span>' : '') +
          '<span class="crumb-current">' + escapeHtml(product.name) + '</span>' +
        '</div>' +
        pdHeaderHtml +
        optionsHtml +
        '<div class="pd-gallery-stack">' + galleryHtml + '</div>' +
        hotspotsHtml +
        pdCustomBannerHtml +
        infoStackHtml +
        '<div class="pd-inquiry-box">' +
          '<div class="pd-inquiry-head">' +
            '<span class="pd-inquiry-icon-badge">' + svgIcon('support', 24) + '</span>' +
            '<div><h3>' + escapeHtml(getText('directInquiryTitle')) + '</h3></div>' +
          '</div>' +
          '<p class="pd-inquiry-sub">' + escapeHtml(getText('directInquirySubtitle')) + ' (' + escapeHtml(product.name) + ')</p>' +
          '<p class="pd-inquiry-section-label">تواصل فوري عبر واتساب المبيعات</p>' +
          '<div class="pd-inquiry-wa-grid">' +
            '<a class="pd-wa-order-card" href="https://wa.me/967' + escapeHtml(cleanWa1) + '?text=' + genericWaMsg + '" target="_blank" rel="noopener">' +
              '<span class="pd-wa-order-meta">' + svgIcon('chat', 20) + '<span><span class="pd-wa-order-title">واتساب المبيعات (رئيسي)</span><span class="pd-wa-order-num">' + escapeHtml(wa1) + '</span></span></span>' +
              svgIcon('arrow_left', 18) +
            '</a>' +
            '<a class="pd-wa-order-card alt" href="https://wa.me/967' + escapeHtml(cleanWa2) + '?text=' + genericWaMsg + '" target="_blank" rel="noopener">' +
              '<span class="pd-wa-order-meta">' + svgIcon('chat', 20) + '<span><span class="pd-wa-order-title">واتساب المبيعات (بديل)</span><span class="pd-wa-order-num">' + escapeHtml(wa2) + '</span></span></span>' +
              svgIcon('arrow_left', 18) +
            '</a>' +
          '</div>' +
          '<p class="pd-inquiry-section-label">أو اتصل مباشرة بالمصنع والمعرض</p>' +
          '<div class="pd-inquiry-phones-grid">' +
            '<a class="pd-call-tile" href="tel:' + escapeHtml(cleanWa1) + '"><span class="pd-call-tile-label">' + svgIcon('phone', 14) + '<span>جوال 1</span></span><span class="pd-call-tile-num">' + escapeHtml(wa1) + '</span></a>' +
            '<a class="pd-call-tile" href="tel:' + escapeHtml(cleanWa2) + '"><span class="pd-call-tile-label">' + svgIcon('phone', 14) + '<span>جوال 2</span></span><span class="pd-call-tile-num">' + escapeHtml(wa2) + '</span></a>' +
            '<a class="pd-call-tile" href="tel:' + escapeHtml(cleanTel1) + '"><span class="pd-call-tile-label">' + svgIcon('phone', 14) + '<span>ثابت المعرض</span></span><span class="pd-call-tile-num">' + escapeHtml(tel1) + '</span></a>' +
            '<a class="pd-call-tile" href="tel:' + escapeHtml(cleanTel2) + '"><span class="pd-call-tile-label">' + svgIcon('phone', 14) + '<span>ثابت المصنع</span></span><span class="pd-call-tile-num">' + escapeHtml(tel2) + '</span></a>' +
          '</div>' +
        '</div>' +
        (cat ? '<div class="pd-back-cat-wrap"><button type="button" class="btn-brown" id="pd-back-cat">' + svgIcon('arrow_forward', 18) + '<span>العودة إلى ' + escapeHtml(cat.title) + '</span></button></div>' : '') +
      '</div>';

    document.getElementById('pd-home').addEventListener('click', function () { navigate('/'); });
    var pdCat = document.getElementById('pd-cat');
    if (pdCat && cat) pdCat.addEventListener('click', function () { navigate('/category/' + cat.id); });
    var pdBackCat = document.getElementById('pd-back-cat');
    if (pdBackCat && cat) pdBackCat.addEventListener('click', function () { navigate('/category/' + cat.id); });
    var cmpToggle = document.getElementById('pd-compare-toggle');
    if (cmpToggle) cmpToggle.addEventListener('click', function () { toggleCompareProduct(product); });

    main.querySelectorAll('[data-zoom-idx]').forEach(function (el) {
      el.addEventListener('click', function () {
        var idx = parseInt(el.getAttribute('data-zoom-idx'), 10) || 0;
        window.ALSADEEQ_VIEWER.open(images, idx);
      });
    });

    main.querySelectorAll('[data-wa-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-wa-idx'), 10) || 0;
        var waUrl = window.ALSADEEQ_WHATSAPP.buildWhatsAppUri({
          phone: wa1,
          product: product,
          imageUrl: images[idx],
          imageIndex: idx,
          category: cat,
          subcategory: sub,
          selectedOptions: selectedOptionsList,
          getText: getText
        });
        window.open(waUrl, '_blank', 'noopener');
      });
    });

    main.querySelectorAll('[data-opt-grp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var gid = btn.getAttribute('data-opt-grp');
        var oid = btn.getAttribute('data-opt-id');
        if (!state.selectedOptionsByProduct[product.id]) state.selectedOptionsByProduct[product.id] = {};
        state.selectedOptionsByProduct[product.id][gid] = oid;
        renderCurrentRoute();
      });
    });

    var optPhotoBtn = document.getElementById('pd-opt-view-photo');
    if (optPhotoBtn && previewPhotoHint != null) {
      optPhotoBtn.addEventListener('click', function () {
        window.ALSADEEQ_VIEWER.open(images, previewPhotoHint);
      });
    }

    main.querySelectorAll('[data-hs-idx]').forEach(function (el) {
      el.addEventListener('click', function () {
        state.activeHotspotProductId = product.id;
        state.activeHotspotIdx = parseInt(el.getAttribute('data-hs-idx'), 10) || 0;
        renderCurrentRoute();
      });
    });

    var pdCustomBtn = document.getElementById('pd-go-custom-order');
    if (pdCustomBtn) {
      pdCustomBtn.addEventListener('click', function () {
        state.customOrder.type = (product.categoryId === 'electrical_industries') ? 'panel' : ((product.categoryId === 'cat_1798021839008') ? 'tray' : 'neck');
        navigate('/custom-order');
      });
    }

    // Auto-scroll and open Studio Image Viewer on ?photo=N deep link
    var photoSig = product.id + ':' + (initialPhoto || '');
    if (initialPhoto && initialPhoto >= 1 && initialPhoto <= images.length && state.lastOpenedPhotoSig !== photoSig) {
      state.lastOpenedPhotoSig = photoSig;
      var block = document.getElementById('photo-block-' + initialPhoto);
      if (block) block.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.ALSADEEQ_VIEWER.open(images, initialPhoto - 1);
    }
  }

  function renderContact(main) {
    var cats = visibleCategories();
    var optionsHtml = cats.map(function (c) {
      return '<option value="' + escapeHtml(c.title) + '">' + escapeHtml(c.title) + '</option>';
    }).join('') + '<option value="استفسار عام / أخرى">استفسار عام / أخرى</option>';

    main.innerHTML =
      '<div class="contact-wrap">' +
        '<div class="section-header-center">' +
          '<span class="sh-tag">' + escapeHtml(getText('contactHeaderTag')) + '</span>' +
          '<h1 class="sh-title">' + escapeHtml(getText('contactHeaderTitle')) + '</h1>' +
          '<div class="sh-line"></div>' +
          '<p class="sh-subtitle">' + escapeHtml(getText('contactHeaderSubtitle')) + '</p>' +
        '</div>' +
        '<div class="contact-grid">' +
          '<div class="contact-info-card">' +
            '<h2>' + escapeHtml(getText('contactCardTitle')) + '</h2>' +
            '<p class="contact-info-sub">' + escapeHtml(getText('contactCardSubtitle')) + '</p>' +
            '<div class="contact-item"><span class="contact-item-icon">' + svgIcon('pin', 20) + '</span><div><div class="contact-item-label">الموقع والمقر</div><div class="contact-item-val">' + escapeHtml(getText('factoryLocation')) + '</div></div></div>' +
            '<div class="contact-item"><span class="contact-item-icon">' + svgIcon('phone', 20) + '</span><div><div class="contact-item-label">الهاتف والمبيعات</div><div class="contact-item-val">' + escapeHtml(getText('factoryPhone')) + '</div></div></div>' +
            '<div class="contact-item"><span class="contact-item-icon">' + svgIcon('email', 20) + '</span><div><div class="contact-item-label">البريد الإلكتروني</div><div class="contact-item-val">' + escapeHtml(getText('factoryEmail')) + '</div></div></div>' +
            '<div class="contact-item"><span class="contact-item-icon">' + svgIcon('time', 20) + '</span><div><div class="contact-item-label">أوقات العمل</div><div class="contact-item-val">' + escapeHtml(getText('workingHours')) + '</div></div></div>' +
            '<div class="contact-verified-note">' + svgIcon('verified', 20) + '<span>' + escapeHtml(getText('contactVerifiedNote')) + '</span></div>' +
          '</div>' +
          '<form class="contact-form-card" id="contact-form">' +
            '<h3>' + escapeHtml(getText('contactFormTitle')) + '</h3>' +
            '<div class="form-group"><label for="cf-name">الاسم الكامل أو اسم الجهة / الشركة</label><input id="cf-name" class="form-control" type="text"></div>' +
            '<div class="form-group"><label for="cf-phone">رقم الجوال للتواصل</label><input id="cf-phone" class="form-control" type="tel"></div>' +
            '<div class="form-group"><label for="cf-email">البريد الإلكتروني</label><input id="cf-email" class="form-control" type="email"></div>' +
            '<div class="form-group"><label for="cf-cat">القسم أو المنتج المطلوب</label><select id="cf-cat" class="form-control">' + optionsHtml + '</select></div>' +
            '<div class="form-group"><label for="cf-msg">تفاصيل الطلب أو المواصفات المطلوبة</label><textarea id="cf-msg" class="form-control" rows="4"></textarea></div>' +
            '<button type="submit" class="btn-primary" style="width:100%;padding:16px">' + svgIcon('send', 18) + '<span>' + escapeHtml(getText('contactSubmitBtn')) + '</span></button>' +
          '</form>' +
        '</div>' +
        renderSocialCardHtml() +
      '</div>';

    document.getElementById('contact-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var toast = document.getElementById('toast-banner');
      toast.textContent = getText('contactSuccessToast');
      toast.hidden = false;
      setTimeout(function () { toast.hidden = true; }, 4500);
    });
  }

  function renderCompare(main, categoryId) {
    var cmp = window.ALSADEEQ_COMPARE;
    if (!cmp || !cmp.isSupportedCategory(categoryId)) {
      main.innerHTML =
        '<div class="empty-state">' +
          '<h2 style="margin:0">المقارنة متاحة لقسم المكيفات وقسم البرادات فقط</h2>' +
          '<button type="button" class="btn-primary" id="cmp-go-home">' + escapeHtml(getText('backToHome')) + '</button>' +
        '</div>';
      document.getElementById('cmp-go-home').addEventListener('click', function () { navigate('/'); });
      return;
    }

    if (!state.categoriesReady || !state.verifiedCategories[categoryId]) {
      main.innerHTML = '<div class="empty-state" style="padding:120px 20px"><div class="spinner-ring"></div></div>';
      return;
    }

    var cat = getCategoryById(categoryId);
    var pageTitle = cmp.getCategoryTitle(categoryId);
    var allCatProducts = getProductsByCategory(categoryId);
    var selected = resolveCompareProducts(categoryId);
    var waPhone = getNonEmptyText('whatsappPrimary', '777416219');

    var availableToAdd = allCatProducts.filter(function (ap) {
      return cmp.isComparableProduct(ap) && !selected.some(function (sp) { return sp.id === ap.id; });
    });

    var pickerHtml = '';
    if (state.comparePickerOpen && selected.length < 3 && availableToAdd.length) {
      pickerHtml =
        '<div class="cmp-picker-card">' +
          '<div class="cmp-picker-head">' +
            '<strong>اختر منتجاً لإضافته إلى المقارنة</strong>' +
            '<button type="button" class="cmp-picker-close" id="cmp-picker-close">×</button>' +
          '</div>' +
          '<div class="cmp-picker-list">' +
            availableToAdd.map(function (ap) {
              return '<button type="button" class="cmp-picker-item" data-cmp-add="' + escapeHtml(ap.id) + '">' +
                '<img src="' + escapeHtml(fastAsset(ap.imageUrl)) + '" alt="' + escapeHtml(ap.name) + '">' +
                '<span>' + escapeHtml(ap.name) + '</span>' +
              '</button>';
            }).join('') +
          '</div>' +
        '</div>';
    }

    var bodyHtml = '';
    if (selected.length < 2) {
      bodyHtml =
        '<div class="cmp-empty-box">' +
          '<h2>' + (selected.length === 1 ? 'تم اختيار منتج واحد فقط' : 'لم يتم اختيار منتجات للمقارنة بعد') + '</h2>' +
          '<p>اختر منتجين على الأقل (وحتى 3 منتجات كحد أقصى) من نفس القسم لعرض جدول المقارنة والمواصفات.</p>' +
          '<div class="cmp-empty-actions">' +
            (availableToAdd.length ? '<button type="button" class="btn-primary" id="cmp-open-add-empty">' + svgIcon('plus', 18) + '<span>اختر منتجاً من القائمة</span></button>' : '') +
            '<button type="button" class="btn-outline-green" id="cmp-back-cat">' + svgIcon('arrow_forward', 18) + '<span>العودة إلى ' + escapeHtml(cat ? cat.title : pageTitle) + '</span></button>' +
          '</div>' +
        '</div>';
    } else {
      var matrix = cmp.buildComparisonMatrix(categoryId, selected);
      var visibleRows = state.compareDiffOnly ? matrix.filter(function (r) { return r.isDifferent; }) : matrix;

      var colHeadsHtml = selected.map(function (p, colIdx) {
        var origImg = originalAsset(p.imageUrl) || fastAsset(p.imageUrl);
        return '<th class="cmp-prod-col">' +
          '<div class="cmp-prod-head-card">' +
            '<button type="button" class="cmp-col-remove" data-cmp-rm="' + escapeHtml(p.id) + '" title="إزالة من المقارنة">×</button>' +
            '<div class="cmp-prod-thumb" data-cmp-zoom="' + colIdx + '">' +
              '<img src="' + escapeHtml(origImg) + '" alt="' + escapeHtml(p.name) + '">' +
            '</div>' +
            '<h3 class="cmp-prod-name">' + escapeHtml(p.name) + '</h3>' +
            '<button type="button" class="cmp-details-btn" data-cmp-view="' + escapeHtml(p.id) + '">عرض تفاصيل المنتج</button>' +
          '</div>' +
        '</th>';
      }).join('');

      var rowsHtml = visibleRows.length
        ? visibleRows.map(function (row) {
            var cells = row.values.map(function (v) {
              return '<td class="' + (v === cmp.MISSING ? 'cmp-val-missing' : '') + '">' + escapeHtml(v) + '</td>';
            }).join('');
            return '<tr class="' + (row.isDifferent ? 'cmp-row-diff' : 'cmp-row-same') + '">' +
              '<th scope="row" class="cmp-spec-col">' + escapeHtml(row.label) + '</th>' +
              cells +
            '</tr>';
          }).join('')
        : '<tr><td colspan="' + (selected.length + 1) + '" class="cmp-no-diffs">جميع المواصفات بين المنتجات المختارة متطابقة تماماً.</td></tr>';

      var waRowCells = selected.map(function (p) {
        return '<td class="cmp-wa-cell">' +
          '<button type="button" class="compact-wa-btn cmp-wa-btn" data-cmp-wa="' + escapeHtml(p.id) + '">' +
            svgIcon('chat', 15) +
            '<span>استفسر عبر واتساب</span>' +
          '</button>' +
        '</td>';
      }).join('');

      bodyHtml =
        '<div class="cmp-table-card">' +
          '<div class="cmp-table-scroll">' +
            '<table class="cmp-table">' +
              '<thead>' +
                '<tr>' +
                  '<th class="cmp-spec-col cmp-corner-th">' +
                    '<span>المواصفات الفنية</span>' +
                    '<small>الاختلافات مميزة بالأخضر</small>' +
                  '</th>' +
                  colHeadsHtml +
                '</tr>' +
              '</thead>' +
              '<tbody>' + rowsHtml + '</tbody>' +
              '<tfoot>' +
                '<tr>' +
                  '<th scope="row" class="cmp-spec-col cmp-wa-label">الاستفسار المباشر</th>' +
                  waRowCells +
                '</tr>' +
              '</tfoot>' +
            '</table>' +
          '</div>' +
        '</div>';
    }

    main.innerHTML =
      '<div class="cat-banner">' +
        '<div class="cat-banner-inner">' +
          '<div class="breadcrumbs">' +
            '<button type="button" class="crumb-btn" id="cmp-crumb-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
            '<span class="crumb-sep">/</span>' +
            (cat ? '<button type="button" class="crumb-btn" id="cmp-crumb-cat">' + escapeHtml(cat.title) + '</button><span class="crumb-sep">/</span>' : '') +
            '<span class="crumb-current">' + escapeHtml(pageTitle) + '</span>' +
          '</div>' +
          '<div class="cmp-banner-head">' +
            '<div>' +
              '<h1 class="cat-title">' + escapeHtml(pageTitle) + '</h1>' +
              '<p class="cmp-sub">قارن المواصفات الفعلية جنباً إلى جنب لاتخاذ قرار الشراء الأنسب (' + selected.length + ' من 3 منتجات)</p>' +
            '</div>' +
            '<div class="cmp-toolbar">' +
              '<label class="cmp-diff-toggle">' +
                '<input type="checkbox" id="cmp-diff-only"' + (state.compareDiffOnly ? ' checked' : '') + '>' +
                '<span>عرض الاختلافات فقط</span>' +
              '</label>' +
              ((selected.length < 3 && availableToAdd.length)
                ? '<button type="button" class="btn-outline-green cmp-tool-btn" id="cmp-add-more-btn">' + svgIcon('plus', 16) + '<span>إضافة منتج آخر</span></button>'
                : '') +
              (selected.length
                ? '<button type="button" class="cmp-clear-btn" id="cmp-clear-all">' + svgIcon('trash', 16) + '<span>إزالة الكل</span></button>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="cmp-wrap">' +
        pickerHtml +
        bodyHtml +
        (cat ? '<div class="back-home-wrap"><button type="button" class="btn-back-outline" id="cmp-footer-cat">' + svgIcon('arrow_forward', 18) + '<span>العودة إلى ' + escapeHtml(cat.title) + '</span></button></div>' : '') +
      '</div>';

    document.getElementById('cmp-crumb-home').addEventListener('click', function () { navigate('/'); });
    var cmpCatCrumb = document.getElementById('cmp-crumb-cat');
    if (cmpCatCrumb && cat) cmpCatCrumb.addEventListener('click', function () { navigate('/category/' + cat.id); });
    var cmpFooterCat = document.getElementById('cmp-footer-cat');
    if (cmpFooterCat && cat) cmpFooterCat.addEventListener('click', function () { navigate('/category/' + cat.id); });
    var cmpBackEmpty = document.getElementById('cmp-back-cat');
    if (cmpBackEmpty && cat) cmpBackEmpty.addEventListener('click', function () { navigate('/category/' + cat.id); });

    var diffCb = document.getElementById('cmp-diff-only');
    if (diffCb) diffCb.addEventListener('change', function () { state.compareDiffOnly = !!diffCb.checked; renderCurrentRoute(); });

    var clearBtn = document.getElementById('cmp-clear-all');
    if (clearBtn) clearBtn.addEventListener('click', function () { clearCompareCategory(categoryId); });

    var addBtn = document.getElementById('cmp-add-more-btn') || document.getElementById('cmp-open-add-empty');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        state.comparePickerOpen = !state.comparePickerOpen;
        renderCurrentRoute();
      });
    }
    var pickClose = document.getElementById('cmp-picker-close');
    if (pickClose) pickClose.addEventListener('click', function () { state.comparePickerOpen = false; renderCurrentRoute(); });

    main.querySelectorAll('[data-cmp-add]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-cmp-add');
        var list = getCompareIds(categoryId);
        if (list.length < 3 && list.indexOf(pid) === -1) {
          list.push(pid);
          state.compareByCategory[categoryId] = list;
          saveCompareState();
          state.comparePickerOpen = false;
          renderCurrentRoute();
        }
      });
    });

    main.querySelectorAll('[data-cmp-rm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        removeCompareProductId(categoryId, btn.getAttribute('data-cmp-rm'));
      });
    });

    main.querySelectorAll('[data-cmp-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate('/product/' + btn.getAttribute('data-cmp-view'));
      });
    });

    main.querySelectorAll('[data-cmp-zoom]').forEach(function (el) {
      el.addEventListener('click', function () {
        var idx = parseInt(el.getAttribute('data-cmp-zoom'), 10) || 0;
        var imgs = selected.map(function (sp) { return sp.imageUrl; });
        window.ALSADEEQ_VIEWER.open(imgs, idx);
      });
    });

    main.querySelectorAll('[data-cmp-wa]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pid = btn.getAttribute('data-cmp-wa');
        var prod = selected.find(function (sp) { return sp.id === pid; });
        if (!prod) return;
        var url = window.ALSADEEQ_WHATSAPP.buildComparisonWhatsAppUri({ phone: waPhone, product: prod });
        window.open(url, '_blank', 'noopener');
      });
    });
  }

  function renderRoomFinder(main) {
    var rf = state.roomFinder;
    var tools = window.ALSADEEQ_TOOLS;
    var cmp = window.ALSADEEQ_COMPARE;
    var waPhone = getNonEmptyText('whatsappPrimary', '777416219');

    var pool = [];
    var seen = {};
    var fbProds = (window.ALSADEEQ_FALLBACK_CATALOG && window.ALSADEEQ_FALLBACK_CATALOG.products) || [];
    Object.keys(state.productsById).forEach(function (k) {
      var p = state.productsById[k];
      if (p && (p.categoryId === 'air_conditioners' || p.categoryId === 'large_air_conditioners')) {
        pool.push(p);
        seen[p.id] = true;
      }
    });
    fbProds.forEach(function (p) {
      if ((p.categoryId === 'air_conditioners' || p.categoryId === 'large_air_conditioners') && !seen[p.id]) {
        pool.push(p);
      }
    });

    function buildRealRoomSceneHtml(evalOut) {
      var L = parseFloat(rf.length) || 4;
      var W = parseFloat(rf.width) || 4;
      var H = parseFloat(rf.height) || 3;
      var isClay = rf.wall === 'clay';

      var wallBack = isClay ? '#DFC8A8' : '#E5EBF1';
      var wallSideL = isClay ? '#C8AA82' : '#CDD7E2';
      var wallSideR = isClay ? '#B9986E' : '#BECAD6';
      var floorBase = isClay ? '#EEDFC9' : '#EEF2F6';
      var floorLine = isClay ? 'rgba(139,75,36,0.16)' : 'rgba(15,110,63,0.14)';
      var ceilColor = isClay ? '#F7EFE4' : '#F4F7FA';

      // Subtle room proportion deformation inside perspective bounds
      var ratioW = Math.max(0.78, Math.min(1.16, W / Math.max(L, 1)));
      var ratioH = Math.max(0.86, Math.min(1.12, H / 3.2));
      var bx0 = Math.round(135 - (ratioW - 1) * 45);
      var bx1 = 680 - bx0;
      var by0 = Math.round(78 - (ratioH - 1) * 24);
      var by1 = Math.round(284 + (ratioH - 1) * 16);
      var bw = bx1 - bx0;
      var bh = by1 - by0;
      var acW = Math.min(148, Math.max(106, bw * 0.34));
      var acH = Math.min(68, Math.max(50, bh * 0.31));
      var acX = (680 - acW) / 2;
      var acY = by0 + Math.round(bh * 0.16);
      var primaryRec = (evalOut.valid && evalOut.recommendations && evalOut.recommendations[0]) ? evalOut.recommendations[0] : null;
      var primaryLabel = primaryRec ? primaryRec.product.name : 'اختر الأبعاد لحساب المكيف';
      var areaLabel = evalOut.valid ? (evalOut.area.toFixed(1) + ' م²') : '—';
      var neckDepthLabel = isClay ? 'عمق الرقبة 58 سم (جدار طين)' : 'عمق الرقبة 30 سم (جدار مسلح)';

      // Mortar lines for mud-brick realism when clay wall is selected
      var mudPattern = isClay
        ? '<g opacity="0.24" stroke="#8B4B24" stroke-width="1">' +
            '<line x1="' + bx0 + '" y1="' + (by0 + 40) + '" x2="' + bx1 + '" y2="' + (by0 + 40) + '"/>' +
            '<line x1="' + bx0 + '" y1="' + (by0 + 82) + '" x2="' + bx1 + '" y2="' + (by0 + 82) + '"/>' +
            '<line x1="' + bx0 + '" y1="' + (by0 + 124) + '" x2="' + bx1 + '" y2="' + (by0 + 124) + '"/>' +
            '<line x1="' + bx0 + '" y1="' + (by0 + 166) + '" x2="' + bx1 + '" y2="' + (by0 + 166) + '"/>' +
          '</g>'
        : '<g opacity="0.14" stroke="#475569" stroke-width="1">' +
            '<rect x="' + (bx0 + 8) + '" y="' + (by0 + 8) + '" width="' + (bw - 16) + '" height="' + (bh - 16) + '" fill="none"/>' +
          '</g>';

      return '<div class="rf-stage-hud">' +
          '<span class="tool-tag-pill">معاينة الغرفة المباشرة • ' + escapeHtml(neckDepthLabel) + '</span>' +
          '<span class="rf-slider-val" id="rf-area-hud">المساحة: ' + escapeHtml(areaLabel) + '</span>' +
        '</div>' +
        '<div class="rf-room-svg-box">' +
          '<svg viewBox="0 0 680 390" role="img" aria-label="رسم توضيحي لغرفة حقيقية بأبعاد ' + escapeHtml(L + ' × ' + W + ' × ' + H) + ' متر مع مكيف الصديق الصيفي">' +
            '<defs>' +
              '<linearGradient id="rfSunRay" x1="0%" y1="0%" x2="100%" y2="100%">' +
                '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.52"/>' +
                '<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>' +
              '</linearGradient>' +
              '<linearGradient id="rfCoolMist" x1="0%" y1="0%" x2="0%" y2="100%">' +
                '<stop offset="0%" stop-color="#10B981" stop-opacity="0.34"/>' +
                '<stop offset="100%" stop-color="#0F6E3F" stop-opacity="0"/>' +
              '</linearGradient>' +
            '</defs>' +
            // Ceiling
            '<polygon points="0,0 680,0 ' + bx1 + ',' + by0 + ' ' + bx0 + ',' + by0 + '" fill="' + ceilColor + '"/>' +
            // Ceiling Lamp glow
            '<ellipse cx="340" cy="' + Math.round(by0 * 0.48) + '" rx="34" ry="7" fill="#FEF3C7" stroke="#D97706" stroke-width="1.2"/>' +
            // Back Wall
            '<rect x="' + bx0 + '" y="' + by0 + '" width="' + bw + '" height="' + bh + '" fill="' + wallBack + '" stroke="rgba(15,23,42,0.16)" stroke-width="1.4"/>' +
            mudPattern +
            // Left Wall
            '<polygon points="0,0 ' + bx0 + ',' + by0 + ' ' + bx0 + ',' + by1 + ' 0,390" fill="' + wallSideL + '" stroke="rgba(15,23,42,0.15)" stroke-width="1.2"/>' +
            // Right Wall
            '<polygon points="680,0 ' + bx1 + ',' + by0 + ' ' + bx1 + ',' + by1 + ' 680,390" fill="' + wallSideR + '" stroke="rgba(15,23,42,0.15)" stroke-width="1.2"/>' +
            // Daylight window on right wall
            '<polygon points="' + (bx1 + 26) + ',' + (by0 + 28) + ' ' + (bx1 + 88) + ',' + (by0 + 4) + ' ' + (bx1 + 88) + ',' + (by1 - 24) + ' ' + (bx1 + 26) + ',' + (by1 - 36) + '" fill="#E0F2FE" stroke="#FFFFFF" stroke-width="3"/>' +
            '<polygon points="' + (bx1 + 26) + ',' + (by1 - 36) + ' ' + (bx1 + 88) + ',' + (by1 - 24) + ' 420,390 280,390" fill="url(#rfSunRay)"/>' +
            // Floor with architectural tiles
            '<polygon points="' + bx0 + ',' + by1 + ' ' + bx1 + ',' + by1 + ' 680,390 0,390" fill="' + floorBase + '" stroke="rgba(15,23,42,0.18)" stroke-width="1.4"/>' +
            '<g stroke="' + floorLine + '" stroke-width="1">' +
              '<line x1="' + (bx0 + bw * 0.25) + '" y1="' + by1 + '" x2="170" y2="390"/>' +
              '<line x1="' + (bx0 + bw * 0.5) + '" y1="' + by1 + '" x2="340" y2="390"/>' +
              '<line x1="' + (bx0 + bw * 0.75) + '" y1="' + by1 + '" x2="510" y2="390"/>' +
              '<line x1="' + Math.round(bx0 * 0.65) + '" y1="' + Math.round(by1 + (390 - by1) * 0.35) + '" x2="' + Math.round(680 - bx0 * 0.65) + '" y2="' + Math.round(by1 + (390 - by1) * 0.35) + '"/>' +
              '<line x1="' + Math.round(bx0 * 0.32) + '" y1="' + Math.round(by1 + (390 - by1) * 0.7) + '" x2="' + Math.round(680 - bx0 * 0.32) + '" y2="' + Math.round(by1 + (390 - by1) * 0.7) + '"/>' +
            '</g>' +
            // Baseboard skirting
            '<line x1="' + bx0 + '" y1="' + (by1 - 4) + '" x2="' + bx1 + '" y2="' + (by1 - 4) + '" stroke="' + (isClay ? '#8B4B24' : '#64748B') + '" stroke-width="5" opacity="0.35"/>' +
            // Wall-mounted AC unit recessed into Back Wall with Neck thickness collar
            '<rect x="' + (acX - (isClay ? 9 : 4)) + '" y="' + (acY - (isClay ? 7 : 3)) + '" width="' + (acW + (isClay ? 18 : 8)) + '" height="' + (acH + (isClay ? 14 : 6)) + '" rx="6" fill="' + (isClay ? '#A37C50' : '#94A3B8') + '" stroke="rgba(15,23,42,0.28)" stroke-width="1.2"/>' +
            '<rect x="' + acX + '" y="' + acY + '" width="' + acW + '" height="' + acH + '" rx="5" fill="#F3EFE6" stroke="#0F6E3F" stroke-width="2"/>' +
            // Louvers inside AC grille
            '<g stroke="#475569" stroke-width="1.6" opacity="0.72">' +
              '<line x1="' + (acX + 10) + '" y1="' + (acY + 14) + '" x2="' + (acX + acW - 28) + '" y2="' + (acY + 14) + '"/>' +
              '<line x1="' + (acX + 10) + '" y1="' + (acY + 23) + '" x2="' + (acX + acW - 28) + '" y2="' + (acY + 23) + '"/>' +
              '<line x1="' + (acX + 10) + '" y1="' + (acY + 32) + '" x2="' + (acX + acW - 28) + '" y2="' + (acY + 32) + '"/>' +
              '<line x1="' + (acX + 10) + '" y1="' + (acY + 41) + '" x2="' + (acX + acW - 28) + '" y2="' + (acY + 41) + '"/>' +
            '</g>' +
            // Switch panel on AC right edge
            '<rect x="' + (acX + acW - 20) + '" y="' + (acY + 10) + '" width="12" height="22" rx="3" fill="#0F6E3F"/>' +
            // Cool Airflow Mist & Animated Breeze Waves into the room
            '<polygon points="' + acX + ',' + (acY + acH) + ' ' + (acX + acW) + ',' + (acY + acH) + ' ' + (bx1 - 30) + ',355 ' + (bx0 + 30) + ',355" fill="url(#rfCoolMist)"/>' +
            '<path class="rf-breeze-path" d="M 305 ' + (acY + acH + 12) + ' Q 285 ' + (by1 + 20) + ' 255 345" fill="none" stroke="#0F6E3F" stroke-width="2.4" stroke-linecap="round"/>' +
            '<path class="rf-breeze-path" d="M 340 ' + (acY + acH + 12) + ' Q 340 ' + (by1 + 26) + ' 340 356" fill="none" stroke="#10B981" stroke-width="2.6" stroke-linecap="round"/>' +
            '<path class="rf-breeze-path" d="M 375 ' + (acY + acH + 12) + ' Q 395 ' + (by1 + 20) + ' 425 345" fill="none" stroke="#0F6E3F" stroke-width="2.4" stroke-linecap="round"/>' +
            // Dimension Callouts (Width on Back Wall bottom, Length on Left diagonal floor, Height on Back Wall left edge)
            '<g font-family="Cairo,sans-serif" font-size="13" font-weight="800">' +
              '<rect x="275" y="' + (by1 + 10) + '" width="130" height="24" rx="12" fill="rgba(255,255,255,0.9)" stroke="#0F6E3F" stroke-width="1"/>' +
              '<text x="340" y="' + (by1 + 26) + '" text-anchor="middle" fill="#0A4E2C">العرض: ' + escapeHtml(W) + ' م</text>' +
              '<rect x="' + (bx0 - 54) + '" y="' + Math.round(by0 + bh * 0.45) + '" width="92" height="24" rx="12" fill="rgba(255,255,255,0.9)" stroke="#8B4B24" stroke-width="1"/>' +
              '<text x="' + (bx0 - 8) + '" y="' + Math.round(by0 + bh * 0.45 + 16) + '" text-anchor="middle" fill="#5E2F13">الارتفاع: ' + escapeHtml(H) + ' م</text>' +
              '<rect x="24" y="330" width="118" height="24" rx="12" fill="rgba(255,255,255,0.9)" stroke="#0F6E3F" stroke-width="1"/>' +
              '<text x="83" y="346" text-anchor="middle" fill="#0A4E2C">الطول: ' + escapeHtml(L) + ' م</text>' +
            '</g>' +
            // Top Recommendation Pill inside Scene
            '<rect x="170" y="14" width="340" height="30" rx="15" fill="rgba(15,110,63,0.92)"/>' +
            '<text x="340" y="34" text-anchor="middle" font-family="Cairo,sans-serif" font-size="13.5" font-weight="800" fill="#FFFFFF">' + escapeHtml(primaryLabel) + '</text>' +
          '</svg>' +
        '</div>' +
        '<p class="sh-subtitle" style="margin:0;font-size:12.5px;text-align:center;">المشهد يتغير فورياً حسب الأبعاد ونوع الجدار (' + (isClay ? 'جدار طين — سماكة ورقبة 58 سم' : 'جدار مسلح — رقبة مدمجة 30 سم') + ').</p>';
    }

    function buildRoomResultsHtml(evalOut) {
      if (!evalOut.valid) {
        return evalOut.error ? '<div class="tool-alert-note">' + escapeHtml(evalOut.error) + '</div>' : '';
      }
      var cardsHtml = evalOut.recommendations.map(function (rec) {
        var p = rec.product;
        var specs = cmp ? cmp.getEffectiveSpecsMap(p) : (p.specifications || {});
        var isCmp = cmp && cmp.isComparableProduct(p);
        var inCmp = isCmp && isProductCompared(p);
        return '<article class="tool-result-card tool-glass-card">' +
          '<span class="tool-tag-pill">' + escapeHtml(rec.tag) + ' • تغطية معتمدة: ' + escapeHtml(rec.coverage) + '</span>' +
          '<div class="tool-result-media"><img src="' + escapeHtml(fastAsset(p.imageUrl)) + '" alt="' + escapeHtml(p.name) + '"></div>' +
          '<h3 class="tool-glass-title">' + escapeHtml(p.name) + '</h3>' +
          '<p class="tool-glass-desc">' +
            'تدفق الهواء: ' + escapeHtml(specs['تدفق الهواء'] || 'حسب الموديل') +
            ' • حوض الماء: ' + escapeHtml(specs['سعة حوض الماء'] || '—') +
            (specs['أبعاد الظرف'] ? ('<br>أبعاد الظرف: ' + escapeHtml(specs['أبعاد الظرف'])) : '') +
            (specs['أبعاد الرقبة'] ? ('<br>أبعاد الرقبة: ' + escapeHtml(specs['أبعاد الرقبة'])) : '') +
          '</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
            '<button type="button" class="btn-primary btn-sm" data-rf-view="' + escapeHtml(p.id) + '">عرض المنتج</button>' +
            (isCmp ? '<button type="button" class="btn-outline-green btn-sm" data-rf-cmp="' + escapeHtml(p.id) + '">' + (inCmp ? '✓ في المقارنة' : '+ إضافة للمقارنة') + '</button>' : '') +
            '<button type="button" class="compact-wa-btn" data-rf-wa="' + escapeHtml(p.id) + '">' + svgIcon('chat', 14) + '<span>واتساب</span></button>' +
          '</div>' +
        '</article>';
      }).join('');

      return '<div class="tool-glass-card" style="margin-top:22px;border-radius:22px;padding:24px;">' +
        '<h2 style="margin:0 0 6px;font-size:19px;">النتيجة المعتمدة للغرفة (المساحة: ' + evalOut.area.toFixed(1) + ' م² • نوع الجدار: ' + (rf.wall === 'clay' ? 'جدار طين' : 'جدار مسلح') + ')</h2>' +
        (evalOut.heightAdvisory ? '<div class="tool-alert-note">' + escapeHtml(evalOut.heightAdvisory) + '</div>' : '') +
        (evalOut.note ? '<div class="tool-alert-note">' + escapeHtml(evalOut.note) + '</div>' : '') +
        '<div class="tool-results-grid">' + cardsHtml + '</div>' +
      '</div>';
    }

    var evalOut = tools ? tools.evaluateRoomRecommendation(rf.length, rf.width, rf.height, rf.wall, pool) : { valid: false };

    main.innerHTML =
      '<div class="cat-banner"><div class="cat-banner-inner">' +
        '<div class="breadcrumbs">' +
          '<button type="button" class="crumb-btn" id="rf-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
          '<span class="crumb-sep">/</span><span class="crumb-current">اعثر على المكيف المناسب لغرفتك</span>' +
        '</div>' +
        '<h1 class="cat-title">اعثر على المكيف المناسب لغرفتك</h1>' +
        '<p class="sh-subtitle" style="margin:6px 0 0;">معاينة تفاعلية للغرفة والجدران لترشيح المكيف الصحراوي المعتمد وفق مساحات المصنع (12 م² خمس • 18 م² ربع • 24 م² ثلث • 160 م² كبير).</p>' +
      '</div></div>' +
      '<div class="tool-page-wrap">' +
        '<div class="rf-workbench">' +
          '<form class="rf-controls-card tool-glass-card" id="rf-form">' +
            '<div class="rf-slider-row">' +
              '<div class="rf-slider-head"><label for="rf-len">طول الغرفة (متر)</label><span class="rf-slider-val" id="rf-len-val">' + escapeHtml(rf.length) + ' م</span></div>' +
              '<input id="rf-len-range" class="rf-range" type="range" min="1" max="15" step="0.5" value="' + escapeHtml(rf.length) + '" aria-label="شريط طول الغرفة">' +
              '<input id="rf-len" class="form-control" type="number" step="0.1" min="0.5" value="' + escapeHtml(rf.length) + '" required>' +
            '</div>' +
            '<div class="rf-slider-row">' +
              '<div class="rf-slider-head"><label for="rf-wid">عرض الغرفة (متر)</label><span class="rf-slider-val" id="rf-wid-val">' + escapeHtml(rf.width) + ' م</span></div>' +
              '<input id="rf-wid-range" class="rf-range" type="range" min="1" max="15" step="0.5" value="' + escapeHtml(rf.width) + '" aria-label="شريط عرض الغرفة">' +
              '<input id="rf-wid" class="form-control" type="number" step="0.1" min="0.5" value="' + escapeHtml(rf.width) + '" required>' +
            '</div>' +
            '<div class="rf-slider-row">' +
              '<div class="rf-slider-head"><label for="rf-hei">ارتفاع الغرفة (متر)</label><span class="rf-slider-val" id="rf-hei-val">' + escapeHtml(rf.height) + ' م</span></div>' +
              '<input id="rf-hei-range" class="rf-range" type="range" min="2.2" max="6" step="0.1" value="' + escapeHtml(rf.height) + '" aria-label="شريط ارتفاع الغرفة">' +
              '<input id="rf-hei" class="form-control" type="number" step="0.1" min="1" value="' + escapeHtml(rf.height) + '" required>' +
            '</div>' +
            '<div class="rf-slider-row">' +
              '<div class="rf-slider-head"><label for="rf-wall">نوع جدار الغرفة</label></div>' +
              '<div class="rf-wall-pills">' +
                '<button type="button" class="rf-wall-pill' + (rf.wall === 'musallah' ? ' active' : '') + '" data-rf-wall="musallah">جدار مسلح (30 سم)</button>' +
                '<button type="button" class="rf-wall-pill' + (rf.wall === 'clay' ? ' active' : '') + '" data-rf-wall="clay">جدار طين (58 سم)</button>' +
              '</div>' +
              '<select id="rf-wall" class="sr-only" aria-label="اختيار نوع الجدار">' +
                '<option value="musallah"' + (rf.wall === 'musallah' ? ' selected' : '') + '>جدار مسلح (عمق الرقبة 30 سم)</option>' +
                '<option value="clay"' + (rf.wall === 'clay' ? ' selected' : '') + '>جدار طين (عمق الرقبة 58 سم)</option>' +
              '</select>' +
            '</div>' +
            '<button type="submit" class="btn-primary">' + svgIcon('tune', 18) + '<span>تأكيد المقاس وعرض الترشيح</span></button>' +
          '</form>' +
          '<div class="rf-stage-card tool-glass-card" id="rf-stage-slot">' +
            buildRealRoomSceneHtml(evalOut) +
          '</div>' +
        '</div>' +
        '<div id="rf-results-slot">' + buildRoomResultsHtml(evalOut) + '</div>' +
      '</div>';

    function bindResultActions(curEval) {
      var resSlot = document.getElementById('rf-results-slot');
      if (!resSlot) return;
      resSlot.querySelectorAll('[data-rf-view]').forEach(function (b) {
        b.addEventListener('click', function () { navigate('/product/' + b.getAttribute('data-rf-view')); });
      });
      resSlot.querySelectorAll('[data-rf-cmp]').forEach(function (b) {
        b.addEventListener('click', function () {
          var pid = b.getAttribute('data-rf-cmp');
          var p = pool.find(function (x) { return x.id === pid; });
          if (p) toggleCompareProduct(p);
        });
      });
      resSlot.querySelectorAll('[data-rf-wa]').forEach(function (b) {
        b.addEventListener('click', function () {
          var pid = b.getAttribute('data-rf-wa');
          var p = pool.find(function (x) { return x.id === pid; });
          if (!p) return;
          var extra = 'أبعاد الغرفة المدخلة: ' + state.roomFinder.length + 'م × ' + state.roomFinder.width + 'م × ارتفاع ' + state.roomFinder.height + 'م (' + (curEval.area ? curEval.area.toFixed(1) : '') + ' م²) — نوع الجدار: ' + (state.roomFinder.wall === 'clay' ? 'طين' : 'مسلح') + '.';
          var waUrl = window.ALSADEEQ_WHATSAPP.buildWhatsAppUri({
            phone: waPhone,
            product: p,
            imageUrl: p.imageUrl,
            imageIndex: 0,
            extraNote: extra,
            getText: getText
          });
          window.open(waUrl, '_blank', 'noopener');
        });
      });
    }

    function updateRoomLive() {
      var nextEval = tools ? tools.evaluateRoomRecommendation(rf.length, rf.width, rf.height, rf.wall, pool) : { valid: false };
      var lv = document.getElementById('rf-len-val');
      var wv = document.getElementById('rf-wid-val');
      var hv = document.getElementById('rf-hei-val');
      if (lv) lv.textContent = rf.length + ' م';
      if (wv) wv.textContent = rf.width + ' م';
      if (hv) hv.textContent = rf.height + ' م';
      var stageSlot = document.getElementById('rf-stage-slot');
      var resSlot = document.getElementById('rf-results-slot');
      if (stageSlot) stageSlot.innerHTML = buildRealRoomSceneHtml(nextEval);
      if (resSlot) resSlot.innerHTML = buildRoomResultsHtml(nextEval);
      bindResultActions(nextEval);
    }

    document.getElementById('rf-home').addEventListener('click', function () { navigate('/'); });
    bindResultActions(evalOut);

    var lenNum = document.getElementById('rf-len');
    var lenRng = document.getElementById('rf-len-range');
    var widNum = document.getElementById('rf-wid');
    var widRng = document.getElementById('rf-wid-range');
    var heiNum = document.getElementById('rf-hei');
    var heiRng = document.getElementById('rf-hei-range');
    var wallSel = document.getElementById('rf-wall');

    function wirePair(numEl, rngEl, field) {
      numEl.addEventListener('input', function () {
        rf[field] = numEl.value;
        if (rngEl && numEl.value) rngEl.value = Math.max(Number(rngEl.min), Math.min(Number(rngEl.max), Number(numEl.value)));
        updateRoomLive();
      });
      rngEl.addEventListener('input', function () {
        rf[field] = rngEl.value;
        numEl.value = rngEl.value;
        updateRoomLive();
      });
    }
    wirePair(lenNum, lenRng, 'length');
    wirePair(widNum, widRng, 'width');
    wirePair(heiNum, heiRng, 'height');

    function setWall(val) {
      rf.wall = val;
      wallSel.value = val;
      main.querySelectorAll('[data-rf-wall]').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-rf-wall') === val);
      });
      updateRoomLive();
    }
    wallSel.addEventListener('change', function () { setWall(wallSel.value); });
    main.querySelectorAll('[data-rf-wall]').forEach(function (btn) {
      btn.addEventListener('click', function () { setWall(btn.getAttribute('data-rf-wall')); });
    });

    document.getElementById('rf-form').addEventListener('submit', function (e) {
      e.preventDefault();
      rf.length = lenNum.value;
      rf.width = widNum.value;
      rf.height = heiNum.value;
      rf.wall = wallSel.value;
      updateRoomLive();
    });
  }

  function renderCustomOrder(main) {
    var co = state.customOrder;
    var waPhone = getNonEmptyText('whatsappPrimary', '777416219');
    var typeLabels = {
      neck: 'تفصيل الرقاب والدكتات بالمقاسات الخاصة',
      panel: 'صناديق الطبلونات واللوحات الكهربائية',
      tray: 'حوامل الكيبلات (كيبل تري)',
      box: 'صناديق العدادات المعدنية'
    };

    var lines = ['• نوع المنتج المطلوب: ' + (typeLabels[co.type] || co.type)];
    if (co.type === 'tray') {
      lines.push('• العرض: ' + co.width + ' سم × الارتفاع: ' + co.height + ' سم × الطول: ' + co.lengthM + ' متر');
    } else {
      lines.push('• الأبعاد المطلوبة: عمق ' + co.depth + ' سم × ارتفاع ' + co.height + ' سم × عرض ' + co.width + ' سم');
    }
    lines.push('• السماكة: ' + co.thickness + ' مم');
    lines.push('• الخامة / التشطيب: ' + co.finish);
    if (co.accessory) lines.push('• الملحقات / الخيار الإضافي: ' + co.accessory);
    lines.push('• الكمية المطلوبة: ' + co.qty);
    if (co.notes && co.notes.trim()) lines.push('• ملاحظات إضافية: ' + co.notes.trim());

    var previewText = [
      'السلام عليكم ورحمة الله وبركاته،',
      'أرغب في طلب عرض سعر (استفسار تفصيل حسب المقاس) بالمواصفات التالية:',
      ''
    ].concat(lines).join('\n');

    main.innerHTML =
      '<div class="cat-banner"><div class="cat-banner-inner">' +
        '<div class="breadcrumbs">' +
          '<button type="button" class="crumb-btn" id="co-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
          '<span class="crumb-sep">/</span><span class="crumb-current">تصميم طلب حسب المقاس</span>' +
        '</div>' +
        '<h1 class="cat-title">تصميم طلب المنتج حسب المقاس (للمهندسين والمشاريع)</h1>' +
        '<p class="sh-subtitle" style="margin:6px 0 0;">جهّز مواصفاتك الهندسية وأرسلها في رسالة واتساب منظمة لطلب عرض السعر (أداة تجهيز استفسار فقط وليست عملية شراء أو دفع).</p>' +
      '</div></div>' +
      '<div class="tool-page-wrap">' +
        '<div class="tool-glass-card" style="border-radius:20px;padding:24px;">' +
          '<div class="tool-form-grid">' +
            '<div class="form-group"><label for="co-type">القسم / نوع التفصيل</label>' +
              '<select id="co-type" class="form-control">' +
                '<option value="neck"' + (co.type === 'neck' ? ' selected' : '') + '>الرقاب والدكتات بالمقاسات الخاصة</option>' +
                '<option value="panel"' + (co.type === 'panel' ? ' selected' : '') + '>صناديق الطبلونات واللوحات الكهربائية</option>' +
                '<option value="tray"' + (co.type === 'tray' ? ' selected' : '') + '>حوامل الكيبلات (كيبل تري)</option>' +
                '<option value="box"' + (co.type === 'box' ? ' selected' : '') + '>صناديق العدادات المعدنية</option>' +
              '</select>' +
            '</div>' +
            (co.type === 'tray'
              ? '<div class="form-group"><label for="co-lenm">الطول للقطعة (متر)</label><input id="co-lenm" class="form-control" type="number" step="0.5" min="1" value="' + escapeHtml(co.lengthM) + '"></div>'
              : '<div class="form-group"><label for="co-depth">العمق (سم)</label><input id="co-depth" class="form-control" type="number" step="1" min="1" value="' + escapeHtml(co.depth) + '"></div>') +
            '<div class="form-group"><label for="co-height">الارتفاع (سم)</label><input id="co-height" class="form-control" type="number" step="1" min="1" value="' + escapeHtml(co.height) + '"></div>' +
            '<div class="form-group"><label for="co-width">العرض (سم)</label><input id="co-width" class="form-control" type="number" step="1" min="1" value="' + escapeHtml(co.width) + '"></div>' +
            '<div class="form-group"><label for="co-thick">السماكة (مم)</label><input id="co-thick" class="form-control" type="text" value="' + escapeHtml(co.thickness) + '"></div>' +
            '<div class="form-group"><label for="co-finish">الخامة / الطلاء</label><input id="co-finish" class="form-control" type="text" value="' + escapeHtml(co.finish) + '"></div>' +
            '<div class="form-group"><label for="co-acc">الملحقات / المواصفات الإضافية</label><input id="co-acc" class="form-control" type="text" value="' + escapeHtml(co.accessory) + '" placeholder="مثال: أكواع، تفرعات، غطاء واقي، قفل..."></div>' +
            '<div class="form-group"><label for="co-qty">الكمية</label><input id="co-qty" class="form-control" type="number" min="1" value="' + escapeHtml(co.qty) + '"></div>' +
          '</div>' +
          (co.type === 'neck'
            ? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">' +
                '<button type="button" class="pd-opt-pill" id="co-preset-m">مقاس رقبة المسلح القياسي (30×35×53)</button>' +
                '<button type="button" class="pd-opt-pill" id="co-preset-c">مقاس رقبة الطين القياسي (58×35×53)</button>' +
              '</div>'
            : '') +
          '<div class="form-group"><label for="co-notes">ملاحظات هندسية إضافية</label><textarea id="co-notes" class="form-control" rows="2" placeholder="مثال: نوع التركيب، موقع المشروع، مخطط خاص...">' + escapeHtml(co.notes) + '</textarea></div>' +
          '<div style="margin-top:16px;"><strong style="display:block;margin-bottom:8px;">معاينة رسالة طلب عرض السعر:</strong><div class="tool-preview-box" id="co-preview">' + escapeHtml(previewText) + '</div></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:18px;">' +
            '<button type="button" class="compact-wa-btn" style="padding:14px 24px;font-size:15px;" id="co-send-wa">' + svgIcon('chat', 18) + '<span>إرسال طلب عرض السعر عبر واتساب</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';

    function syncCoInputs() {
      state.customOrder.type = document.getElementById('co-type').value;
      var dEl = document.getElementById('co-depth');
      var lmEl = document.getElementById('co-lenm');
      if (dEl) state.customOrder.depth = dEl.value;
      if (lmEl) state.customOrder.lengthM = lmEl.value;
      state.customOrder.height = document.getElementById('co-height').value;
      state.customOrder.width = document.getElementById('co-width').value;
      state.customOrder.thickness = document.getElementById('co-thick').value;
      state.customOrder.finish = document.getElementById('co-finish').value;
      state.customOrder.accessory = document.getElementById('co-acc').value;
      state.customOrder.qty = document.getElementById('co-qty').value;
      state.customOrder.notes = document.getElementById('co-notes').value;
    }

    document.getElementById('co-home').addEventListener('click', function () { navigate('/'); });
    document.getElementById('co-type').addEventListener('change', function () { syncCoInputs(); renderCurrentRoute(); });
    ['co-depth', 'co-lenm', 'co-height', 'co-width', 'co-thick', 'co-finish', 'co-acc', 'co-qty', 'co-notes'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function () { syncCoInputs(); renderCustomOrder(main); });
    });
    var pm = document.getElementById('co-preset-m');
    if (pm) pm.addEventListener('click', function () { state.customOrder.depth = '30'; state.customOrder.height = '35'; state.customOrder.width = '53'; renderCurrentRoute(); });
    var pc = document.getElementById('co-preset-c');
    if (pc) pc.addEventListener('click', function () { state.customOrder.depth = '58'; state.customOrder.height = '35'; state.customOrder.width = '53'; renderCurrentRoute(); });
    document.getElementById('co-send-wa').addEventListener('click', function () {
      syncCoInputs();
      var url = window.ALSADEEQ_WHATSAPP.buildCustomOrderWhatsAppUri(waPhone, lines);
      window.open(url, '_blank', 'noopener');
    });
  }

  function renderDealersDirectory(main) {
    var visibleDealers = (state.dealers || []).filter(function (d) { return d && d.isVisible !== false; });
    var govs = [];
    var govSeen = {};
    visibleDealers.forEach(function (d) {
      if (d.governorate && !govSeen[d.governorate]) { govSeen[d.governorate] = true; govs.push(d.governorate); }
    });
    var dists = [];
    var distSeen = {};
    visibleDealers.forEach(function (d) {
      if ((!state.dealersGov || d.governorate === state.dealersGov) && d.district && !distSeen[d.district]) {
        distSeen[d.district] = true;
        dists.push(d.district);
      }
    });

    var filtered = visibleDealers.filter(function (d) {
      if (state.dealersGov && d.governorate !== state.dealersGov) return false;
      if (state.dealersDist && d.district !== state.dealersDist) return false;
      if (state.dealersSearch.trim()) {
        var q = state.dealersSearch.trim().toLowerCase();
        var hay = ((d.name || '') + ' ' + (d.governorate || '') + ' ' + (d.district || '') + ' ' + (d.address || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var bodyHtml = '';
    if (!state.dealersLoaded) {
      bodyHtml = '<div class="empty-state"><div class="spinner-ring"></div></div>';
    } else if (!visibleDealers.length) {
      bodyHtml =
        '<div class="tool-glass-card" style="border-radius:20px;padding:28px;text-align:center;">' +
          '<h2 style="margin:0 0 8px;">لا توجد نقاط بيع أو وكلاء مضافون في الدليل حالياً</h2>' +
          '<p style="margin:0 0 18px;color:var(--text-muted);line-height:1.8;">تتم إضافة الوكلاء المعتمدين وتحديث مواقعهم وأرقامهم مباشرة من لوحة الإدارة. يمكنك التواصل مباشرة مع المصنع والمعرض الرسمي أدناه.</p>' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px;">' +
            '<button type="button" class="btn-primary" id="dl-go-contact">' + svgIcon('contact', 18) + '<span>بيانات المعرض والمصنع الرسمي</span></button>' +
          '</div>' +
        '</div>';
    } else {
      bodyHtml =
        '<div class="tool-glass-card" style="border-radius:18px;padding:18px;margin-bottom:20px;">' +
          '<div class="tool-form-grid">' +
            '<div class="form-group"><label for="dl-gov">المحافظة</label>' +
              '<select id="dl-gov" class="form-control"><option value="">جميع المحافظات</option>' +
                govs.map(function (g) { return '<option value="' + escapeHtml(g) + '"' + (state.dealersGov === g ? ' selected' : '') + '>' + escapeHtml(g) + '</option>'; }).join('') +
              '</select>' +
            '</div>' +
            '<div class="form-group"><label for="dl-dist">المديرية</label>' +
              '<select id="dl-dist" class="form-control"><option value="">جميع المديريات</option>' +
                dists.map(function (dt) { return '<option value="' + escapeHtml(dt) + '"' + (state.dealersDist === dt ? ' selected' : '') + '>' + escapeHtml(dt) + '</option>'; }).join('') +
              '</select>' +
            '</div>' +
            '<div class="form-group"><label for="dl-q">بحث</label><input id="dl-q" class="form-control" type="search" placeholder="ابحث باسم الوكيل أو العنوان..." value="' + escapeHtml(state.dealersSearch) + '"></div>' +
          '</div>' +
        '</div>' +
        '<div class="tool-results-grid">' +
          (filtered.length ? filtered.map(function (d) {
            return '<article class="tool-result-card tool-glass-card">' +
              '<span class="tool-tag-pill">' + escapeHtml(d.governorate || '') + (d.district ? ' — ' + escapeHtml(d.district) : '') + '</span>' +
              '<h3 class="tool-glass-title">' + escapeHtml(d.name) + '</h3>' +
              (d.address ? '<p class="tool-glass-desc">' + svgIcon('pin', 15) + ' ' + escapeHtml(d.address) + '</p>' : '') +
              (d.notes ? '<p class="tool-glass-desc" style="color:var(--text-muted)">' + escapeHtml(d.notes) + '</p>' : '') +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;">' +
                (d.phone ? '<a class="pd-call-btn" href="tel:' + escapeHtml(String(d.phone).replace(/\s+/g, '')) + '">' + svgIcon('phone', 16) + '<span>' + escapeHtml(d.phone) + '</span></a>' : '') +
                (d.mapUrl ? '<a class="btn-outline-green btn-sm" href="' + escapeHtml(d.mapUrl) + '" target="_blank" rel="noopener">' + svgIcon('pin', 15) + '<span>الموقع على الخريطة</span></a>' : '') +
              '</div>' +
            '</article>';
          }).join('') : '<div class="tool-glass-card" style="padding:24px;border-radius:16px;">لا توجد نقاط بيع مطابقة للتصفية الحالية.</div>') +
        '</div>';
    }

    main.innerHTML =
      '<div class="cat-banner"><div class="cat-banner-inner">' +
        '<div class="breadcrumbs">' +
          '<button type="button" class="crumb-btn" id="dl-home">' + svgIcon('arrow_forward', 16) + '<span>' + escapeHtml(getText('backToHome')) + '</span></button>' +
          '<span class="crumb-sep">/</span><span class="crumb-current">أين تجد منتجاتنا؟</span>' +
        '</div>' +
        '<h1 class="cat-title">أين تجد منتجاتنا؟ (دليل الوكلاء ونقاط البيع)</h1>' +
        '<p class="sh-subtitle" style="margin:6px 0 0;">اختر المحافظة والمديرية للاطلاع على الوكلاء ونقاط البيع المعتمدة لمصنع الصديق الصيفي.</p>' +
      '</div></div>' +
      '<div class="tool-page-wrap">' + bodyHtml + '</div>';

    document.getElementById('dl-home').addEventListener('click', function () { navigate('/'); });
    var goC = document.getElementById('dl-go-contact');
    if (goC) goC.addEventListener('click', function () { navigate('/contact'); });
    var gSel = document.getElementById('dl-gov');
    if (gSel) gSel.addEventListener('change', function () { state.dealersGov = gSel.value; state.dealersDist = ''; renderCurrentRoute(); });
    var dSel = document.getElementById('dl-dist');
    if (dSel) dSel.addEventListener('change', function () { state.dealersDist = dSel.value; renderCurrentRoute(); });
    var qEl = document.getElementById('dl-q');
    if (qEl) qEl.addEventListener('input', function () {
      state.dealersSearch = qEl.value;
      var pos = qEl.selectionStart;
      renderCurrentRoute();
      var next = document.getElementById('dl-q');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    });
  }

  function ensureRouteDataLoaded(route) {
    var preload = window.__alsadeeqPreload;
    if ((route.type === 'category' || route.type === 'compare') && !state.verifiedCategories[route.categoryId]) {
      var cid = route.categoryId;
      var catTimer = setTimeout(function () { activateFallbackCategoryProducts(cid); }, 3500);
      var p = preload ? preload.fetchCategoryProducts(cid) : Promise.resolve(null);
      p.then(function (items) {
        clearTimeout(catTimer);
        if (items) {
          mergeScopedProducts(items, cid);
          state.verifiedCategories[cid] = true;
          renderCurrentRoute();
        } else {
          activateFallbackCategoryProducts(cid);
        }
      });
    } else if (route.type === 'room_finder') {
      ['air_conditioners', 'large_air_conditioners'].forEach(function (acCid) {
        if (!state.verifiedCategories[acCid]) {
          var acTimer = setTimeout(function () { activateFallbackCategoryProducts(acCid); }, 3500);
          var fp = preload ? preload.fetchCategoryProducts(acCid) : Promise.resolve(null);
          fp.then(function (items) {
            clearTimeout(acTimer);
            if (items) {
              mergeScopedProducts(items, acCid);
              state.verifiedCategories[acCid] = true;
              renderCurrentRoute();
            } else {
              activateFallbackCategoryProducts(acCid);
            }
          });
        }
      });
    } else if (route.type === 'product') {
      if (!state.verifiedProducts[route.productId]) {
        var pid = route.productId;
        var prodTimer = setTimeout(function () { activateFallbackSingleProduct(pid); }, 3500);
        var sp = preload ? preload.fetchSingleProduct(pid) : Promise.resolve(null);
        sp.then(function (res) {
          clearTimeout(prodTimer);
          if (res) {
            if (res.found && res.data) mergeScopedProducts([res.data]);
            state.verifiedProducts[pid] = true;
            renderCurrentRoute();
          } else {
            activateFallbackSingleProduct(pid);
          }
        });
      }
      if (!state.hotspotsLoaded && preload && preload.fetchSiteDoc) {
        state.hotspotsLoaded = true;
        preload.fetchSiteDoc('hotspots').then(function (doc) {
          if (doc && doc.items && typeof doc.items === 'object') {
            state.hotspotsMap = doc.items;
            renderCurrentRoute();
          }
        });
      }
    } else if (route.type === 'dealers' && !state.dealersLoaded) {
      if (preload && preload.fetchSiteDoc) {
        var dTimer = setTimeout(function () {
          if (!state.dealersLoaded) { state.dealersLoaded = true; renderCurrentRoute(); }
        }, 3500);
        preload.fetchSiteDoc('dealers').then(function (doc) {
          clearTimeout(dTimer);
          state.dealers = (doc && Array.isArray(doc.items)) ? doc.items : [];
          state.dealersLoaded = true;
          renderCurrentRoute();
        });
      } else {
        state.dealersLoaded = true;
      }
    }
  }

  function renderCurrentRoute() {
    var route = parseRoute();
    if (route.type !== 'product') state.lastOpenedPhotoSig = '';
    if (route.type === 'category' && state.lastCategoryId !== route.categoryId) {
      state.lastCategoryId = route.categoryId;
      state.selectedSubcategoryId = null;
      state.isDescExpanded = false;
    }
    ensureRouteDataLoaded(route);
    renderDrawer();
    renderFooter();
    var main = document.getElementById('main-content');
    if (route.type === 'category') {
      renderCategory(main, route.categoryId);
    } else if (route.type === 'compare') {
      renderCompare(main, route.categoryId);
    } else if (route.type === 'about') {
      renderAbout(main);
    } else if (route.type === 'room_finder') {
      renderRoomFinder(main);
    } else if (route.type === 'custom_order') {
      renderCustomOrder(main);
    } else if (route.type === 'dealers') {
      renderDealersDirectory(main);
    } else if (route.type === 'product') {
      renderProductDetails(main, route.productId, route.photo);
    } else if (route.type === 'contact') {
      renderContact(main);
    } else {
      renderHome(main);
    }
    renderCompareDock();
  }

  function bootstrap() {
    window.ALSADEEQ_VIEWER.ensureInit(fastAsset, originalAsset);

    var menuBtn = document.getElementById('corner-menu-btn');
    var overlay = document.getElementById('drawer-overlay');
    if (menuBtn) menuBtn.addEventListener('click', function () { state.drawerOpen ? closeDrawer() : openDrawer(); });
    if (overlay) overlay.addEventListener('click', closeDrawer);

    window.addEventListener('hashchange', function () {
      window.ALSADEEQ_VIEWER.close();
      window.scrollTo(0, 0);
      renderCurrentRoute();
    });

    // Apply cached site content immediately if present, then sync live REST
    var cachedSite = readStorage(CACHE_KEYS.site);
    if (cachedSite) applySiteContentDoc(cachedSite);

    // Offline fallback timer if Firestore REST fails or stalls on mobile data
    var bootTimer = setTimeout(activateFallbackCategories, 3500);
    var preload = window.__alsadeeqPreload;

    if (preload) {
      Promise.all([preload.getCategories(), preload.getSubcategories()]).then(function (pair) {
        clearTimeout(bootTimer);
        var rawCats = pair[0];
        var rawSubs = pair[1];
        if (rawCats) {
          state.categories = sortCategories(rawCats);
          state.categoriesReady = true;
          writeStorage(CACHE_KEYS.cats, state.categories);
          if (rawSubs) {
            state.subcategories = rawSubs;
            writeStorage(CACHE_KEYS.subs, rawSubs);
          }
          renderCurrentRoute();
        } else {
          activateFallbackCategories();
        }
      });

      preload.getSiteContent().then(function (doc) {
        if (doc) {
          applySiteContentDoc(doc);
          renderCurrentRoute();
        }
      });
    } else {
      clearTimeout(bootTimer);
      activateFallbackCategories();
    }

    renderCurrentRoute();
  }

  bootstrap();
})();
