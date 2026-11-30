(function (global) {
  'use strict';

  var U = global.BO_UTILS;
  var API = global.BO_API;

  var h2History = [];
  var lastDraftUp3 = '';

  function el(id) { return document.getElementById(id); }

  function getEdgeAiUrl() {
    var cfg = API.getSupaCfg ? API.getSupaCfg() : null;
    if (!cfg || !cfg.url || !cfg.key) return null;
    return {
      url: String(cfg.url).replace(/\/+$/, '') + '/functions/v1/ocr-dus',
      key: String(cfg.key)
    };
  }

  // -------------------------------------------------------
  // A. PREDIKSI RESTOCK BERBASIS BURN-RATE (di #page-gudang)
  // -------------------------------------------------------
  function mountRestockBurnRatePanel() {
    var page = el('page-gudang');
    if (!page || el('f2RestockWrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'f2RestockWrap';
    wrap.className = 'mt-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm';
    wrap.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
        '<div>' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">Prediksi Restock Berbasis Burn-Rate (30 Hari Terakhir)</div>' +
          '<div class="text-xs text-slate-500">Estimasi hari menuju habis (Runway) untuk kWh Meter per Posko &amp; Material Gudang 1–2.</div>' +
        '</div>' +
        '<div class="flex gap-2">' +
          '<button type="button" id="f2BtnReloadRestock" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200">Hitung Ulang</button>' +
          '<button type="button" id="f2BtnCopyDraftUp3" disabled class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-sky-700 hover:bg-sky-800 disabled:opacity-40 text-white">Salin Draft Permintaan UP3 (WA)</button>' +
        '</div>' +
      '</div>' +
      '<div id="f2RestockBody" class="overflow-x-auto text-xs text-slate-500">Klik tab Gudang untuk menghitung burn-rate live...</div>';
    page.appendChild(wrap);

    el('f2BtnReloadRestock').onclick = computeBurnRateRestock;
    el('f2BtnCopyDraftUp3').onclick = function () {
      if (!lastDraftUp3) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(lastDraftUp3).then(function () {
          U.showToast('Draft permintaan stok ke UP3 disalin! Siap paste ke WA.', 'success');
        }).catch(function () {
          window.prompt('Salin draft WA berikut:', lastDraftUp3);
        });
      } else {
        window.prompt('Salin draft WA berikut:', lastDraftUp3);
      }
    };
  }

  async function computeBurnRateRestock() {
    var box = el('f2RestockBody');
    if (!box) return;
    box.innerHTML = '<div class="py-3 text-slate-400">Menghitung burn-rate 30 hari terakhir dari Supabase...</div>';
    var d30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    var res = await Promise.all([
      API.fetchSupaJson('stock_kwh_meter?select=posko,status&limit=5000', 'GET').catch(function () { return []; }),
      API.fetchSupaJson('rekap_gangguan_ringkas?select=posko,no_meter_baru,tanggal&tanggal=gte.' + d30 + '&limit=2000', 'GET').catch(function () { return []; }),
      API.fetchSupaJson('master_material?select=kode,nama,stok,stok_min,satuan,lokasi_rak&limit=400', 'GET').catch(function () { return []; })
    ]);
    var stRows = Array.isArray(res[0]) ? res[0] : [];
    var ggnRows = Array.isArray(res[1]) ? res[1] : [];
    var matRows = Array.isArray(res[2]) ? res[2] : [];

    var pkMap = {};
    stRows.forEach(function (x) {
      var pk = String(x.posko || 'TANPA POSKO').toUpperCase();
      if (!pkMap[pk]) pkMap[pk] = { ambil: 0, retur: 0, pakai30: 0 };
      pkMap[pk].ambil++;
      if (String(x.status || '').toUpperCase().indexOf('RETUR') !== -1) pkMap[pk].retur++;
    });
    ggnRows.forEach(function (g) {
      var pk = String(g.posko || 'TANPA POSKO').toUpperCase();
      if (pkMap[pk] && String(g.no_meter_baru || '').replace(/\D/g, '').length >= 10) pkMap[pk].pakai30++;
    });

    var rows = [];
    var draftLines = [
      '*PERMINTAAN RESTOCK kWh METER & MATERIAL*',
      '_PT PLN (Persero) ULP Pelabuhan Ratu_',
      'Tanggal: ' + new Date().toISOString().slice(0, 10),
      ''
    ];
    var urgentCount = 0;

    Object.keys(pkMap).sort().forEach(function (pk) {
      var p = pkMap[pk];
      var sisa = Math.max(0, p.ambil - p.retur - p.pakai30);
      var burn = p.pakai30 / 30.0;
      var runway = burn > 0 ? Math.floor(sisa / burn) : 999;
      var saranOrder = burn > 0 ? Math.max(0, Math.ceil((burn * 30) - sisa)) : 0;
      var status = runway < 7 ? 'KRITIS' : (runway <= 14 ? 'MENIPIS' : 'AMAN');
      if (status !== 'AMAN' && saranOrder > 0) {
        urgentCount++;
        draftLines.push('• kWh Meter POSKO ' + pk + ': sisa ' + sisa + ' unit (pakai ' + burn.toFixed(1) + '/hr, est. ' + runway + ' hr) → Usulan: *+' + saranOrder + ' unit*');
      }
      rows.push({
        kat: 'kWh POSKO', nama: 'POSKO ' + pk, sisa: sisa + ' unit',
        burn: burn.toFixed(1) + '/hr', runway: runway >= 999 ? 'Stabil' : (runway + ' hari'),
        order: saranOrder > 0 ? ('+' + saranOrder + ' unit') : '-', status: status, sortKey: runway
      });
    });

    matRows.forEach(function (m) {
      var stok = Number(m.stok) || 0;
      var mn = Number(m.stok_min) || 5;
      if (stok <= mn * 1.5) {
        var status = stok <= mn ? 'KRITIS' : 'MENIPIS';
        var saran = Math.max(mn * 2 - stok, mn);
        urgentCount++;
        draftLines.push('• Material ' + m.nama + ' (' + m.kode + '): sisa ' + stok + ' ' + (m.satuan || 'bh') + ' (min ' + mn + ') → Usulan: *+' + saran + ' ' + (m.satuan || 'bh') + '*');
        rows.push({
          kat: 'MATERIAL', nama: m.nama + ' (' + m.kode + ')', sisa: stok + ' ' + (m.satuan || 'bh'),
          burn: 'Min ' + mn, runway: status === 'KRITIS' ? '<7 hari' : '7-14 hari',
          order: '+' + saran + ' ' + (m.satuan || 'bh'), status: status, sortKey: status === 'KRITIS' ? 2 : 10
        });
      }
    });

    rows.sort(function (a, b) { return a.sortKey - b.sortKey; });
    draftLines.push('', 'Mohon dukungan pengiriman dari Gudang UP3 Sukabumi. Terima kasih.');
    lastDraftUp3 = urgentCount > 0 ? draftLines.join('\n') : '';
    var btnCopy = el('f2BtnCopyDraftUp3');
    if (btnCopy) btnCopy.disabled = !lastDraftUp3;

    if (!rows.length) {
      box.innerHTML = '<div class="py-3 text-slate-400">Belum ada data stok posko atau material untuk dihitung.</div>';
      return;
    }

    box.innerHTML = '<table class="w-full text-left border-collapse"><thead><tr class="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-400"><th class="py-2 pr-2">Kategori</th><th class="py-2 pr-2">Item / Posko</th><th class="py-2 pr-2 text-right">Sisa</th><th class="py-2 pr-2 text-right">Burn-Rate</th><th class="py-2 pr-2 text-right">Est. Habis</th><th class="py-2 pr-2 text-right">Saran Order 30 Hr</th><th class="py-2 text-right">Status</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var pill = r.status === 'KRITIS' ? 'bg-rose-100 text-rose-800' : (r.status === 'MENIPIS' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800');
        return '<tr class="border-b border-slate-100 dark:border-slate-800">' +
          '<td class="py-2 pr-2 font-bold text-slate-500">' + U.escH(r.kat) + '</td>' +
          '<td class="py-2 pr-2 font-bold text-slate-800 dark:text-slate-100">' + U.escH(r.nama) + '</td>' +
          '<td class="py-2 pr-2 text-right font-mono">' + U.escH(r.sisa) + '</td>' +
          '<td class="py-2 pr-2 text-right font-mono text-slate-500">' + U.escH(r.burn) + '</td>' +
          '<td class="py-2 pr-2 text-right font-bold">' + U.escH(r.runway) + '</td>' +
          '<td class="py-2 pr-2 text-right font-bold text-sky-700 dark:text-sky-400">' + U.escH(r.order) + '</td>' +
          '<td class="py-2 text-right"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ' + pill + '">' + r.status + '</span></td>' +
        '</tr>';
      }).join('') + '</tbody></table>';
  }

  // -------------------------------------------------------
  // B. FLOATING AGENT HYDROGEN PANEL DI BACKOFFICE PC
  // -------------------------------------------------------
  function mountAgentHydrogenPc() {
    if (el('f2HydrogenFab')) return;
    var fab = document.createElement('button');
    fab.id = 'f2HydrogenFab';
    fab.type = 'button';
    fab.className = 'fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-full bg-[#003B73] hover:bg-[#002b54] text-white text-xs font-bold shadow-lg flex items-center gap-2 border border-white/20';
    fab.innerHTML = '<span style="width:8px;height:8px;border-radius:50%;background:#f5b700;display:inline-block;"></span><span>Agent Hydrogen</span>';
    document.body.appendChild(fab);

    var panel = document.createElement('div');
    panel.id = 'f2HydrogenPanel';
    panel.className = 'hidden fixed bottom-20 right-5 z-50 w-[390px] max-w-[94vw] h-[540px] max-h-[80vh] bg-[#f8fafc] dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden';
    panel.innerHTML =
      '<div class="px-4 py-3 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">' +
        '<div>' +
          '<div class="text-sm font-extrabold text-slate-900 dark:text-white">Agent Hydrogen</div>' +
          '<div class="text-[11px] text-slate-500">Asisten Operasional Live • ULP Pelabuhan Ratu</div>' +
        '</div>' +
        '<div class="flex items-center gap-2">' +
          '<button type="button" id="f2H2Clear" class="text-[11px] font-bold text-slate-500 hover:text-slate-800">Reset</button>' +
          '<button type="button" id="f2H2Close" class="text-slate-400 hover:text-slate-700 text-lg leading-none">&times;</button>' +
        '</div>' +
      '</div>' +
      '<div id="f2H2Msgs" class="flex-1 overflow-y-auto p-3 space-y-3 text-xs">' +
        '<div class="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-700 dark:text-slate-200">' +
          'Halo Admin! Saya terhubung langsung ke Supabase live. Tanyakan rekap hari ini, stok posko menipis, antrean approval, atau cek IDPEL tertentu.' +
        '</div>' +
      '</div>' +
      '<div class="px-3 pt-2 pb-1 flex gap-1.5 overflow-x-auto bg-[#f8fafc] dark:bg-slate-900">' +
        '<button type="button" class="f2-h2-q shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">Rekap hari ini</button>' +
        '<button type="button" class="f2-h2-q shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">Posko stok menipis</button>' +
        '<button type="button" class="f2-h2-q shrink-0 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">Antrean approval</button>' +
      '</div>' +
      '<div class="p-3 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex gap-2">' +
        '<input type="text" id="f2H2Input" placeholder="Tanya data live, stok, atau SOP..." class="flex-1 px-3 py-2 rounded-full border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none">' +
        '<button type="button" id="f2H2Send" class="px-3.5 py-2 rounded-full bg-[#003B73] text-white text-xs font-bold">Kirim</button>' +
      '</div>';
    document.body.appendChild(panel);

    fab.onclick = function () { panel.classList.toggle('hidden'); };
    el('f2H2Close').onclick = function () { panel.classList.add('hidden'); };
    el('f2H2Clear').onclick = function () {
      h2History = [];
      el('f2H2Msgs').innerHTML = '<div class="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-500">Percakapan direset. Silakan ajukan pertanyaan baru.</div>';
    };

    async function sendH2(promptTxt) {
      var q = String(promptTxt || el('f2H2Input').value || '').trim();
      if (!q) return;
      el('f2H2Input').value = '';
      var msgs = el('f2H2Msgs');
      msgs.innerHTML += '<div class="flex justify-end"><div class="max-w-[82%] bg-[#003B73] text-white rounded-2xl rounded-br-sm px-3 py-2">' + U.escH(q) + '</div></div>';
      var waitId = 'h2w_' + Date.now();
      msgs.innerHTML += '<div id="' + waitId + '" class="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-400">Agent Hydrogen sedang membaca data...</div>';
      msgs.scrollTop = msgs.scrollHeight;

      var edge = getEdgeAiUrl();
      var sess = API.getSession ? (API.getSession() || {}) : {};
      var reply = '';
      var usedLive = false;
      try {
        if (edge) {
          var resp = await fetch(edge.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: edge.key, Authorization: 'Bearer ' + edge.key },
            body: JSON.stringify({
              mode: 'chat', prompt: q, history: h2History.slice(-6),
              userRole: sess.role || 'ADMIN', userName: sess.nama || 'Admin PC'
            })
          });
          var j = await resp.json();
          if (j && j.reply) { reply = j.reply; usedLive = Boolean(j.usedLiveData); }
          else reply = (j && j.message) || 'Tidak ada respons dari Edge Function ocr-dus.';
        } else {
          reply = 'Konfigurasi Supabase belum termuat. Silakan login terlebih dahulu.';
        }
      } catch (e) {
        reply = 'Gagal terhubung ke Agent Hydrogen: ' + (e.message || e);
      }

      h2History.push({ role: 'user', text: q }, { role: 'model', text: reply });
      var wEl = el(waitId);
      if (wEl) {
        var liveBadge = usedLive ? '<div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold mb-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Data Live Supabase</div>' : '';
        wEl.className = 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed';
        wEl.innerHTML = liveBadge + '<div>' + U.escH(reply) + '</div>' +
          '<div class="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 flex gap-3 text-[11px] font-bold text-sky-700">' +
            '<button type="button" class="f2-h2-copy">Salin Teks</button>' +
          '</div>';
        var cp = wEl.querySelector('.f2-h2-copy');
        if (cp) cp.onclick = function () {
          if (navigator.clipboard) navigator.clipboard.writeText(reply).then(function () { U.showToast('Jawaban Agent Hydrogen disalin.', 'success'); });
        };
      }
      msgs.scrollTop = msgs.scrollHeight;
    }

    el('f2H2Send').onclick = function () { sendH2(); };
    el('f2H2Input').onkeydown = function (ev) { if (ev.key === 'Enter') sendH2(); };
    panel.querySelectorAll('.f2-h2-q').forEach(function (b) {
      b.onclick = function () { sendH2(b.textContent); };
    });
  }

  function initFase2() {
    mountRestockBurnRatePanel();
    mountAgentHydrogenPc();
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-page="gudang"]') : null;
      if (btn) setTimeout(computeBurnRateRestock, 250);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFase2);
  else setTimeout(initFase2, 500);
})(window);
