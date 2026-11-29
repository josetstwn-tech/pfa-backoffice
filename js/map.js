/**
 * PFA Backoffice Pro v3.0 — Interactive GIS Map (Leaflet + OpenStreetMap)
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var CFG = global.PFA_BO_CONFIG;
  var U = global.BO_UTILS;

  var _map = null;
  var _markersLayer = null;
  var _currentFilter = 'all';

  function ensureMap() {
    if (_map) return _map;
    var el = document.getElementById('boGisMap');
    if (!el || typeof global.L === 'undefined') return null;

    _map = global.L.map('boGisMap', { zoomControl: true }).setView(CFG.DEFAULT_CENTER, CFG.DEFAULT_ZOOM);
    global.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap | PFA ULP Pelabuhan Ratu'
    }).addTo(_map);
    _markersLayer = global.L.layerGroup().addTo(_map);
    return _map;
  }

  function makeCircleIcon(colorHex) {
    return global.L.divIcon({
      className: 'bo-map-pin',
      html: '<div style="width:14px;height:14px;border-radius:99px;background:' + colorHex + ';border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>',
      iconSize: [14, 14],
      iconAnchor: [7, 7]
    });
  }

  function renderMap(state, filterKey) {
    if (filterKey) _currentFilter = filterKey;
    var map = ensureMap();
    if (!map || !_markersLayer) return;

    _markersLayer.clearLayers();
    var bounds = [];
    var counts = { p2tlReal: 0, p2tlPot: 0, ggnLgsg: 0, ggnSmnt: 0, total: 0 };

    var showP2tl = (_currentFilter === 'all' || _currentFilter === 'p2tl' || _currentFilter === 'p2tl_real' || _currentFilter === 'p2tl_pot');
    var showGgn = (_currentFilter === 'all' || _currentFilter === 'gangguan' || _currentFilter === 'ggn_lgsg' || _currentFilter === 'ggn_smnt');

    if (showP2tl) {
      state.p2tl.forEach(function (r) {
        var pt = U.parseGps(r.gps);
        if (!pt) return;
        var isReal = String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1;
        if (_currentFilter === 'p2tl_real' && !isReal) return;
        if (_currentFilter === 'p2tl_pot' && isReal) return;

        if (isReal) counts.p2tlReal++; else counts.p2tlPot++;
        counts.total++;

        var col = isReal ? '#059669' : '#f59e0b';
        var mk = global.L.marker([pt.lat, pt.lng], { icon: makeCircleIcon(col) });
        var popupHtml =
          '<div style="min-width:210px;font-family:Inter,sans-serif;font-size:12px;">' +
            '<div style="font-weight:800;color:' + col + ';font-size:10px;text-transform:uppercase;">' + (isReal ? 'P2TL REALISASI' : 'P2TL POTENSI') + '</div>' +
            '<div style="font-weight:700;margin-top:2px;">' + U.escH(r.nama_pelanggan) + '</div>' +
            '<div style="color:#64748b;font-size:11px;">IDPEL: ' + U.escH(r.id_pelanggan) + ' • ' + U.escH(r.tanggal) + '</div>' +
            '<div style="margin-top:5px;"><strong>' + U.fmtNum(r.kwh_kedapatan) + ' kWh</strong> • <strong style="color:#be123c;">' + U.fmtRp(r.rupiah_ts) + '</strong></div>' +
            '<div style="color:#475569;font-size:11px;margin-top:2px;">' + U.escH(r.regu) + ' / ' + U.escH(r.petugas) + '</div>' +
            '<div style="margin-top:8px;display:flex;gap:6px;">' +
              '<button type="button" class="bo-map-open-det" data-type="p2tl" data-id="' + U.escRaw(r.id_key || r.id || r.id_pelanggan) + '" style="background:#005792;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Buka Detail</button>' +
              (r.folder_drive ? '<a href="' + U.escRaw(r.folder_drive) + '" target="_blank" rel="noopener" style="background:#f1f5f9;color:#0f172a;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;text-decoration:none;">Drive</a>' : '') +
            '</div>' +
          '</div>';
        mk.bindPopup(popupHtml);
        _markersLayer.addLayer(mk);
        bounds.push([pt.lat, pt.lng]);
      });
    }

    if (showGgn) {
      state.gangguan.forEach(function (g) {
        var pt = U.parseGps(g.gps);
        if (!pt) return;
        var isLgsg = String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1;
        if (_currentFilter === 'ggn_lgsg' && !isLgsg) return;
        if (_currentFilter === 'ggn_smnt' && isLgsg) return;

        if (isLgsg) counts.ggnLgsg++; else counts.ggnSmnt++;
        counts.total++;

        var col = isLgsg ? '#0284c7' : '#e11d48';
        var mk = global.L.marker([pt.lat, pt.lng], { icon: makeCircleIcon(col) });
        var popupHtml =
          '<div style="min-width:210px;font-family:Inter,sans-serif;font-size:12px;">' +
            '<div style="font-weight:800;color:' + col + ';font-size:10px;text-transform:uppercase;">GANTI METER • ' + U.escH(g.status_tl) + '</div>' +
            '<div style="font-weight:700;margin-top:2px;">' + U.escH(g.nama_pelanggan) + '</div>' +
            '<div style="color:#64748b;font-size:11px;">IDPEL: ' + U.escH(g.id_pelanggan) + ' • ' + U.escH(g.tanggal) + '</div>' +
            '<div style="margin-top:4px;font-size:11px;">Kerusakan: <strong>' + U.escH(g.sebab_kerusakan) + '</strong></div>' +
            '<div style="color:#475569;font-size:11px;">Posko ' + U.escH(g.posko) + ' / ' + U.escH(g.petugas) + '</div>' +
            '<div style="margin-top:8px;display:flex;gap:6px;">' +
              '<button type="button" class="bo-map-open-det" data-type="gangguan" data-id="' + U.escRaw(g.id_key || g.id || g.id_pelanggan) + '" style="background:#005792;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;cursor:pointer;">Buka Detail</button>' +
              (g.folder_drive ? '<a href="' + U.escRaw(g.folder_drive) + '" target="_blank" rel="noopener" style="background:#f1f5f9;color:#0f172a;border-radius:6px;padding:4px 9px;font-size:11px;font-weight:700;text-decoration:none;">Drive</a>' : '') +
            '</div>' +
          '</div>';
        mk.bindPopup(popupHtml);
        _markersLayer.addLayer(mk);
        bounds.push([pt.lat, pt.lng]);
      });
    }

    var statEl = document.getElementById('boMapStats');
    if (statEl) {
      statEl.innerHTML =
        '<span class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold tabular">Total Titik GPS: ' + counts.total + '</span>' +
        '<span class="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 font-semibold tabular">● P2TL Realisasi: ' + counts.p2tlReal + '</span>' +
        '<span class="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-semibold tabular">● P2TL Potensi: ' + counts.p2tlPot + '</span>' +
        '<span class="px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 font-semibold tabular">● Ganti Langsung: ' + counts.ggnLgsg + '</span>' +
        '<span class="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 font-semibold tabular">● Sementara/Dummy: ' + counts.ggnSmnt + '</span>';
    }

    setTimeout(function () {
      map.invalidateSize();
      if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
      }
    }, 120);
  }

  global.BO_MAP = {
    renderMap: renderMap
  };
})(window);
