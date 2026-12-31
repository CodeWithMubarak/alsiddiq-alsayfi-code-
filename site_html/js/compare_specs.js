// Verified factory specifications extracted strictly from official catalog posters
// Combined with live Firestore product.specifications; missing attributes render as "غير محدد".
window.ALSADEEQ_COMPARE = (function () {
  var MISSING = 'غير محدد';

  var SUPPORTED_CATEGORIES = {
    air_conditioners: {
      pageTitle: 'مقارنة المكيفات',
      shortLabel: 'المكيفات'
    },
    refrigerators: {
      pageTitle: 'مقارنة البرادات',
      shortLabel: 'البرادات'
    }
  };

  // Explicit preferred ordering for refrigerators (15/20L first as requested)
  var REFRIGERATOR_SORT_RANK = {
    ref_01: 1,
    prod_1798012238561: 2,
    prod_1798013122382: 3,
    prod_1798014949411: 4,
    prod_1798020264168: 5,
    prod_1798098166827: 6,
    prod_1798111325190: 7
  };

  // Verified technical specs from official printed catalog posters in assets/images
  var POSTER_SPECS = {
    // Air Conditioners
    ac_thulth_clay: {
      'الحجم': 'ثلث',
      'نوع الجدار': 'جدار مسلح',
      'تدفق الهواء': '5500 م/ساعة',
      'مساحة التغطية المعتمدة': '24 متر مكعب',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '50 لتر',
      'المروحة': '18 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    ac_thulth_musallah: {
      'الحجم': 'ثلث',
      'نوع الجدار': 'جدار طين',
      'تدفق الهواء': '5500 م/ساعة',
      'مساحة التغطية المعتمدة': '24 متر مكعب',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '50 لتر',
      'المروحة': '18 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    ac_01: {
      'الحجم': 'ربع',
      'نوع الجدار': 'جدار مسلح',
      'تدفق الهواء': '4500 م/ساعة',
      'مساحة التغطية المعتمدة': '18 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '40 لتر',
      'المروحة': '16 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    ac_02: {
      'الحجم': 'ربع',
      'نوع الجدار': 'جدار طين',
      'تدفق الهواء': '4500 م/ساعة',
      'مساحة التغطية المعتمدة': '18 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '40 لتر',
      'المروحة': '16 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    prod_1797681420757: {
      'الحجم': 'خمس',
      'نوع الجدار': 'جدار مسلح',
      'تدفق الهواء': '4500 م/ساعة',
      'مساحة التغطية المعتمدة': '12 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '30 لتر',
      'المروحة': '16 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    prod_1797681478466: {
      'الحجم': 'خمس',
      'نوع الجدار': 'جدار طين',
      'تدفق الهواء': '4500 م/ساعة',
      'مساحة التغطية المعتمدة': '12 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '30 لتر',
      'المروحة': '16 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    // Refrigerators (Water Coolers)
    ref_01: {
      'السعة باللتر': '15 / 20 لتر',
      'نوع الهيكل الخارجي': 'ستانلس ستيل SUS 201 * 0.6',
      'عدد الحنفيات': '1 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '0.9 أمبير / 198 واط',
      'حجم الكمبروسر': 'خمس 1/5 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798012238561: {
      'السعة باللتر': '40 لتر',
      'نوع الهيكل الخارجي': 'ستانلس ستيل SUS 201 * 0.6',
      'عدد الحنفيات': '1 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '0.9 أمبير / 198 واط',
      'حجم الكمبروسر': 'خمس 1/5 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798013122382: {
      'السعة باللتر': '70 لتر',
      'نوع الهيكل الخارجي': 'ستانلس ستيل SUS 201 * 0.6',
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '1 أمبير / 220 واط',
      'حجم الكمبروسر': 'ربع 1/4 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798014949411: {
      'السعة باللتر': '70 لتر (علاقي)',
      'نوع الهيكل الخارجي': 'هيكل زنك ZN 200G * 0.8 مطلي بويا حراري مقاوم للصدأ',
      'عدد الحنفيات': '2 بارد',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '1 أمبير / 220 واط',
      'حجم الكمبروسر': 'ربع 1/4 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798020264168: {
      'السعة باللتر': '100 لتر',
      'نوع الهيكل الخارجي': 'ستانلس ستيل SUS 201 * 0.6',
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '1.3 أمبير / 286 واط',
      'حجم الكمبروسر': 'ثلث 1/3 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798098166827: {
      'السعة باللتر': '200 لتر',
      'نوع الهيكل الخارجي': 'ستانلس ستيل SUS 201 * 0.6',
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '3 أمبير / 660 واط',
      'حجم الكمبروسر': 'طن إلا ربع 3/4 HP',
      'زمن التبريد': 'ساعتان'
    },
    prod_1798111325190: {
      'السعة باللتر': '200 لتر (علاقي)',
      'نوع الهيكل الخارجي': 'هيكل زنك ZN 200G * 0.8 مطلي بويا حراري مقاوم للصدأ',
      'عدد الحنفيات': '2 بارد',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الجهد/التردد': '220 فولت / 50 هيرتز',
      'الاستهلاك': '3 أمبير / 660 واط',
      'حجم الكمبروسر': 'طن إلا ربع 3/4 HP',
      'زمن التبريد': 'ساعتان'
    }
  };

  var BASE_SPEC_KEYS = {
    air_conditioners: [
      'الحجم',
      'نوع الجدار',
      'تدفق الهواء',
      'مساحة التغطية المعتمدة',
      'نوع القش',
      'سعة حوض الماء',
      'المروحة',
      'الجهد',
      'الاستهلاك',
      'الأبعاد'
    ],
    refrigerators: [
      'السعة باللتر',
      'نوع الهيكل الخارجي',
      'خامة الجوانب',
      'عدد الحنفيات',
      'خامة الخزان الداخلي',
      'العزل',
      'الأبعاد',
      'حجم الكمبروسر',
      'الاستهلاك',
      'الجهد/التردد',
      'زمن التبريد'
    ]
  };

  // Synonyms mapping so Firestore spec edits resolve cleanly to canonical rows
  var SYNONYMS = {
    'تدفق الهواء': ['معدل تدفق الهواء'],
    'مساحة التغطية المعتمدة': ['مساحة التبريد', 'مساحة التغطية'],
    'نوع القش': ['نظام التبريد', 'نوع الوسيط'],
    'سعة حوض الماء': ['سعة الخزان'],
    'الجهد': ['الجهد الكهربائي'],
    'الاستهلاك': ['القدرة', 'الاستهلاك الكهربائي'],
    'نوع الهيكل الخارجي': ['خامة التصنيع', 'مادة الهيكل', 'نوع الهيكل'],
    'عدد الحنفيات': ['عدد الصنابير'],
    'حجم الكمبروسر': ['الكمبروسر']
  };

  function isSupportedCategory(categoryId) {
    return !!SUPPORTED_CATEGORIES[categoryId];
  }

  function getCategoryTitle(categoryId) {
    var info = SUPPORTED_CATEGORIES[categoryId];
    return info ? info.pageTitle : 'مقارنة المنتجات';
  }

  function getProductSortRank(product) {
    if (!product) return 9999;
    if (product.sortOrder > 0) return product.sortOrder;
    if (product.categoryId === 'refrigerators' && REFRIGERATOR_SORT_RANK[product.id]) {
      return REFRIGERATOR_SORT_RANK[product.id];
    }
    return 1000;
  }

  function getEffectiveSpecsMap(product) {
    var out = {};
    if (!product) return out;
    var poster = POSTER_SPECS[product.id] || {};
    var k;
    for (k in poster) {
      if (Object.prototype.hasOwnProperty.call(poster, k) && poster[k]) {
        out[k] = String(poster[k]).trim();
      }
    }
    var raw = product.specifications || {};
    for (k in raw) {
      if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] != null) {
        var val = String(raw[k]).trim();
        if (val) out[k] = val;
      }
    }
    return out;
  }

  function lookupSpecValue(specMap, canonicalKey) {
    if (specMap[canonicalKey]) return specMap[canonicalKey];
    var alts = SYNONYMS[canonicalKey] || [];
    for (var i = 0; i < alts.length; i++) {
      if (specMap[alts[i]]) return specMap[alts[i]];
    }
    return MISSING;
  }

  function buildComparisonMatrix(categoryId, products) {
    var maps = products.map(getEffectiveSpecsMap);
    var canonicalKeys = (BASE_SPEC_KEYS[categoryId] || []).slice();

    // Collect any extra certified/admin-added specification keys across compared items
    var covered = {};
    canonicalKeys.forEach(function (ck) {
      covered[ck] = true;
      (SYNONYMS[ck] || []).forEach(function (alt) { covered[alt] = true; });
    });

    var extraKeys = [];
    maps.forEach(function (m) {
      Object.keys(m).forEach(function (k) {
        if (!covered[k]) {
          covered[k] = true;
          extraKeys.push(k);
        }
      });
    });

    var allKeys = canonicalKeys.concat(extraKeys);
    var rows = allKeys.map(function (label) {
      var values = maps.map(function (m) { return lookupSpecValue(m, label); });
      var first = values.length ? values[0] : MISSING;
      var hasDiff = values.some(function (v) { return v !== first; });
      return { label: label, values: values, isDifferent: hasDiff };
    });

    return rows;
  }

  return {
    MISSING: MISSING,
    SUPPORTED_CATEGORIES: SUPPORTED_CATEGORIES,
    isSupportedCategory: isSupportedCategory,
    getCategoryTitle: getCategoryTitle,
    getProductSortRank: getProductSortRank,
    getEffectiveSpecsMap: getEffectiveSpecsMap,
    buildComparisonMatrix: buildComparisonMatrix
  };
})();
