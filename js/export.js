/**
 * PFA Backoffice Pro v3.0 — Real Excel (.xlsx) & Print-Ready Executive PDF
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var CFG = global.PFA_BO_CONFIG;
  var U = global.BO_UTILS;

  function exportCsvFallback(filename, headers, rows) {
    var csv = [headers.join(',')].concat(rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    })).join('\n');
    var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.replace(/\.xlsx$/i, '.csv');
    a.click();
  }

  function exportExcelWorkbook(filename, sheets) {
    if (typeof global.XLSX === 'undefined') {
      if (sheets && sheets.length) {
        exportCsvFallback(filename, sheets[0].headers, sheets[0].rows);
        U.showToast('SheetJS tidak termuat; diekspor sebagai CSV.', 'warning');
      }
      return;
    }
    var wb = global.XLSX.utils.book_new();
    sheets.forEach(function (sh) {
      var aoa = [
        [CFG.UNIT_NAME + ' — ' + (sh.title || sh.name)],
        ['Dicetak: ' + new Date().toLocaleString('id-ID') + ' | Total Baris: ' + sh.rows.length],
        [],
        sh.headers
      ].concat(sh.rows);
      var ws = global.XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = sh.headers.map(function (h, i) {
        var maxLen = String(h).length;
        sh.rows.slice(0, 80).forEach(function (r) {
          var l = String(r[i] == null ? '' : r[i]).length;
          if (l > maxLen) maxLen = l;
        });
        return { wch: Math.min(42, Math.max(12, maxLen + 3)) };
      });
      global.XLSX.utils.book_append_sheet(wb, ws, String(sh.name || 'Sheet1').slice(0, 31));
    });
    global.XLSX.writeFile(wb, filename);
    U.showToast('File Excel berhasil diunduh: ' + filename, 'success');
  }

  function exportP2tlExcel(rows) {
    var headers = ['Tanggal', 'Tahap', 'IDPEL', 'Nama Pelanggan', 'Tarif/Daya', 'Golongan', 'No. BA', 'kWh Kedapatan', 'Tagihan TS (Rp)', 'Regu', 'Petugas', 'GPS', 'Folder Drive'];
    var data = rows.map(function (r) {
      return [
        r.tanggal || '', r.tahap_p2tl || '', r.id_pelanggan || '', r.nama_pelanggan || '',
        (r.tarif_daya || [r.tarif, r.daya_va].filter(Boolean).join(' / ')), r.golongan_pelanggaran || r.golongan || '', r.no_ba || '',
        Number(r.kwh_kedapatan) || 0, Math.round(Number(r.rupiah_ts) || 0),
        r.regu || '', r.petugas || '', r.gps || '', r.folder_drive || ''
      ];
    });

    // Sheet 2: Rekap per Regu
    var rMap = {};
    rows.forEach(function (r) {
      var rg = (r.regu || 'TANPA REGU').toUpperCase();
      if (!rMap[rg]) rMap[rg] = { realCnt: 0, potCnt: 0, kwh: 0, rp: 0 };
      if (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1) {
        rMap[rg].realCnt++;
        rMap[rg].kwh += Number(r.kwh_kedapatan) || 0;
        rMap[rg].rp += Number(r.rupiah_ts) || 0;
      } else {
        rMap[rg].potCnt++;
      }
    });
    var reguRows = Object.keys(rMap).sort().map(function (k) {
      return [k, rMap[k].realCnt, rMap[k].potCnt, Math.round(rMap[k].kwh), Math.round(rMap[k].rp)];
    });

    exportExcelWorkbook('Rekap_P2TL_ULP_Pelabuhan_Ratu_' + U.toYmd(new Date()) + '.xlsx', [
      { name: 'Detail P2TL', title: 'REKAP DETAIL P2TL', headers: headers, rows: data },
      { name: 'Rekap Per Regu', title: 'REKAP CAPAIAN P2TL PER REGU', headers: ['Regu', 'Realisasi (Plg)', 'Potensi (Plg)', 'Total kWh Realisasi', 'Total TS Realisasi (Rp)'], rows: reguRows }
    ]);
  }

  function exportGangguanExcel(rows) {
    var headers = ['Tanggal', 'Posko', 'No. Form DG', 'IDPEL', 'Nama Pelanggan', 'Tarif/Daya', 'Layanan', 'Status TL', 'Meter Lama', 'Meter Baru', 'Segel Baru', 'Sebab Kerusakan', 'Stan Bongkar', 'Sisa kWh', 'Nama Pelapor', 'No. HP Pelapor', 'Petugas', 'GPS', 'Folder Drive'];
    var data = rows.map(function (g) {
      return [
        g.tanggal || '', g.posko || '', g.no_form_dg || '', g.id_pelanggan || '', g.nama_pelanggan || '',
        g.tarif_daya || '', g.layanan || '', g.status_tl || '', g.no_meter_lama || '', g.no_meter_baru || '',
        g.no_segel_baru || '', g.sebab_kerusakan || '', g.stan_bongkar || '', g.sisa_kwh || '',
        g.nama_pelapor || '', g.no_pelapor || '', g.petugas || '', g.gps || '', g.folder_drive || ''
      ];
    });

    var pkMap = {};
    rows.forEach(function (g) {
      var pk = (g.posko || 'TANPA POSKO').toUpperCase();
      if (!pkMap[pk]) pkMap[pk] = { lgsg: 0, smnt: 0, total: 0 };
      pkMap[pk].total++;
      if (String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1) pkMap[pk].lgsg++;
      else pkMap[pk].smnt++;
    });
    var poskoRows = Object.keys(pkMap).sort().map(function (k) {
      return [k, pkMap[k].lgsg, pkMap[k].smnt, pkMap[k].total];
    });

    exportExcelWorkbook('Rekap_Ganti_Meter_ULP_Pelabuhan_Ratu_' + U.toYmd(new Date()) + '.xlsx', [
      { name: 'Detail Ganti Meter', title: 'REKAP DETAIL GANTI kWh METER', headers: headers, rows: data },
      { name: 'Rekap Per Posko', title: 'REKAP GANTI METER PER POSKO', headers: ['Posko', 'Diganti Langsung', 'Sementara / Dummy', 'Total'], rows: poskoRows }
    ]);
  }

  function exportPengukuranExcel(rows) {
    var headers = ['Tanggal', 'IDPEL', 'Nama Pelanggan', 'Tarif/Daya', 'FKM', 'Deviasi kWh', 'Rata CT', 'Petugas', 'GPS', 'PDF URL'];
    var data = rows.map(function (u) {
      return [
        u.tanggal || '', u.id_pelanggan || '', u.nama_pelanggan || '', u.tarif_daya || '',
        u.fkm || '1', u.deviasi_kwh || '', u.rata_ct || '', u.petugas || '', u.gps || '', u.pdf_url || ''
      ];
    });
    exportExcelWorkbook('Rekap_Pengukuran_APP_ULP_Pelabuhan_Ratu_' + U.toYmd(new Date()) + '.xlsx', [
      { name: 'Pengukuran APP', title: 'REKAP PENGUKURAN APP / CT', headers: headers, rows: data }
    ]);
  }

  function printExecutiveReport(state) {
    var el = document.getElementById('boPrintReport');
    if (!el) return;

    var pList = U.filterByRange(state.p2tl, state.dashRange);
    var gList = U.filterByRange(state.gangguan, state.dashRange);
    var pReal = pList.filter(function (x) { return String(x.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1; });
    var totKwh = 0, totRp = 0;
    pReal.forEach(function (x) { totKwh += Number(x.kwh_kedapatan) || 0; totRp += Number(x.rupiah_ts) || 0; });
    var gLgsg = gList.filter(function (x) { return String(x.status_tl || '').toLowerCase().indexOf('langsung') !== -1; }).length;
    var gSmnt = gList.length - gLgsg;

    var reguMap = {};
    pList.forEach(function (r) {
      var rg = (r.regu || 'TANPA REGU').toUpperCase();
      if (!reguMap[rg]) reguMap[rg] = { real: 0, pot: 0, kwh: 0, rp: 0 };
      if (String(r.tahap_p2tl || '').toUpperCase().indexOf('REAL') !== -1) {
        reguMap[rg].real++;
        reguMap[rg].kwh += Number(r.kwh_kedapatan) || 0;
        reguMap[rg].rp += Number(r.rupiah_ts) || 0;
      } else {
        reguMap[rg].pot++;
      }
    });

    var pkMap = {};
    gList.forEach(function (g) {
      var pk = (g.posko || 'TANPA POSKO').toUpperCase();
      if (!pkMap[pk]) pkMap[pk] = { lgsg: 0, smnt: 0 };
      if (String(g.status_tl || '').toLowerCase().indexOf('langsung') !== -1) pkMap[pk].lgsg++;
      else pkMap[pk].smnt++;
    });

    var rangeLabel = { today: 'Hari Ini', '7d': '7 Hari Terakhir', '30d': '30 Hari Terakhir', month: 'Bulan Berjalan', all: 'Semua Periode' }[state.dashRange] || state.dashRange;

    el.innerHTML =
      '<div style="border-bottom:3px solid #003b73;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;">' +
        '<div>' +
          '<div style="font-size:16px;font-weight:800;color:#003b73;">PT PLN (PERSERO) — ULP PELABUHAN RATU</div>' +
          '<div style="font-size:11px;color:#475569;">' + CFG.UNIT_PARENT + ' • Laporan Eksekutif Operasional Lapangan (PFA)</div>' +
        '</div>' +
        '<div style="text-align:right;font-size:11px;color:#334155;">' +
          '<div><strong>Periode:</strong> ' + rangeLabel + '</div>' +
          '<div><strong>Dicetak:</strong> ' + new Date().toLocaleString('id-ID') + '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">' +
        '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;"><div style="font-size:10px;color:#64748b;font-weight:700;">REALISASI P2TL</div><div style="font-size:18px;font-weight:800;color:#059669;">' + U.fmtNum(totKwh) + ' kWh</div><div style="font-size:11px;">' + pReal.length + ' Realisasi / ' + pList.length + ' Total</div></div>' +
        '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;"><div style="font-size:10px;color:#64748b;font-weight:700;">TAGIHAN SUSULAN (TS)</div><div style="font-size:18px;font-weight:800;color:#be123c;">' + U.fmtRp(totRp) + '</div><div style="font-size:11px;">Akumulasi Periode Terpilih</div></div>' +
        '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;"><div style="font-size:10px;color:#64748b;font-weight:700;">GANTI kWh METER</div><div style="font-size:18px;font-weight:800;color:#0284c7;">' + gList.length + ' Plg</div><div style="font-size:11px;">Langsung: ' + gLgsg + ' • Smnt/Dummy: ' + gSmnt + '</div></div>' +
        '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;"><div style="font-size:10px;color:#64748b;font-weight:700;">PENGUKURAN APP/CT</div><div style="font-size:18px;font-weight:800;color:#4f46e5;">' + state.pengukuran.length + ' Plg</div><div style="font-size:11px;">Total Terarsip Supabase</div></div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">' +
        '<div>' +
          '<div style="font-weight:800;color:#003b73;margin-bottom:6px;">PERINGKAT CAPAIAN P2TL PER REGU</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:11px;">' +
            '<thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px;text-align:left;">Regu</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Real</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Pot</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">kWh</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Rupiah TS</th></tr></thead>' +
            '<tbody>' + Object.keys(reguMap).sort(function (a, b) { return reguMap[b].rp - reguMap[a].rp; }).map(function (k) {
              var m = reguMap[k];
              return '<tr><td style="border:1px solid #cbd5e1;padding:5px;font-weight:700;">' + U.escH(k) + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">' + m.real + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">' + m.pot + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">' + U.fmtNum(m.kwh) + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;font-weight:700;">' + U.fmtRp(m.rp) + '</td></tr>';
            }).join('') + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div>' +
          '<div style="font-weight:800;color:#003b73;margin-bottom:6px;">CAPAIAN GANTI METER PER POSKO</div>' +
          '<table style="width:100%;border-collapse:collapse;font-size:11px;">' +
            '<thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px;text-align:left;">Posko</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Langsung</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Sementara</th><th style="border:1px solid #cbd5e1;padding:5px;text-align:right;">Total</th></tr></thead>' +
            '<tbody>' + Object.keys(pkMap).sort(function (a, b) { return (pkMap[b].lgsg + pkMap[b].smnt) - (pkMap[a].lgsg + pkMap[a].smnt); }).map(function (k) {
              var m = pkMap[k];
              return '<tr><td style="border:1px solid #cbd5e1;padding:5px;font-weight:700;">' + U.escH(k) + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">' + m.lgsg + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">' + m.smnt + '</td><td style="border:1px solid #cbd5e1;padding:5px;text-align:right;font-weight:700;">' + (m.lgsg + m.smnt) + '</td></tr>';
            }).join('') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +
      '<div style="margin-top:18px;padding-top:8px;border-top:1px solid #cbd5e1;font-size:10px;color:#64748b;display:flex;justify-content:space-between;">' +
        '<span>' + CFG.APP_NAME + ' v' + CFG.APP_VERSION + ' • Sumber Data: Supabase Live</span>' +
        '<span>Pengembang: ' + CFG.DEVELOPER + '</span>' +
      '</div>';

    setTimeout(function () { global.print(); }, 100);
  }

  global.BO_EXPORT = {
    exportP2tlExcel: exportP2tlExcel,
    exportGangguanExcel: exportGangguanExcel,
    exportPengukuranExcel: exportPengukuranExcel,
    printExecutiveReport: printExecutiveReport
  };
})(window);
