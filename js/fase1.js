(function (global) {
  'use strict';

  var U = global.BO_UTILS;
  var API = global.BO_API;

  var stateF1 = {
    frozen: false,
    parsedImportRows: [],
    sapRows: [],
    rekonDiff: null
  };

  function el(id) { return document.getElementById(id); }

  // -------------------------------------------------------
  // A. Sakelar Freeze Gudang + Approval Gudang PC + Audit Trail Stok (di #page-gudang)
  // -------------------------------------------------------
  function mountGudangFase1Panel() {
    var page = el('page-gudang');
    if (!page || el('f1GudangWrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'f1GudangWrap';
    wrap.className = 'mt-6 space-y-4';
    wrap.innerHTML =
      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">' +
        '<div>' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">❄️ Kontrol Freeze Gudang (Stock Opname)</div>' +
          '<div id="f1FreezeStatusTxt" class="text-xs text-slate-500 mt-0.5">Memeriksa status sakelar gudang...</div>' +
        '</div>' +
        '<div class="flex items-center gap-2">' +
          '<button type="button" id="f1BtnToggleFreeze" class="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white">Muat Status...</button>' +
        '</div>' +
      '</div>' +

      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="flex items-center justify-between mb-3">' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">✅ Antrean Approval Gudang &amp; Material (Langsung dari PC)</div>' +
          '<button type="button" id="f1BtnReloadApp" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200">Segarkan</button>' +
        '</div>' +
        '<div id="f1ApproveList" class="space-y-2 text-xs text-slate-500">Memuat antrean approval...</div>' +
      '</div>' +

      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="flex items-center justify-between mb-3">' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">🧾 Audit Trail Stok (Before / After)</div>' +
          '<button type="button" id="f1BtnReloadAuditStok" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200">Segarkan</button>' +
        '</div>' +
        '<div id="f1AuditStokTable" class="overflow-x-auto text-xs text-slate-500">Memuat riwayat perubahan stok...</div>' +
      '</div>';
    page.appendChild(wrap);

    el('f1BtnToggleFreeze').onclick = async function () {
      var nextVal = !stateF1.frozen;
      var alasan = nextVal ? (window.prompt('Alasan Freeze Gudang (misal: Stock Opname Akhir Bulan):', 'Stock Opname Bulanan') || 'Stock Opname') : 'Stock Opname Selesai';
      var r = await API.callGas({ action: 'admin_set_freeze_gudang', frozen: nextVal, alasan: alasan });
      if (r && r.status === 'success') {
        U.showToast(r.message, 'success');
        refreshFreezeAndAudit();
      } else {
        U.showToast((r && r.message) || 'Gagal mengubah status Freeze.', 'error');
      }
    };
    el('f1BtnReloadApp').onclick = loadPcApprovals;
    el('f1BtnReloadAuditStok').onclick = refreshFreezeAndAudit;
  }

  async function refreshFreezeAndAudit() {
    var fr = await API.callGas({ action: 'admin_get_freeze_gudang' });
    if (fr && fr.status === 'success') {
      stateF1.frozen = Boolean(fr.frozen);
      var stEl = el('f1FreezeStatusTxt');
      var btn = el('f1BtnToggleFreeze');
      if (stEl) stEl.textContent = stateF1.frozen ? ('TERKUNCI (FREEZE) • ' + (fr.alasan || 'Stock Opname') + ' oleh ' + (fr.updatedBy || 'Admin')) : 'AKTIF (Normal — transaksi keluar/masuk gudang berjalan).';
      if (btn) {
        btn.textContent = stateF1.frozen ? '🔓 Buka Freeze Gudang' : '❄️ Aktifkan Freeze Gudang';
        btn.className = stateF1.frozen
          ? 'px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white'
          : 'px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white';
      }
    }
    var au = await API.callGas({ action: 'admin_get_audit_stok', limit: 60 });
    var box = el('f1AuditStokTable');
    if (box) {
      var rows = (au && au.status === 'success' && Array.isArray(au.data)) ? au.data : [];
      if (!rows.length) {
        box.innerHTML = '<div class="py-3 text-center text-slate-400">Belum ada catatan audit stok.</div>';
      } else {
        box.innerHTML = '<table class="w-full text-left border-collapse"><thead><tr class="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-400"><th class="py-2 pr-2">Waktu</th><th class="py-2 pr-2">Modul</th><th class="py-2 pr-2">Item</th><th class="py-2 pr-2">Aksi</th><th class="py-2 pr-2">Before → After</th><th class="py-2">Pelaku / Alasan</th></tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr class="border-b border-slate-100 dark:border-slate-800">' +
              '<td class="py-1.5 pr-2 whitespace-nowrap">' + U.esc(String(r.waktu || '').slice(0, 16).replace('T', ' ')) + '</td>' +
              '<td class="py-1.5 pr-2 font-bold">' + U.esc(r.modul || '-') + '</td>' +
              '<td class="py-1.5 pr-2">' + U.esc(r.kode_item || '') + ' ' + U.esc(r.nama_item || '') + '</td>' +
              '<td class="py-1.5 pr-2"><span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-bold">' + U.esc(r.aksi || '-') + '</span></td>' +
              '<td class="py-1.5 pr-2 font-mono">' + (r.stok_sebelum || 0) + ' → <strong>' + (r.stok_sesudah || 0) + '</strong> (' + ((r.selisih >= 0 ? '+' : '') + (r.selisih || 0)) + ')</td>' +
              '<td class="py-1.5">' + U.esc(r.pelaku || '-') + (r.alasan ? (' • ' + U.esc(r.alasan)) : '') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
    }
  }

  async function loadPcApprovals() {
    var box = el('f1ApproveList');
    if (!box) return;
    box.innerHTML = '<div class="text-slate-400">Mengambil antrean dari Supabase...</div>';
    var res = await Promise.all([
      API.fetchSupaJson('rekap_material?select=no_surat,jenis,asal_tujuan,ringkasan,status,op_nama,tanggal&status=eq.MENUNGGU_ADMIN_GUDANG&order=tanggal.desc&limit=50', 'GET').catch(function () { return []; }),
      API.fetchSupaJson('log_keluar_meter_mentah?select=no_transaksi,jenis,tujuan,penerima,jumlah_unit,daftar_dus,approval_status,waktu_keluar&approval_status=eq.MENUNGGU_ADMIN&order=created_at.desc&limit=50', 'GET').catch(function () { return []; })
    ]);
    var mats = Array.isArray(res[0]) ? res[0] : [];
    var mtrs = Array.isArray(res[1]) ? res[1] : [];
    if (!mats.length && !mtrs.length) {
      box.innerHTML = '<div class="py-2 text-emerald-600 font-semibold">✓ Tidak ada antrean approval Material atau Nomor Meter yang menunggu.</div>';
      return;
    }
    var html = [];
    mats.forEach(function (m) {
      html.push(
        '<div class="p-3 rounded-xl border border-amber-200 bg-amber-50/60 dark:bg-slate-900 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">' +
          '<div><span class="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">MATERIAL</span> <strong class="ml-1">' + U.esc(m.no_surat) + '</strong> • ' + U.esc(m.asal_tujuan || '-') + '<div class="text-[11px] text-slate-500 mt-0.5">' + U.esc(m.ringkasan || '-') + ' • Oleh: ' + U.esc(m.op_nama || '-') + '</div></div>' +
          '<div class="flex gap-1.5">' +
            '<button type="button" class="f1-mat-act px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold" data-ns="' + U.esc(m.no_surat) + '" data-dec="SETUJU">✓ Setujui</button>' +
            '<button type="button" class="f1-mat-act px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold" data-ns="' + U.esc(m.no_surat) + '" data-dec="TOLAK">✕ Tolak</button>' +
          '</div>' +
        '</div>'
      );
    });
    mtrs.forEach(function (g) {
      html.push(
        '<div class="p-3 rounded-xl border border-amber-200 bg-amber-50/60 dark:bg-slate-900 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">' +
          '<div><span class="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold">NOMOR METER</span> <strong class="ml-1">' + U.esc(g.no_transaksi) + '</strong> • ' + U.esc(g.tujuan || '-') + ' (' + (g.jumlah_unit || 0) + ' unit)<div class="text-[11px] text-slate-500 mt-0.5">Dus: ' + U.esc(g.daftar_dus || '-') + ' • Penerima: ' + U.esc(g.penerima || '-') + '</div></div>' +
          '<div class="flex gap-1.5">' +
            '<button type="button" class="f1-mtr-act px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold" data-trx="' + U.esc(g.no_transaksi) + '" data-dec="APPROVE">✓ Setujui</button>' +
            '<button type="button" class="f1-mtr-act px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold" data-trx="' + U.esc(g.no_transaksi) + '" data-dec="REJECT">✕ Tolak</button>' +
          '</div>' +
        '</div>'
      );
    });
    box.innerHTML = html.join('');

    box.querySelectorAll('.f1-mat-act').forEach(function (b) {
      b.onclick = async function () {
        var ns = b.getAttribute('data-ns');
        var dec = b.getAttribute('data-dec');
        var cat = dec === 'TOLAK' ? (window.prompt('Alasan penolakan material:', '') || '') : 'Disetujui dari Backoffice PC';
        var r = await API.callGas({ action: 'admin_bo_approve_material', no_surat: ns, keputusan: dec, catatan: cat });
        U.showToast((r && r.message) || 'Selesai', (r && r.status === 'success') ? 'success' : 'error');
        loadPcApprovals();
      };
    });
    box.querySelectorAll('.f1-mtr-act').forEach(function (b) {
      b.onclick = async function () {
        var trx = b.getAttribute('data-trx');
        var dec = b.getAttribute('data-dec');
        var cat = dec === 'REJECT' ? (window.prompt('Alasan penolakan nomor meter:', '') || '') : '';
        var r = await API.callGas({ action: 'gudang_meter_approve', no_transaksi: trx, decision: dec, alasan: cat, auto_drop_posko: dec === 'APPROVE' });
        U.showToast((r && r.message) || 'Selesai', (r && r.status === 'success') ? 'success' : 'error');
        loadPcApprovals();
      };
    });
  }

  // -------------------------------------------------------
  // B. Disposisi Surat Masuk dari PC (di #page-surat)
  // -------------------------------------------------------
  function mountSuratFase1Panel() {
    var page = el('page-surat');
    if (!page || el('f1SuratWrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'f1SuratWrap';
    wrap.className = 'mt-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm';
    wrap.innerHTML =
      '<div class="flex items-center justify-between mb-3">' +
        '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">📨 Disposisi Cepat Surat Masuk (Langsung dari PC)</div>' +
        '<button type="button" id="f1BtnReloadSurat" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700">Segarkan</button>' +
      '</div>' +
      '<div id="f1SuratList" class="space-y-2 text-xs text-slate-500">Memuat surat masuk...</div>';
    page.appendChild(wrap);
    el('f1BtnReloadSurat').onclick = loadPcSurat;
  }

  async function loadPcSurat() {
    var box = el('f1SuratList');
    if (!box) return;
    var rows = await API.fetchSupaJson('surat_masuk_security?select=*&status=neq.SELESAI&order=created_at.desc&limit=40', 'GET').catch(function () { return []; });
    if (!Array.isArray(rows) || !rows.length) {
      box.innerHTML = '<div class="py-2 text-emerald-600 font-semibold">✓ Semua surat masuk sudah selesai ditindaklanjuti.</div>';
      return;
    }
    box.innerHTML = rows.map(function (s) {
      return '<div class="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">' +
        '<div><strong>' + U.esc(s.no_agenda || '-') + '</strong> • ' + U.esc(s.pengirim || s.asal_surat || '-') + ' <span class="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">' + U.esc(s.status || 'MENUNGGU_ADMIN') + '</span>' +
        '<div class="text-[11px] text-slate-500 mt-0.5">' + U.esc(s.perihal || '-') + (s.ditujukan_kepada ? (' • Disposisi: ' + U.esc(s.ditujukan_kepada)) : '') + '</div></div>' +
        '<div class="flex gap-1.5">' +
          '<button type="button" class="f1-srt-act px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold" data-na="' + U.esc(s.no_agenda) + '" data-st="DIDISPOSISIKAN">Disposisi</button>' +
          '<button type="button" class="f1-srt-act px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold" data-na="' + U.esc(s.no_agenda) + '" data-st="SELESAI">Selesai</button>' +
        '</div></div>';
    }).join('');
    box.querySelectorAll('.f1-srt-act').forEach(function (b) {
      b.onclick = async function () {
        var na = b.getAttribute('data-na');
        var st = b.getAttribute('data-st');
        var tujuan = st === 'DIDISPOSISIKAN' ? (window.prompt('Disposisi ke (misal: TL TE / TL Teknik / Regu P2TL):', 'TL Transaksi Energi') || '') : '';
        if (st === 'DIDISPOSISIKAN' && !tujuan) return;
        var cat = window.prompt('Catatan Admin (opsional):', '') || '';
        var r = await API.callGas({ action: 'admin_bo_disposisi_surat', no_agenda: na, status: st, disposisi_ke: tujuan, catatan: cat });
        U.showToast((r && r.message) || 'Selesai', (r && r.status === 'success') ? 'success' : 'error');
        loadPcSurat();
      };
    });
  }

  // -------------------------------------------------------
  // C. Pusat Import Excel/CSV Nomor Meter UP3 & Rekonsiliasi PFA vs SAP/AGO (di #page-dilkct)
  // -------------------------------------------------------
  function mountImportRekonPanel() {
    var page = el('page-dilkct');
    if (!page || el('f1ImportRekonWrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'f1ImportRekonWrap';
    wrap.className = 'mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4';
    wrap.innerHTML =
      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100 mb-1">📥 Pusat Import Excel/CSV Nomor Meter UP3</div>' +
        '<div class="text-xs text-slate-500 mb-3">Unggah file Excel (.xlsx) atau CSV berisi kolom <code>no_meter</code> (dan opsional <code>no_dus, jenis, fasa, merk, palet</code>).</div>' +
        '<input type="file" id="f1Up3File" accept=".xlsx,.xls,.csv" class="block w-full text-xs mb-2 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-bold">' +
        '<div id="f1Up3Preview" class="text-xs text-slate-500 mb-2">Belum ada file dipilih.</div>' +
        '<button type="button" id="f1BtnRunImportUp3" disabled class="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 disabled:opacity-40 text-white">Import ke Gudang Meter Supabase</button>' +
      '</div>' +

      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100 mb-1">⚖️ Rekonsiliasi Stok PFA vs SAP / AGO</div>' +
        '<div class="text-xs text-slate-500 mb-3">Unggah daftar nomor meter dari SAP/AGO (.xlsx/.csv) untuk membandingkan selisih dengan stok PFA secara instan.</div>' +
        '<input type="file" id="f1SapFile" accept=".xlsx,.xls,.csv" class="block w-full text-xs mb-2 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-bold">' +
        '<div id="f1RekonResult" class="text-xs text-slate-500 mb-2">Pilih file SAP/AGO untuk mulai mencocokkan.</div>' +
        '<button type="button" id="f1BtnExportRekon" disabled class="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 disabled:opacity-40 text-white">Unduh Hasil Rekonsiliasi (.xlsx)</button>' +
      '</div>';
    page.appendChild(wrap);

    function parseSheetFile(file, cb) {
      if (!file || !global.XLSX) return;
      var reader = new FileReader();
      reader.onload = function (e) {
        try {
          var wb = global.XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
          var ws = wb.Sheets[wb.SheetNames[0]];
          var json = global.XLSX.utils.sheet_to_json(ws, { defval: '' });
          cb(json);
        } catch (err) {
          U.showToast('Gagal membaca file: ' + err.message, 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    }

    el('f1Up3File').onchange = function (ev) {
      parseSheetFile(ev.target.files[0], function (rows) {
        var norm = [];
        rows.forEach(function (r) {
          var keys = Object.keys(r);
          var pick = function (pats) {
            for (var i = 0; i < keys.length; i++) {
              var kl = keys[i].toLowerCase().replace(/[^a-z0-9]/g, '');
              for (var j = 0; j < pats.length; j++) if (kl.indexOf(pats[j]) !== -1) return String(r[keys[i]] || '').trim();
            }
            return '';
          };
          var nm = pick(['nometer', 'nomet', 'serial', 'meter']).replace(/\D/g, '');
          if (nm.length >= 10 && nm.length <= 13) {
            norm.push({
              no_meter: nm,
              no_dus: pick(['nodus', 'box', 'dus']) || 'IMPORT-UP3',
              jenis: pick(['jenis', 'tipe']) || 'PRABAYAR',
              fasa: pick(['fasa', 'phase']) || '1P',
              merk: pick(['merk', 'brand']) || '',
              palet: pick(['palet', 'rak']) || 'PALET-IMPORT'
            });
          }
        });
        stateF1.parsedImportRows = norm;
        el('f1Up3Preview').innerHTML = 'Terbaca <strong>' + norm.length + ' nomor meter valid</strong> dari ' + rows.length + ' baris.';
        el('f1BtnRunImportUp3').disabled = norm.length === 0;
      });
    };

    el('f1BtnRunImportUp3').onclick = async function () {
      if (!stateF1.parsedImportRows.length) return;
      this.disabled = true;
      this.textContent = 'Mengimpor...';
      var r = await API.callGas({ action: 'admin_import_meter_up3_batch', rows: stateF1.parsedImportRows });
      this.disabled = false;
      this.textContent = 'Import ke Gudang Meter Supabase';
      U.showToast((r && r.message) || 'Selesai', (r && r.status === 'success') ? 'success' : 'error');
    };

    el('f1SapFile').onchange = function (ev) {
      parseSheetFile(ev.target.files[0], async function (rows) {
        var sapSet = {};
        rows.forEach(function (r) {
          Object.keys(r).forEach(function (k) {
            var m = String(r[k] || '').replace(/\D/g, '');
            if (m.length >= 11 && m.length <= 12) sapSet[m] = true;
          });
        });
        el('f1RekonResult').innerHTML = 'Mencocokkan ' + Object.keys(sapSet).length + ' nomor meter SAP dengan Supabase PFA...';
        var pfaRes = await Promise.all([
          API.fetchSupaJson('gudang_meter_mentah?select=no_meter,no_dus,status&limit=5000', 'GET').catch(function () { return []; }),
          API.fetchSupaJson('stock_kwh_meter?select=no_meter,posko,status&limit=5000', 'GET').catch(function () { return []; })
        ]);
        var pfaSet = {};
        (Array.isArray(pfaRes[0]) ? pfaRes[0] : []).forEach(function (x) { pfaSet[String(x.no_meter || '').replace(/\D/g, '')] = 'GUDANG (' + (x.status || '-') + ')'; });
        (Array.isArray(pfaRes[1]) ? pfaRes[1] : []).forEach(function (x) { pfaSet[String(x.no_meter || '').replace(/\D/g, '')] = 'POSKO ' + (x.posko || '-'); });

        var cocok = [], hanyaSap = [], hanyaPfa = [];
        Object.keys(sapSet).forEach(function (nm) {
          if (pfaSet[nm]) cocok.push({ no_meter: nm, status_pfa: pfaSet[nm], hasil: 'COCOK' });
          else hanyaSap.push({ no_meter: nm, status_pfa: 'TIDAK ADA DI PFA', hasil: 'HANYA DI SAP/AGO' });
        });
        Object.keys(pfaSet).forEach(function (nm) {
          if (nm && !sapSet[nm]) hanyaPfa.push({ no_meter: nm, status_pfa: pfaSet[nm], hasil: 'HANYA DI PFA' });
        });
        stateF1.rekonDiff = { cocok: cocok, hanyaSap: hanyaSap, hanyaPfa: hanyaPfa };
        el('f1RekonResult').innerHTML =
          '<div class="flex flex-wrap gap-2 mt-1">' +
            '<span class="px-2 py-1 rounded bg-emerald-100 text-emerald-800 font-bold">Cocok: ' + cocok.length + '</span>' +
            '<span class="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold">Hanya di SAP: ' + hanyaSap.length + '</span>' +
            '<span class="px-2 py-1 rounded bg-amber-100 text-amber-800 font-bold">Hanya di PFA: ' + hanyaPfa.length + '</span>' +
          '</div>';
        el('f1BtnExportRekon').disabled = false;
      });
    };

    el('f1BtnExportRekon').onclick = function () {
      if (!stateF1.rekonDiff || !global.XLSX) return;
      var wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(stateF1.rekonDiff.hanyaSap), 'Hanya_Di_SAP');
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(stateF1.rekonDiff.hanyaPfa), 'Hanya_Di_PFA');
      global.XLSX.utils.book_append_sheet(wb, global.XLSX.utils.json_to_sheet(stateF1.rekonDiff.cocok), 'Cocok');
      global.XLSX.writeFile(wb, 'Rekonsiliasi_PFA_vs_SAP_' + new Date().toISOString().slice(0, 10) + '.xlsx');
    };
  }

  // -------------------------------------------------------
  // D. Soft Delete (Sampah 7 Hari) + Auto-Duplicate Cleaner + Master Data UI (di #page-settings)
  // -------------------------------------------------------
  function mountSettingsFase1Panel() {
    var page = el('page-settings');
    if (!page || el('f1SettingsWrap')) return;
    var wrap = document.createElement('div');
    wrap.id = 'f1SettingsWrap';
    wrap.className = 'mt-6 space-y-4';
    wrap.innerHTML =
      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
          '<div><div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">🧹 Auto-Duplicate Cleaner (P2TL &amp; Gangguan)</div><div class="text-xs text-slate-500">Pindai baris ganda dan bersihkan otomatis dengan arsip aman ke Sampah 7 Hari.</div></div>' +
          '<div class="flex gap-2">' +
            '<button type="button" id="f1BtnScanDup" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-white">Pindai Duplikat</button>' +
            '<button type="button" id="f1BtnCleanDup" disabled class="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 disabled:opacity-40 text-white">Bersihkan Sekarang</button>' +
          '</div>' +
        '</div>' +
        '<div id="f1DupResult" class="text-xs text-slate-500">Klik Pindai Duplikat untuk mengecek Supabase.</div>' +
      '</div>' +

      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="flex items-center justify-between mb-3">' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">🗑️ Sampah 7 Hari (Soft Delete &amp; Restore)</div>' +
          '<button type="button" id="f1BtnReloadBin" class="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-700">Segarkan</button>' +
        '</div>' +
        '<div id="f1BinList" class="space-y-2 text-xs text-slate-500">Memuat keranjang sampah...</div>' +
      '</div>' +

      '<div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm">' +
        '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
          '<div class="text-sm font-extrabold text-slate-800 dark:text-slate-100">🗂️ Kelola Master Data (Posko, Regu, &amp; Referensi)</div>' +
          '<button type="button" id="f1BtnAddMaster" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 text-white">+ Tambah Master</button>' +
        '</div>' +
        '<div id="f1MasterList" class="space-y-1.5 text-xs text-slate-500">Memuat master data...</div>' +
      '</div>';
    page.appendChild(wrap);

    el('f1BtnScanDup').onclick = async function () {
      el('f1DupResult').textContent = 'Memindai duplikat di Supabase...';
      var r = await API.callGas({ action: 'admin_scan_duplicates' });
      if (r && r.status === 'success') {
        el('f1DupResult').innerHTML = 'Ditemukan <strong>' + r.total + ' baris duplikat</strong> (P2TL: ' + (r.p2tl || []).length + ', Gangguan: ' + (r.gangguan || []).length + ').';
        el('f1BtnCleanDup').disabled = (r.total === 0);
      } else {
        el('f1DupResult').textContent = (r && r.message) || 'Gagal memindai.';
      }
    };
    el('f1BtnCleanDup').onclick = async function () {
      if (!window.confirm('Bersihkan semua baris duplikat yang terdeteksi? Baris yang dihapus tetap disimpan di Sampah 7 Hari.')) return;
      var r = await API.callGas({ action: 'admin_clean_duplicates', modul: 'ALL' });
      U.showToast((r && r.message) || 'Selesai', (r && r.status === 'success') ? 'success' : 'error');
      el('f1BtnCleanDup').disabled = true;
      loadRecycleBin();
    };
    el('f1BtnReloadBin').onclick = loadRecycleBin;
    el('f1BtnAddMaster').onclick = async function () {
      var kat = window.prompt('Kategori (POSKO / REGU / REFERENSI):', 'POSKO');
      if (!kat) return;
      var kode = window.prompt('Kode singkat (misal: SIMPENAN):', '');
      if (!kode) return;
      var nama = window.prompt('Nama lengkap (misal: Posko Simpenan):', kode);
      if (!nama) return;
      var r = await API.callGas({ action: 'admin_save_master_data', data: { kategori: kat, kode: kode, nama: nama, nilai: 'AKTIF' } });
      U.showToast((r && r.message) || 'Tersimpan', (r && r.status === 'success') ? 'success' : 'error');
      loadMasterData();
    };
  }

  async function loadRecycleBin() {
    var box = el('f1BinList');
    if (!box) return;
    var r = await API.callGas({ action: 'admin_get_recycle_bin' });
    var rows = (r && r.status === 'success' && Array.isArray(r.data)) ? r.data : [];
    if (!rows.length) {
      box.innerHTML = '<div class="py-2 text-slate-400">Keranjang sampah kosong.</div>';
      return;
    }
    box.innerHTML = rows.map(function (b) {
      return '<div class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">' +
        '<div><span class="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-bold text-[10px]">' + U.esc(b.modul) + '</span> <strong class="ml-1">' + U.esc(b.ringkasan || b.id_key) + '</strong><div class="text-[11px] text-slate-400">Dihapus oleh ' + U.esc(b.deleted_by || '-') + ' • ' + U.esc(b.alasan || '') + '</div></div>' +
        '<button type="button" class="f1-bin-restore px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold" data-id="' + b.id + '">↩ Pulihkan</button>' +
      '</div>';
    }).join('');
    box.querySelectorAll('.f1-bin-restore').forEach(function (btn) {
      btn.onclick = async function () {
        var res = await API.callGas({ action: 'admin_restore_recycle_bin', bin_id: btn.getAttribute('data-id') });
        U.showToast((res && res.message) || 'Selesai', (res && res.status === 'success') ? 'success' : 'error');
        loadRecycleBin();
      };
    });
  }

  async function loadMasterData() {
    var box = el('f1MasterList');
    if (!box) return;
    var r = await API.callGas({ action: 'admin_list_master_data' });
    var rows = (r && r.status === 'success' && Array.isArray(r.data)) ? r.data : [];
    if (!rows.length) { box.innerHTML = '<div class="text-slate-400">Belum ada master data.</div>'; return; }
    box.innerHTML = rows.map(function (m) {
      return '<div class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">' +
        '<div><span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">' + U.esc(m.kategori) + '</span> <strong class="ml-1">' + U.esc(m.kode) + '</strong> — ' + U.esc(m.nama) + (m.nilai ? (' <span class="text-slate-400">(' + U.esc(m.nilai) + ')</span>') : '') + '</div>' +
        (m.kategori !== 'SISTEM' ? '<button type="button" class="f1-mst-del text-rose-600 font-bold text-[11px]" data-id="' + m.id + '">Hapus</button>' : '<span class="text-[10px] text-slate-400">Sistem</span>') +
      '</div>';
    }).join('');
    box.querySelectorAll('.f1-mst-del').forEach(function (btn) {
      btn.onclick = async function () {
        if (!window.confirm('Hapus master data ini?')) return;
        var res = await API.callGas({ action: 'admin_delete_master_data', id: btn.getAttribute('data-id') });
        U.showToast((res && res.message) || 'Selesai', (res && res.status === 'success') ? 'success' : 'error');
        loadMasterData();
      };
    });
  }

  function initFase1() {
    mountGudangFase1Panel();
    mountSuratFase1Panel();
    mountImportRekonPanel();
    mountSettingsFase1Panel();
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-page]') : null;
      if (!btn) return;
      var pg = btn.getAttribute('data-page');
      if (pg === 'gudang') { refreshFreezeAndAudit(); loadPcApprovals(); }
      else if (pg === 'surat') { loadPcSurat(); }
      else if (pg === 'settings') { loadRecycleBin(); loadMasterData(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFase1);
  else setTimeout(initFase1, 400);
})(window);
