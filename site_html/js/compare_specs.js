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

  // Explicit preferred ordering inside Air Conditioners (1..7)
  var AC_SORT_RANK = {
    ac_thulth_clay: 1,       // مكيف ثلث جدار مسلح
    ac_thulth_musallah: 2,   // مكيف ثلث جدار طين
    ac_01: 3,                // مكيف ربع جدار مسلح
    ac_02: 4,                // مكيف ربع جدار طين
    prod_1797681420757: 5,   // مكيف خمس جدار مسلح
    prod_1797681478466: 6,   // مكيف خمس جدار طين
    prod_1798270216917: 7    // تفصيل الرقاب والدكتات بالمقاسات الخاصة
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

  var AC_BODY_MATERIAL = 'صاج مجلفن بطلاء حراري، مع أرضية من الفيبر جلاس';
  var AC_NECK_MUSALLAH = '30 × 35 × 53 سم (عمق × ارتفاع × عرض)';
  var AC_NECK_CLAY = '58 × 35 × 53 سم (عمق × ارتفاع × عرض)';
  var COOLER_BODY_DUAL = 'ستانلس ستيل كامل / واجهة أمامية من الستانلس ستيل';

  // Verified technical specs from official printed catalog posters & approved specifications
  var POSTER_SPECS = {
    // Air Conditioners (ordered 1..6)
    ac_thulth_clay: {
      'الحجم': 'ثلث',
      'نوع الجدار': 'جدار مسلح',
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '89 × 77 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_MUSALLAH,
      'تدفق الهواء': '5500 م³/ساعة',
      'مساحة التغطية المعتمدة': '24 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '50 لتر',
      'المروحة': '18 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    ac_thulth_musallah: {
      'الحجم': 'ثلث',
      'نوع الجدار': 'جدار طين',
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '89 × 77 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_CLAY,
      'تدفق الهواء': '5500 م³/ساعة',
      'مساحة التغطية المعتمدة': '24 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '50 لتر',
      'المروحة': '18 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    ac_01: {
      'الحجم': 'ربع',
      'نوع الجدار': 'جدار مسلح',
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '77 × 72 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_MUSALLAH,
      'تدفق الهواء': '4500 م³/ساعة',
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
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '77 × 72 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_CLAY,
      'تدفق الهواء': '4500 م³/ساعة',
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
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '77 × 62 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_MUSALLAH,
      'تدفق الهواء': '4500 م³/ساعة',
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
      'مادة الهيكل': AC_BODY_MATERIAL,
      'أبعاد الظرف': '77 × 62 سم (ارتفاع × عرض)',
      'أبعاد الرقبة': AC_NECK_CLAY,
      'تدفق الهواء': '4500 م³/ساعة',
      'مساحة التغطية المعتمدة': '12 متر مربع',
      'نوع القش': 'عادي - كرتوني',
      'سعة حوض الماء': '30 لتر',
      'المروحة': '16 بوصة',
      'الجهد': '220 فولت',
      'الاستهلاك': '126 واط'
    },
    // Refrigerators (Water Coolers) - dimensions strictly (Depth x Height x Width)
    ref_01: {
      'السعة باللتر': '15 / 20 لتر',
      'نوع الهيكل الخارجي': COOLER_BODY_DUAL,
      'عدد الحنفيات': '1 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الأبعاد': '35 × 100 × 47 سم (عمق × ارتفاع × عرض)'
    },
    prod_1798012238561: {
      'السعة باللتر': '40 لتر',
      'نوع الهيكل الخارجي': COOLER_BODY_DUAL,
      'عدد الحنفيات': '1 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الأبعاد': '37 × 102 × 47 سم (عمق × ارتفاع × عرض)'
    },
    prod_1798013122382: {
      'السعة باللتر': '70 لتر',
      'نوع الهيكل الخارجي': COOLER_BODY_DUAL,
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الأبعاد': '40 × 125 × 60 سم (عمق × ارتفاع × عرض)'
    },
    prod_1798014949411: {
      'السعة باللتر': '70 لتر (علاقي)',
      'نوع الهيكل الخارجي': 'هيكل زنك ZN 200G * 0.8 مطلي بويا حراري مقاوم للصدأ',
      'عدد الحنفيات': '2 بارد',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم'
    },
    prod_1798020264168: {
      'السعة باللتر': '100 لتر',
      'نوع الهيكل الخارجي': COOLER_BODY_DUAL,
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الأبعاد': '60 × 125 × 70 سم (عمق × ارتفاع × عرض)'
    },
    prod_1798098166827: {
      'السعة باللتر': '200 لتر',
      'نوع الهيكل الخارجي': COOLER_BODY_DUAL,
      'عدد الحنفيات': '2 بارد / 1 حار',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم',
      'الأبعاد': '76 × 127 × 90 سم (عمق × ارتفاع × عرض)'
    },
    prod_1798111325190: {
      'السعة باللتر': '200 لتر (علاقي)',
      'نوع الهيكل الخارجي': 'هيكل زنك ZN 200G * 0.8 مطلي بويا حراري مقاوم للصدأ',
      'عدد الحنفيات': '2 بارد',
      'خامة الخزان الداخلي': 'SUS 304 * 0.6',
      'العزل': 'PU FOAM 5 CM فوم سُمك 5 سم'
    }
  };

  var BASE_SPEC_KEYS = {
    air_conditioners: [
      'الحجم',
      'نوع الجدار',
      'مادة الهيكل',
      'أبعاد الظرف',
      'أبعاد الرقبة',
      'تدفق الهواء',
      'مساحة التغطية المعتمدة',
      'نوع القش',
      'سعة حوض الماء',
      'المروحة',
      'الجهد',
      'الاستهلاك'
    ],
    refrigerators: [
      'السعة باللتر',
      'نوع الهيكل الخارجي',
      'عدد الحنفيات',
      'خامة الخزان الداخلي',
      'العزل',
      'الأبعاد'
    ]
  };

  // Keys intentionally excluded from comparison tables per factory requirements
  var EXCLUDED_COMPARE_KEYS = {
    air_conditioners: {
      'بلد الصنع': true,
      'الضمان': true,
      'القدرة': true,
      'الجهد الكهربائي': true,
      'معدل تدفق الهواء': true,
      'نظام التبريد': true,
      'سعة الخزان': true,
      'نوع الوسيط': true
    },
    refrigerators: {
      'بلد الصنع': true,
      'الضمان': true,
      'خامة الجوانب': true,
      'حجم الكمبروسر': true,
      'الاستهلاك': true,
      'الجهد/التردد': true,
      'زمن التبريد': true,
      'خامة التصنيع': true,
      'عدد الصنابير': true,
      'سعة التبريد': true,
      'غاز التبريد': true,
      'الكمبروسر': true
    }
  };

  function isSupportedCategory(categoryId) {
    return !!SUPPORTED_CATEGORIES[categoryId];
  }

  function isComparableProduct(product) {
    if (!product || !isSupportedCategory(product.categoryId)) return false;
    if (product.id === 'prod_1798270216917') return false;
    var nm = String(product.name || '').trim();
    if (nm.indexOf('رقاب') !== -1 || nm.indexOf('دكت') !== -1) return false;
    return true;
  }

  function getCategoryTitle(categoryId) {
    var info = SUPPORTED_CATEGORIES[categoryId];
    return info ? info.pageTitle : 'مقارنة المنتجات';
  }

  function getProductSortRank(product) {
    if (!product) return 9999;
    if (product.categoryId === 'air_conditioners' && AC_SORT_RANK[product.id]) {
      return AC_SORT_RANK[product.id];
    }
    if (product.sortOrder > 0) return product.sortOrder;
    if (product.categoryId === 'refrigerators' && REFRIGERATOR_SORT_RANK[product.id]) {
      return REFRIGERATOR_SORT_RANK[product.id];
    }
    return 1000;
  }

  function getEffectiveSpecsMap(product) {
    var out = {};
    if (!product) return out;
    var excluded = EXCLUDED_COMPARE_KEYS[product.categoryId] || {};
    var raw = product.specifications || {};
    var k;
    for (k in raw) {
      if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] != null && !excluded[k]) {
        var val = String(raw[k]).trim();
        if (val) out[k] = val;
      }
    }
    // Certified poster specs take authoritative precedence so stale database placeholders cannot corrupt comparisons
    var poster = POSTER_SPECS[product.id] || {};
    for (k in poster) {
      if (Object.prototype.hasOwnProperty.call(poster, k) && poster[k] && !excluded[k]) {
        out[k] = String(poster[k]).trim();
      }
    }
    return out;
  }

  function lookupSpecValue(specMap, canonicalKey) {
    if (specMap[canonicalKey]) return specMap[canonicalKey];
    return MISSING;
  }

  function buildComparisonMatrix(categoryId, products) {
    var maps = products.map(getEffectiveSpecsMap);
    var canonicalKeys = (BASE_SPEC_KEYS[categoryId] || []).slice();
    var excluded = EXCLUDED_COMPARE_KEYS[categoryId] || {};

    var covered = {};
    canonicalKeys.forEach(function (ck) { covered[ck] = true; });

    var extraKeys = [];
    maps.forEach(function (m) {
      Object.keys(m).forEach(function (k) {
        if (!covered[k] && !excluded[k]) {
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
    AC_SORT_RANK: AC_SORT_RANK,
    POSTER_SPECS: POSTER_SPECS,
    isSupportedCategory: isSupportedCategory,
    isComparableProduct: isComparableProduct,
    getCategoryTitle: getCategoryTitle,
    getProductSortRank: getProductSortRank,
    getEffectiveSpecsMap: getEffectiveSpecsMap,
    buildComparisonMatrix: buildComparisonMatrix
  };
})();
