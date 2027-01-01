// Firebase v11 Auth & Firestore Admin Client for Alsadeeq Alsayfi Admin Portal
(function () {
  var FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCLlr490NuMmtokjiKlkjEIWxHxVRzAAdQ',
    appId: '1:604276728474:web:bb2c1c334d84c36bf27523',
    messagingSenderId: '604276728474',
    projectId: 'unti1-4dadd',
    authDomain: 'unti1-4dadd.firebaseapp.com',
    storageBucket: 'unti1-4dadd.firebasestorage.app',
    measurementId: 'G-7TVN116JGY'
  };

  var SDK_BASE = 'https://www.gstatic.com/firebasejs/11.4.0/';
  var CHUNK_LIMIT = 240000;
  var NEUTRAL_RESET_MSG =
    'إذا كان البريد الإلكتروني مسجلاً لدينا، فستصلك رسالة لإعادة تعيين كلمة المرور خلال دقائق.';

  var mods = null;
  var app = null;
  var auth = null;
  var db = null;
  var initPromise = null;
  var authListeners = [];
  var dataListeners = [];
  var unsubData = [];
  var mediaPreviewCache = Object.create(null);

  var currentAuthState = {
    status: 'loading',
    email: '',
    uid: '',
    error: ''
  };

  var currentDataState = {
    categories: [],
    subcategories: [],
    products: [],
    siteTexts: {},
    siteMedia: {},
    dealers: [],
    hotspotsMap: {},
    revisions: [],
    loaded: {
      categories: false,
      subcategories: false,
      products: false,
      siteContent: false,
      dealers: false,
      hotspots: false,
      revisions: false
    }
  };

  function emitAuth() {
    var snapshot = {
      status: currentAuthState.status,
      email: currentAuthState.email,
      uid: currentAuthState.uid,
      error: currentAuthState.error
    };
    authListeners.forEach(function (fn) {
      try { fn(snapshot); } catch (_) {}
    });
  }

  function emitData() {
    var snapshot = {
      categories: currentDataState.categories.slice(),
      subcategories: currentDataState.subcategories.slice(),
      products: currentDataState.products.slice(),
      siteTexts: Object.assign({}, currentDataState.siteTexts),
      siteMedia: Object.assign({}, currentDataState.siteMedia),
      dealers: currentDataState.dealers.slice(),
      hotspotsMap: Object.assign({}, currentDataState.hotspotsMap),
      revisions: currentDataState.revisions.slice(),
      loaded: Object.assign({}, currentDataState.loaded)
    };
    dataListeners.forEach(function (fn) {
      try { fn(snapshot); } catch (_) {}
    });
  }

  function stopDataSync() {
    while (unsubData.length) {
      var u = unsubData.pop();
      try { if (typeof u === 'function') u(); } catch (_) {}
    }
    currentDataState = {
      categories: [],
      subcategories: [],
      products: [],
      siteTexts: {},
      siteMedia: {},
      dealers: [],
      hotspotsMap: {},
      revisions: [],
      loaded: {
        categories: false,
        subcategories: false,
        products: false,
        siteContent: false,
        dealers: false,
        hotspots: false,
        revisions: false
      }
    };
  }

  function sortCategories(list) {
    return list.slice().sort(function (a, b) {
      var oa = Number(a.sortOrder || 0);
      var ob = Number(b.sortOrder || 0);
      if (oa !== ob) return oa - ob;
      return String(a.title || '').localeCompare(String(b.title || ''), 'ar');
    });
  }

  function sortSubcategories(list) {
    return list.slice().sort(function (a, b) {
      var oa = Number(a.sortOrder || 0);
      var ob = Number(b.sortOrder || 0);
      if (oa !== ob) return oa - ob;
      return String(a.title || '').localeCompare(String(b.title || ''), 'ar');
    });
  }

  function sortProducts(list) {
    return list.slice().sort(function (a, b) {
      var oa = Number(a.sortOrder || 0);
      var ob = Number(b.sortOrder || 0);
      if (oa !== ob) return oa - ob;
      return String(a.name || '').localeCompare(String(b.name || ''), 'ar');
    });
  }

  function fnv1aHex(str) {
    var h1 = 0x811c9dc5;
    var h2 = 0x01000193;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= (c + (i & 255));
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16) + '_' + h2.toString(16) + '_' + str.length;
  }

  function normalizeMapError(err) {
    var code = (err && err.code) ? String(err.code) : '';
    var msg = (err && err.message) ? String(err.message) : '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    }
    if (code === 'auth/invalid-email') {
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    }
    if (code === 'auth/too-many-requests') {
      return 'محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم إعادة المحاولة.';
    }
    if (code === 'auth/network-request-failed') {
      return 'تعذر الاتصال بالشبكة. تحقق من الإنترنت وأعد المحاولة.';
    }
    if (code === 'auth/user-disabled') {
      return 'تم تعطيل هذا الحساب. راجع مسؤول النظام.';
    }
    if (code === 'permission-denied' || msg.indexOf('permission-denied') !== -1) {
      return 'تم رفض العملية: لا يملك هذا الحساب صلاحية المدير الفعالة في Firestore.';
    }
    return msg || 'حدث خطأ غير متوقع أثناء تنفيذ العملية.';
  }

  function startDataSync() {
    stopDataSync();
    if (!db || !mods) return;
    var fs = mods.fs;

    unsubData.push(fs.onSnapshot(fs.collection(db, 'categories'), function (snap) {
      var list = [];
      snap.forEach(function (d) {
        var raw = d.data() || {};
        list.push({
          id: raw.id || d.id,
          title: raw.title || '',
          showcaseTitle: raw.showcaseTitle || '',
          description: raw.description || '',
          imageUrl: raw.imageUrl || '',
          trioImages: Array.isArray(raw.trioImages) ? raw.trioImages.slice() : [],
          iconCode: raw.iconCode || 'inventory_2',
          productCount: Number(raw.productCount || 0),
          badge: raw.badge || '',
          sortOrder: Number(raw.sortOrder || 0),
          isVisible: typeof raw.isVisible === 'boolean' ? raw.isVisible : true
        });
      });
      currentDataState.categories = sortCategories(list);
      currentDataState.loaded.categories = true;
      emitData();
    }));

    unsubData.push(fs.onSnapshot(fs.collection(db, 'subcategories'), function (snap) {
      var list = [];
      snap.forEach(function (d) {
        var raw = d.data() || {};
        list.push({
          id: raw.id || d.id,
          parentCategoryId: raw.parentCategoryId || '',
          title: raw.title || '',
          description: raw.description || '',
          imageUrl: raw.imageUrl || '',
          altText: raw.altText || '',
          badge: raw.badge || '',
          sortOrder: Number(raw.sortOrder || 0),
          isVisible: typeof raw.isVisible === 'boolean' ? raw.isVisible : true
        });
      });
      currentDataState.subcategories = sortSubcategories(list);
      currentDataState.loaded.subcategories = true;
      emitData();
    }));

    unsubData.push(fs.onSnapshot(fs.collection(db, 'products'), function (snap) {
      var list = [];
      snap.forEach(function (d) {
        var raw = d.data() || {};
        var specs = {};
        if (raw.specifications && typeof raw.specifications === 'object') {
          Object.keys(raw.specifications).forEach(function (k) {
            specs[k] = String(raw.specifications[k] == null ? '' : raw.specifications[k]);
          });
        }
        list.push({
          id: raw.id || d.id,
          categoryId: raw.categoryId || '',
          subcategoryId: raw.subcategoryId || '',
          name: raw.name || '',
          code: raw.code || '',
          shortDescription: raw.shortDescription || '',
          detailedDescription: raw.detailedDescription || '',
          imageUrl: raw.imageUrl || '',
          galleryImages: Array.isArray(raw.galleryImages) ? raw.galleryImages.slice() : [],
          specifications: specs,
          variantGroups: Array.isArray(raw.variantGroups) ? raw.variantGroups : undefined,
          isFeatured: Boolean(raw.isFeatured),
          badge: raw.badge || '',
          sortOrder: Number(raw.sortOrder || 0)
        });
      });
      currentDataState.products = sortProducts(list);
      currentDataState.loaded.products = true;
      emitData();
    }));

    unsubData.push(fs.onSnapshot(fs.doc(db, 'site_content', 'global'), function (docSnap) {
      var data = docSnap.exists() ? (docSnap.data() || {}) : {};
      var texts = {};
      if (data.texts && typeof data.texts === 'object') {
        Object.keys(data.texts).forEach(function (k) {
          texts[k] = String(data.texts[k] == null ? '' : data.texts[k]);
        });
      }
      var media = {};
      if (data.media && typeof data.media === 'object') {
        Object.keys(data.media).forEach(function (k) {
          var v = data.media[k];
          if (v && typeof v === 'object') {
            media[k] = { url: v.url || '', alt: v.alt || '' };
          }
        });
      }
      currentDataState.siteTexts = texts;
      currentDataState.siteMedia = media;
      currentDataState.loaded.siteContent = true;
      emitData();
    }));

    unsubData.push(fs.onSnapshot(fs.doc(db, 'site_content', 'dealers'), function (docSnap) {
      var data = docSnap.exists() ? (docSnap.data() || {}) : {};
      currentDataState.dealers = Array.isArray(data.items) ? data.items.slice() : [];
      currentDataState.loaded.dealers = true;
      emitData();
    }, function () {
      currentDataState.loaded.dealers = true;
      emitData();
    }));

    unsubData.push(fs.onSnapshot(fs.doc(db, 'site_content', 'hotspots'), function (docSnap) {
      var data = docSnap.exists() ? (docSnap.data() || {}) : {};
      currentDataState.hotspotsMap = (data.items && typeof data.items === 'object') ? data.items : {};
      currentDataState.loaded.hotspots = true;
      emitData();
    }, function () {
      currentDataState.loaded.hotspots = true;
      emitData();
    }));

    var revQuery = fs.query(
      fs.collection(db, 'content_revisions'),
      fs.orderBy('editedAt', 'desc'),
      fs.limit(80)
    );
    unsubData.push(fs.onSnapshot(revQuery, function (snap) {
      var list = [];
      snap.forEach(function (d) {
        var raw = d.data() || {};
        list.push({
          id: raw.id || d.id,
          targetType: raw.targetType || 'site_text',
          targetKey: raw.targetKey || '',
          pageId: raw.pageId || 'global',
          pageName: raw.pageName || '',
          beforeValue: raw.beforeValue || '',
          afterValue: raw.afterValue || '',
          editedAt: raw.editedAt || '',
          editedBy: raw.editedBy || ''
        });
      });
      currentDataState.revisions = list;
      currentDataState.loaded.revisions = true;
      emitData();
    }, function () {
      currentDataState.loaded.revisions = true;
      emitData();
    }));
  }

  async function verifyAdminAndEmit(user) {
    if (!user) {
      stopDataSync();
      currentAuthState = { status: 'unauthenticated', email: '', uid: '', error: '' };
      emitAuth();
      return;
    }

    var targetUid = user.uid;
    var email = user.email || '';
    var authorized = false;

    try {
      var tokenResult;
      try {
        tokenResult = await mods.auth.getIdTokenResult(user, true);
      } catch (_) {
        tokenResult = await mods.auth.getIdTokenResult(user, false);
      }
      if (tokenResult && tokenResult.claims && tokenResult.claims.admin === true) {
        authorized = true;
      }
    } catch (_) {}

    if (!authorized) {
      try {
        var adminSnap = await mods.fs.getDoc(mods.fs.doc(db, 'admins', targetUid));
        if (adminSnap.exists()) {
          var ad = adminSnap.data() || {};
          if (ad.active === true && ad.role === 'admin') {
            authorized = true;
          }
        }
      } catch (_) {}
    }

    if (!auth.currentUser || auth.currentUser.uid !== targetUid) {
      return;
    }

    if (authorized) {
      currentAuthState = { status: 'authorized', email: email, uid: targetUid, error: '' };
      emitAuth();
      startDataSync();
    } else {
      stopDataSync();
      currentAuthState = {
        status: 'unauthorized',
        email: email,
        uid: targetUid,
        error: 'تم تسجيل الدخول بنجاح، ولكن هذا الحساب لا يملك صلاحية المدير المعتمدة في النظام.'
      };
      emitAuth();
    }
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async function () {
      try {
        var loaded = await Promise.all([
          import(SDK_BASE + 'firebase-app.js'),
          import(SDK_BASE + 'firebase-auth.js'),
          import(SDK_BASE + 'firebase-firestore.js')
        ]);
        mods = { app: loaded[0], auth: loaded[1], fs: loaded[2] };
        app = mods.app.getApps().length ? mods.app.getApp() : mods.app.initializeApp(FIREBASE_CONFIG);
        auth = mods.auth.getAuth(app);
        db = mods.fs.getFirestore(app);
        try {
          await mods.auth.setPersistence(auth, mods.auth.browserLocalPersistence);
        } catch (_) {}
        mods.auth.onIdTokenChanged(auth, function (user) {
          verifyAdminAndEmit(user);
        });
        return { ok: true };
      } catch (err) {
        stopDataSync();
        currentAuthState = {
          status: 'unauthenticated',
          email: '',
          uid: '',
          error: 'تعذر تحميل وحدات Firebase. يرجى التحقق من اتصال الإنترنت ثم تحديث الصفحة.'
        };
        emitAuth();
        return { ok: false, error: err };
      }
    })();
    return initPromise;
  }

  function requireReady() {
    if (!auth || !db || !mods) {
      throw new Error('خدمات Firebase غير جاهزة حالياً. تحقق من اتصال الإنترنت.');
    }
    if (currentAuthState.status !== 'authorized') {
      throw new Error('انتهت صلاحية الجلسة أو لا توجد صلاحية مدير.');
    }
  }

  function makeRevisionDoc(targetType, targetKey, pageId, pageName, beforeVal, afterVal) {
    var nowIso = new Date().toISOString();
    var rand = Math.floor(Math.random() * 10000);
    return {
      id: 'rev_' + Date.now() + '_' + rand,
      targetType: targetType,
      targetKey: targetKey,
      pageId: pageId,
      pageName: pageName,
      beforeValue: beforeVal == null ? '' : String(beforeVal),
      afterValue: afterVal == null ? '' : String(afterVal),
      editedAt: nowIso,
      editedBy: currentAuthState.email || currentAuthState.uid || 'admin'
    };
  }

  async function encodeMediaToChunks(colRef, prefix, idPrefix, rawVal) {
    var value = (rawVal || '').trim();
    if (!value) return '';
    if (
      value.indexOf('assets/') === 0 ||
      value.indexOf('http://') === 0 ||
      value.indexOf('https://') === 0 ||
      value.indexOf('fs_media://') === 0 ||
      value.indexOf('sc_media://') === 0
    ) {
      return value;
    }

    var chunkId = idPrefix + '_' + fnv1aHex(value);
    var fs = mods.fs;

    if (value.length <= CHUNK_LIMIT) {
      await fs.setDoc(fs.doc(colRef, chunkId), { data: value });
    } else {
      var partIds = [];
      for (var i = 0, idx = 0; i < value.length; i += CHUNK_LIMIT, idx++) {
        var partId = chunkId + '__part_' + idx;
        partIds.push(partId);
        await fs.setDoc(fs.doc(colRef, partId), {
          partOf: chunkId,
          index: idx,
          data: value.slice(i, i + CHUNK_LIMIT)
        });
      }
      await fs.setDoc(fs.doc(colRef, chunkId), {
        parts: partIds,
        totalLength: value.length
      });
    }

    mediaPreviewCache[prefix + chunkId] = value;
    return prefix + chunkId;
  }

  async function saveCategory(catInput, isNew) {
    requireReady();
    var fs = mods.fs;
    var existing = isNew ? null : currentDataState.categories.find(function (c) { return c.id === catInput.id; });
    var catId = (catInput.id || '').trim() || ('cat_' + Date.now());
    var docData = {
      id: catId,
      title: String(catInput.title || '').trim(),
      showcaseTitle: String(catInput.showcaseTitle || '').trim(),
      description: String(catInput.description || ''),
      imageUrl: String(catInput.imageUrl || '').trim(),
      trioImages: Array.isArray(catInput.trioImages) ? catInput.trioImages : [],
      iconCode: String(catInput.iconCode || 'inventory_2').trim(),
      productCount: Number(catInput.productCount != null ? catInput.productCount : (existing ? existing.productCount : 0)),
      badge: String(catInput.badge || '').trim(),
      sortOrder: Number(catInput.sortOrder || 0),
      isVisible: Boolean(catInput.isVisible)
    };

    var batch = fs.writeBatch(db);
    batch.set(fs.doc(db, 'categories', catId), docData, { merge: true });
    var rev = makeRevisionDoc(
      'category',
      catId,
      'categories',
      'إدارة الأقسام الرئيسية',
      existing ? JSON.stringify(existing) : '',
      JSON.stringify(docData)
    );
    batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    await batch.commit();
    return catId;
  }

  async function deleteCategory(catId) {
    requireReady();
    var fs = mods.fs;
    var existing = currentDataState.categories.find(function (c) { return c.id === catId; });
    var linkedSubs = currentDataState.subcategories.filter(function (s) { return s.parentCategoryId === catId; });
    var linkedProds = currentDataState.products.filter(function (p) { return p.categoryId === catId; });

    for (var i = 0; i < linkedProds.length; i++) {
      var chunksSnap = await fs.getDocs(fs.collection(db, 'products', linkedProds[i].id, 'media_chunks'));
      var chunkDeletes = [];
      chunksSnap.forEach(function (d) { chunkDeletes.push(fs.deleteDoc(d.ref)); });
      if (chunkDeletes.length) await Promise.all(chunkDeletes);
    }

    var batch = fs.writeBatch(db);
    batch.delete(fs.doc(db, 'categories', catId));
    linkedSubs.forEach(function (s) { batch.delete(fs.doc(db, 'subcategories', s.id)); });
    linkedProds.forEach(function (p) { batch.delete(fs.doc(db, 'products', p.id)); });
    if (existing) {
      var rev = makeRevisionDoc(
        'category',
        catId,
        'categories',
        'حذف قسم رئيسي',
        JSON.stringify(existing),
        ''
      );
      batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    }
    await batch.commit();
  }

  async function saveSubcategory(subInput, isNew) {
    requireReady();
    var fs = mods.fs;
    var existing = isNew ? null : currentDataState.subcategories.find(function (s) { return s.id === subInput.id; });
    var subId = (subInput.id || '').trim() || ('sub_' + Date.now());
    var docData = {
      id: subId,
      parentCategoryId: String(subInput.parentCategoryId || '').trim(),
      title: String(subInput.title || '').trim(),
      description: String(subInput.description || ''),
      imageUrl: String(subInput.imageUrl || '').trim(),
      altText: String(subInput.altText || '').trim(),
      badge: String(subInput.badge || '').trim(),
      sortOrder: Number(subInput.sortOrder || 0),
      isVisible: Boolean(subInput.isVisible)
    };

    var batch = fs.writeBatch(db);
    batch.set(fs.doc(db, 'subcategories', subId), docData, { merge: true });

    if (existing && existing.parentCategoryId && existing.parentCategoryId !== docData.parentCategoryId) {
      var movedProds = currentDataState.products.filter(function (p) { return p.subcategoryId === subId; });
      movedProds.forEach(function (p) {
        batch.set(fs.doc(db, 'products', p.id), { categoryId: docData.parentCategoryId }, { merge: true });
      });
      var oldCat = currentDataState.categories.find(function (c) { return c.id === existing.parentCategoryId; });
      var newCat = currentDataState.categories.find(function (c) { return c.id === docData.parentCategoryId; });
      if (oldCat) {
        batch.set(fs.doc(db, 'categories', oldCat.id), {
          productCount: Math.max(0, Number(oldCat.productCount || 0) - movedProds.length)
        }, { merge: true });
      }
      if (newCat) {
        batch.set(fs.doc(db, 'categories', newCat.id), {
          productCount: Number(newCat.productCount || 0) + movedProds.length
        }, { merge: true });
      }
    }

    var rev = makeRevisionDoc(
      'subcategory',
      subId,
      'subcategories',
      'إدارة الأقسام الفرعية',
      existing ? JSON.stringify(existing) : '',
      JSON.stringify(docData)
    );
    batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    await batch.commit();
    return subId;
  }

  async function deleteSubcategory(subId) {
    requireReady();
    var fs = mods.fs;
    var existing = currentDataState.subcategories.find(function (s) { return s.id === subId; });
    var detached = currentDataState.products.filter(function (p) { return p.subcategoryId === subId; });
    var batch = fs.writeBatch(db);
    batch.delete(fs.doc(db, 'subcategories', subId));
    detached.forEach(function (p) {
      batch.set(fs.doc(db, 'products', p.id), { subcategoryId: '' }, { merge: true });
    });
    if (existing) {
      var rev = makeRevisionDoc(
        'subcategory',
        subId,
        'subcategories',
        'حذف قسم فرعي',
        JSON.stringify(existing),
        ''
      );
      batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    }
    await batch.commit();
  }

  async function saveProduct(prodInput, isNew) {
    requireReady();
    var fs = mods.fs;
    var existing = isNew ? null : currentDataState.products.find(function (p) { return p.id === prodInput.id; });
    var prodId = (prodInput.id || '').trim() || ('prod_' + Date.now());
    var chunksCol = fs.collection(db, 'products', prodId, 'media_chunks');

    var cloudMain = await encodeMediaToChunks(chunksCol, 'fs_media://', 'p', prodInput.imageUrl);
    var gallery = Array.isArray(prodInput.galleryImages) ? prodInput.galleryImages : [];
    var cloudGallery = [];
    for (var i = 0; i < gallery.length; i++) {
      var encoded = await encodeMediaToChunks(chunksCol, 'fs_media://', 'p', gallery[i]);
      if (encoded) cloudGallery.push(encoded);
    }

    if (!cloudMain && cloudGallery.length) {
      cloudMain = cloudGallery[0];
    }

    var docData = {
      id: prodId,
      categoryId: String(prodInput.categoryId || '').trim(),
      subcategoryId: String(prodInput.subcategoryId || '').trim(),
      name: String(prodInput.name || '').trim(),
      code: String(prodInput.code || '').trim(),
      shortDescription: String(prodInput.shortDescription || ''),
      detailedDescription: String(prodInput.detailedDescription || ''),
      imageUrl: cloudMain,
      galleryImages: cloudGallery,
      specifications: prodInput.specifications || {},
      isFeatured: Boolean(prodInput.isFeatured),
      badge: String(prodInput.badge || '').trim(),
      sortOrder: Number(prodInput.sortOrder || 0)
    };
    if (Array.isArray(prodInput.variantGroups)) {
      docData.variantGroups = prodInput.variantGroups;
    }

    var batch = fs.writeBatch(db);
    batch.set(fs.doc(db, 'products', prodId), docData, { merge: !isNew });

    if (isNew) {
      var targetCat = currentDataState.categories.find(function (c) { return c.id === docData.categoryId; });
      if (targetCat) {
        batch.set(fs.doc(db, 'categories', targetCat.id), {
          productCount: Number(targetCat.productCount || 0) + 1
        }, { merge: true });
      }
    } else if (existing && existing.categoryId !== docData.categoryId) {
      var oldCat = currentDataState.categories.find(function (c) { return c.id === existing.categoryId; });
      var newCat = currentDataState.categories.find(function (c) { return c.id === docData.categoryId; });
      if (oldCat) {
        batch.set(fs.doc(db, 'categories', oldCat.id), {
          productCount: Math.max(0, Number(oldCat.productCount || 0) - 1)
        }, { merge: true });
      }
      if (newCat) {
        batch.set(fs.doc(db, 'categories', newCat.id), {
          productCount: Number(newCat.productCount || 0) + 1
        }, { merge: true });
      }
    }

    var rev = makeRevisionDoc(
      'product',
      prodId,
      docData.categoryId || 'products',
      'إدارة المنتجات',
      existing ? existing.name : '',
      docData.name
    );
    batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    await batch.commit();
    return prodId;
  }

  async function deleteProduct(prod) {
    requireReady();
    var fs = mods.fs;
    var chunksSnap = await fs.getDocs(fs.collection(db, 'products', prod.id, 'media_chunks'));
    var deletes = [];
    chunksSnap.forEach(function (d) { deletes.push(fs.deleteDoc(d.ref)); });
    if (deletes.length) await Promise.all(deletes);

    var batch = fs.writeBatch(db);
    batch.delete(fs.doc(db, 'products', prod.id));
    var cat = currentDataState.categories.find(function (c) { return c.id === prod.categoryId; });
    if (cat) {
      batch.set(fs.doc(db, 'categories', cat.id), {
        productCount: Math.max(0, Number(cat.productCount || 0) - 1)
      }, { merge: true });
    }
    var rev = makeRevisionDoc(
      'product',
      prod.id,
      prod.categoryId || 'products',
      'حذف منتج',
      prod.name,
      ''
    );
    batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    await batch.commit();
  }

  async function saveSiteTexts(pageId, pageTitle, updatesMap) {
    requireReady();
    var fs = mods.fs;
    var keys = Object.keys(updatesMap);
    if (!keys.length) return;

    var nextTexts = Object.assign({}, currentDataState.siteTexts);
    var batch = fs.writeBatch(db);

    keys.forEach(function (k) {
      var prev = nextTexts[k] != null ? nextTexts[k] : '';
      var nextVal = String(updatesMap[k] == null ? '' : updatesMap[k]);
      nextTexts[k] = nextVal;
      var rev = makeRevisionDoc('site_text', k, pageId, pageTitle || pageId, prev, nextVal);
      batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    });

    batch.set(fs.doc(db, 'site_content', 'global'), {
      texts: nextTexts,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAuthState.email || 'admin'
    }, { merge: true });

    await batch.commit();
  }

  async function saveSiteMedia(key, url, alt) {
    requireReady();
    var fs = mods.fs;
    var colRef = fs.collection(db, 'site_content_media');
    var encodedUrl = await encodeMediaToChunks(colRef, 'sc_media://', 'sc', url);
    var nextMedia = Object.assign({}, currentDataState.siteMedia);
    var prev = nextMedia[key] ? nextMedia[key].url : '';
    nextMedia[key] = { url: encodedUrl, alt: String(alt || '').trim() };

    var batch = fs.writeBatch(db);
    batch.set(fs.doc(db, 'site_content', 'global'), {
      media: nextMedia,
      updatedAt: new Date().toISOString(),
      updatedBy: currentAuthState.email || 'admin'
    }, { merge: true });
    var rev = makeRevisionDoc('site_media', key, 'media', 'وسائط الموقع', prev, encodedUrl);
    batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
    await batch.commit();
  }

  async function restoreRevision(rev) {
    requireReady();
    var fs = mods.fs;
    if (rev.targetType === 'site_text') {
      var obj = {};
      obj[rev.targetKey] = rev.beforeValue || '';
      await saveSiteTexts(rev.pageId || 'global', 'استعادة من سجل التعديلات', obj);
      return;
    }
    if (rev.targetType === 'site_media') {
      var curAlt = (currentDataState.siteMedia[rev.targetKey] && currentDataState.siteMedia[rev.targetKey].alt) || '';
      await saveSiteMedia(rev.targetKey, rev.beforeValue || '', curAlt);
      return;
    }
    if ((rev.targetType === 'category' || rev.targetType === 'subcategory') && rev.beforeValue) {
      var parsed = JSON.parse(rev.beforeValue);
      if (rev.targetType === 'category') {
        await saveCategory(parsed, false);
      } else {
        await saveSubcategory(parsed, false);
      }
      return;
    }
    throw new Error('استعادة هذا النوع من السجلات غير متاحة تلقائياً.');
  }

  async function resolveChunkPreview(ref, productId) {
    if (!ref || typeof ref !== 'string') return '';
    if (ref.indexOf('data:') === 0 || ref.indexOf('http://') === 0 || ref.indexOf('https://') === 0) {
      return ref;
    }
    if (mediaPreviewCache[ref]) return mediaPreviewCache[ref];
    if (!db || !mods) return '';
    var fs = mods.fs;
    try {
      if (ref.indexOf('fs_media://') === 0 && productId) {
        var chunkId = ref.slice('fs_media://'.length);
        var snap = await fs.getDoc(fs.doc(db, 'products', productId, 'media_chunks', chunkId));
        if (!snap.exists()) return '';
        var d = snap.data() || {};
        if (d.data) {
          mediaPreviewCache[ref] = d.data;
          return d.data;
        }
      } else if (ref.indexOf('sc_media://') === 0) {
        var scId = ref.slice('sc_media://'.length);
        var scSnap = await fs.getDoc(fs.doc(db, 'site_content_media', scId));
        if (!scSnap.exists()) return '';
        var sd = scSnap.data() || {};
        if (sd.data) {
          mediaPreviewCache[ref] = sd.data;
          return sd.data;
        }
      }
    } catch (_) {}
    return '';
  }

  window.ALSADEEQ_ADMIN_FB = {
    init: init,
    subscribeAuth: function (cb) {
      authListeners.push(cb);
      cb(Object.assign({}, currentAuthState));
      return function () {
        authListeners = authListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    subscribeData: function (cb) {
      dataListeners.push(cb);
      cb(Object.assign({}, currentDataState));
      return function () {
        dataListeners = dataListeners.filter(function (fn) { return fn !== cb; });
      };
    },
    signIn: async function (email, password) {
      await init();
      if (!auth || !mods) {
        return { ok: false, error: 'تعذر الاتصال بخدمات المصادقة. تحقق من اتصال الإنترنت.' };
      }
      try {
        await mods.auth.signInWithEmailAndPassword(auth, String(email || '').trim(), String(password || ''));
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeMapError(err) };
      }
    },
    signOut: async function () {
      if (auth && mods) {
        try { await mods.auth.signOut(auth); } catch (_) {}
      }
      stopDataSync();
      currentAuthState = { status: 'unauthenticated', email: '', uid: '', error: '' };
      emitAuth();
    },
    sendResetEmail: async function (email) {
      await init();
      var trimmed = String(email || '').trim();
      if (!trimmed) {
        return { ok: false, error: 'يرجى إدخال البريد الإلكتروني أولاً.' };
      }
      if (!auth || !mods) {
        return { ok: false, error: 'تعذر الاتصال بخدمات المصادقة حالياً. تحقق من الإنترنت وأعد المحاولة.' };
      }
      try {
        await mods.auth.sendPasswordResetEmail(auth, trimmed);
        return { ok: true, message: NEUTRAL_RESET_MSG };
      } catch (err) {
        if (err && err.code === 'auth/user-not-found') {
          return { ok: true, message: NEUTRAL_RESET_MSG };
        }
        return { ok: false, error: normalizeMapError(err) };
      }
    },
    saveCategory: saveCategory,
    deleteCategory: deleteCategory,
    saveSubcategory: saveSubcategory,
    deleteSubcategory: deleteSubcategory,
    saveProduct: saveProduct,
    deleteProduct: deleteProduct,
    saveSiteTexts: saveSiteTexts,
    saveSiteMedia: saveSiteMedia,
    saveDealersList: async function (itemsList, summary) {
      requireReady();
      var fs = mods.fs;
      var prevCount = currentDataState.dealers.length;
      var batch = fs.writeBatch(db);
      batch.set(fs.doc(db, 'site_content', 'dealers'), {
        items: itemsList,
        updatedAt: new Date().toISOString(),
        updatedBy: currentAuthState.email || 'admin'
      }, { merge: true });
      var rev = makeRevisionDoc(
        'dealers',
        'site_content/dealers',
        'dealers',
        summary || 'دليل الوكلاء ونقاط البيع',
        'عدد النقاط السابق: ' + prevCount,
        'عدد النقاط الحالي: ' + itemsList.length
      );
      batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
      await batch.commit();
    },
    saveProductHotspots: async function (productId, hotspotConfig) {
      requireReady();
      var fs = mods.fs;
      var nextMap = Object.assign({}, currentDataState.hotspotsMap);
      var prev = nextMap[productId] ? JSON.stringify(nextMap[productId]) : '';
      var imgVal = hotspotConfig && hotspotConfig.imageUrl
        ? await encodeMediaToChunks(fs.collection(db, 'site_content_media'), 'sc_media://', 'hs', hotspotConfig.imageUrl)
        : '';
      if (hotspotConfig && Array.isArray(hotspotConfig.points) && hotspotConfig.points.length) {
        nextMap[productId] = {
          title: String(hotspotConfig.title || 'استكشاف المنتج من الداخل').trim(),
          imageUrl: imgVal,
          points: hotspotConfig.points
        };
      } else {
        delete nextMap[productId];
      }
      var batch = fs.writeBatch(db);
      batch.set(fs.doc(db, 'site_content', 'hotspots'), {
        items: nextMap,
        updatedAt: new Date().toISOString(),
        updatedBy: currentAuthState.email || 'admin'
      }, { merge: true });
      var rev = makeRevisionDoc(
        'hotspots',
        productId,
        'hotspots',
        'النقاط التفاعلية للمنتجات',
        prev.slice(0, 180),
        nextMap[productId] ? ('نقاط تفاعلية: ' + nextMap[productId].points.length) : 'تمت الإزالة'
      );
      batch.set(fs.doc(db, 'content_revisions', rev.id), rev);
      await batch.commit();
    },
    restoreRevision: restoreRevision,
    resolveChunkPreview: resolveChunkPreview,
    getCurrentData: function () { return currentDataState; },
    getCurrentAuth: function () { return currentAuthState; },
    mapError: normalizeMapError
  };
})();
