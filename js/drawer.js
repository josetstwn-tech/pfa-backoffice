/**
 * PFA Backoffice Pro v3.0 — Slide-Over Detail Drawer & Live Edit/Delete Modal
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var U = global.BO_UTILS;
  var API = global.BO_API;

  var _currentEdit = null;

  function buildWaSummary(type, r) {
    if (type === 'p2tl') {
      return [
        '*LAPORAN P2TL — PLN ULP PELABUHAN RATU*',
        '• Tahap: ' + (r.tahap_p2tl || 'POTENSI'),
        '• Tanggal: ' + (r.tanggal || '-'),
        '• IDPEL: ' + (r.id_pelanggan || '-'),
        '• Nama: ' + (r.nama_pelanggan || '-'),
        '• Tarif/Daya: ' + (r.tarif_daya || '-'),
        '• Golongan: ' + (r.golongan_pelanggaran || r.golongan || '-'),
        '• kWh Kedapatan: ' + U.fmtNum(r.kwh_kedapatan) + ' kWh',
        '• Tagihan TS: ' + U.fmtRp(r.rupiah_ts),
        '• Regu / Petugas: ' + (r.regu || '-') + ' / ' + (r.petugas || '-'),
        r.pdf_url ? ('• PDF: ' + r.pdf_url) : '',
        r.grid_url ? ('• Foto Grid: ' + r.grid_url) : '',
        r.folder_drive ? ('• Folder Drive: ' + r.folder_drive) : ''
      ].filter(Boolean).join('\n');
    }
    if (type === 'gangguan') {
      return [
        '*LAPORAN GANTI METER — PLN ULP PELABUHAN RATU*',
        '• Tanggal: ' + (r.tanggal || '-'),
        '• No. Form DG: ' + (r.no_form_dg || '-'),
        '• Status TL: ' + (r.status_tl || '-'),
        '• Posko / Petugas: ' + (r.posko || '-') + ' / ' + (r.petugas || '-'),
        '• IDPEL: ' + (r.id_pelanggan || '-'),
        '• Nama: ' + (r.nama_pelanggan || '-'),
        '• Tarif/Daya: ' + (r.tarif_daya || '-'),
        '• Meter Lama -> Baru: ' + (r.no_meter_lama || '-') + ' -> ' + (r.no_meter_baru || '-'),
        '• Sebab Kerusakan: ' + (r.sebab_kerusakan || '-'),
        '• Nama Pelapor: ' + (r.nama_pelapor || '-'),
        '• No. HP Pelapor: ' + (r.no_pelapor || '-'),
        '• GPS: ' + (r.gps || '-'),
        r.pdf_url ? ('• PDF: ' + r.pdf_url) : '',
        r.folder_drive ? ('• Folder Drive: ' + r.folder_drive) : ''
      ].filter(Boolean).join('\n');
    }
    return [
      '*LAPORAN PENGUKURAN APP/CT — PLN ULP PELABUHAN RATU*',
      '• Tanggal: ' + (r.tanggal || '-'),
      '• IDPEL: ' + (r.id_pelanggan || '-'),
      '• Nama: ' + (r.nama_pelanggan || '-'),
      '• Tarif/Daya: ' + (r.tarif_daya || '-'),
      '• FKM: ' + (r.fkm || '1') + ' | Deviasi kWh: ' + (r.deviasi_kwh || '-') + ' | Rata CT: ' + (r.rata_ct || '-'),
      '• Petugas: ' + (r.petugas || '-'),
      r.pdf_url ? ('• PDF: ' + r.pdf_url) : ''
    ].filter(Boolean).join('\n');
  }

  function openDetail(type, r) {
    var backdrop = document.getElementById('boDrawerBackdrop');
    var panel = document.getElementById('boDrawerPanel');
    var titleEl = document.getElementById('boDrawerTitle');
    var subEl = document.getElementById('boDrawerSub');
    var badgeEl = document.getElementById('boDrawerBadge');
    var bodyEl = document.getElementById('boDrawerBody');
    var footerEl = document.getElementById('boDrawerFooter');
    if (!panel || !backdrop) return;

    var rows = [];
    var badgeCls = 'bg-sky-100 text-sky-800';
    var badgeTxt = type.toUpperCase();

    if (type === 'p2tl') {
      var isReal = String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1;
      badgeCls = isReal ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800';
      badgeTxt = isReal ? 'REALISASI P2TL' : 'POTENSI P2TL';
      titleEl.textContent = r.nama_pelanggan || 'Detail P2TL';
      subEl.textContent = 'IDPEL: ' + (r.id_pelanggan || '-') + ' • ' + (r.tanggal || '-');
      rows = [
        ['Tanggal', r.tanggal], ['Tahap P2TL', r.tahap_p2tl || 'POTENSI'],
        ['ID Pelanggan', r.id_pelanggan], ['Nama Pelanggan', r.nama_pelanggan],
        ['Tarif / Daya', r.tarif_daya], ['Golongan', r.golongan_pelanggaran || r.golongan],
        ['No. BA / Register', r.no_ba || r.no_register], ['Status Penertiban', r.status_penertiban],
        ['kWh Kedapatan', U.fmtNum(r.kwh_kedapatan) + ' kWh'], ['Total Tagihan TS', U.fmtRp(r.rupiah_ts)],
        ['Skema Pembayaran', r.skema_bayar || r.cara_bayar], ['No. HP / NIK', (r.no_hp || '-') + ' / ' + (r.nik || '-')],
        ['Regu P2TL', r.regu], ['Petugas', r.petugas],
        ['Koordinat GPS', r.gps]
      ];
    } else if (type === 'gangguan') {
      var isLgsg = String(r.status_tl || '').toLowerCase().indexOf('langsung') !== -1;
      badgeCls = isLgsg ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800';
      badgeTxt = r.status_tl || 'GANTI METER';
      titleEl.textContent = r.nama_pelanggan || 'Detail Ganti Meter';
      subEl.textContent = 'IDPEL: ' + (r.id_pelanggan || '-') + ' • Posko ' + (r.posko || '-');
      rows = [
        ['Tanggal', r.tanggal], ['No. Form DG', r.no_form_dg],
        ['ID Pelanggan', r.id_pelanggan], ['Nama Pelanggan', r.nama_pelanggan],
        ['Tarif / Daya', r.tarif_daya], ['Layanan', r.layanan],
        ['No. Meter Lama', r.no_meter_lama], ['No. Meter Baru', r.no_meter_baru],
        ['No. Segel Baru', r.no_segel_baru], ['Gardu / Tiang', r.gardu_tiang],
        ['Stan Bongkar', r.stan_bongkar], ['Sisa kWh', r.sisa_kwh],
        ['Sebab Kerusakan', r.sebab_kerusakan], ['Status TL', r.status_tl],
        ['Nama Pelapor', r.nama_pelapor], ['No. HP Pelapor', r.no_pelapor],
        ['Posko', r.posko], ['Petugas', r.petugas],
        ['Koordinat GPS', r.gps]
      ];
    } else {
      badgeCls = 'bg-indigo-100 text-indigo-800';
      badgeTxt = 'PENGUKURAN APP/CT';
      titleEl.textContent = r.nama_pelanggan || 'Detail Pengukuran';
      subEl.textContent = 'IDPEL: ' + (r.id_pelanggan || '-') + ' • ' + (r.tanggal || '-');
      rows = [
        ['Tanggal', r.tanggal], ['ID Pelanggan', r.id_pelanggan],
        ['Nama Pelanggan', r.nama_pelanggan], ['Tarif / Daya', r.tarif_daya],
        ['FKM', r.fkm || '1'], ['Deviasi kWh', r.deviasi_kwh],
        ['Rata-rata CT', r.rata_ct], ['Petugas', r.petugas],
        ['Koordinat GPS', r.gps]
      ];
    }

    badgeEl.className = 'inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ' + badgeCls;
    badgeEl.textContent = badgeTxt;

    var pt = U.parseGps(r.gps);
    var mapsUrl = pt ? ('https://www.google.com/maps?q=' + pt.lat + ',' + pt.lng) : '';

    var docBtns = [];
    if (r.pdf_url) docBtns.push('<a href="' + U.escRaw(r.pdf_url) + '" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700">📄 Buka PDF Ringkas</a>');
    if (r.grid_url) docBtns.push('<a href="' + U.escRaw(r.grid_url) + '" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-bold hover:bg-sky-700">🖼️ Buka Foto Grid</a>');
    if (r.folder_drive) docBtns.push('<a href="' + U.escRaw(r.folder_drive) + '" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold hover:bg-slate-900">📁 Folder Drive</a>');
    if (mapsUrl) docBtns.push('<a href="' + U.escRaw(mapsUrl) + '" target="_blank" rel="noopener" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">📍 Buka Google Maps</a>');

    bodyEl.innerHTML =
      '<div class="grid grid-cols-2 gap-2.5">' +
        rows.map(function (kv) {
          return '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">' +
            '<div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">' + U.escH(kv[0]) + '</div>' +
            '<div class="text-xs font-semibold mt-0.5 break-words">' + U.escH(kv[1]) + '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
      (docBtns.length
        ? '<div class="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700">' +
            '<div class="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Dokumentasi & Lokasi</div>' +
            '<div class="flex flex-wrap gap-2">' + docBtns.join('') + '</div>' +
          '</div>'
        : '<div class="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-xs">Belum ada tautan PDF/Drive terlampir pada baris ini.</div>');

    footerEl.innerHTML =
      '<button type="button" id="boDrawerCopyWa" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">📋 Salin Broadcast WA</button>' +
      ((type === 'p2tl' || type === 'gangguan')
        ? '<button type="button" id="boDrawerEditBtn" class="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold">✏️ Edit Live</button>' +
          '<button type="button" id="boDrawerDelBtn" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold">🗑️ Hapus</button>'
        : '');

    var copyBtn = document.getElementById('boDrawerCopyWa');
    if (copyBtn) copyBtn.onclick = function () { U.safeCopy(buildWaSummary(type, r)); };
    var editBtn = document.getElementById('boDrawerEditBtn');
    if (editBtn) editBtn.onclick = function () { closeDetail(); openEditModal(type, r); };
    var delBtn = document.getElementById('boDrawerDelBtn');
    if (delBtn) delBtn.onclick = function () { handleDeleteRow(type, r); };

    backdrop.classList.remove('hidden');
    requestAnimationFrame(function () {
      backdrop.classList.remove('opacity-0');
      panel.classList.remove('drawer-closed');
      panel.classList.add('drawer-open');
    });
  }

  function closeDetail() {
    var backdrop = document.getElementById('boDrawerBackdrop');
    var panel = document.getElementById('boDrawerPanel');
    if (!panel || !backdrop) return;
    panel.classList.remove('drawer-open');
    panel.classList.add('drawer-closed');
    backdrop.classList.add('opacity-0');
    setTimeout(function () { backdrop.classList.add('hidden'); }, 220);
  }

  function openEditModal(type, r) {
    _currentEdit = { type: type, row: r };
    var modal = document.getElementById('boEditModal');
    var title = document.getElementById('boEditTitle');
    var body = document.getElementById('boEditBody');
    if (!modal || !body) return;

    if (type === 'p2tl') {
      title.textContent = 'Edit Data P2TL — ' + (r.id_pelanggan || '');
      body.innerHTML =
        '<div class="grid grid-cols-2 gap-3 text-xs">' +
          '<div><label class="font-bold text-slate-500">Tahap P2TL</label>' +
            '<select id="ed_tahap" class="bo-input w-full px-2.5 py-1.5 mt-1">' +
              '<option value="POTENSI"' + (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') === -1 ? ' selected' : '') + '>POTENSI</option>' +
              '<option value="REALISASI"' + (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1 ? ' selected' : '') + '>REALISASI</option>' +
            '</select></div>' +
          '<div><label class="font-bold text-slate-500">Golongan</label><input id="ed_gol" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.golongan_pelanggaran || r.golongan || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">kWh Kedapatan</label><input id="ed_kwh" type="number" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.kwh_kedapatan || 0) + '"></div>' +
          '<div><label class="font-bold text-slate-500">Rupiah TS</label><input id="ed_rp" type="number" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.rupiah_ts || 0) + '"></div>' +
          '<div><label class="font-bold text-slate-500">Regu</label><input id="ed_regu" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.regu || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">Petugas</label><input id="ed_ptg" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.petugas || '') + '"></div>' +
        '</div>';
    } else {
      title.textContent = 'Edit Data Ganti Meter — ' + (r.id_pelanggan || '');
      body.innerHTML =
        '<div class="grid grid-cols-2 gap-3 text-xs">' +
          '<div><label class="font-bold text-slate-500">Status TL</label>' +
            '<select id="ed_status" class="bo-input w-full px-2.5 py-1.5 mt-1">' +
              '<option value="Diganti Langsung"' + (String(r.status_tl || '').toLowerCase().indexOf('langsung') !== -1 ? ' selected' : '') + '>Diganti Langsung</option>' +
              '<option value="Sementara"' + (String(r.status_tl || '').toLowerCase().indexOf('sementara') !== -1 ? ' selected' : '') + '>Sementara</option>' +
              '<option value="Dummy"' + (String(r.status_tl || '').toLowerCase().indexOf('dummy') !== -1 ? ' selected' : '') + '>Dummy</option>' +
            '</select></div>' +
          '<div><label class="font-bold text-slate-500">No. Meter Baru</label><input id="ed_mb" class="bo-input w-full px-2.5 py-1.5 mt-1 font-mono" value="' + U.escRaw(r.no_meter_baru || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">Posko</label><input id="ed_posko" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.posko || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">Petugas</label><input id="ed_ptg" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.petugas || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">Nama Pelapor</label><input id="ed_nmplp" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.nama_pelapor || '') + '"></div>' +
          '<div><label class="font-bold text-slate-500">No. HP Pelapor</label><input id="ed_noplp" class="bo-input w-full px-2.5 py-1.5 mt-1" value="' + U.escRaw(r.no_pelapor || '') + '"></div>' +
        '</div>';
    }
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeEditModal() {
    var modal = document.getElementById('boEditModal');
    if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    _currentEdit = null;
  }

  async function saveEditModal() {
    if (!_currentEdit) return;
    var r = _currentEdit.row;
    var type = _currentEdit.type;
    var btn = document.getElementById('boEditSaveBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

    var payload;
    if (type === 'p2tl') {
      var thVal = document.getElementById('ed_tahap').value;
      payload = {
        action: 'admin_edit_rekap_p2tl',
        matchKey: {
          id: r.id || '',
          id_key: r.id_key || '',
          idpel: r.id_pelanggan || '',
          timestamp: r.tanggal || '',
          no_ba: r.no_ba || ''
        },
        updates: {
          tahap: thVal,
          tahap_p2tl: thVal,
          golongan: document.getElementById('ed_gol').value.trim(),
          kwh_kedapatan: Number(document.getElementById('ed_kwh').value) || 0,
          rupiah_ts: Number(document.getElementById('ed_rp').value) || 0,
          regu: document.getElementById('ed_regu').value.trim(),
          petugas: document.getElementById('ed_ptg').value.trim()
        }
      };
    } else {
      payload = {
        action: 'admin_edit_rekap_gangguan',
        matchKey: {
          id: r.id || '',
          id_key: r.id_key || '',
          idpel: r.id_pelanggan || '',
          timestamp: r.tanggal || '',
          no_form_dg: r.no_form_dg || ''
        },
        updates: {
          status_tl: document.getElementById('ed_status').value,
          no_meter_baru: document.getElementById('ed_mb').value.trim(),
          posko: document.getElementById('ed_posko').value.trim(),
          petugas: document.getElementById('ed_ptg').value.trim(),
          nama_pelapor: document.getElementById('ed_nmplp').value.trim(),
          no_pelapor: document.getElementById('ed_noplp').value.trim()
        }
      };
    }

    var res = await API.callGas(payload);
    if (btn) { btn.disabled = false; btn.textContent = 'Simpan Perubahan'; }
    if (res && res.status === 'success') {
      U.showToast('Perubahan berhasil disimpan ke Supabase & Sheets.', 'success');
      closeEditModal();
      if (global.BO_APP && typeof global.BO_APP.refreshLive === 'function') {
        global.BO_APP.refreshLive(false);
      }
    } else {
      U.showToast((res && res.message) || 'Gagal menyimpan perubahan.', 'error');
    }
  }

  async function handleDeleteRow(type, r) {
    var lbl = (r.nama_pelanggan || r.id_pelanggan || 'data ini');
    if (!confirm('Hapus permanen laporan ' + type.toUpperCase() + ' milik ' + lbl + ' (ID: ' + (r.id || r.id_key) + ')?')) return;
    var act = type === 'p2tl' ? 'admin_delete_rekap_p2tl' : 'admin_delete_rekap_gangguan';
    var res = await API.callGas({
      action: act,
      id: r.id || '',
      id_key: r.id_key || '',
      idpel: r.id_pelanggan || ''
    });
    if (res && res.status === 'success') {
      U.showToast('Data berhasil dihapus.', 'success');
      closeDetail();
      if (global.BO_APP && typeof global.BO_APP.refreshLive === 'function') {
        global.BO_APP.refreshLive(false);
      }
    } else {
      U.showToast((res && res.message) || 'Gagal menghapus data.', 'error');
    }
  }

  global.BO_DRAWER = {
    openDetail: openDetail,
    closeDetail: closeDetail,
    openEditModal: openEditModal,
    closeEditModal: closeEditModal,
    saveEditModal: saveEditModal,
    handleDeleteRow: handleDeleteRow
  };
})(window);
