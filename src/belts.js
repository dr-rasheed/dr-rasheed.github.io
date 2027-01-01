// The seven reading levels, as on the blog: the articles are divided into seven equal steps.
window.READING_BELTS = [
  { level: 1, name: 'الأبيض', en: 'White', hex: '#e2e8f0', accentHex: '#64748b', textHex: '#1e293b' },
  { level: 2, name: 'الأصفر', en: 'Yellow', hex: '#eab308', accentHex: '#a16207', textHex: '#1f2937' },
  { level: 3, name: 'البرتقالي', en: 'Orange', hex: '#f97316', accentHex: '#c2410c', textHex: '#ffffff' },
  { level: 4, name: 'الأخضر', en: 'Green', hex: '#16a34a', accentHex: '#15803d', textHex: '#ffffff' },
  { level: 5, name: 'الأزرق', en: 'Blue', hex: '#2563eb', accentHex: '#1d4ed8', textHex: '#ffffff' },
  { level: 6, name: 'البني', en: 'Brown', hex: '#854d0e', accentHex: '#713f12', textHex: '#ffffff' },
  { level: 7, name: 'الأسود', en: 'Black', hex: '#111827', accentHex: '#d4af37', textHex: '#f8e6a8' }
];

window.getReadingLevelInfo = function(count, totalOverride) {
  var belts = window.READING_BELTS;
  var LEVELS = belts.length;
  var safeCount = Math.max(0, parseInt(count, 10) || 0);
  var liveTotal = (typeof totalOverride === 'number' && totalOverride > 0)
    ? totalOverride
    : (window.BlogIndex && typeof window.BlogIndex.getTotalCount === 'function' ? window.BlogIndex.getTotalCount() : 0);
  var total = liveTotal >= LEVELS ? liveTotal : 300;

  // تقسيم إجمالي المقالات إلى 7 شرائح تصاعدية متوازنة
  var tiers = [];
  var activeIdx = 0;
  for (var t = 1; t <= LEVELS; t++) {
    var b = belts[t - 1];
    var prevMax = t === 1 ? 0 : Math.floor((total * (t - 1)) / LEVELS);
    var minCount = t === 1 ? 0 : (prevMax + 1);
    var maxCount = t === LEVELS ? total : Math.floor((total * t) / LEVELS);
    if (safeCount >= minCount) {
      activeIdx = t - 1;
    }
    tiers.push({
      level: b.level,
      name: b.name,
      ar: 'المستوى ' + b.level + ' - ' + b.name,
      shortAr: b.name,
      en: 'Level ' + b.level + ' - ' + b.en,
      hex: b.hex,
      accentHex: b.accentHex,
      textHex: b.textHex,
      minCount: t === 1 ? 1 : minCount,
      maxCount: maxCount,
      state: 'locked'
    });
  }

  for (var i = 0; i < tiers.length; i++) {
    if (i < activeIdx) tiers[i].state = 'done';
    else if (i === activeIdx) tiers[i].state = 'current';
    else tiers[i].state = 'locked';
  }

  var cur = tiers[activeIdx];
  var isTopLevel = cur.level === LEVELS;
  var nextTier = isTopLevel ? cur : tiers[activeIdx + 1];
  var allCompleted = liveTotal > 0 && safeCount >= total;
  var nextThreshold = isTopLevel ? total : nextTier.minCount;
  var remaining = allCompleted ? 0 : Math.max(0, nextThreshold - safeCount);

  var spanStart = cur.level === 1 ? 0 : cur.minCount;
  var span = Math.max(1, nextThreshold - spanStart);
  var percentInLevel = allCompleted
    ? 100
    : Math.max(0, Math.min(99, Math.round(((safeCount - spanStart) / span) * 100)));
  if (isTopLevel && safeCount >= total) percentInLevel = 100;

  return {
    level: cur.level,
    totalLevels: LEVELS,
    beltName: cur.name,
    ar: cur.ar,
    shortAr: cur.shortAr,
    en: cur.en,
    hex: cur.hex,
    accentHex: cur.accentHex,
    textHex: cur.textHex,
    nextLevel: nextTier.level,
    nextBeltName: nextTier.name,
    nextAr: isTopLevel ? 'إتمام 100%' : nextTier.ar,
    nextEn: isTopLevel ? '100% Complete' : nextTier.en,
    nextHex: nextTier.hex,
    remaining: remaining,
    nextThreshold: nextThreshold,
    percentInLevel: percentInLevel,
    isTopLevel: isTopLevel,
    allCompleted: allCompleted,
    totalPosts: liveTotal > 0 ? liveTotal : 0,
    effectiveTotal: total,
    tiers: tiers
  };
};
