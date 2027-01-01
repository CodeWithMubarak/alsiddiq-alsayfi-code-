// Exact mirror of lib/data/services/whatsapp_inquiry_helper.dart
window.ALSADEEQ_WHATSAPP = (function () {
  var PUBLIC_ORIGIN = 'https://codewithmubarak.github.io/alsadeeq-alsayfi';
  var DEFAULT_PHONE = '777416219';

  var SUBJECT_PRICE = 'السعر والتوفر';
  var SUBJECT_STRAW_TYPES = 'أنواع القش';
  var SUBJECT_FACADE_TYPES = 'أنواع الواجهات';
  var SUBJECT_ELECTRICAL = 'ربط الكهرباء';
  var SUBJECT_FIBERGLASS = 'سعر الفيبر جلاس';

  var DEFAULT_SMALL_AC_TOPICS = {
    1: SUBJECT_PRICE,
    2: SUBJECT_PRICE,
    3: SUBJECT_PRICE,
    4: SUBJECT_PRICE,
    5: SUBJECT_PRICE,
    6: SUBJECT_PRICE,
    7: SUBJECT_STRAW_TYPES,
    8: SUBJECT_FACADE_TYPES,
    9: SUBJECT_ELECTRICAL,
    10: SUBJECT_FIBERGLASS,
    11: SUBJECT_PRICE
  };

  function isAirConditionerInquiryProduct(product) {
    if (!product || product.categoryId !== 'air_conditioners') return false;
    var name = String(product.name || '').trim();
    if (product.id === 'prod_1798270216917' || name.indexOf('رقاب') !== -1 || name.indexOf('دكت') !== -1) {
      return false;
    }
    return true;
  }

  function resolveProductTitle(product, subcategory) {
    var subTitle = subcategory && subcategory.title ? String(subcategory.title).trim() : '';
    if (subTitle) return subTitle;
    return String((product && product.name) || '').trim();
  }

  function resolveInquirySubject(product, imageUrl, imageIndex, getText) {
    var imageNumber = (imageIndex || 0) + 1;
    if (product && product.categoryId === 'air_conditioners') {
      if (!isAirConditionerInquiryProduct(product)) {
        return SUBJECT_PRICE;
      }
      var defaultTopic = DEFAULT_SMALL_AC_TOPICS[imageNumber] || SUBJECT_PRICE;
      if (imageNumber >= 1 && imageNumber <= 11 && typeof getText === 'function') {
        var val = String(getText('waAcTopic' + imageNumber, defaultTopic) || '').trim();
        if (val) return val;
      }
      return defaultTopic;
    }
    if (product && product.categoryId === 'large_air_conditioners') {
      return SUBJECT_PRICE;
    }
    var clean = String(imageUrl || '').trim().toLowerCase();
    if (clean.indexOf('facade') !== -1 || clean.indexOf('wajh') !== -1 || clean.indexOf('واجهة') !== -1 || clean.indexOf('واجهات') !== -1) {
      return SUBJECT_FACADE_TYPES;
    }
    return SUBJECT_PRICE;
  }

  function resolveDirectImageUrl(productId, imageIndex, origin) {
    var base = origin || PUBLIC_ORIGIN;
    return base + '/#/product/' + productId + '?photo=' + ((imageIndex || 0) + 1);
  }

  function normalizePhoneForWaMe(rawPhone) {
    var digits = String(rawPhone || '').replace(/\D/g, '');
    if (!digits) return '967' + DEFAULT_PHONE;
    if (digits.indexOf('00') === 0) return digits.slice(2);
    if (digits.indexOf('967') === 0) return digits;
    return '967' + digits;
  }

  function buildInquiryMessage(opts) {
    var product = opts.product;
    var productTitle = resolveProductTitle(product, opts.subcategory);
    var subject = resolveInquirySubject(product, opts.imageUrl, opts.imageIndex, opts.getText);
    var directUrl = resolveDirectImageUrl(product.id, opts.imageIndex, opts.origin);

    var lines;
    if (product.categoryId === 'air_conditioners' || product.categoryId === 'large_air_conditioners') {
      lines = [
        'السلام عليكم ورحمة الله وبركاته،',
        'أرغب في الاستفسار عن المنتج التالي:',
        '',
        '• المنتج: ' + productTitle + '.',
        '• موضوع الاستفسار: ' + subject + '.',
        '• الصورة المرجعية: ' + directUrl
      ];
    } else {
      lines = [
        'السلام عليكم ورحمة الله وبركاته:',
        '',
        'أرغب في الاستفسار عن المنتج التالي:',
        '',
        'المنتج: ' + productTitle,
        '',
        'موضوع الاستفسار: ' + subject,
        '',
        'الصورة المرجعية: ' + directUrl
      ];
    }

    if (opts.selectedOptions && opts.selectedOptions.length) {
      lines.push('');
      lines.push('الخيارات المحددة:');
      opts.selectedOptions.forEach(function (opt) {
        lines.push('• ' + opt.label + ': ' + opt.value);
      });
    }
    if (opts.extraNote) {
      lines.push('');
      lines.push(opts.extraNote);
    }

    return lines.join('\n');
  }

  function buildWhatsAppUri(opts) {
    var normalized = normalizePhoneForWaMe(opts.phone);
    var msg = buildInquiryMessage(opts);
    return 'https://wa.me/' + normalized + '?text=' + encodeURIComponent(msg);
  }

  function buildComparisonMessage(opts) {
    var product = opts.product || {};
    var base = opts.origin || PUBLIC_ORIGIN;
    var name = String(product.name || '').trim();
    var code = String(product.code || '').trim();
    var label = code ? (name + ' (' + code + ')') : name;
    var productUrl = base + '/#/product/' + encodeURIComponent(product.id || '');
    return [
      'السلام عليكم ورحمة الله وبركاته',
      'بعد مقارنة المنتجات في موقع الصديق الصيفي، أرغب في الاستفسار عن ' + label + '، ومعرفة سعره ومدى توفره.',
      '',
      'رابط المنتج: ' + productUrl
    ].join('\n');
  }

  function buildComparisonWhatsAppUri(opts) {
    var normalized = normalizePhoneForWaMe(opts.phone);
    var msg = buildComparisonMessage(opts);
    return 'https://wa.me/' + normalized + '?text=' + encodeURIComponent(msg);
  }

  function buildCustomOrderWhatsAppUri(phone, summaryLines) {
    var normalized = normalizePhoneForWaMe(phone);
    var text = [
      'السلام عليكم ورحمة الله وبركاته،',
      'أرغب في طلب عرض سعر (استفسار تفصيل حسب المقاس) بالمواصفات التالية:',
      ''
    ].concat(summaryLines || []).join('\n');
    return 'https://wa.me/' + normalized + '?text=' + encodeURIComponent(text);
  }

  return {
    PUBLIC_ORIGIN: PUBLIC_ORIGIN,
    DEFAULT_PHONE: DEFAULT_PHONE,
    buildInquiryMessage: buildInquiryMessage,
    buildWhatsAppUri: buildWhatsAppUri,
    buildComparisonMessage: buildComparisonMessage,
    buildComparisonWhatsAppUri: buildComparisonWhatsAppUri,
    buildCustomOrderWhatsAppUri: buildCustomOrderWhatsAppUri,
    normalizePhoneForWaMe: normalizePhoneForWaMe,
    resolveDirectImageUrl: resolveDirectImageUrl,
    resolveInquirySubject: resolveInquirySubject
  };
})();
