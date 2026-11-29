/**
 * PFA Backoffice Pro v3.0 — Utility Helpers
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var _toastTimer = null;

  function escH(s) {
    return String(s == null || s === '' ? '-' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escRaw(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtRp(n) {
    return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function fmtNum(n) {
    return Math.round(Number(n) || 0).toLocaleString('id-ID');
  }

  function toYmd(dt) {
    var d = dt instanceof Date ? dt : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function parseGps(str) {
    if (!str) return null;
    var clean = String(str).trim().replace(/\s+/g, ' ');
    var m = clean.match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
    if (!m) return null;
    var lat = parseFloat(m[1]);
    var lng = parseFloat(m[2]);
    if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return { lat: lat, lng: lng };
  }

  function showToast(msg, type) {
    var box = document.getElementById('boToast');
    if (!box) return;
    var bg = 'bg-slate-900 text-white border-slate-700';
    if (type === 'success') bg = 'bg-emerald-700 text-white border-emerald-600';
    else if (type === 'error') bg = 'bg-rose-700 text-white border-rose-600';
    else if (type === 'warning') bg = 'bg-amber-600 text-white border-amber-500';
    box.className = 'fixed bottom-5 right-5 z-[120] px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-xl transition-opacity duration-200 max-w-sm ' + bg;
    box.textContent = msg;
    box.style.opacity = '1';
    box.style.pointerEvents = 'auto';
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () {
      box.style.opacity = '0';
      box.style.pointerEvents = 'none';
    }, 3200);
  }

  function safeCopy(txt) {
    try {
      var ta = document.createElement('textarea');
      ta.value = String(txt || '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast('Berhasil disalin ke clipboard.', 'success');
      return true;
    } catch (e) {
      showToast('Gagal menyalin teks.', 'error');
      return false;
    }
  }

  function filterByRange(rows, rangeKey) {
    if (!Array.isArray(rows)) return [];
    if (rangeKey === 'all') return rows;
    var now = new Date();
    var cut = new Date(now);
    if (rangeKey === 'today') {
      // same day
    } else if (rangeKey === '7d') {
      cut.setDate(now.getDate() - 6);
    } else if (rangeKey === '30d') {
      cut.setDate(now.getDate() - 29);
    } else if (rangeKey === 'month') {
      cut = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    var cutStr = toYmd(cut);
    return rows.filter(function (r) {
      return String(r.tanggal || '').slice(0, 10) >= cutStr;
    });
  }

  function sortRows(rows, key, dir) {
    if (!key) return rows;
    var mult = dir === 'asc' ? 1 : -1;
    return rows.slice().sort(function (a, b) {
      var va = a[key];
      var vb = b[key];
      var na = Number(va);
      var nb = Number(vb);
      if (va !== '' && vb !== '' && !isNaN(na) && !isNaN(nb)) {
        return (na - nb) * mult;
      }
      return String(va || '').localeCompare(String(vb || ''), 'id', { numeric: true }) * mult;
    });
  }

  function paginateRows(rows, page, pageSize) {
    var total = rows.length;
    var totalPages = Math.max(1, Math.ceil(total / pageSize));
    var cur = Math.min(Math.max(1, page), totalPages);
    var start = (cur - 1) * pageSize;
    return {
      items: rows.slice(start, start + pageSize),
      page: cur,
      pageSize: pageSize,
      total: total,
      totalPages: totalPages,
      from: total ? start + 1 : 0,
      to: Math.min(start + pageSize, total)
    };
  }

  function renderPaginationBar(containerId, meta, onPageChange) {
    var el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">' +
        '<div class="tabular">Menampilkan <strong>' + meta.from + '–' + meta.to + '</strong> dari <strong>' + fmtNum(meta.total) + '</strong> data</div>' +
        '<div class="flex items-center gap-1">' +
          '<button type="button" data-pg="prev" class="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold disabled:opacity-40" ' + (meta.page <= 1 ? 'disabled' : '') + '>‹ Prev</button>' +
          '<span class="px-2 font-bold tabular">Hal ' + meta.page + ' / ' + meta.totalPages + '</span>' +
          '<button type="button" data-pg="next" class="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold disabled:opacity-40" ' + (meta.page >= meta.totalPages ? 'disabled' : '') + '>Next ›</button>' +
        '</div>' +
      '</div>';
    var prevBtn = el.querySelector('[data-pg="prev"]');
    var nextBtn = el.querySelector('[data-pg="next"]');
    if (prevBtn) prevBtn.onclick = function () { onPageChange(meta.page - 1); };
    if (nextBtn) nextBtn.onclick = function () { onPageChange(meta.page + 1); };
  }

  global.BO_UTILS = {
    escH: escH,
    escRaw: escRaw,
    fmtRp: fmtRp,
    fmtNum: fmtNum,
    toYmd: toYmd,
    parseGps: parseGps,
    showToast: showToast,
    safeCopy: safeCopy,
    filterByRange: filterByRange,
    sortRows: sortRows,
    paginateRows: paginateRows,
    renderPaginationBar: renderPaginationBar
  };
})(window);
