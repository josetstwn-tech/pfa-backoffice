/**
 * PFA Backoffice Pro v3.0 — All 12 Page Renderers
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var CFG = global.PFA_BO_CONFIG;
  var U = global.BO_UTILS;
  var API = global.BO_API;

  var _chartP2tl = null;
  var _chartGgn = null;

  function renderDashboard(state) {
    var pList = U.filterByRange(state.p2tl, state.dashRange);
    var gList = U.filterByRange(state.gangguan, state.dashRange);

    var pReal = pList.filter(function (x) { return String(x.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1; });
    var realKwh = 0, totTs = 0;
    pReal.forEach(function (x) {
      realKwh += Number(x.kwh_kedapatan) || 0;
      totTs += Number(x.rupiah_ts) || 0;
    });

    var gLgsg = gList.filter(function (x) { return String(x.status_tl || '').toLowerCase().indexOf('langsung') !== -1; }).length;
    var gSmnt = gList.length - gLgsg;
    var gPct = gList.length ? Math.round((gLgsg / gList.length) * 100) : 0;

    var gudangTersedia = state.gudangRaw.filter(function (m) {
      return String(m.status || 'TERSEDIA').toUpperCase() === 'TERSEDIA';
    }).length;

    var el;
    if ((el = document.getElementById('kpiP2tlKwh'))) el.textContent = U.fmtNum(realKwh) + ' kWh';
    if ((el = document.getElementById('kpiP2tlSub'))) el.textContent = pReal.length + ' Realisasi • ' + (pList.length - pReal.length) + ' Potensi';
    if ((el = document.getElementById('kpiP2tlRp'))) el.textContent = U.fmtRp(totTs);
    if ((el = document.getElementById('kpiGgnTotal'))) el.textContent = U.fmtNum(gList.length) + ' Plg';
    if ((el = document.getElementById('kpiGgnSub'))) el.textContent = 'Langsung: ' + gLgsg + ' (' + gPct + '%) • Smnt: ' + gSmnt;
    if ((el = document.getElementById('kpiGudangTotal'))) el.textContent = U.fmtNum(gudangTersedia) + ' Unit';
    if ((el = document.getElementById('kpiGudangSub'))) el.textContent = state.pengukuran.length + ' Pengukuran APP • ' + state.users.length + ' Akun';

    // Regu P2TL aggregation
    var reguMap = {};
    pList.forEach(function (r) {
      var rg = (r.regu || 'TANPA REGU').toUpperCase();
      if (!reguMap[rg]) reguMap[rg] = { realKwh: 0, potKwh: 0, realCnt: 0, potCnt: 0, rp: 0 };
      if (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1) {
        reguMap[rg].realCnt++;
        reguMap[rg].realKwh += Number(r.kwh_kedapatan) || 0;
        reguMap[rg].rp += Number(r.rupiah_ts) || 0;
      } else {
        reguMap[rg].potCnt++;
        reguMap[rg].potKwh += Number(r.kwh_kedapatan) || 0;
      }
    });
    var rLabels = Object.keys(reguMap).sort(function (a, b) { return reguMap[b].rp - reguMap[a].rp; });

    // Posko Gangguan aggregation
    var pkMap = {};
    gList.forEach(function (g) {
      var pk = (g.posko || 'TANPA POSKO').toUpperCase();
      if (!pkMap[pk]) pkMap[pk] = { lgsg: 0, smnt: 0 };
      if (String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1) pkMap[pk].lgsg++;
      else pkMap[pk].smnt++;
    });
    var pLabels = Object.keys(pkMap).sort(function (a, b) { return (pkMap[b].lgsg + pkMap[b].smnt) - (pkMap[a].lgsg + pkMap[a].smnt); });

    // Render Charts
    if (typeof global.Chart !== 'undefined') {
      var isDark = document.documentElement.classList.contains('dark');
      var tickCol = isDark ? '#94a3b8' : '#475569';
      var gridCol = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)';

      var c1 = document.getElementById('chartP2tlRegu');
      if (c1) {
        if (_chartP2tl) _chartP2tl.destroy();
        _chartP2tl = new global.Chart(c1, {
          type: 'bar',
          data: {
            labels: rLabels.length ? rLabels : ['Belum ada data'],
            datasets: [
              { label: 'Realisasi (kWh)', data: rLabels.map(function (k) { return Math.round(reguMap[k].realKwh); }), backgroundColor: '#059669', borderRadius: 6, barPercentage: 0.68 },
              { label: 'Potensi (kWh)', data: rLabels.map(function (k) { return Math.round(reguMap[k].potKwh); }), backgroundColor: '#f59e0b', borderRadius: 6, barPercentage: 0.68 }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: tickCol, font: { size: 11 } } } },
            scales: {
              x: { ticks: { color: tickCol, font: { size: 10 } }, grid: { display: false } },
              y: { ticks: { color: tickCol, font: { size: 10 } }, grid: { color: gridCol } }
            }
          }
        });
      }

      var c2 = document.getElementById('chartGgnPosko');
      if (c2) {
        if (_chartGgn) _chartGgn.destroy();
        _chartGgn = new global.Chart(c2, {
          type: 'bar',
          data: {
            labels: pLabels.length ? pLabels : ['Belum ada data'],
            datasets: [
              { label: 'Diganti Langsung', data: pLabels.map(function (k) { return pkMap[k].lgsg; }), backgroundColor: '#0284c7', borderRadius: 6, barPercentage: 0.65 },
              { label: 'Sementara / Dummy', data: pLabels.map(function (k) { return pkMap[k].smnt; }), backgroundColor: '#e11d48', borderRadius: 6, barPercentage: 0.65 }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { labels: { color: tickCol, font: { size: 11 } } } },
            scales: {
              x: { ticks: { color: tickCol, font: { size: 10 } }, grid: { display: false } },
              y: { ticks: { color: tickCol, font: { size: 10 } }, grid: { color: gridCol } }
            }
          }
        });
      }
    }

    // Ranking Regu P2TL Table
    var rankReguEl = document.getElementById('dashRankRegu');
    if (rankReguEl) {
      var totRealR = 0, totPotR = 0, totKwhR = 0, totRpR = 0;
      var rowsHtml = rLabels.map(function (k, idx) {
        var m = reguMap[k];
        totRealR += m.realCnt; totPotR += m.potCnt; totKwhR += m.realKwh; totRpR += m.rp;
        return '<tr>' +
          '<td class="px-3 py-2 font-bold text-slate-400 tabular">#' + (idx + 1) + '</td>' +
          '<td class="px-3 py-2 font-bold">' + U.escH(k) + '</td>' +
          '<td class="px-3 py-2 text-right tabular text-emerald-600 font-bold">' + m.realCnt + '</td>' +
          '<td class="px-3 py-2 text-right tabular text-amber-600">' + m.potCnt + '</td>' +
          '<td class="px-3 py-2 text-right tabular font-semibold">' + U.fmtNum(m.realKwh) + '</td>' +
          '<td class="px-3 py-2 text-right tabular font-bold text-rose-600">' + U.fmtRp(m.rp) + '</td>' +
        '</tr>';
      }).join('');
      if (rLabels.length) {
        rowsHtml += '<tr class="bg-slate-50 dark:bg-slate-800/70 font-extrabold border-t-2 border-slate-200 dark:border-slate-700">' +
          '<td class="px-3 py-2 text-slate-500">Σ</td>' +
          '<td class="px-3 py-2">TOTAL (' + rLabels.length + ' Regu)</td>' +
          '<td class="px-3 py-2 text-right tabular text-emerald-700">' + totRealR + '</td>' +
          '<td class="px-3 py-2 text-right tabular text-amber-700">' + totPotR + '</td>' +
          '<td class="px-3 py-2 text-right tabular">' + U.fmtNum(totKwhR) + '</td>' +
          '<td class="px-3 py-2 text-right tabular text-rose-700">' + U.fmtRp(totRpR) + '</td>' +
        '</tr>';
      }
      rankReguEl.innerHTML = rowsHtml || '<tr><td colspan="6" class="text-center py-5 text-slate-400">Belum ada data P2TL pada periode ini.</td></tr>';
    }

    // Pending Action Queue
    var pendWrap = document.getElementById('dashPendingList');
    if (pendWrap) {
      var items = [];
      state.approvals.filter(function (a) { return a.status === 'MENUNGGU'; }).slice(0, 4).forEach(function (a) {
        items.push({ page: 'gudang', badge: 'GUDANG', col: 'bg-amber-100 text-amber-800', text: a.posko + ' minta ' + a.jumlah + ' unit ' + a.jenis, sub: a.petugas + ' • ' + a.tanggal });
      });
      state.suratMasuk.filter(function (s) { return s.status === 'MENUNGGU'; }).slice(0, 4).forEach(function (s) {
        items.push({ page: 'surat', badge: 'SURAT', col: 'bg-sky-100 text-sky-800', text: s.pengirim + ' — ' + s.perihal, sub: s.noAgenda + ' • ' + s.tanggal });
      });
      var dummyCnt = state.gangguan.filter(function (g) { return String(g.status_tl || '').toLowerCase().indexOf('langsung') === -1; }).length;
      if (dummyCnt > 0) {
        items.push({ page: 'sla', badge: 'SLA METER', col: 'bg-rose-100 text-rose-800', text: dummyCnt + ' pelanggan berstatus Sementara / Dummy', sub: 'Perlu tindak lanjut ganti meter permanen' });
      }
      pendWrap.innerHTML = items.length ? items.map(function (it) {
        return '<button type="button" data-jump-page="' + it.page + '" class="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-500 transition flex items-start justify-between gap-2">' +
          '<div><div class="text-xs font-bold">' + U.escH(it.text) + '</div><div class="text-[11px] text-slate-500 mt-0.5">' + U.escH(it.sub) + '</div></div>' +
          '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ' + it.col + '">' + it.badge + '</span>' +
        '</button>';
      }).join('') : '<div class="text-xs text-emerald-600 font-semibold py-4 text-center">Semua antrean operasional terkendali.</div>';
    }
  }

  function renderP2tlPage(state) {
    var dFrom = (document.getElementById('p2tlDateFrom') || {}).value || '';
    var dTo = (document.getElementById('p2tlDateTo') || {}).value || dFrom;
    var tahap = (document.getElementById('p2tlFilterTahap') || {}).value || 'ALL';
    var kw = ((document.getElementById('p2tlSearch') || {}).value || '').trim().toLowerCase();

    var base = state.p2tl.filter(function (r) {
      var d = String(r.tanggal || '').slice(0, 10);
      if (dFrom && d < dFrom) return false;
      if (dTo && d > dTo) return false;
      var isR = String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1;
      if (tahap === 'REALISASI' && !isR) return false;
      if (tahap === 'POTENSI' && isR) return false;
      return true;
    });

    // Regu filter chips
    var rMap = {};
    base.forEach(function (r) {
      var rg = (r.regu || 'TANPA REGU').toUpperCase();
      if (!rMap[rg]) rMap[rg] = { cnt: 0, rp: 0 };
      rMap[rg].cnt++;
      if (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1) rMap[rg].rp += Number(r.rupiah_ts) || 0;
    });
    var cards = document.getElementById('p2tlReguCards');
    if (cards) {
      cards.innerHTML = Object.keys(rMap).sort().map(function (k) {
        var act = state.p2tlReguSel === k;
        return '<button type="button" data-regu-pick="' + U.escRaw(k) + '" class="text-left rounded-xl p-2.5 border transition ' + (act ? 'border-sky-600 bg-sky-50 dark:bg-sky-900/30 ring-1 ring-sky-400' : 'border-slate-200 dark:border-slate-700 hover:border-sky-400') + '">' +
          '<div class="flex items-center justify-between"><span class="font-bold text-[11px] text-sky-700 dark:text-sky-300">' + U.escH(k) + '</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular">' + rMap[k].cnt + '</span></div>' +
          '<div class="text-[10px] text-rose-600 dark:text-rose-400 font-bold mt-1 tabular">' + U.fmtRp(rMap[k].rp) + '</div>' +
        '</button>';
      }).join('');
      cards.querySelectorAll('[data-regu-pick]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-regu-pick');
          state.p2tlReguSel = (state.p2tlReguSel === v) ? 'ALL' : v;
          state.p2tlPage = 1;
          renderP2tlPage(state);
        };
      });
    }

    var rows = base.filter(function (r) {
      if (state.p2tlReguSel !== 'ALL' && (r.regu || 'TANPA REGU').toUpperCase() !== state.p2tlReguSel) return false;
      if (!kw) return true;
      return [r.id_pelanggan, r.nama_pelanggan, r.regu, r.petugas, r.no_ba, r.golongan_pelanggaran, r.golongan].join(' ').toLowerCase().indexOf(kw) !== -1;
    });

    rows = U.sortRows(rows, state.p2tlSort.key, state.p2tlSort.dir);
    state.filteredP2tl = rows;
    var meta = U.paginateRows(rows, state.p2tlPage, state.pageSize);
    state.p2tlPage = meta.page;

    var tbody = document.getElementById('p2tlTableBody');
    if (tbody) {
      tbody.innerHTML = meta.items.map(function (r, i) {
        var realIdx = (meta.page - 1) * meta.pageSize + i;
        var isR = String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1;
        return '<tr>' +
          '<td class="px-3 py-2 tabular text-xs text-slate-500">' + U.escH(r.tanggal) + '</td>' +
          '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded-md text-[10px] font-bold ' + (isR ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800') + '">' + (isR ? 'REALISASI' : 'POTENSI') + '</span></td>' +
          '<td class="px-3 py-2"><div class="font-semibold text-xs">' + U.escH(r.nama_pelanggan) + '</div><div class="text-[10px] text-slate-500 font-mono">' + U.escH(r.id_pelanggan) + '</div></td>' +
          '<td class="px-3 py-2 text-xs"><div class="font-semibold">' + U.escH(r.regu) + '</div><div class="text-[10px] text-slate-500">' + U.escH(r.petugas) + '</div></td>' +
          '<td class="px-3 py-2 text-right font-semibold tabular text-xs">' + U.fmtNum(r.kwh_kedapatan) + '</td>' +
          '<td class="px-3 py-2 text-right font-bold text-rose-600 dark:text-rose-400 tabular text-xs">' + U.fmtRp(r.rupiah_ts) + '</td>' +
          '<td class="px-3 py-2 text-center whitespace-nowrap">' +
            '<button type="button" class="bo-open-det px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white text-[11px] font-bold transition" data-type="p2tl" data-idx="' + realIdx + '">Detail</button>' +
          '</td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="7" class="text-center py-8 text-slate-400 text-xs">Tidak ada data P2TL sesuai filter.</td></tr>';
    }
    U.renderPaginationBar('p2tlPagination', meta, function (p) { state.p2tlPage = p; renderP2tlPage(state); });
  }

  function renderGangguanPage(state) {
    var dFrom = (document.getElementById('ggnDateFrom') || {}).value || '';
    var dTo = (document.getElementById('ggnDateTo') || {}).value || dFrom;
    var stSel = (document.getElementById('ggnFilterStatus') || {}).value || 'ALL';
    var kw = ((document.getElementById('ggnSearch') || {}).value || '').trim().toLowerCase();

    var base = state.gangguan.filter(function (g) {
      var d = String(g.tanggal || '').slice(0, 10);
      if (dFrom && d < dFrom) return false;
      if (dTo && d > dTo) return false;
      var st = String(g.status_tl || '').toLowerCase();
      if (stSel === 'LANGSUNG' && st.indexOf('langsung') === -1) return false;
      if (stSel === 'SEMENTARA' && st.indexOf('sementara') === -1) return false;
      if (stSel === 'DUMMY' && st.indexOf('dummy') === -1) return false;
      return true;
    });

    var pkMap = {};
    base.forEach(function (g) {
      var pk = (g.posko || 'TANPA POSKO').toUpperCase();
      if (!pkMap[pk]) pkMap[pk] = { lgsg: 0, smnt: 0, total: 0 };
      pkMap[pk].total++;
      if (String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1) pkMap[pk].lgsg++;
      else pkMap[pk].smnt++;
    });
    var cards = document.getElementById('ggnPoskoCards');
    if (cards) {
      cards.innerHTML = Object.keys(pkMap).sort().map(function (k) {
        var p = pkMap[k];
        var act = state.ggnPoskoSel === k;
        return '<button type="button" data-posko-pick="' + U.escRaw(k) + '" class="text-left rounded-xl p-2.5 border transition ' + (act ? 'border-sky-600 bg-sky-50 dark:bg-sky-900/30 ring-1 ring-sky-400' : 'border-slate-200 dark:border-slate-700 hover:border-sky-400') + '">' +
          '<div class="flex items-center justify-between"><span class="font-bold text-[11px] text-sky-700 dark:text-sky-300">' + U.escH(k) + '</span><span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 tabular">' + p.total + '</span></div>' +
          '<div class="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 tabular">Lgsg: <strong>' + p.lgsg + '</strong> • Smnt: <strong class="text-rose-500">' + p.smnt + '</strong></div>' +
        '</button>';
      }).join('');
      cards.querySelectorAll('[data-posko-pick]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-posko-pick');
          state.ggnPoskoSel = (state.ggnPoskoSel === v) ? 'ALL' : v;
          state.ggnPage = 1;
          renderGangguanPage(state);
        };
      });
    }

    var rows = base.filter(function (g) {
      if (state.ggnPoskoSel !== 'ALL' && (g.posko || 'TANPA POSKO').toUpperCase() !== state.ggnPoskoSel) return false;
      if (!kw) return true;
      return [g.id_pelanggan, g.nama_pelanggan, g.posko, g.petugas, g.status_tl, g.no_meter_baru, g.nama_pelapor, g.no_pelapor].join(' ').toLowerCase().indexOf(kw) !== -1;
    });
    if (state.ggnOnlyDouble) {
      var cnt = {};
      rows.forEach(function (r) { cnt[r.id_pelanggan] = (cnt[r.id_pelanggan] || 0) + 1; });
      rows = rows.filter(function (r) { return cnt[r.id_pelanggan] > 1; });
    }

    rows = U.sortRows(rows, state.ggnSort.key, state.ggnSort.dir);
    state.filteredGgn = rows;
    var meta = U.paginateRows(rows, state.ggnPage, state.pageSize);
    state.ggnPage = meta.page;

    var tbody = document.getElementById('ggnTableBody');
    if (tbody) {
      tbody.innerHTML = meta.items.map(function (g, i) {
        var realIdx = (meta.page - 1) * meta.pageSize + i;
        var isL = String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1;
        return '<tr>' +
          '<td class="px-3 py-2 tabular text-xs text-slate-500">' + U.escH(g.tanggal) + '</td>' +
          '<td class="px-3 py-2 font-bold text-xs text-sky-700 dark:text-sky-300">' + U.escH(g.posko) + '</td>' +
          '<td class="px-3 py-2"><div class="font-semibold text-xs">' + U.escH(g.nama_pelanggan) + '</div><div class="text-[10px] text-slate-500 font-mono">' + U.escH(g.id_pelanggan) + '</div></td>' +
          '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded-md text-[10px] font-bold ' + (isL ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800') + '">' + U.escH(g.status_tl) + '</span></td>' +
          '<td class="px-3 py-2 font-mono text-xs">' + U.escH(g.no_meter_baru) + '</td>' +
          '<td class="px-3 py-2 text-xs"><div>' + U.escH(g.nama_pelapor) + '</div><div class="text-[10px] text-slate-500">' + U.escH(g.no_pelapor) + '</div></td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(g.petugas) + '</td>' +
          '<td class="px-3 py-2 text-center whitespace-nowrap">' +
            '<button type="button" class="bo-open-det px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white text-[11px] font-bold transition" data-type="gangguan" data-idx="' + realIdx + '">Detail</button>' +
          '</td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="8" class="text-center py-8 text-slate-400 text-xs">Tidak ada data Ganti Meter sesuai filter.</td></tr>';
    }
    U.renderPaginationBar('ggnPagination', meta, function (p) { state.ggnPage = p; renderGangguanPage(state); });
  }

  function renderPengukuranPage(state) {
    var kw = ((document.getElementById('ukrSearch') || {}).value || '').trim().toLowerCase();
    var rows = state.pengukuran.filter(function (u) {
      if (!kw) return true;
      return [u.id_pelanggan, u.nama_pelanggan, u.tarif_daya, u.petugas].join(' ').toLowerCase().indexOf(kw) !== -1;
    });
    state.filteredUkr = rows;
    var meta = U.paginateRows(rows, state.ukrPage, state.pageSize);
    state.ukrPage = meta.page;

    var tbody = document.getElementById('ukrTableBody');
    if (tbody) {
      tbody.innerHTML = meta.items.map(function (u, i) {
        var realIdx = (meta.page - 1) * meta.pageSize + i;
        return '<tr>' +
          '<td class="px-3 py-2 tabular text-xs text-slate-500">' + U.escH(u.tanggal) + '</td>' +
          '<td class="px-3 py-2"><div class="font-semibold text-xs">' + U.escH(u.nama_pelanggan) + '</div><div class="text-[10px] text-slate-500 font-mono">' + U.escH(u.id_pelanggan) + '</div></td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(u.tarif_daya) + '</td>' +
          '<td class="px-3 py-2 text-right font-mono text-xs tabular">' + U.escH(u.fkm || '1') + '</td>' +
          '<td class="px-3 py-2 text-right font-semibold text-xs tabular">' + U.escH(u.deviasi_kwh) + '</td>' +
          '<td class="px-3 py-2 text-right font-semibold text-xs tabular">' + U.escH(u.rata_ct) + '</td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(u.petugas) + '</td>' +
          '<td class="px-3 py-2 text-center">' +
            '<button type="button" class="bo-open-det px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-600 hover:text-white text-[11px] font-bold transition" data-type="pengukuran" data-idx="' + realIdx + '">Detail</button>' +
          '</td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="8" class="text-center py-8 text-slate-400 text-xs">Belum ada data pengukuran APP/CT.</td></tr>';
    }
    U.renderPaginationBar('ukrPagination', meta, function (p) { state.ukrPage = p; renderPengukuranPage(state); });
  }

  function renderGudangPage(state) {
    var kw = ((document.getElementById('gudangSearch') || {}).value || '').trim().toLowerCase();
    var jenis = state.gudangJenis || 'ALL';
    var list = state.gudangRaw.filter(function (m) {
      if (jenis !== 'ALL' && String(m.jenis_meter || m.jenis || '').toUpperCase().indexOf(jenis) === -1) return false;
      if (!kw) return true;
      return [m.no_meter, m.no_dus, m.palet_nama || m.palet, m.status, m.jenis || m.jenis_meter].join(' ').toLowerCase().indexOf(kw) !== -1;
    });

    var availList = state.gudangRaw.filter(function (m) { return String(m.status || 'TERSEDIA').toUpperCase() === 'TERSEDIA'; });
    var tersedia = availList.length;
    var dusUniq = {};
    availList.forEach(function (m) { if (m.no_dus) dusUniq[String(m.no_dus).trim().toUpperCase()] = true; });
    var jmlDus = Object.keys(dusUniq).length;
    var prb = availList.filter(function (m) { return String(m.jenis || m.jenis_meter || '').toUpperCase().indexOf('PRA') !== -1; }).length;
    var psk = tersedia - prb;

    var sumEl = document.getElementById('gudangSummaryBar');
    if (sumEl) {
      sumEl.innerHTML =
        '<div class="bo-card p-3"><div class="text-[10px] font-bold text-slate-400 uppercase">Total Tersedia</div><div class="text-xl font-extrabold text-sky-600 tabular mt-0.5">' + U.fmtNum(tersedia) + ' <span class="text-xs font-bold text-slate-400">(' + jmlDus + ' dus)</span></div></div>' +
        '<div class="bo-card p-3"><div class="text-[10px] font-bold text-slate-400 uppercase">Prabayar</div><div class="text-xl font-extrabold text-emerald-600 tabular mt-0.5">' + U.fmtNum(prb) + '</div></div>' +
        '<div class="bo-card p-3"><div class="text-[10px] font-bold text-slate-400 uppercase">Pascabayar</div><div class="text-xl font-extrabold text-indigo-600 tabular mt-0.5">' + U.fmtNum(psk) + '</div></div>' +
        '<div class="bo-card p-3"><div class="text-[10px] font-bold text-slate-400 uppercase">Antrean Persetujuan</div><div class="text-xl font-extrabold text-amber-600 tabular mt-0.5">' + state.approvals.filter(function (a) { return a.status === 'MENUNGGU'; }).length + '</div></div>';
    }

    var appEl = document.getElementById('gudangApprovalList');
    if (appEl) {
      appEl.innerHTML = state.approvals.slice(0, 15).map(function (a) {
        var stCls = a.status === 'MENUNGGU' ? 'bg-amber-100 text-amber-800' : (a.status === 'DISETUJUI' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800');
        return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-xs font-bold">' + U.escH(a.posko) + ' • ' + U.fmtNum(a.jumlah) + ' unit ' + U.escH(a.jenis) + '</div>' +
            '<div class="text-[11px] text-slate-500">' + U.escH(a.noTrx) + ' • ' + U.escH(a.petugas) + ' • ' + U.escH(a.tanggal) + '</div>' +
          '</div>' +
          '<span class="px-2 py-0.5 rounded-md text-[10px] font-bold ' + stCls + '">' + U.escH(a.status) + '</span>' +
        '</div>';
      }).join('') || '<div class="text-xs text-slate-400 py-4 text-center">Belum ada antrean penarikan meter.</div>';
    }

    var tbody = document.getElementById('gudangTableBody');
    if (tbody) {
      tbody.innerHTML = list.slice(0, 150).map(function (m) {
        var st = String(m.status || 'TERSEDIA').toUpperCase();
        var stCls = st === 'TERSEDIA' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700';
        return '<tr>' +
          '<td class="px-3 py-2 font-mono text-xs font-bold">' + U.escH(m.no_meter) + '</td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(m.no_dus) + '</td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(m.palet_nama || m.palet || 'PALET 1') + ' (L' + (m.posisi_lapis || m.lapis || 1) + '/K' + (m.posisi_kolom || m.kolom || 1) + ')</td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(m.jenis || m.jenis_meter || '-') + ' ' + U.escH(m.fasa || '') + '</td>' +
          '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold ' + stCls + '">' + U.escH(st) + '</span></td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="5" class="text-center py-6 text-slate-400 text-xs">Belum ada stok nomor meter di tabel gudang_meter_mentah.</td></tr>';
    }
  }

  function renderSuratPage(state) {
    var wrap = document.getElementById('suratListWrap');
    if (!wrap) return;
    wrap.innerHTML = state.suratMasuk.map(function (s) {
      var stCls = s.status === 'MENUNGGU' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800';
      return '<div class="bo-card p-3.5 flex flex-wrap items-center justify-between gap-3">' +
        '<div>' +
          '<div class="flex items-center gap-2"><span class="font-mono text-[11px] font-bold text-sky-600">' + U.escH(s.noAgenda) + '</span><span class="px-2 py-0.5 rounded text-[10px] font-bold ' + stCls + '">' + U.escH(s.status) + '</span></div>' +
          '<div class="font-bold text-sm mt-1">' + U.escH(s.perihal) + '</div>' +
          '<div class="text-xs text-slate-500 mt-0.5">Pengirim: <strong>' + U.escH(s.pengirim) + '</strong> • Security: ' + U.escH(s.penerima) + ' • ' + U.escH(s.tanggal) + '</div>' +
        '</div>' +
        (s.fotoUrl ? '<a href="' + U.escRaw(s.fotoUrl) + '" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700">Lihat Foto Surat</a>' : '') +
      '</div>';
    }).join('') || '<div class="bo-card p-8 text-center text-xs text-slate-400">Belum ada data surat masuk dari Security.</div>';
  }

  function renderSlaPage(state) {
    var dummies = state.gangguan.filter(function (g) {
      return String(g.status_tl || '').toLowerCase().indexOf('langsung') === -1;
    });
    var pots = state.p2tl.filter(function (p) {
      return String(p.tahap_p2tl || '').toUpperCase().indexOf('REAL') === -1;
    });

    var dEl = document.getElementById('slaDummyList');
    if (dEl) {
      dEl.innerHTML = dummies.slice(0, 60).map(function (d) {
        return '<div class="p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-xs font-bold">' + U.escH(d.nama_pelanggan) + ' <span class="font-mono text-slate-500">(' + U.escH(d.id_pelanggan) + ')</span></div>' +
            '<div class="text-[11px] text-slate-500">' + U.escH(d.tanggal) + ' • Posko ' + U.escH(d.posko) + ' • ' + U.escH(d.status_tl) + '</div>' +
          '</div>' +
          '<span class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold shrink-0">PENDING</span>' +
        '</div>';
      }).join('') || '<div class="text-xs text-emerald-600 py-4 text-center">Tidak ada meter Sementara/Dummy tertunggak.</div>';
    }

    var pEl = document.getElementById('slaP2tlList');
    if (pEl) {
      pEl.innerHTML = pots.slice(0, 60).map(function (p) {
        return '<div class="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-xs font-bold">' + U.escH(p.nama_pelanggan) + ' <span class="font-mono text-slate-500">(' + U.escH(p.id_pelanggan) + ')</span></div>' +
            '<div class="text-[11px] text-slate-500">' + U.escH(p.tanggal) + ' • ' + U.escH(p.regu) + ' • ' + U.fmtNum(p.kwh_kedapatan) + ' kWh</div>' +
          '</div>' +
          '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">POTENSI</span>' +
        '</div>';
      }).join('') || '<div class="text-xs text-emerald-600 py-4 text-center">Semua temuan P2TL sudah terealisasi.</div>';
    }
  }

  function renderAkunPage(state) {
    var kw = ((document.getElementById('akunSearch') || {}).value || '').trim().toLowerCase();
    var rows = state.users.filter(function (u) {
      if (!kw) return true;
      return [u.username, u.nama, u.role, u.regu, u.posko].join(' ').toLowerCase().indexOf(kw) !== -1;
    });
    var tbody = document.getElementById('boUsersTableBody');
    if (tbody) {
      tbody.innerHTML = rows.map(function (u) {
        var active = u.aktif !== false && String(u.status || 'AKTIF').toUpperCase() !== 'NONAKTIF';
        return '<tr>' +
          '<td class="px-3 py-2 font-mono text-xs font-bold">' + U.escH(u.username) + '</td>' +
          '<td class="px-3 py-2 text-xs font-semibold">' + U.escH(u.nama) + '</td>' +
          '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">' + U.escH(u.role) + '</span></td>' +
          '<td class="px-3 py-2 text-xs">' + U.escH(u.regu || u.posko) + '</td>' +
          '<td class="px-3 py-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold ' + (active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800') + '">' + (active ? 'AKTIF' : 'NONAKTIF') + '</span></td>' +
        '</tr>';
      }).join('') || '<tr><td colspan="5" class="text-center py-6 text-slate-400 text-xs">Tidak ada data akun ditemukan.</td></tr>';
    }
  }

  function renderDilKctPage(state) {
    var el = document.getElementById('dilDbStatsCards');
    if (!el) return;
    var st = state.dbStats || {};
    var entries = [
      { label: 'Master DIL Pelanggan', val: st.master_dil || st.dil_count || '-' },
      { label: 'Master KCT Token', val: st.master_kct || st.kct_count || '-' },
      { label: 'Rekap P2TL Ringkas', val: state.p2tl.length },
      { label: 'Rekap Ganti Meter', val: state.gangguan.length }
    ];
    el.innerHTML = entries.map(function (e) {
      return '<div class="bo-card p-3.5"><div class="text-[10px] font-bold uppercase text-slate-400">' + e.label + '</div><div class="text-2xl font-extrabold text-sky-600 tabular mt-1">' + (typeof e.val === 'number' ? U.fmtNum(e.val) : U.escH(e.val)) + '</div></div>';
    }).join('');
  }

  function renderAuditPage(state) {
    var tbody = document.getElementById('auditTableBody');
    if (!tbody) return;
    tbody.innerHTML = state.auditLogs.map(function (a) {
      return '<tr>' +
        '<td class="px-3 py-2 tabular text-xs text-slate-500">' + U.escH(a.waktu) + '</td>' +
        '<td class="px-3 py-2 text-xs font-bold">' + U.escH(a.aksi) + '</td>' +
        '<td class="px-3 py-2 text-xs">' + U.escH(a.modul) + '</td>' +
        '<td class="px-3 py-2 text-xs text-slate-500">' + U.escH(a.detail) + '</td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="4" class="text-center py-6 text-slate-400 text-xs">Belum ada aktivitas pada sesi ini.</td></tr>';
  }

  function renderPermMatrix(map) {
    var tbl = document.getElementById('boPermMatrixTable');
    if (!tbl) return;
    var th = CFG.PERM_ROLES.map(function (r) {
      return '<th class="px-2 py-2 text-center border border-slate-200 dark:border-slate-700 text-[11px]">' + r.l + '</th>';
    }).join('');
    var trs = Object.keys(CFG.PERM_MODS).map(function (mk) {
      var allowed = Array.isArray(map[mk]) ? map[mk].map(function (x) { return String(x).toUpperCase(); }) : [];
      var tds = CFG.PERM_ROLES.map(function (r) {
        var chk = (r.k === 'ADMIN' || allowed.indexOf(r.k) !== -1) ? ' checked' : '';
        var dis = (r.k === 'ADMIN') ? ' disabled' : '';
        return '<td class="px-2 py-1.5 text-center border border-slate-200 dark:border-slate-700"><input type="checkbox" class="bo-perm-chk w-4 h-4 accent-sky-600" data-mod="' + mk + '" data-role="' + r.k + '"' + chk + dis + '></td>';
      }).join('');
      return '<tr><td class="px-3 py-1.5 font-semibold text-xs border border-slate-200 dark:border-slate-700">' + CFG.PERM_MODS[mk] + '</td>' + tds + '</tr>';
    }).join('');
    tbl.innerHTML = '<thead><tr><th class="px-3 py-2 text-left border border-slate-200 dark:border-slate-700 text-[11px]">Modul Aplikasi</th>' + th + '</tr></thead><tbody>' + trs + '</tbody>';
  }

  async function loadPermMatrixLive() {
    var status = document.getElementById('boPermStatus');
    if (status) status.textContent = 'Memuat hak akses dari GAS...';
    var res = await API.callGas({ action: 'admin_get_module_permissions' });
    if (res && res.status === 'success' && res.permissions) {
      renderPermMatrix(res.permissions);
      if (status) status.textContent = 'Matriks hak akses berhasil dimuat live.';
    } else {
      if (status) status.textContent = (res && res.message) || 'Gagal memuat matriks hak akses.';
    }
  }

  async function savePermMatrixLive() {
    var nextMap = {};
    Object.keys(CFG.PERM_MODS).forEach(function (k) { nextMap[k] = []; });
    document.querySelectorAll('.bo-perm-chk:checked').forEach(function (chk) {
      var m = chk.getAttribute('data-mod');
      var r = chk.getAttribute('data-role');
      if (nextMap[m] && nextMap[m].indexOf(r) === -1) nextMap[m].push(r);
    });
    var res = await API.callGas({ action: 'admin_save_module_permissions', permissions: nextMap });
    if (res && res.status === 'success') {
      U.showToast('Matriks Hak Akses berhasil disimpan!', 'success');
    } else {
      U.showToast((res && res.message) || 'Gagal menyimpan hak akses.', 'error');
    }
  }

  global.BO_PAGES = {
    renderDashboard: renderDashboard,
    renderP2tlPage: renderP2tlPage,
    renderGangguanPage: renderGangguanPage,
    renderPengukuranPage: renderPengukuranPage,
    renderGudangPage: renderGudangPage,
    renderSuratPage: renderSuratPage,
    renderSlaPage: renderSlaPage,
    renderAkunPage: renderAkunPage,
    renderDilKctPage: renderDilKctPage,
    renderAuditPage: renderAuditPage,
    loadPermMatrixLive: loadPermMatrixLive,
    savePermMatrixLive: savePermMatrixLive
  };
})(window);
