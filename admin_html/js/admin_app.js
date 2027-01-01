// HTML5/CSS3/JS Admin Portal Application Logic for Alsadeeq Alsayfi
(function () {
  var PUBLIC_STOREFRONT_URL = 'https://codewithmubarak.github.io/alsadeeq-alsayfi/';
  var CMS = window.ALSADEEQ_ADMIN_CMS;
  var FB = window.ALSADEEQ_ADMIN_FB;

  var state = {
    auth: { status: 'loading', email: '', uid: '', error: '' },
    data: {
      categories: [],
      subcategories: [],
      products: [],
      siteTexts: {},
      siteMedia: {},
      dealers: [],
      hotspotsMap: {},
      revisions: [],
      loaded: {}
    },
    loginMode: 'signin', // 'signin' | 'forgot'
    loginBusy: false,
    loginError: '',
    resetMessage: '',
    showPassword: false,
    emailDraft: '',
    activeTab: 0, // 0: categories, 1: products, 2: siteContent, 3: revisions
    selectedCmsPage: CMS.pages[0].id,
    cmsDrafts: {},
    cmsSearch: '',
    cmsSaving: false,
    prodSearch: '',
    prodCatFilter: '',
    prodSubFilter: '',
    modal: null
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, isError) {
    var el = document.getElementById('admin-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'admin-toast' + (isError ? ' error' : '');
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      el.hidden = true;
    }, 3600);
  }

  function closeModal() {
    state.modal = null;
    var root = document.getElementById('modal-root');
    if (root) {
      root.hidden = true;
      root.innerHTML = '';
    }
  }

  function compressImageFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('تعذر قراءة الملف المختار.')); };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () { reject(new Error('الملف المختار ليس صورة صالحة.')); };
        img.onload = function () {
          var maxDim = 1600;
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          var out = canvas.toDataURL('image/webp', 0.88);
          if (!out || out.indexOf('data:image/webp') !== 0) {
            out = canvas.toDataURL('image/jpeg', 0.88);
          }
          resolve(out);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderPreviewBox(url, productId, alt) {
    var val = String(url || '').trim();
    if (!val) {
      return '<div class="entity-thumb" style="display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748B;text-align:center;padding:4px;">بدون صورة</div>';
    }
    if (val.indexOf('data:') === 0 || val.indexOf('http://') === 0 || val.indexOf('https://') === 0) {
      return '<img class="entity-thumb" src="' + esc(val) + '" alt="' + esc(alt || '') + '">';
    }
    var shortName = val.split('/').pop();
    if (val.indexOf('fs_media://') === 0 || val.indexOf('sc_media://') === 0) {
      return '<img class="entity-thumb js-async-media" data-media-ref="' + esc(val) + '" data-product-id="' + esc(productId || '') + '" alt="' + esc(alt || '') + '" src="data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="10" fill="#EDF7F1"/><text x="32" y="37" font-size="11" font-family="sans-serif" fill="#0F6E3F" text-anchor="middle">صورة</text></svg>') + '">';
    }
    return '<div class="entity-thumb" style="display:flex;flex-direction:column;align-items:center;justify-content:center;background:#EDF7F1;color:#0F6E3F;padding:4px;text-align:center;font-size:10px;font-weight:700;overflow:hidden;" title="' + esc(val) + '"><span>محلي</span><span style="direction:ltr;max-width:56px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(shortName) + '</span></div>';
  }

  function hydrateAsyncMedia() {
    var imgs = document.querySelectorAll('.js-async-media');
    imgs.forEach(function (img) {
      var ref = img.getAttribute('data-media-ref');
      var pid = img.getAttribute('data-product-id');
      if (!ref) return;
      FB.resolveChunkPreview(ref, pid).then(function (dataUrl) {
        if (dataUrl && img.isConnected) {
          img.src = dataUrl;
        }
      });
    });
  }

  function getCategoryTitle(cid) {
    var cat = state.data.categories.find(function (c) { return c.id === cid; });
    return cat ? cat.title : cid || 'غير مصنف';
  }

  function getSubcategoryTitle(sid) {
    if (!sid) return '';
    var sub = state.data.subcategories.find(function (s) { return s.id === sid; });
    return sub ? sub.title : sid;
  }

  function renderGate() {
    var root = document.getElementById('admin-root');
    if (state.auth.status === 'loading') {
      root.innerHTML =
        '<div class="gate-shell">' +
        '  <div class="gate-card">' +
        '    <div class="spinner"></div>' +
        '    <h1>لوحة إدارة مصنع الصديق الصيفي</h1>' +
        '    <p class="gate-sub">جاري التحقق من جلسة المدير والصلاحيات المعتمدة...</p>' +
        '  </div>' +
        '</div>';
      return;
    }

    if (state.auth.status === 'unauthorized') {
      root.innerHTML =
        '<div class="gate-shell">' +
        '  <div class="gate-card">' +
        '    <div class="gate-badge-icon danger">!</div>' +
        '    <h1>حساب غير مصرح له</h1>' +
        '    <p class="gate-sub">' + esc(state.auth.error || 'لا يملك هذا الحساب صلاحيات إدارة الموقع.') + '</p>' +
        '    <div class="alert-box error" style="text-align:center;">البريد المسجل: ' + esc(state.auth.email) + '</div>' +
        '    <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px;">' +
        '      <button type="button" id="gate-signout-btn" class="btn btn-danger">تسجيل الخروج والدخول بحساب آخر</button>' +
        '      <a href="' + PUBLIC_STOREFRONT_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline">العودة إلى موقع الزوار</a>' +
        '    </div>' +
        '  </div>' +
        '</div>';
      document.getElementById('gate-signout-btn').addEventListener('click', function () {
        FB.signOut();
      });
      return;
    }

    var errMsg = state.loginError || state.auth.error || '';
    if (state.loginMode === 'forgot') {
      root.innerHTML =
        '<div class="gate-shell">' +
        '  <form id="forgot-form" class="gate-card" novalidate>' +
        '    <div class="gate-badge-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg></div>' +
        '    <h1>استعادة كلمة مرور المدير</h1>' +
        '    <p class="gate-sub">أدخل البريد الإلكتروني المعتمد لحساب الإدارة لإرسال رابط إعادة التعيين.</p>' +
        (errMsg ? '<div class="alert-box error">' + esc(errMsg) + '</div>' : '') +
        (state.resetMessage ? '<div class="alert-box info">' + esc(state.resetMessage) + '</div>' : '') +
        '    <div class="form-field">' +
        '      <label for="reset-email">البريد الإلكتروني</label>' +
        '      <input id="reset-email" class="form-input" type="email" dir="ltr" autocomplete="email" placeholder="admin@example.com" value="' + esc(state.emailDraft) + '" required>' +
        '    </div>' +
        '    <button type="submit" class="btn btn-primary" style="width:100%;" ' + (state.loginBusy ? 'disabled' : '') + '>' +
               (state.loginBusy ? 'جاري الإرسال...' : 'إرسال رابط الاستعادة') +
        '    </button>' +
        '    <div style="margin-top:14px;">' +
        '      <button type="button" id="back-to-signin-btn" class="link-btn">العودة إلى تسجيل الدخول</button>' +
        '    </div>' +
        '  </form>' +
        '</div>';

      document.getElementById('back-to-signin-btn').addEventListener('click', function () {
        state.loginMode = 'signin';
        state.loginError = '';
        state.resetMessage = '';
        renderApp();
      });

      document.getElementById('forgot-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        if (state.loginBusy) return;
        var emailVal = (document.getElementById('reset-email').value || '').trim();
        state.emailDraft = emailVal;
        if (!emailVal || emailVal.indexOf('@') === -1) {
          state.loginError = 'يرجى إدخال بريد إلكتروني صحيح.';
          renderApp();
          return;
        }
        state.loginBusy = true;
        state.loginError = '';
        state.resetMessage = '';
        renderApp();
        var res = await FB.sendResetEmail(emailVal);
        state.loginBusy = false;
        if (res.ok) {
          state.resetMessage = res.message;
        } else {
          state.loginError = res.error;
        }
        renderApp();
      });
      return;
    }

    root.innerHTML =
      '<div class="gate-shell">' +
      '  <form id="login-form" class="gate-card" novalidate>' +
      '    <div class="gate-badge-icon"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>' +
      '    <h1>لوحة إدارة مصنع الصديق الصيفي</h1>' +
      '    <p class="gate-sub">تسجيل الدخول خاص بمدير النظام لتعديل الأقسام والمنتجات ومحتوى الموقع.</p>' +
      (errMsg ? '<div id="login-error-box" class="alert-box error">' + esc(errMsg) + '</div>' : '') +
      '    <div class="form-field">' +
      '      <label for="login-email">البريد الإلكتروني</label>' +
      '      <input id="login-email" class="form-input" type="email" dir="ltr" autocomplete="email" placeholder="admin@example.com" value="' + esc(state.emailDraft) + '" required>' +
      '    </div>' +
      '    <div class="form-field">' +
      '      <label for="login-password">كلمة المرور</label>' +
      '      <div class="input-wrap">' +
      '        <input id="login-password" class="form-input" type="' + (state.showPassword ? 'text' : 'password') + '" dir="ltr" autocomplete="current-password" placeholder="••••••••" required>' +
      '        <button type="button" id="toggle-pw-btn" class="pw-toggle" aria-label="إظهار أو إخفاء كلمة المرور">' + (state.showPassword ? 'إخفاء' : 'إظهار') + '</button>' +
      '      </div>' +
      '    </div>' +
      '    <div style="text-align:left;margin-bottom:14px;">' +
      '      <button type="button" id="forgot-pw-btn" class="link-btn">نسيت كلمة المرور؟</button>' +
      '    </div>' +
      '    <button type="submit" id="login-submit-btn" class="btn btn-primary" style="width:100%;" ' + (state.loginBusy ? 'disabled' : '') + '>' +
             (state.loginBusy ? 'جاري التحقق والدخول...' : 'دخول إلى لوحة الإدارة') +
      '    </button>' +
      '    <div style="margin-top:16px;">' +
      '      <a href="' + PUBLIC_STOREFRONT_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm" style="width:100%;">فتح موقع الزوار العام</a>' +
      '    </div>' +
      '  </form>' +
      '</div>';

    document.getElementById('toggle-pw-btn').addEventListener('click', function () {
      var pwEl = document.getElementById('login-password');
      var curVal = pwEl ? pwEl.value : '';
      state.emailDraft = (document.getElementById('login-email').value || '').trim();
      state.showPassword = !state.showPassword;
      renderApp();
      var nextPw = document.getElementById('login-password');
      if (nextPw) {
        nextPw.value = curVal;
        nextPw.focus();
      }
    });

    document.getElementById('forgot-pw-btn').addEventListener('click', function () {
      state.emailDraft = (document.getElementById('login-email').value || '').trim();
      state.loginMode = 'forgot';
      state.loginError = '';
      state.resetMessage = '';
      renderApp();
    });

    document.getElementById('login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      if (state.loginBusy) return;
      var emailVal = (document.getElementById('login-email').value || '').trim();
      var pwVal = document.getElementById('login-password').value || '';
      state.emailDraft = emailVal;

      if (!emailVal || emailVal.indexOf('@') === -1) {
        state.loginError = 'يرجى إدخال البريد الإلكتروني للمدير بشكل صحيح.';
        renderApp();
        return;
      }
      if (!pwVal) {
        state.loginError = 'يرجى إدخال كلمة المرور.';
        renderApp();
        return;
      }

      state.loginBusy = true;
      state.loginError = '';
      renderApp();
      var res = await FB.signIn(emailVal, pwVal);
      state.loginBusy = false;
      if (!res.ok) {
        state.loginError = res.error;
        renderApp();
      }
    });
  }

  function renderCategoriesTab() {
    var cats = state.data.categories;
    var subs = state.data.subcategories;

    var catCards = cats.map(function (c) {
      var countSubs = subs.filter(function (s) { return s.parentCategoryId === c.id; }).length;
      return (
        '<div class="entity-card">' +
        '  <div class="entity-top">' +
             renderPreviewBox(c.imageUrl, '', c.title) +
        '    <div class="entity-meta">' +
        '      <h4>' + esc(c.title) + '</h4>' +
        '      <p>الترتيب: ' + esc(c.sortOrder) + ' • المعرف: ' + esc(c.id) + '</p>' +
        '      <div class="badge-row" style="margin-top:6px;">' +
        '        <span class="pill green">' + esc(c.productCount) + ' منتجات</span>' +
        '        <span class="pill">' + countSubs + ' فرعية</span>' +
        '        <span class="pill ' + (c.isVisible ? 'green' : 'red') + '">' + (c.isVisible ? 'ظاهر' : 'مخفي') + '</span>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-cat" data-id="' + esc(c.id) + '">تعديل القسم</button>' +
        '    <button type="button" class="btn btn-danger-outline btn-sm js-del-cat" data-id="' + esc(c.id) + '">حذف</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    var subCards = subs.map(function (s) {
      return (
        '<div class="entity-card">' +
        '  <div class="entity-top">' +
             renderPreviewBox(s.imageUrl, '', s.title) +
        '    <div class="entity-meta">' +
        '      <h4>' + esc(s.title) + '</h4>' +
        '      <p>يتبع: ' + esc(getCategoryTitle(s.parentCategoryId)) + ' • الترتيب: ' + esc(s.sortOrder) + '</p>' +
        '      <div class="badge-row" style="margin-top:6px;">' +
        (s.badge ? '<span class="pill">' + esc(s.badge) + '</span>' : '') +
        '        <span class="pill ' + (s.isVisible ? 'green' : 'red') + '">' + (s.isVisible ? 'ظاهر' : 'مخفي') + '</span>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-sub" data-id="' + esc(s.id) + '">تعديل / نقل</button>' +
        '    <button type="button" class="btn btn-danger-outline btn-sm js-del-sub" data-id="' + esc(s.id) + '">حذف</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="panel-card">' +
      '  <div class="panel-head">' +
      '    <h2>الأقسام الرئيسية (' + cats.length + ')</h2>' +
      '    <button type="button" id="add-cat-btn" class="btn btn-primary btn-sm">+ إضافة قسم رئيسي</button>' +
      '  </div>' +
      '  <div class="item-grid">' + (catCards || '<p class="gate-sub">لا توجد أقسام رئيسية مسجلة.</p>') + '</div>' +
      '</div>' +
      '<div class="panel-card">' +
      '  <div class="panel-head">' +
      '    <h2>الأقسام الفرعية (' + subs.length + ')</h2>' +
      '    <button type="button" id="add-sub-btn" class="btn btn-primary btn-sm">+ إضافة قسم فرعي</button>' +
      '  </div>' +
      '  <div class="item-grid">' + (subCards || '<p class="gate-sub">لا توجد أقسام فرعية مسجلة حالياً.</p>') + '</div>' +
      '</div>'
    );
  }

  function renderProductsTab() {
    var cats = state.data.categories;
    var q = state.prodSearch.trim().toLowerCase();
    var filtered = state.data.products.filter(function (p) {
      if (state.prodCatFilter && p.categoryId !== state.prodCatFilter) return false;
      if (state.prodSubFilter && p.subcategoryId !== state.prodSubFilter) return false;
      if (q) {
        var hay = (p.name + ' ' + p.code + ' ' + p.shortDescription + ' ' + p.id).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var subOptions = state.data.subcategories.filter(function (s) {
      return !state.prodCatFilter || s.parentCategoryId === state.prodCatFilter;
    });

    var cards = filtered.map(function (p) {
      var specsCount = Object.keys(p.specifications || {}).length;
      var galCount = Array.isArray(p.galleryImages) ? p.galleryImages.length : 0;
      return (
        '<div class="entity-card">' +
        '  <div class="entity-top">' +
             renderPreviewBox(p.imageUrl, p.id, p.name) +
        '    <div class="entity-meta">' +
        '      <h4>' + esc(p.name) + '</h4>' +
        '      <p>' + esc(getCategoryTitle(p.categoryId)) + (p.subcategoryId ? ' / ' + esc(getSubcategoryTitle(p.subcategoryId)) : '') + '</p>' +
        '      <div class="badge-row" style="margin-top:6px;">' +
        '        <span class="pill green">' + galCount + ' صور</span>' +
        '        <span class="pill">' + specsCount + ' مواصفات</span>' +
        (p.isFeatured ? '<span class="pill green">مميز</span>' : '') +
        (p.badge ? '<span class="pill">' + esc(p.badge) + '</span>' : '') +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-prod" data-id="' + esc(p.id) + '">تعديل المنتج والصور</button>' +
        '    <button type="button" class="btn btn-danger-outline btn-sm js-del-prod" data-id="' + esc(p.id) + '">حذف</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="panel-card">' +
      '  <div class="panel-head">' +
      '    <h2>إدارة المنتجات (' + filtered.length + ' / ' + state.data.products.length + ')</h2>' +
      '    <button type="button" id="add-prod-btn" class="btn btn-primary btn-sm">+ إضافة منتج جديد</button>' +
      '  </div>' +
      '  <div class="toolbar-row">' +
      '    <input id="prod-search-input" class="form-input" style="flex:2 1 220px;" type="search" placeholder="ابحث باسم المنتج أو الكود أو الوصف..." value="' + esc(state.prodSearch) + '">' +
      '    <select id="prod-cat-filter" class="form-select" style="flex:1 1 180px;">' +
      '      <option value="">كل الأقسام الرئيسية</option>' +
             cats.map(function (c) {
               return '<option value="' + esc(c.id) + '"' + (state.prodCatFilter === c.id ? ' selected' : '') + '>' + esc(c.title) + '</option>';
             }).join('') +
      '    </select>' +
      '    <select id="prod-sub-filter" class="form-select" style="flex:1 1 180px;">' +
      '      <option value="">كل الأقسام الفرعية</option>' +
             subOptions.map(function (s) {
               return '<option value="' + esc(s.id) + '"' + (state.prodSubFilter === s.id ? ' selected' : '') + '>' + esc(s.title) + '</option>';
             }).join('') +
      '    </select>' +
      '  </div>' +
      '  <div class="item-grid">' + (cards || '<p class="gate-sub">لا توجد منتجات مطابقة للتصفية الحالية.</p>') + '</div>' +
      '</div>'
    );
  }

  function getLiveTextVal(key) {
    if (Object.prototype.hasOwnProperty.call(state.data.siteTexts, key)) {
      return state.data.siteTexts[key];
    }
    var def = CMS.textFields.find(function (f) { return f.key === key; });
    return def ? def.defaultValue : '';
  }

  function renderSiteContentTab() {
    var activePage = CMS.pages.find(function (p) { return p.id === state.selectedCmsPage; }) || CMS.pages[0];
    var q = state.cmsSearch.trim().toLowerCase();
    var pageFields = CMS.textFields.filter(function (f) {
      if (f.pageId !== activePage.id) return false;
      if (!q) return true;
      return (f.label + ' ' + f.key + ' ' + getLiveTextVal(f.key)).toLowerCase().indexOf(q) !== -1;
    });

    var dirtyKeys = Object.keys(state.cmsDrafts).filter(function (k) {
      return state.cmsDrafts[k] !== getLiveTextVal(k);
    });

    var navHtml = CMS.pages.map(function (pg) {
      return '<button type="button" class="cms-page-btn' + (pg.id === activePage.id ? ' active' : '') + '" data-page-id="' + esc(pg.id) + '">' + esc(pg.title) + '</button>';
    }).join('');

    var fieldsHtml = pageFields.map(function (f) {
      var val = Object.prototype.hasOwnProperty.call(state.cmsDrafts, f.key) ? state.cmsDrafts[f.key] : getLiveTextVal(f.key);
      var isDirty = val !== getLiveTextVal(f.key);
      var ctrl = f.multiline
        ? '<textarea class="form-textarea js-cms-input" rows="3" data-key="' + esc(f.key) + '">' + esc(val) + '</textarea>'
        : '<input class="form-input js-cms-input" type="text" data-key="' + esc(f.key) + '" value="' + esc(val) + '">';
      return (
        '<div class="cms-field-card" style="' + (isDirty ? 'border-color:#0F6E3F;background:#F3FBF6;' : '') + '">' +
        '  <div class="cms-field-head">' +
        '    <label>' + esc(f.label) + (isDirty ? ' <span class="pill green">معدّل</span>' : '') + '</label>' +
        '    <div style="display:flex;align-items:center;gap:8px;">' +
        '      <span class="cms-key-tag">' + esc(f.key) + '</span>' +
        '      <button type="button" class="link-btn js-cms-reset-default" data-key="' + esc(f.key) + '" data-default="' + esc(f.defaultValue) + '">الافتراضي</button>' +
        '    </div>' +
        '  </div>' +
             ctrl +
        '</div>'
      );
    }).join('');

    var mediaHtml = CMS.mediaSlots.map(function (m) {
      var liveMedia = state.data.siteMedia[m.key] || { url: m.defaultUrl, alt: m.defaultAlt };
      return (
        '<div class="entity-card">' +
        '  <div class="entity-top">' +
             renderPreviewBox(liveMedia.url || m.defaultUrl, '', liveMedia.alt || m.label) +
        '    <div class="entity-meta">' +
        '      <h4>' + esc(m.label) + '</h4>' +
        '      <p>المفتاح: ' + esc(m.key) + '</p>' +
        '    </div>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-site-media" data-key="' + esc(m.key) + '">تعديل / رفع الصورة</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="cms-layout">' +
      '  <aside class="cms-pages-nav">' + navHtml + '</aside>' +
      '  <div>' +
      '    <div class="panel-card">' +
      '      <div class="panel-head">' +
      '        <div>' +
      '          <h2>' + esc(activePage.title) + '</h2>' +
      '          <p class="gate-sub" style="margin:4px 0 0;">' + esc(activePage.description) + '</p>' +
      '        </div>' +
      '        <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      (dirtyKeys.length ? '<button type="button" id="cms-discard-btn" class="btn btn-ghost btn-sm">إلغاء التغييرات (' + dirtyKeys.length + ')</button>' : '') +
      '          <button type="button" id="cms-save-btn" class="btn btn-primary btn-sm" ' + (state.cmsSaving || !dirtyKeys.length ? 'disabled' : '') + '>' +
                   (state.cmsSaving ? 'جاري الحفظ...' : 'حفظ التعديلات (' + dirtyKeys.length + ')') +
      '          </button>' +
      '        </div>' +
      '      </div>' +
      '      <div class="toolbar-row">' +
      '        <input id="cms-search-input" class="form-input" type="search" placeholder="ابحث داخل حقول هذا القسم..." value="' + esc(state.cmsSearch) + '">' +
      '      </div>' +
             (fieldsHtml || '<p class="gate-sub">لا توجد حقول مطابقة للبحث.</p>') +
      '    </div>' +
      '    <div class="panel-card">' +
      '      <div class="panel-head"><h2>صور وشعارات الموقع الأساسية</h2></div>' +
      '      <div class="item-grid">' + mediaHtml + '</div>' +
      '    </div>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderRevisionsTab() {
    var revs = state.data.revisions;
    var rows = revs.map(function (r) {
      var restorable = r.targetType === 'site_text' || r.targetType === 'site_media' || (r.beforeValue && (r.targetType === 'category' || r.targetType === 'subcategory'));
      return (
        '<div class="entity-card">' +
        '  <div class="entity-meta">' +
        '    <div class="badge-row" style="margin-bottom:6px;">' +
        '      <span class="pill green">' + esc(r.pageName || r.pageId) + '</span>' +
        '      <span class="pill">' + esc(r.targetType) + '</span>' +
        '      <span class="cms-key-tag">' + esc(r.targetKey) + '</span>' +
        '    </div>' +
        '    <p><strong>بواسطة:</strong> ' + esc(r.editedBy) + ' • <strong>التاريخ:</strong> ' + esc((r.editedAt || '').slice(0, 19).replace('T', ' ')) + '</p>' +
        '    <p style="margin-top:4px;"><strong>السابق:</strong> ' + esc((r.beforeValue || '—').slice(0, 140)) + '</p>' +
        '    <p><strong>الجديد:</strong> ' + esc((r.afterValue || '—').slice(0, 140)) + '</p>' +
        '  </div>' +
        (restorable
          ? '<div class="entity-actions"><button type="button" class="btn btn-outline btn-sm js-restore-rev" data-id="' + esc(r.id) + '">استعادة القيمة السابقة</button></div>'
          : '') +
        '</div>'
      );
    }).join('');

    return (
      '<div class="panel-card">' +
      '  <div class="panel-head"><h2>سجل التعديلات والمراجعة (' + revs.length + ')</h2></div>' +
      '  <div class="item-grid">' + (rows || '<p class="gate-sub">لا توجد تعديلات مسجلة بعد.</p>') + '</div>' +
      '</div>'
    );
  }

  function renderDealersTab() {
    var dealers = state.data.dealers || [];
    var cards = dealers.map(function (d, idx) {
      return (
        '<div class="entity-card">' +
        '  <div class="entity-meta">' +
        '    <div class="badge-row" style="margin-bottom:6px;">' +
        '      <span class="pill green">' + esc(d.governorate || '') + '</span>' +
        (d.district ? '<span class="pill">' + esc(d.district) + '</span>' : '') +
        '      <span class="pill ' + (d.isVisible !== false ? 'green' : 'red') + '">' + (d.isVisible !== false ? 'ظاهر' : 'مخفي') + '</span>' +
        '    </div>' +
        '    <h4>' + esc(d.name) + '</h4>' +
        '    <p>الهاتف: ' + esc(d.phone || '—') + (d.address ? ' • ' + esc(d.address) : '') + '</p>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-dealer" data-idx="' + idx + '">تعديل</button>' +
        '    <button type="button" class="btn btn-danger-outline btn-sm js-del-dealer" data-idx="' + idx + '">حذف</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');
    return (
      '<div class="panel-card">' +
      '  <div class="panel-head">' +
      '    <div><h2>إدارة الوكلاء ونقاط البيع (' + dealers.length + ')</h2><p class="gate-sub" style="margin:4px 0 0;">تظهر نقاط البيع المفعّلة مباشرة في صفحة «أين تجد منتجاتنا؟» للزوار.</p></div>' +
      '    <button type="button" id="add-dealer-btn" class="btn btn-primary btn-sm">+ إضافة وكيل / نقطة بيع</button>' +
      '  </div>' +
      '  <div class="item-grid">' + (cards || '<p class="gate-sub">لا توجد نقاط بيع مسجلة حالياً. اضغط «إضافة وكيل / نقطة بيع» لإضافة وكيل حقيقي معتمد.</p>') + '</div>' +
      '</div>'
    );
  }

  function renderHotspotsTab() {
    var prods = state.data.products || [];
    var hsMap = state.data.hotspotsMap || {};
    var cards = prods.map(function (p) {
      var custom = hsMap[p.id];
      var ptCount = custom && Array.isArray(custom.points) ? custom.points.length : 0;
      return (
        '<div class="entity-card">' +
        '  <div class="entity-top">' +
             renderPreviewBox((custom && custom.imageUrl) || p.imageUrl, p.id, p.name) +
        '    <div class="entity-meta">' +
        '      <h4>' + esc(p.name) + '</h4>' +
        '      <p>' + esc(getCategoryTitle(p.categoryId)) + '</p>' +
        '      <div class="badge-row" style="margin-top:6px;">' +
        '        <span class="pill ' + (ptCount ? 'green' : '') + '">' + (ptCount ? ('مخصّص: ' + ptCount + ' نقاط') : 'إعداد المصنع الافتراضي') + '</span>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '  <div class="entity-actions">' +
        '    <button type="button" class="btn btn-outline btn-sm js-edit-hotspots" data-id="' + esc(p.id) + '">تعديل النقاط التفاعلية والصورة</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');
    return (
      '<div class="panel-card">' +
      '  <div class="panel-head"><div><h2>النقاط التفاعلية داخل صور المنتجات (+)</h2><p class="gate-sub" style="margin:4px 0 0;">عدّل الصورة الداخلية ونقاط الشرح التفاعلية لأي منتج.</p></div></div>' +
      '  <div class="item-grid">' + (cards || '<p class="gate-sub">لا توجد منتجات محملة بعد.</p>') + '</div>' +
      '</div>'
    );
  }

  function renderDashboard() {
    var root = document.getElementById('admin-root');
    var tabHtml = '';
    if (state.activeTab === 0) tabHtml = renderCategoriesTab();
    else if (state.activeTab === 1) tabHtml = renderProductsTab();
    else if (state.activeTab === 2) tabHtml = renderSiteContentTab();
    else if (state.activeTab === 3) tabHtml = renderDealersTab();
    else if (state.activeTab === 4) tabHtml = renderHotspotsTab();
    else tabHtml = renderRevisionsTab();

    root.innerHTML =
      '<div class="dash-shell">' +
      '  <header class="dash-header">' +
      '    <div class="dash-brand">' +
      '      <div class="dash-brand-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></div>' +
      '      <div>' +
      '        <h1>لوحة إدارة مصنع الصديق الصيفي</h1>' +
      '        <p>إدارة الأقسام الرئيسية والفرعية والمنتجات والصور ومحتوى الموقع عبر Firestore مباشرة</p>' +
      '      </div>' +
      '    </div>' +
      '    <div class="dash-header-actions">' +
      '      <span class="admin-email-pill">' + esc(state.auth.email) + '</span>' +
      '      <a href="' + PUBLIC_STOREFRONT_URL + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">معاينة الموقع العام</a>' +
      '      <button type="button" id="dash-signout-btn" class="btn btn-danger-outline btn-sm">تسجيل الخروج</button>' +
      '    </div>' +
      '  </header>' +
      '  <section class="stats-grid">' +
      '    <div class="stat-card"><span>الأقسام الرئيسية</span><strong>' + state.data.categories.length + '</strong></div>' +
      '    <div class="stat-card"><span>الأقسام الفرعية</span><strong>' + state.data.subcategories.length + '</strong></div>' +
      '    <div class="stat-card"><span>إجمالي المنتجات</span><strong>' + state.data.products.length + '</strong></div>' +
      '    <div class="stat-card"><span>سجل التعديلات</span><strong>' + state.data.revisions.length + '</strong></div>' +
      '  </section>' +
      '  <section class="feature-banner">' +
      '    <div>' +
      '      <h2>التحكم الشامل بالمحتوى والواتساب والصور</h2>' +
      '      <p>يمكنك تعديل نصوص الصفحات، ومواضيع استفسار الواتساب لصور المكيفات (1–11)، وتحديث الصور فوراً.</p>' +
      '    </div>' +
      '    <div class="feature-banner-actions">' +
      '      <button type="button" id="quick-cms-btn" class="btn btn-white btn-sm">تعديل النصوص والهوية</button>' +
      '      <button type="button" id="quick-wa-btn" class="btn btn-outline btn-sm" style="color:#fff;border-color:rgba(255,255,255,0.6);background:transparent;">مواضيع استفسارات واتساب</button>' +
      '    </div>' +
      '  </section>' +
      '  <nav class="tab-bar" role="tablist">' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 0 ? ' active' : '') + '" data-tab="0">الأقسام الرئيسية والفرعية</button>' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 1 ? ' active' : '') + '" data-tab="1">إدارة المنتجات</button>' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 2 ? ' active' : '') + '" data-tab="2">محتوى الموقع وواتساب</button>' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 3 ? ' active' : '') + '" data-tab="3">الوكلاء ونقاط البيع</button>' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 4 ? ' active' : '') + '" data-tab="4">النقاط التفاعلية</button>' +
      '    <button type="button" class="tab-btn' + (state.activeTab === 5 ? ' active' : '') + '" data-tab="5">سجل التعديلات</button>' +
      '  </nav>' +
      '  <main>' + tabHtml + '</main>' +
      '</div>';

    bindDashboardEvents();
    hydrateAsyncMedia();
  }

  function openCategoryModal(existing) {
    var isNew = !existing;
    var cat = existing ? Object.assign({}, existing) : {
      id: '',
      title: '',
      showcaseTitle: '',
      description: '',
      imageUrl: '',
      badge: '',
      sortOrder: state.data.categories.length + 1,
      isVisible: true
    };
    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;
    modalRoot.innerHTML =
      '<div class="modal-card">' +
      '  <div class="modal-head">' +
      '    <h3>' + (isNew ? 'إضافة قسم رئيسي جديد' : 'تعديل القسم: ' + esc(cat.title)) + '</h3>' +
      '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
      '  </div>' +
      '  <form id="m-cat-form">' +
      '    <div class="form-field"><label>اسم القسم الرئيسي *</label><input id="mc-title" class="form-input" required value="' + esc(cat.title) + '"></div>' +
      '    <div class="form-field"><label>عنوان البطاقة في الرئيسية (اختياري)</label><input id="mc-showcase" class="form-input" value="' + esc(cat.showcaseTitle) + '"></div>' +
      '    <div class="form-field"><label>الوصف الكامل للقسم</label><textarea id="mc-desc" class="form-textarea" rows="4">' + esc(cat.description) + '</textarea></div>' +
      '    <div class="form-field"><label>مسار أو رابط صورة القسم</label><input id="mc-img" class="form-input" dir="ltr" value="' + esc(cat.imageUrl) + '"></div>' +
      '    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
      '      <div class="form-field"><label>الشارة (اختياري)</label><input id="mc-badge" class="form-input" value="' + esc(cat.badge) + '"></div>' +
      '      <div class="form-field"><label>الترتيب</label><input id="mc-sort" class="form-input" type="number" value="' + esc(cat.sortOrder) + '"></div>' +
      '    </div>' +
      '    <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input id="mc-vis" type="checkbox" ' + (cat.isVisible ? 'checked' : '') + '> إظهار القسم للزوار</label>' +
      '    <div class="modal-foot">' +
      '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
      '      <button type="submit" id="m-save" class="btn btn-primary">حفظ التعديلات</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('m-cat-form').onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('m-save');
      btn.disabled = true;
      try {
        await FB.saveCategory({
          id: cat.id,
          title: document.getElementById('mc-title').value,
          showcaseTitle: document.getElementById('mc-showcase').value,
          description: document.getElementById('mc-desc').value,
          imageUrl: document.getElementById('mc-img').value,
          badge: document.getElementById('mc-badge').value,
          sortOrder: Number(document.getElementById('mc-sort').value || 0),
          isVisible: document.getElementById('mc-vis').checked,
          trioImages: cat.trioImages || []
        }, isNew);
        closeModal();
        showToast('تم حفظ القسم الرئيسي بنجاح.');
      } catch (err) {
        btn.disabled = false;
        showToast(FB.mapError(err), true);
      }
    };
  }

  function openSubcategoryModal(existing) {
    var isNew = !existing;
    var cats = state.data.categories;
    var sub = existing ? Object.assign({}, existing) : {
      id: '',
      parentCategoryId: cats[0] ? cats[0].id : '',
      title: '',
      description: '',
      imageUrl: '',
      altText: '',
      badge: '',
      sortOrder: state.data.subcategories.length + 1,
      isVisible: true
    };
    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;
    modalRoot.innerHTML =
      '<div class="modal-card">' +
      '  <div class="modal-head">' +
      '    <h3>' + (isNew ? 'إضافة قسم فرعي جديد' : 'تعديل أو نقل القسم الفرعي: ' + esc(sub.title)) + '</h3>' +
      '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
      '  </div>' +
      '  <form id="m-sub-form">' +
      '    <div class="form-field"><label>القسم الرئيسي التابع له *</label>' +
      '      <select id="ms-parent" class="form-select">' +
             cats.map(function (c) {
               return '<option value="' + esc(c.id) + '"' + (sub.parentCategoryId === c.id ? ' selected' : '') + '>' + esc(c.title) + '</option>';
             }).join('') +
      '      </select>' +
      '    </div>' +
      '    <div class="form-field"><label>اسم القسم الفرعي *</label><input id="ms-title" class="form-input" required value="' + esc(sub.title) + '"></div>' +
      '    <div class="form-field"><label>وصف القسم الفرعي</label><textarea id="ms-desc" class="form-textarea" rows="3">' + esc(sub.description) + '</textarea></div>' +
      '    <div class="form-field"><label>مسار أو رابط الصورة</label><input id="ms-img" class="form-input" dir="ltr" value="' + esc(sub.imageUrl) + '"></div>' +
      '    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
      '      <div class="form-field"><label>الشارة (اختياري)</label><input id="ms-badge" class="form-input" value="' + esc(sub.badge) + '"></div>' +
      '      <div class="form-field"><label>الترتيب</label><input id="ms-sort" class="form-input" type="number" value="' + esc(sub.sortOrder) + '"></div>' +
      '    </div>' +
      '    <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input id="ms-vis" type="checkbox" ' + (sub.isVisible ? 'checked' : '') + '> إظهار القسم الفرعي للزوار</label>' +
      '    <div class="modal-foot">' +
      '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
      '      <button type="submit" id="m-save" class="btn btn-primary">حفظ التعديلات</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('m-sub-form').onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('m-save');
      btn.disabled = true;
      try {
        await FB.saveSubcategory({
          id: sub.id,
          parentCategoryId: document.getElementById('ms-parent').value,
          title: document.getElementById('ms-title').value,
          description: document.getElementById('ms-desc').value,
          imageUrl: document.getElementById('ms-img').value,
          altText: sub.altText || '',
          badge: document.getElementById('ms-badge').value,
          sortOrder: Number(document.getElementById('ms-sort').value || 0),
          isVisible: document.getElementById('ms-vis').checked
        }, isNew);
        closeModal();
        showToast('تم حفظ القسم الفرعي وتحديث ارتباطاته بنجاح.');
      } catch (err) {
        btn.disabled = false;
        showToast(FB.mapError(err), true);
      }
    };
  }

  function openProductModal(existing) {
    var isNew = !existing;
    var cats = state.data.categories;
    var prod = existing ? JSON.parse(JSON.stringify(existing)) : {
      id: '',
      categoryId: state.prodCatFilter || (cats[0] ? cats[0].id : ''),
      subcategoryId: '',
      name: '',
      code: '',
      shortDescription: '',
      detailedDescription: '',
      imageUrl: '',
      galleryImages: [],
      specifications: {},
      isFeatured: false,
      badge: '',
      sortOrder: 0
    };

    var specRows = Object.keys(prod.specifications || {}).map(function (k) {
      return { k: k, v: prod.specifications[k] };
    });
    var gallery = Array.isArray(prod.galleryImages) ? prod.galleryImages.slice() : [];
    if (!gallery.length && prod.imageUrl) gallery.push(prod.imageUrl);

    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;

    function renderModalBody() {
      var subsForCat = state.data.subcategories.filter(function (s) {
        return s.parentCategoryId === prod.categoryId;
      });
      modalRoot.innerHTML =
        '<div class="modal-card">' +
        '  <div class="modal-head">' +
        '    <h3>' + (isNew ? 'إضافة منتج جديد' : 'تعديل المنتج: ' + esc(prod.name)) + '</h3>' +
        '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
        '  </div>' +
        '  <form id="m-prod-form">' +
        '    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
        '      <div class="form-field"><label>القسم الرئيسي *</label>' +
        '        <select id="mp-cat" class="form-select">' +
                 cats.map(function (c) {
                   return '<option value="' + esc(c.id) + '"' + (prod.categoryId === c.id ? ' selected' : '') + '>' + esc(c.title) + '</option>';
                 }).join('') +
        '        </select>' +
        '      </div>' +
        '      <div class="form-field"><label>القسم الفرعي (اختياري)</label>' +
        '        <select id="mp-sub" class="form-select">' +
        '          <option value="">بدون قسم فرعي</option>' +
                   subsForCat.map(function (s) {
                     return '<option value="' + esc(s.id) + '"' + (prod.subcategoryId === s.id ? ' selected' : '') + '>' + esc(s.title) + '</option>';
                   }).join('') +
        '        </select>' +
        '      </div>' +
        '    </div>' +
        '    <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">' +
        '      <div class="form-field"><label>اسم المنتج *</label><input id="mp-name" class="form-input" required value="' + esc(prod.name) + '"></div>' +
        '      <div class="form-field"><label>كود المنتج / الموديل</label><input id="mp-code" class="form-input" value="' + esc(prod.code) + '"></div>' +
        '    </div>' +
        '    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
        '      <div class="form-field"><label>شارة المنتج (اختياري)</label><input id="mp-badge" class="form-input" value="' + esc(prod.badge) + '"></div>' +
        '      <div class="form-field"><label>ترتيب العرض</label><input id="mp-sort" class="form-input" type="number" value="' + esc(prod.sortOrder) + '"></div>' +
        '    </div>' +
        '    <div class="form-field"><label>الوصف المختصر / العبارة الرسمية في بداية المنتج</label><textarea id="mp-short" class="form-textarea" rows="2">' + esc(prod.shortDescription) + '</textarea></div>' +
        '    <div class="form-field"><label>الوصف التفصيلي والمزايا</label><textarea id="mp-detail" class="form-textarea" rows="3">' + esc(prod.detailedDescription) + '</textarea></div>' +
        '    <div class="form-field">' +
        '      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '        <label style="margin:0;">معرض صور المنتج (' + gallery.length + ')</label>' +
        '        <div style="display:flex;gap:6px;">' +
        '          <label class="btn btn-outline btn-sm" style="cursor:pointer;">+ رفع صور<input id="mp-upload" type="file" accept="image/*" multiple hidden></label>' +
        '          <button type="button" id="mp-add-url" class="btn btn-ghost btn-sm">+ رابط/مسار</button>' +
        '        </div>' +
        '      </div>' +
        '      <div id="mp-gallery-list">' +
                 gallery.map(function (g, idx) {
                   return (
                     '<div class="gallery-row-edit">' +
                       renderPreviewBox(g, prod.id, 'صورة ' + (idx + 1)) +
                     '  <input class="form-input js-gal-input" dir="ltr" data-idx="' + idx + '" value="' + esc(g) + '">' +
                     '  <div style="display:flex;gap:4px;">' +
                     '    <button type="button" class="btn btn-ghost btn-sm js-gal-up" data-idx="' + idx + '" ' + (idx === 0 ? 'disabled' : '') + '>▲</button>' +
                     '    <button type="button" class="btn btn-ghost btn-sm js-gal-down" data-idx="' + idx + '" ' + (idx === gallery.length - 1 ? 'disabled' : '') + '>▼</button>' +
                     '    <button type="button" class="btn btn-danger-outline btn-sm js-gal-del" data-idx="' + idx + '">حذف</button>' +
                     '  </div>' +
                     '</div>'
                   );
                 }).join('') +
        '      </div>' +
        '    </div>' +
        '    <div class="form-field">' +
        '      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '        <label style="margin:0;">المواصفات الفنية (' + specRows.length + ')</label>' +
        '        <button type="button" id="mp-add-spec" class="btn btn-outline btn-sm">+ إضافة مواصفة</button>' +
        '      </div>' +
        '      <div id="mp-specs-list">' +
                 specRows.map(function (sr, idx) {
                   return (
                     '<div class="spec-row-edit">' +
                     '  <input class="form-input js-spec-k" data-idx="' + idx + '" placeholder="اسم المواصفة (مثلاً: السعة)" value="' + esc(sr.k) + '">' +
                     '  <input class="form-input js-spec-v" data-idx="' + idx + '" placeholder="القيمة (مثلاً: 200 لتر)" value="' + esc(sr.v) + '">' +
                     '  <button type="button" class="btn btn-danger-outline btn-sm js-spec-del" data-idx="' + idx + '">حذف</button>' +
                     '</div>'
                   );
                 }).join('') +
        '      </div>' +
        '    </div>' +
        '    <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input id="mp-feat" type="checkbox" ' + (prod.isFeatured ? 'checked' : '') + '> منتج مميز</label>' +
        '    <div class="modal-foot">' +
        '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
        '      <button type="submit" id="m-save" class="btn btn-primary">حفظ المنتج في Firestore</button>' +
        '    </div>' +
        '  </form>' +
        '</div>';

      hydrateAsyncMedia();

      function syncDraftInputs() {
        prod.categoryId = document.getElementById('mp-cat').value;
        prod.subcategoryId = document.getElementById('mp-sub').value;
        prod.name = document.getElementById('mp-name').value;
        prod.code = document.getElementById('mp-code').value;
        prod.badge = document.getElementById('mp-badge').value;
        prod.sortOrder = Number(document.getElementById('mp-sort').value || 0);
        prod.shortDescription = document.getElementById('mp-short').value;
        prod.detailedDescription = document.getElementById('mp-detail').value;
        prod.isFeatured = document.getElementById('mp-feat').checked;
        document.querySelectorAll('.js-gal-input').forEach(function (inp) {
          gallery[Number(inp.getAttribute('data-idx'))] = inp.value;
        });
        document.querySelectorAll('.js-spec-k').forEach(function (inp) {
          specRows[Number(inp.getAttribute('data-idx'))].k = inp.value;
        });
        document.querySelectorAll('.js-spec-v').forEach(function (inp) {
          specRows[Number(inp.getAttribute('data-idx'))].v = inp.value;
        });
      }

      document.getElementById('m-close').onclick = closeModal;
      document.getElementById('m-cancel').onclick = closeModal;
      document.getElementById('mp-cat').onchange = function () {
        syncDraftInputs();
        prod.subcategoryId = '';
        renderModalBody();
      };
      document.getElementById('mp-add-url').onclick = function () {
        syncDraftInputs();
        gallery.push('');
        renderModalBody();
      };
      document.getElementById('mp-upload').onchange = async function (e) {
        var files = Array.prototype.slice.call(e.target.files || []);
        if (!files.length) return;
        syncDraftInputs();
        showToast('جاري ضغط وتجهيز ' + files.length + ' صورة...');
        try {
          for (var i = 0; i < files.length; i++) {
            var dataUrl = await compressImageFile(files[i]);
            gallery.push(dataUrl);
          }
          renderModalBody();
          showToast('تمت إضافة الصور لقائمة المعرض. اضغط حفظ لتثبيتها في Firestore.');
        } catch (err) {
          showToast(err.message || 'فشل تجهيز الصورة', true);
        }
      };
      document.querySelectorAll('.js-gal-up').forEach(function (b) {
        b.onclick = function () {
          syncDraftInputs();
          var idx = Number(b.getAttribute('data-idx'));
          if (idx > 0) {
            var tmp = gallery[idx - 1];
            gallery[idx - 1] = gallery[idx];
            gallery[idx] = tmp;
            renderModalBody();
          }
        };
      });
      document.querySelectorAll('.js-gal-down').forEach(function (b) {
        b.onclick = function () {
          syncDraftInputs();
          var idx = Number(b.getAttribute('data-idx'));
          if (idx < gallery.length - 1) {
            var tmp = gallery[idx + 1];
            gallery[idx + 1] = gallery[idx];
            gallery[idx] = tmp;
            renderModalBody();
          }
        };
      });
      document.querySelectorAll('.js-gal-del').forEach(function (b) {
        b.onclick = function () {
          syncDraftInputs();
          gallery.splice(Number(b.getAttribute('data-idx')), 1);
          renderModalBody();
        };
      });
      document.getElementById('mp-add-spec').onclick = function () {
        syncDraftInputs();
        specRows.push({ k: '', v: '' });
        renderModalBody();
      };
      document.querySelectorAll('.js-spec-del').forEach(function (b) {
        b.onclick = function () {
          syncDraftInputs();
          specRows.splice(Number(b.getAttribute('data-idx')), 1);
          renderModalBody();
        };
      });

      document.getElementById('m-prod-form').onsubmit = async function (e) {
        e.preventDefault();
        syncDraftInputs();
        var specsObj = {};
        specRows.forEach(function (r) {
          var k = String(r.k || '').trim();
          if (k) specsObj[k] = String(r.v || '').trim();
        });
        var cleanGallery = gallery.map(function (s) { return String(s || '').trim(); }).filter(Boolean);
        var btn = document.getElementById('m-save');
        btn.disabled = true;
        btn.textContent = 'جاري الحفظ...';
        try {
          await FB.saveProduct({
            id: prod.id,
            categoryId: prod.categoryId,
            subcategoryId: prod.subcategoryId,
            name: prod.name,
            code: prod.code,
            shortDescription: prod.shortDescription,
            detailedDescription: prod.detailedDescription,
            imageUrl: cleanGallery[0] || prod.imageUrl || '',
            galleryImages: cleanGallery,
            specifications: specsObj,
            variantGroups: prod.variantGroups,
            isFeatured: prod.isFeatured,
            badge: prod.badge,
            sortOrder: prod.sortOrder
          }, isNew);
          closeModal();
          showToast('تم حفظ بيانات المنتج وصوره بنجاح.');
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'حفظ المنتج في Firestore';
          showToast(FB.mapError(err), true);
        }
      };
    }

    renderModalBody();
  }

  function openSiteMediaModal(slotKey) {
    var slot = CMS.mediaSlots.find(function (m) { return m.key === slotKey; });
    if (!slot) return;
    var cur = state.data.siteMedia[slotKey] || { url: slot.defaultUrl, alt: slot.defaultAlt };
    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;
    modalRoot.innerHTML =
      '<div class="modal-card">' +
      '  <div class="modal-head">' +
      '    <h3>تحديث صورة: ' + esc(slot.label) + '</h3>' +
      '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
      '  </div>' +
      '  <form id="m-media-form">' +
      '    <div class="form-field"><label>المسار أو الرابط</label><input id="mm-url" class="form-input" dir="ltr" value="' + esc(cur.url) + '"></div>' +
      '    <div class="form-field"><label>أو رفع صورة بديلة من الجهاز</label><input id="mm-file" type="file" accept="image/*" class="form-input"></div>' +
      '    <div class="form-field"><label>النص البديل (Alt)</label><input id="mm-alt" class="form-input" value="' + esc(cur.alt) + '"></div>' +
      '    <div class="modal-foot">' +
      '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
      '      <button type="submit" id="m-save" class="btn btn-primary">حفظ الصورة</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('mm-file').onchange = async function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        var dataUrl = await compressImageFile(f);
        document.getElementById('mm-url').value = dataUrl;
        showToast('تم تجهيز الصورة. اضغط حفظ لتطبيقها.');
      } catch (err) {
        showToast(err.message, true);
      }
    };
    document.getElementById('m-media-form').onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('m-save');
      btn.disabled = true;
      try {
        await FB.saveSiteMedia(
          slotKey,
          document.getElementById('mm-url').value,
          document.getElementById('mm-alt').value
        );
        closeModal();
        showToast('تم تحديث صورة الموقع بنجاح.');
      } catch (err) {
        btn.disabled = false;
        showToast(FB.mapError(err), true);
      }
    };
  }

  function bindDashboardEvents() {
    document.getElementById('dash-signout-btn').onclick = function () {
      closeModal();
      FB.signOut();
    };
    document.getElementById('quick-cms-btn').onclick = function () {
      state.activeTab = 2;
      state.selectedCmsPage = 'identity_footer';
      renderApp();
    };
    document.getElementById('quick-wa-btn').onclick = function () {
      state.activeTab = 2;
      state.selectedCmsPage = 'whatsapp_inquiries';
      renderApp();
    };
    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.onclick = function () {
        state.activeTab = Number(btn.getAttribute('data-tab'));
        renderApp();
      };
    });

    if (state.activeTab === 0) {
      var addCat = document.getElementById('add-cat-btn');
      if (addCat) addCat.onclick = function () { openCategoryModal(null); };
      var addSub = document.getElementById('add-sub-btn');
      if (addSub) addSub.onclick = function () { openSubcategoryModal(null); };
      document.querySelectorAll('.js-edit-cat').forEach(function (b) {
        b.onclick = function () {
          var cat = state.data.categories.find(function (c) { return c.id === b.getAttribute('data-id'); });
          if (cat) openCategoryModal(cat);
        };
      });
      document.querySelectorAll('.js-del-cat').forEach(function (b) {
        b.onclick = async function () {
          var cid = b.getAttribute('data-id');
          if (!window.confirm('هل أنت متأكد من حذف هذا القسم وجميع أقسامه الفرعية ومنتجاته؟')) return;
          try {
            await FB.deleteCategory(cid);
            showToast('تم حذف القسم الرئيسي وملحقاته.');
          } catch (err) {
            showToast(FB.mapError(err), true);
          }
        };
      });
      document.querySelectorAll('.js-edit-sub').forEach(function (b) {
        b.onclick = function () {
          var sub = state.data.subcategories.find(function (s) { return s.id === b.getAttribute('data-id'); });
          if (sub) openSubcategoryModal(sub);
        };
      });
      document.querySelectorAll('.js-del-sub').forEach(function (b) {
        b.onclick = async function () {
          var sid = b.getAttribute('data-id');
          if (!window.confirm('هل تريد حذف هذا القسم الفرعي؟ (ستبقى المنتجات دون حذف ضمن القسم الرئيسي)')) return;
          try {
            await FB.deleteSubcategory(sid);
            showToast('تم حذف القسم الفرعي.');
          } catch (err) {
            showToast(FB.mapError(err), true);
          }
        };
      });
    } else if (state.activeTab === 1) {
      var addProd = document.getElementById('add-prod-btn');
      if (addProd) addProd.onclick = function () { openProductModal(null); };
      var searchEl = document.getElementById('prod-search-input');
      if (searchEl) searchEl.oninput = function (e) {
        state.prodSearch = e.target.value;
        var pos = e.target.selectionStart;
        renderApp();
        var next = document.getElementById('prod-search-input');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      };
      var catSel = document.getElementById('prod-cat-filter');
      if (catSel) catSel.onchange = function (e) {
        state.prodCatFilter = e.target.value;
        state.prodSubFilter = '';
        renderApp();
      };
      var subSel = document.getElementById('prod-sub-filter');
      if (subSel) subSel.onchange = function (e) {
        state.prodSubFilter = e.target.value;
        renderApp();
      };
      document.querySelectorAll('.js-edit-prod').forEach(function (b) {
        b.onclick = function () {
          var prod = state.data.products.find(function (p) { return p.id === b.getAttribute('data-id'); });
          if (prod) openProductModal(prod);
        };
      });
      document.querySelectorAll('.js-del-prod').forEach(function (b) {
        b.onclick = async function () {
          var prod = state.data.products.find(function (p) { return p.id === b.getAttribute('data-id'); });
          if (!prod || !window.confirm('هل أنت متأكد من حذف المنتج «' + prod.name + '» وصوره نهائياً؟')) return;
          try {
            await FB.deleteProduct(prod);
            showToast('تم حذف المنتج.');
          } catch (err) {
            showToast(FB.mapError(err), true);
          }
        };
      });
    } else if (state.activeTab === 2) {
      document.querySelectorAll('.cms-page-btn').forEach(function (b) {
        b.onclick = function () {
          state.selectedCmsPage = b.getAttribute('data-page-id');
          state.cmsSearch = '';
          renderApp();
        };
      });
      var cmsSearch = document.getElementById('cms-search-input');
      if (cmsSearch) cmsSearch.oninput = function (e) {
        state.cmsSearch = e.target.value;
        var pos = e.target.selectionStart;
        renderApp();
        var next = document.getElementById('cms-search-input');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      };
      document.querySelectorAll('.js-cms-input').forEach(function (inp) {
        inp.oninput = function (e) {
          var k = e.target.getAttribute('data-key');
          state.cmsDrafts[k] = e.target.value;
          var saveBtn = document.getElementById('cms-save-btn');
          var dirtyCount = Object.keys(state.cmsDrafts).filter(function (dk) {
            return state.cmsDrafts[dk] !== getLiveTextVal(dk);
          }).length;
          if (saveBtn) {
            saveBtn.disabled = !dirtyCount || state.cmsSaving;
            saveBtn.textContent = state.cmsSaving ? 'جاري الحفظ...' : ('حفظ التعديلات (' + dirtyCount + ')');
          }
        };
      });
      document.querySelectorAll('.js-cms-reset-default').forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-key');
          state.cmsDrafts[k] = b.getAttribute('data-default') || '';
          renderApp();
        };
      });
      var discardBtn = document.getElementById('cms-discard-btn');
      if (discardBtn) discardBtn.onclick = function () {
        state.cmsDrafts = {};
        renderApp();
      };
      var saveBtn = document.getElementById('cms-save-btn');
      if (saveBtn) saveBtn.onclick = async function () {
        var updates = {};
        Object.keys(state.cmsDrafts).forEach(function (k) {
          if (state.cmsDrafts[k] !== getLiveTextVal(k)) {
            updates[k] = state.cmsDrafts[k];
          }
        });
        if (!Object.keys(updates).length) return;
        state.cmsSaving = true;
        renderApp();
        try {
          var activePage = CMS.pages.find(function (p) { return p.id === state.selectedCmsPage; }) || CMS.pages[0];
          await FB.saveSiteTexts(activePage.id, activePage.title, updates);
          state.cmsDrafts = {};
          state.cmsSaving = false;
          showToast('تم حفظ تعديلات النصوص وتسجيلها في سجل المراجعة.');
          renderApp();
        } catch (err) {
          state.cmsSaving = false;
          showToast(FB.mapError(err), true);
          renderApp();
        }
      };
      document.querySelectorAll('.js-edit-site-media').forEach(function (b) {
        b.onclick = function () { openSiteMediaModal(b.getAttribute('data-key')); };
      });
    } else if (state.activeTab === 3) {
      var addDl = document.getElementById('add-dealer-btn');
      if (addDl) addDl.onclick = function () { openDealerModal(null, -1); };
      document.querySelectorAll('.js-edit-dealer').forEach(function (b) {
        b.onclick = function () {
          var idx = Number(b.getAttribute('data-idx'));
          var d = state.data.dealers[idx];
          if (d) openDealerModal(d, idx);
        };
      });
      document.querySelectorAll('.js-del-dealer').forEach(function (b) {
        b.onclick = async function () {
          var idx = Number(b.getAttribute('data-idx'));
          if (!window.confirm('هل تريد حذف نقطة البيع هذه؟')) return;
          var next = state.data.dealers.slice();
          next.splice(idx, 1);
          try {
            await FB.saveDealersList(next, 'حذف نقطة بيع');
            showToast('تم حذف نقطة البيع بنجاح.');
          } catch (err) {
            showToast(FB.mapError(err), true);
          }
        };
      });
    } else if (state.activeTab === 4) {
      document.querySelectorAll('.js-edit-hotspots').forEach(function (b) {
        b.onclick = function () {
          var prod = state.data.products.find(function (p) { return p.id === b.getAttribute('data-id'); });
          if (prod) openHotspotsModal(prod);
        };
      });
    } else if (state.activeTab === 5) {
      document.querySelectorAll('.js-restore-rev').forEach(function (b) {
        b.onclick = async function () {
          var rev = state.data.revisions.find(function (r) { return r.id === b.getAttribute('data-id'); });
          if (!rev || !window.confirm('هل تريد استعادة القيمة السابقة لـ «' + rev.targetKey + '»؟')) return;
          try {
            await FB.restoreRevision(rev);
            showToast('تمت استعادة القيمة السابقة بنجاح.');
          } catch (err) {
            showToast(FB.mapError(err), true);
          }
        };
      });
    }
  }

  function openDealerModal(existing, idx) {
    var dl = existing ? Object.assign({}, existing) : {
      id: 'dealer_' + Date.now(),
      name: '',
      governorate: '',
      district: '',
      phone: '',
      address: '',
      mapUrl: '',
      notes: '',
      isVisible: true
    };
    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;
    modalRoot.innerHTML =
      '<div class="modal-card">' +
      '  <div class="modal-head">' +
      '    <h3>' + (idx < 0 ? 'إضافة وكيل أو نقطة بيع' : 'تعديل: ' + esc(dl.name)) + '</h3>' +
      '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
      '  </div>' +
      '  <form id="m-dl-form">' +
      '    <div class="form-field"><label>اسم الوكيل / نقطة البيع *</label><input id="md-name" class="form-input" required value="' + esc(dl.name) + '"></div>' +
      '    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
      '      <div class="form-field"><label>المحافظة *</label><input id="md-gov" class="form-input" required value="' + esc(dl.governorate) + '"></div>' +
      '      <div class="form-field"><label>المديرية *</label><input id="md-dist" class="form-input" required value="' + esc(dl.district) + '"></div>' +
      '    </div>' +
      '    <div class="form-field"><label>رقم الهاتف / الواتساب *</label><input id="md-phone" class="form-input" dir="ltr" required value="' + esc(dl.phone) + '"></div>' +
      '    <div class="form-field"><label>العنوان التفصيلي</label><input id="md-addr" class="form-input" value="' + esc(dl.address) + '"></div>' +
      '    <div class="form-field"><label>رابط الموقع على الخريطة (Google Maps اختياري)</label><input id="md-map" class="form-input" dir="ltr" value="' + esc(dl.mapUrl) + '"></div>' +
      '    <div class="form-field"><label>ملاحظات</label><textarea id="md-notes" class="form-textarea" rows="2">' + esc(dl.notes) + '</textarea></div>' +
      '    <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer;"><input id="md-vis" type="checkbox" ' + (dl.isVisible !== false ? 'checked' : '') + '> إظهار في صفحة «أين تجد منتجاتنا؟»</label>' +
      '    <div class="modal-foot">' +
      '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
      '      <button type="submit" id="m-save" class="btn btn-primary">حفظ البيانات</button>' +
      '    </div>' +
      '  </form>' +
      '</div>';
    document.getElementById('m-close').onclick = closeModal;
    document.getElementById('m-cancel').onclick = closeModal;
    document.getElementById('m-dl-form').onsubmit = async function (e) {
      e.preventDefault();
      var btn = document.getElementById('m-save');
      btn.disabled = true;
      var nextList = state.data.dealers.slice();
      var updated = {
        id: dl.id || ('dealer_' + Date.now()),
        name: document.getElementById('md-name').value.trim(),
        governorate: document.getElementById('md-gov').value.trim(),
        district: document.getElementById('md-dist').value.trim(),
        phone: document.getElementById('md-phone').value.trim(),
        address: document.getElementById('md-addr').value.trim(),
        mapUrl: document.getElementById('md-map').value.trim(),
        notes: document.getElementById('md-notes').value.trim(),
        isVisible: document.getElementById('md-vis').checked
      };
      if (idx >= 0) nextList[idx] = updated;
      else nextList.push(updated);
      try {
        await FB.saveDealersList(nextList, idx >= 0 ? 'تعديل بيانات وكيل' : 'إضافة وكيل جديد');
        closeModal();
        showToast('تم حفظ بيانات الوكيل في Firestore بنجاح.');
      } catch (err) {
        btn.disabled = false;
        showToast(FB.mapError(err), true);
      }
    };
  }

  function openHotspotsModal(prod) {
    var existing = (state.data.hotspotsMap && state.data.hotspotsMap[prod.id]) || null;
    var cfg = existing
      ? JSON.parse(JSON.stringify(existing))
      : { title: 'استكشاف ' + prod.name + ' من الداخل', imageUrl: prod.imageUrl || '', points: [] };

    var modalRoot = document.getElementById('modal-root');
    modalRoot.hidden = false;

    function renderHsModal() {
      modalRoot.innerHTML =
        '<div class="modal-card">' +
        '  <div class="modal-head">' +
        '    <h3>النقاط التفاعلية: ' + esc(prod.name) + '</h3>' +
        '    <button type="button" id="m-close" class="btn btn-ghost btn-sm">إغلاق</button>' +
        '  </div>' +
        '  <form id="m-hs-form">' +
        '    <div class="form-field"><label>عنوان القسم التفاعلي</label><input id="mhs-title" class="form-input" value="' + esc(cfg.title) + '"></div>' +
        '    <div class="form-field"><label>مسار أو رابط الصورة الداخلية</label><input id="mhs-img" class="form-input" dir="ltr" value="' + esc(cfg.imageUrl) + '"></div>' +
        '    <div class="form-field"><label>أو رفع صورة داخلية بديلة</label><input id="mhs-file" type="file" accept="image/*" class="form-input"></div>' +
        '    <div class="form-field">' +
        '      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '        <label style="margin:0;">النقاط التفاعلية (+): (' + cfg.points.length + ')</label>' +
        '        <button type="button" id="mhs-add-pt" class="btn btn-outline btn-sm">+ إضافة نقطة (+)</button>' +
        '      </div>' +
               cfg.points.map(function (pt, idx) {
                 return (
                   '<div class="cms-field-card">' +
                   '  <div style="display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:8px;margin-bottom:8px;">' +
                   '    <input class="form-input js-hs-t" data-idx="' + idx + '" placeholder="اسم الجزء" value="' + esc(pt.title) + '">' +
                   '    <input class="form-input js-hs-x" data-idx="' + idx + '" type="number" min="0" max="100" placeholder="X %" value="' + esc(pt.x) + '">' +
                   '    <input class="form-input js-hs-y" data-idx="' + idx + '" type="number" min="0" max="100" placeholder="Y %" value="' + esc(pt.y) + '">' +
                   '    <button type="button" class="btn btn-danger-outline btn-sm js-hs-del" data-idx="' + idx + '">حذف</button>' +
                   '  </div>' +
                   '  <input class="form-input js-hs-d" data-idx="' + idx + '" placeholder="شرح ومميزات هذا الجزء..." value="' + esc(pt.desc) + '">' +
                   '</div>'
                 );
               }).join('') +
        '    </div>' +
        '    <div class="modal-foot">' +
        '      <button type="button" id="m-cancel" class="btn btn-ghost">إلغاء</button>' +
        '      <button type="submit" id="m-save" class="btn btn-primary">حفظ النقاط التفاعلية</button>' +
        '    </div>' +
        '  </form>' +
        '</div>';

      function syncHsInputs() {
        cfg.title = document.getElementById('mhs-title').value;
        cfg.imageUrl = document.getElementById('mhs-img').value;
        document.querySelectorAll('.js-hs-t').forEach(function (inp) { cfg.points[Number(inp.getAttribute('data-idx'))].title = inp.value; });
        document.querySelectorAll('.js-hs-d').forEach(function (inp) { cfg.points[Number(inp.getAttribute('data-idx'))].desc = inp.value; });
        document.querySelectorAll('.js-hs-x').forEach(function (inp) { cfg.points[Number(inp.getAttribute('data-idx'))].x = Number(inp.value || 50); });
        document.querySelectorAll('.js-hs-y').forEach(function (inp) { cfg.points[Number(inp.getAttribute('data-idx'))].y = Number(inp.value || 50); });
      }

      document.getElementById('m-close').onclick = closeModal;
      document.getElementById('m-cancel').onclick = closeModal;
      document.getElementById('mhs-file').onchange = async function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        syncHsInputs();
        try {
          cfg.imageUrl = await compressImageFile(f);
          renderHsModal();
          showToast('تم تجهيز الصورة الداخلية. اضغط حفظ لاعتمادها.');
        } catch (err) {
          showToast(err.message, true);
        }
      };
      document.getElementById('mhs-add-pt').onclick = function () {
        syncHsInputs();
        cfg.points.push({ x: 50, y: 50, title: '', desc: '' });
        renderHsModal();
      };
      document.querySelectorAll('.js-hs-del').forEach(function (b) {
        b.onclick = function () {
          syncHsInputs();
          cfg.points.splice(Number(b.getAttribute('data-idx')), 1);
          renderHsModal();
        };
      });
      document.getElementById('m-hs-form').onsubmit = async function (e) {
        e.preventDefault();
        syncHsInputs();
        cfg.points = cfg.points.filter(function (p) { return String(p.title || '').trim(); });
        var btn = document.getElementById('m-save');
        btn.disabled = true;
        try {
          await FB.saveProductHotspots(prod.id, cfg);
          closeModal();
          showToast('تم حفظ النقاط التفاعلية للمنتج.');
        } catch (err) {
          btn.disabled = false;
          showToast(FB.mapError(err), true);
        }
      };
    }

    renderHsModal();
  }

  function renderApp() {
    if (state.auth.status !== 'authorized') {
      closeModal();
      renderGate();
    } else {
      renderDashboard();
    }
  }

  FB.subscribeAuth(function (authSnapshot) {
    state.auth = authSnapshot;
    renderApp();
  });

  FB.subscribeData(function (dataSnapshot) {
    state.data = dataSnapshot;
    var modalRoot = document.getElementById('modal-root');
    if (state.auth.status === 'authorized' && (!modalRoot || modalRoot.hidden)) {
      renderApp();
    }
  });

  FB.init();
})();
