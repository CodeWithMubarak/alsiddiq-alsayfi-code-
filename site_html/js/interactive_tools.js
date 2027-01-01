// Interactive tools, certified variants, interior hotspots, room finder, custom order builder, and dealers directory
window.ALSADEEQ_TOOLS = (function () {
  var DEFAULT_HOTSPOTS = {
    ac_1_3: {
      title: 'استكشاف مكيف الثلث من الداخل',
      imageUrl: 'assets/images/ac_cat_8d6ac51d58.png',
      points: [
        { x: 50, y: 15, title: 'موزّع المياه العلوي', desc: 'شبكة أنابيب لتوزيع المياه بالتساوي أعلى وسائد التبريد لضمان تبريد متوازن.' },
        { x: 50, y: 42, title: 'الشفاط (مروحة 18 بوصة)', desc: 'مروحة عالية الكفاءة بقطر 18 بوصة وتدفق هواء معتمد يصل إلى 5500 م³/ساعة.' },
        { x: 25, y: 42, title: 'خلايا التبريد (القش)', desc: 'متوفرة بخيار القش العادي أو الكرتوني أو نظام القش المزدوج لتعزيز التبريد.' },
        { x: 49, y: 66, title: 'طرمبة الماء والعوامة', desc: 'مضخة دفع مستمر مع عوامة آلية للحفاظ على مستوى الماء داخل الحوض.' },
        { x: 50, y: 78, title: 'أرضية الفيبر جلاس وحوض 50 لتر', desc: 'بطانة داخلية من الفيبر جلاس تحمي قاعدة المكيف من الصدأ وتسرب المياه.' }
      ]
    },
    ac_1_4: {
      title: 'استكشاف مكيف الربع من الداخل',
      imageUrl: 'assets/images/ac_cat_5183e9dd14.png',
      points: [
        { x: 50, y: 15, title: 'موزّع المياه العلوي', desc: 'توزيع منتظم للمياه على جانبي المكيف لرفع كفاءة التبريد.' },
        { x: 50, y: 42, title: 'الشفاط (مروحة 16 بوصة)', desc: 'مروحة 16 بوصة بدفع هواء معتمد 4500 م³/ساعة واستهلاك 126 واط.' },
        { x: 26, y: 42, title: 'وسائد القش', desc: 'خيارات مرنة من القش العادي أو الكرتوني مع سهولة التنظيف والصيانة.' },
        { x: 48, y: 71, title: 'طرمبة الماء والعوامة', desc: 'مضخة وعوامة لتنظيم دخول المياه تلقائياً داخل حوض الـ 40 لتر.' },
        { x: 64, y: 74, title: 'أرضية الفيبر جلاس الواقية', desc: 'حماية فعالة لحوض الماء ضد التآكل والصدأ لسنوات طويلة.' }
      ]
    },
    ac_1_5: {
      title: 'استكشاف مكيف الخمس من الداخل',
      imageUrl: 'assets/images/ac_cat_67239cba62.png',
      points: [
        { x: 50, y: 15, title: 'موزّع المياه العلوي', desc: 'توزيع متوازن للمياه على خلايا القش داخل المكيف.' },
        { x: 50, y: 42, title: 'الشفاط (مروحة 16 بوصة)', desc: 'مروحة 16 بوصة بتدفق هواء 4500 م³/ساعة مناسبة للغرف حتى 12 م².' },
        { x: 26, y: 42, title: 'القش (عادي / كرتوني)', desc: 'إمكانية اختيار القش العادي أو الكرتوني أو القش المزدوج.' },
        { x: 50, y: 72, title: 'أرضية الفيبر جلاس وحوض 30 لتر', desc: 'طبقة فيبر جلاس عازلة داخل حوض الماء لمقاومة الرطوبة والصدأ.' }
      ]
    },
    large_ac: {
      title: 'مكونات المكيف الكبير للمساحات الواسعة',
      imageUrl: 'assets/images/ac_cat_8049f3de0b.png',
      points: [
        { x: 50, y: 46, title: 'الشفاط الصناعي 50 بوصة', desc: 'مروحة كبيرة بقطر 50 بوصة (660 دورة/دقيقة) تغطي مساحات تصل إلى 160 م².' },
        { x: 50, y: 24, title: 'قش كرتوني عالي السماكة (10 سم)', desc: 'وسائد تبريد كرتونية سميكة لتحمل التشغيل المستمر في الهناجر والمساجد.' },
        { x: 50, y: 78, title: 'حوض ماء 200 لتر بطبقة فيبر جلاس', desc: 'خزان مياه كبير محمي داخلياً بالفيبر جلاس لمنع الصدأ، يعمل بكهرباء 380 فولت / 3 فيز.' }
      ]
    },
    cooler_standard: {
      title: 'مكونات براد المياه من الداخل والخارج',
      imageUrl: 'assets/images/ref_cat_7fe8487d71.png',
      points: [
        { x: 27, y: 43, title: 'خزان المياه الداخلي SUS 304', desc: 'خزان داخلي صحي مقاوم للصدأ من الستانلس ستيل 304 بسماكة 0.6 مم.' },
        { x: 30, y: 65, title: 'عزل حراري فوم 5 سم', desc: 'طبقة عزل PU FOAM بسماكة 5 سم للحفاظ على برودة المياه وتقليل استهلاك الكهرباء.' },
        { x: 25, y: 31, title: 'خيار الستانلس ستيل الكامل', desc: 'هيكل كامل من الستانلس ستيل SUS 201 * 0.6 مقاوم للصدأ والرطوبة.' },
        { x: 70, y: 31, title: 'خيار الواجهة الأمامية ستانلس', desc: 'واجهة أمامية من الستانلس ستيل مع جوانب من الزنك المجلفن المطلي حرارياً.' }
      ]
    }
  };

  function resolveHotspotsForProduct(product, remoteHotspotsMap) {
    if (!product) return null;
    if (remoteHotspotsMap && remoteHotspotsMap[product.id] && Array.isArray(remoteHotspotsMap[product.id].points) && remoteHotspotsMap[product.id].points.length) {
      return remoteHotspotsMap[product.id];
    }
    if (product.id === 'ac_thulth_clay' || product.id === 'ac_thulth_musallah') return DEFAULT_HOTSPOTS.ac_1_3;
    if (product.id === 'ac_01' || product.id === 'ac_02') return DEFAULT_HOTSPOTS.ac_1_4;
    if (product.id === 'prod_1797681420757' || product.id === 'prod_1797681478466') return DEFAULT_HOTSPOTS.ac_1_5;
    if (product.categoryId === 'large_air_conditioners') return DEFAULT_HOTSPOTS.large_ac;
    if (product.categoryId === 'refrigerators' && product.id !== 'prod_1798014949411' && product.id !== 'prod_1798111325190') {
      var imgs = product.galleryImages || [];
      var fallbackImg = imgs[2] || imgs[1] || DEFAULT_HOTSPOTS.cooler_standard.imageUrl;
      return {
        title: DEFAULT_HOTSPOTS.cooler_standard.title,
        imageUrl: fallbackImg,
        points: DEFAULT_HOTSPOTS.cooler_standard.points
      };
    }
    return null;
  }

  function getProductOptionGroups(product) {
    if (!product) return [];
    if (Array.isArray(product.variantGroups) && product.variantGroups.length) {
      return product.variantGroups;
    }

    // Non-wall-mounted coolers: Full stainless vs Front stainless
    var nonWallCoolers = {
      ref_01: true,
      prod_1798012238561: true,
      prod_1798013122382: true,
      prod_1798020264168: true,
      prod_1798098166827: true
    };
    if (nonWallCoolers[product.id]) {
      var imgs = product.galleryImages || [];
      var comparePhotoIdx = imgs.length > 2 ? 2 : (imgs.length > 1 ? 1 : 0);
      return [
        {
          id: 'body_finish',
          label: 'خيار الهيكل الخارجي',
          specKey: 'نوع الهيكل الخارجي',
          options: [
            {
              id: 'full_stainless',
              label: 'ستانلس ستيل كامل',
              specValue: 'ستانلس ستيل كامل (SUS 201 * 0.6)',
              photoIndex: comparePhotoIdx,
              sideNote: 'هيكل كامل من الستانلس ستيل (الجهة اليسرى في صورة المقارنة).'
            },
            {
              id: 'front_stainless',
              label: 'واجهة أمامية من الستانلس ستيل',
              specValue: 'واجهة أمامية ستانلس ستيل + جوانب زنك مجلفن مطلي حرارياً',
              photoIndex: comparePhotoIdx,
              sideNote: 'واجهة أمامية ستانلس ستيل مع جوانب مطلية حرارياً (الجهة اليمنى في صورة المقارنة).'
            }
          ]
        }
      ];
    }

    // Standard residential ACs (1/3, 1/4, 1/5)
    var smallAcs = {
      ac_thulth_clay: true,
      ac_thulth_musallah: true,
      ac_01: true,
      ac_02: true,
      prod_1797681420757: true,
      prod_1797681478466: true
    };
    if (smallAcs[product.id]) {
      var gal = product.galleryImages || [];
      var strawIdx = gal.length >= 7 ? 6 : 0;
      var fiberIdx = gal.length >= 10 ? 9 : 0;
      return [
        {
          id: 'straw_type',
          label: 'خيار القش (وسائد التبريد)',
          specKey: 'نوع القش',
          options: [
            { id: 'straw_regular', label: 'قش عادي', specValue: 'قش عادي', photoIndex: strawIdx },
            { id: 'straw_carton', label: 'قش كرتوني', specValue: 'قش كرتوني', photoIndex: strawIdx },
            { id: 'straw_dual', label: 'قش مزدوج (عادي + كرتوني)', specValue: 'قش مزدوج (عادي + كرتوني)', photoIndex: strawIdx }
          ]
        },
        {
          id: 'fiberglass_floor',
          label: 'خيار الفيبر جلاس',
          specKey: 'مادة الهيكل',
          options: [
            {
              id: 'fiber_std',
              label: 'أرضية فيبر جلاس (قياسي)',
              specValue: 'صاج مجلفن بطلاء حراري، مع أرضية من الفيبر جلاس',
              photoIndex: fiberIdx
            },
            {
              id: 'fiber_info',
              label: 'تفاصيل حماية الفيبر جلاس',
              specValue: 'طلاء ألياف زجاجية متعدد الطبقات لحماية الحوض من الصدأ',
              photoIndex: fiberIdx
            }
          ]
        }
      ];
    }

    if (product.categoryId === 'large_air_conditioners') {
      return [
        {
          id: 'large_design',
          label: 'تصميم المكيف الكبير',
          specKey: 'نوع القش والتصميم',
          options: [
            { id: 'with_doors', label: 'بأبواب وقش كرتوني 10 سم', specValue: 'مزود بأبواب + قش كرتوني 10 سم + طبقة فيبر جلاس داخلية', photoIndex: 0 },
            { id: 'without_doors', label: 'قش كرتوني 10 سم دون أبواب', specValue: 'قش كرتوني 10 سم دون أبواب + طبقة فيبر جلاس داخلية', photoIndex: 0 }
          ]
        }
      ];
    }

    return [];
  }

  function evaluateRoomRecommendation(lengthM, widthM, heightM, wallType, products) {
    var L = parseFloat(lengthM);
    var W = parseFloat(widthM);
    var H = parseFloat(heightM);
    if (!(L > 0 && W > 0 && H > 0)) {
      return { valid: false, error: 'يرجى إدخال الطول والعرض والارتفاع بأرقام موجبة صحيحة.' };
    }
    var area = L * W;
    var volume = area * H;
    var heightAdvisory = H > 3.5
      ? ('تنبيه استشاري: ارتفاع الغرفة (' + H.toFixed(1) + ' م) أعلى من المعتاد؛ مساحات التغطية المعتمدة في المصنع مقاسة بالمتر المربع م²، لذا يُنصح بالتأكد مع فريق المبيعات.')
      : '';

    var mapById = {};
    (products || []).forEach(function (p) { mapById[p.id] = p; });

    var khumsId = wallType === 'clay' ? 'prod_1797681478466' : 'prod_1797681420757';
    var rubId = wallType === 'clay' ? 'ac_02' : 'ac_01';
    var thulthId = wallType === 'clay' ? 'ac_thulth_musallah' : 'ac_thulth_clay';

    var recs = [];
    var note = '';

    if (area <= 12) {
      if (mapById[khumsId]) recs.push({ product: mapById[khumsId], tag: 'الأنسب والأوفر للغرفة', coverage: '12 م²' });
      if (mapById[rubId]) recs.push({ product: mapById[rubId], tag: 'خيار أقوى لتبريد أسرع', coverage: '18 م²' });
    } else if (area <= 18) {
      if (mapById[rubId]) recs.push({ product: mapById[rubId], tag: 'الأنسب لمساحة الغرفة', coverage: '18 م²' });
      if (mapById[thulthId]) recs.push({ product: mapById[thulthId], tag: 'خيار أعلى لتغطية إضافية', coverage: '24 م²' });
    } else if (area <= 24) {
      if (mapById[thulthId]) recs.push({ product: mapById[thulthId], tag: 'الأنسب لمساحة الغرفة', coverage: '24 م²' });
    } else if (area <= 160) {
      if (mapById.lac_jumbo_50) {
        recs.push({ product: mapById.lac_jumbo_50, tag: 'مناسب للمساحات الكبيرة (يعمل على 3 فيز 380 فولت)', coverage: '160 م²' });
      }
      if (mapById[thulthId]) {
        var neededUnits = Math.ceil(area / 24);
        recs.push({ product: mapById[thulthId], tag: 'بديل منزلي (220 فولت): عدد ' + neededUnits + ' مكيفات ثلث تقريباً', coverage: '24 م² للوحدة' });
      }
      note = 'مساحة الغرفة (' + area.toFixed(1) + ' م²) تتجاوز تغطية المكيف المنزلي الواحد (24 م²). يمكنك اعتماد المكيف الكبير للمساحات الواسعة أو تركيب أكثر من مكيف ثلث.';
    } else {
      note = 'مساحة المكان (' + area.toFixed(1) + ' م²) أكبر من السعة المعتمدة للمكيف الواحد (160 م² للمكيف الكبير). يرجى التواصل معنا لتحديد عدد الوحدات والتوزيع المناسب دون تقديرات غير معتمدة.';
      if (mapById.lac_jumbo_50) {
        recs.push({ product: mapById.lac_jumbo_50, tag: 'تغطية حتى 160 م² للوحدة الواحدة', coverage: '160 م² / وحدة' });
      }
    }

    return {
      valid: true,
      area: area,
      volume: volume,
      wallType: wallType,
      heightAdvisory: heightAdvisory,
      note: note,
      recommendations: recs
    };
  }

  return {
    DEFAULT_HOTSPOTS: DEFAULT_HOTSPOTS,
    resolveHotspotsForProduct: resolveHotspotsForProduct,
    getProductOptionGroups: getProductOptionGroups,
    evaluateRoomRecommendation: evaluateRoomRecommendation
  };
})();
