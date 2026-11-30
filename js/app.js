/**
 * PFA Backoffice Pro v3.0 — Main Controller & Bootstrap
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var CFG = global.PFA_BO_CONFIG;
  var U = global.BO_UTILS;
  var API = global.BO_API;
  var PAGES = global.BO_PAGES;
  var DRAWER = global.BO_DRAWER;
  var MAP = global.BO_MAP;
  var EXP = global.BO_EXPORT;

  var ALL_PAGES = ['dashboard', 'map', 'p2tl', 'gangguan', 'pengukuran', 'gudang', 'surat', 'sla', 'akun', 'dilkct', 'audit', 'settings'];

  var state = {
    activePage: 'dashboard',
    dashRange: '30d',
    pageSize: 25,
    p2tl: [],
    gangguan: [],
    pengukuran: [],
    users: [],
    dbStats: {},
    gudangRaw: [],
    approvals: [],
    suratMasuk: [],
    auditLogs: [],
    filteredP2tl: [],
    filteredGgn: [],
    filteredUkr: [],
    p2tlReguSel: 'ALL',
    ggnPoskoSel: 'ALL',
    ggnOnlyDouble: false,
    gudangJenis: 'ALL',
    p2tlPage: 1,
    ggnPage: 1,
    ukrPage: 1,
    p2tlSort: { key: 'tanggal', dir: 'desc' },
    ggnSort: { key: 'tanggal', dir: 'desc' },
    lastSyncAt: null
  };

  var _autoRefreshTimer = null;

  function addAudit(aksi, modul, detail) {
    state.auditLogs.unshift({
      waktu: new Date().toLocaleTimeString('id-ID'),
      aksi: aksi,
      modul: modul,
      detail: detail || '-'
    });
    if (state.auditLogs.length > 100) state.auditLogs.pop();
  }

  function updateBadges() {
    var pendApp = state.approvals.filter(function (a) { return a.status === 'MENUNGGU'; }).length;
    var pendSrt = state.suratMasuk.filter(function (s) { return s.status === 'MENUNGGU'; }).length;
    var bG = document.getElementById('badgeGudang');
    var bS = document.getElementById('badgeSurat');
    var bBell = document.getElementById('badgeBell');
    if (bG) { bG.textContent = pendApp; bG.classList.toggle('hidden', pendApp === 0); }
    if (bS) { bS.textContent = pendSrt; bS.classList.toggle('hidden', pendSrt === 0); }
    if (bBell) { bBell.textContent = pendApp + pendSrt; bBell.classList.toggle('hidden', (pendApp + pendSrt) === 0); }
  }

  function renderCurrentPage() {
    updateBadges();
    var p = state.activePage;
    if (p === 'dashboard') PAGES.renderDashboard(state);
    else if (p === 'map') MAP.renderMap(state);
    else if (p === 'p2tl') PAGES.renderP2tlPage(state);
    else if (p === 'gangguan') PAGES.renderGangguanPage(state);
    else if (p === 'pengukuran') PAGES.renderPengukuranPage(state);
    else if (p === 'gudang') PAGES.renderGudangPage(state);
    else if (p === 'surat') PAGES.renderSuratPage(state);
    else if (p === 'sla') PAGES.renderSlaPage(state);
    else if (p === 'akun') PAGES.renderAkunPage(state);
    else if (p === 'dilkct') PAGES.renderDilKctPage(state);
    else if (p === 'audit') PAGES.renderAuditPage(state);
    else if (p === 'settings') {
      var gIn = document.getElementById('setGasUrlInput');
      var sU = document.getElementById('setSupaUrlInput');
      if (gIn && !gIn.value) gIn.value = API.getGasUrl();
      if (sU && !sU.value) sU.value = API.getSupaCfg().url;
    }

    var syncLbl = document.getElementById('boLastSyncLbl');
    if (syncLbl && state.lastSyncAt) {
      syncLbl.textContent = 'Sync: ' + state.lastSyncAt.toLocaleTimeString('id-ID');
    }
  }

  function switchPage(pageKey) {
    if (ALL_PAGES.indexOf(pageKey) === -1) pageKey = 'dashboard';
    state.activePage = pageKey;
    ALL_PAGES.forEach(function (k) {
      var sec = document.getElementById('page-' + k);
      if (sec) sec.classList.toggle('hidden', k !== pageKey);
    });
    document.querySelectorAll('[data-page]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-page') === pageKey);
    });
    var titleMap = {
      dashboard: 'Command Center Eksekutif',
      map: 'Peta Sebaran Operasional (GIS)',
      p2tl: 'Monitoring & Realisasi P2TL',
      gangguan: 'Monitoring Ganti kWh Meter',
      pengukuran: 'Pengukuran APP & CT',
      gudang: 'Gudang Nomor Meter & Persetujuan',
      surat: 'Surat Masuk Security',
      sla: 'Radar SLA & Tunggakan',
      akun: 'Manajemen Akun Petugas',
      dilkct: 'Master DIL, KCT & Import CSV',
      audit: 'Log Aktivitas Sesi',
      settings: 'Pengaturan Sistem & Hak Akses'
    };
    var pt = document.getElementById('boPageTitle');
    if (pt) pt.textContent = titleMap[pageKey] || 'Backoffice';
    renderCurrentPage();
  }

  async function refreshLive(isBackground) {
    var btn = document.getElementById('btnRefreshAll');
    if (btn && !isBackground) { btn.disabled = true; btn.textContent = 'Menyegarkan...'; }
    var r = await API.loadAllLiveData(state, Boolean(isBackground));
    if (btn && !isBackground) { btn.disabled = false; btn.textContent = '↻ Segarkan'; }
    if (r.ok) {
      if (!isBackground) {
        addAudit('SYNC LIVE', 'SUPABASE', 'P2TL: ' + state.p2tl.length + ', Gangguan: ' + state.gangguan.length);
        U.showToast('Data Live Supabase diperbarui.', 'success');
      }
      renderCurrentPage();
    } else if (!isBackground) {
      U.showToast(r.message || 'Gagal memuat data Supabase.', 'error');
    }
  }

  function applyTheme(theme, skipRender) {
    var isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(CFG.STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
    var tb = document.getElementById('btnToggleTheme');
    if (tb) tb.textContent = isDark ? '☀️ Light' : '🌙 Dark';
    if (!skipRender && API.getSession() && state.activePage === 'dashboard') {
      try { PAGES.renderDashboard(state); } catch (e) {}
    }
  }

  function openCmdPalette() {
    var m = document.getElementById('boCmdModal');
    var inp = document.getElementById('boCmdInput');
    if (!m || !inp) return;
    m.classList.remove('hidden');
    m.classList.add('flex');
    inp.value = '';
    renderCmdResults('');
    setTimeout(function () { inp.focus(); }, 40);
  }

  function closeCmdPalette() {
    var m = document.getElementById('boCmdModal');
    if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
  }

  function renderCmdResults(q) {
    var box = document.getElementById('boCmdResults');
    if (!box) return;
    var kw = String(q || '').trim().toLowerCase();
    if (!kw) {
      box.innerHTML = '<div class="text-xs text-slate-400 py-4 text-center">Ketik IDPEL, Nama Pelanggan, No. Meter Baru, No. BA, atau Nama Petugas...</div>';
      return;
    }
    var hits = [];
    state.p2tl.forEach(function (r) {
      if ([r.id_pelanggan, r.nama_pelanggan, r.no_ba, r.petugas, r.regu].join(' ').toLowerCase().indexOf(kw) !== -1) {
        hits.push({ type: 'p2tl', badge: 'P2TL', title: (r.nama_pelanggan || '-') + ' (' + (r.id_pelanggan || '-') + ')', sub: (r.tahap_p2tl || '') + ' • ' + U.fmtRp(r.rupiah_ts) + ' • ' + (r.regu || '-'), row: r });
      }
    });
    state.gangguan.forEach(function (g) {
      if ([g.id_pelanggan, g.nama_pelanggan, g.no_meter_baru, g.no_meter_lama, g.petugas, g.nama_pelapor].join(' ').toLowerCase().indexOf(kw) !== -1) {
        hits.push({ type: 'gangguan', badge: 'GANTI METER', title: (g.nama_pelanggan || '-') + ' (' + (g.id_pelanggan || '-') + ')', sub: (g.status_tl || '') + ' • Meter: ' + (g.no_meter_baru || '-') + ' • Posko ' + (g.posko || '-'), row: g });
      }
    });
    state.pengukuran.forEach(function (u) {
      if ([u.id_pelanggan, u.nama_pelanggan, u.petugas].join(' ').toLowerCase().indexOf(kw) !== -1) {
        hits.push({ type: 'pengukuran', badge: 'PENGUKURAN', title: (u.nama_pelanggan || '-') + ' (' + (u.id_pelanggan || '-') + ')', sub: 'FKM ' + (u.fkm || '1') + ' • ' + (u.petugas || '-'), row: u });
      }
    });

    var top = hits.slice(0, 12);
    box.innerHTML = top.map(function (h, idx) {
      return '<button type="button" data-cmd-idx="' + idx + '" class="w-full text-left p-2.5 rounded-xl hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 transition">' +
        '<div><div class="text-xs font-bold">' + U.escH(h.title) + '</div><div class="text-[11px] text-slate-500">' + U.escH(h.sub) + '</div></div>' +
        '<span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold shrink-0">' + h.badge + '</span>' +
      '</button>';
    }).join('') || '<div class="text-xs text-slate-400 py-4 text-center">Tidak ada hasil untuk "' + U.escH(kw) + '".</div>';

    box.querySelectorAll('[data-cmd-idx]').forEach(function (b) {
      b.onclick = function () {
        var hit = top[Number(b.getAttribute('data-cmd-idx'))];
        closeCmdPalette();
        if (hit) DRAWER.openDetail(hit.type, hit.row);
      };
    });
  }

  function applySessionUI() {
    var sess = API.getSession();
    var gate = document.getElementById('boLoginGate');
    var appShell = document.getElementById('boAppShell');
    if (!sess) {
      if (gate) gate.classList.remove('hidden');
      if (appShell) appShell.classList.add('hidden');
      return false;
    }
    if (gate) gate.classList.add('hidden');
    if (appShell) appShell.classList.remove('hidden');
    var nmEl = document.getElementById('boUserNama');
    var rlEl = document.getElementById('boUserRole');
    if (nmEl) nmEl.textContent = sess.nama || sess.username;
    if (rlEl) rlEl.textContent = sess.role || 'ADMIN';
    return true;
  }

  function startAutoRefresh() {
    clearInterval(_autoRefreshTimer);
    _autoRefreshTimer = setInterval(function () {
      if (API.getSession()) refreshLive(true);
    }, CFG.AUTO_REFRESH_MS);
  }

  function bindEvents() {
    // Login form (anti-reload + dukungan URL GAS manual jika belum tertanam)
    var loginGasWrap = document.getElementById('loginGasWrap');
    var loginGasInp = document.getElementById('loginGasUrl');
    var btnTogGas = document.getElementById('btnToggleLoginGas');
    if (btnTogGas && loginGasWrap) {
      btnTogGas.onclick = function () { loginGasWrap.classList.toggle('hidden'); };
    }
    var curGas = API.getGasUrl();
    if (loginGasInp && curGas) loginGasInp.value = curGas;
    if (!curGas && loginGasWrap) loginGasWrap.classList.remove('hidden');

    async function doLoginSubmit(ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var u = (document.getElementById('loginUser').value || '').trim();
      var p = (document.getElementById('loginPass').value || '').trim();
      var gManual = loginGasInp ? String(loginGasInp.value || '').trim() : '';
      if (gManual && gManual.indexOf('https://script.google.com/') === 0) {
        API.setGasUrl(gManual);
      }
      var err = document.getElementById('loginErrMsg');
      var btn = document.getElementById('btnLoginSubmit');
      if (!u || !p) {
        if (err) { err.textContent = 'Username dan password wajib diisi.'; err.classList.remove('hidden'); }
        return false;
      }
      if (!API.getGasUrl()) {
        if (loginGasWrap) loginGasWrap.classList.remove('hidden');
        if (err) { err.textContent = 'URL GAS Web App belum diisi. Tempel URL /exec GAS di kotak atas lalu klik Masuk.'; err.classList.remove('hidden'); }
        return false;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Memverifikasi...'; }
      if (err) err.classList.add('hidden');
      try {
        var res = await API.loginLive(u, p);
        if (!res.ok) {
          if (err) { err.textContent = res.message || 'Login gagal.'; err.classList.remove('hidden'); }
          return false;
        }
        addAudit('LOGIN', 'AUTH', 'Masuk sebagai ' + res.session.username + ' (' + res.session.role + ')');
        applySessionUI();
        refreshLive(false);
        startAutoRefresh();
      } catch (eL) {
        if (err) { err.textContent = 'Error login: ' + String(eL && eL.message ? eL.message : eL); err.classList.remove('hidden'); }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Masuk ke Command Center'; }
      }
      return false;
    }

    var loginForm = document.getElementById('boLoginForm');
    if (loginForm) loginForm.onsubmit = doLoginSubmit;
    var btnLoginSub = document.getElementById('btnLoginSubmit');
    if (btnLoginSub) btnLoginSub.onclick = doLoginSubmit;

    // Logout
    var btnOut = document.getElementById('btnLogout');
    if (btnOut) {
      btnOut.onclick = function () {
        if (!confirm('Keluar dari sesi Backoffice?')) return;
        API.setSession(null);
        clearInterval(_autoRefreshTimer);
        applySessionUI();
      };
    }

    // Navigation & Sidebar collapse
    document.querySelectorAll('[data-page]').forEach(function (b) {
      b.onclick = function () { switchPage(b.getAttribute('data-page')); };
    });

    var sbCol = document.getElementById('btnCollapseSidebar');
    if (sbCol) {
      sbCol.onclick = function () {
        var sb = document.getElementById('boSidebar');
        if (!sb) return;
        sb.classList.toggle('collapsed');
        localStorage.setItem(CFG.STORAGE_KEYS.SIDEBAR_COLLAPSED, sb.classList.contains('collapsed') ? '1' : '0');
      };
    }

    // Theme & Executive Presentation Mode
    var btnTheme = document.getElementById('btnToggleTheme');
    if (btnTheme) {
      btnTheme.onclick = function () {
        applyTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
      };
    }
    var btnExec = document.getElementById('btnExecMode');
    if (btnExec) {
      btnExec.onclick = function () {
        document.body.classList.toggle('exec-mode');
        if (document.body.classList.contains('exec-mode')) {
          switchPage('dashboard');
          U.showToast('Mode Presentasi Rapat aktif. Tekan ESC untuk keluar.', 'success');
        }
      };
    }
    var btnExitExec = document.getElementById('btnExitExecMode');
    if (btnExitExec) btnExitExec.onclick = function () { document.body.classList.remove('exec-mode'); };

    // Global Command Search (Ctrl+K)
    var btnCmd = document.getElementById('boTopbarSearchBtn');
    if (btnCmd) btnCmd.onclick = openCmdPalette;
    var cmdClose = document.getElementById('boCmdClose');
    if (cmdClose) cmdClose.onclick = closeCmdPalette;
    var cmdInput = document.getElementById('boCmdInput');
    if (cmdInput) cmdInput.oninput = function () { renderCmdResults(this.value); };

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        openCmdPalette();
      } else if (ev.key === 'Escape') {
        closeCmdPalette();
        DRAWER.closeDetail();
        DRAWER.closeEditModal();
        document.body.classList.remove('exec-mode');
      }
    });

    // Dashboard range pills & Print PDF
    document.querySelectorAll('#dashRangeGroup button[data-range]').forEach(function (b) {
      b.onclick = function () {
        state.dashRange = b.getAttribute('data-range');
        document.querySelectorAll('#dashRangeGroup button[data-range]').forEach(function (x) {
          var act = x === b;
          x.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold transition ' + (act ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300');
        });
        PAGES.renderDashboard(state);
      };
    });
    var btnPrint = document.getElementById('btnPrintExecPdf');
    if (btnPrint) btnPrint.onclick = function () { EXP.printExecutiveReport(state); };

    // Map filter buttons
    document.querySelectorAll('#mapFilterGroup button[data-mfilter]').forEach(function (b) {
      b.onclick = function () {
        document.querySelectorAll('#mapFilterGroup button[data-mfilter]').forEach(function (x) {
          var act = x === b;
          x.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold transition ' + (act ? 'bg-sky-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300');
        });
        MAP.renderMap(state, b.getAttribute('data-mfilter'));
      };
    });

    // P2TL & Gangguan filters + sorting + exports
    ['p2tlDateFrom', 'p2tlDateTo', 'p2tlFilterTahap', 'p2tlSearch'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function () { state.p2tlPage = 1; PAGES.renderP2tlPage(state); });
    });
    ['ggnDateFrom', 'ggnDateTo', 'ggnFilterStatus', 'ggnSearch'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function () { state.ggnPage = 1; PAGES.renderGangguanPage(state); });
    });
    var dblBtn = document.getElementById('btnGgnDoubleToggle');
    if (dblBtn) {
      dblBtn.onclick = function () {
        state.ggnOnlyDouble = !state.ggnOnlyDouble;
        dblBtn.classList.toggle('bg-rose-600', state.ggnOnlyDouble);
        dblBtn.classList.toggle('text-white', state.ggnOnlyDouble);
        state.ggnPage = 1;
        PAGES.renderGangguanPage(state);
      };
    }

    var ukrS = document.getElementById('ukrSearch');
    if (ukrS) ukrS.oninput = function () { state.ukrPage = 1; PAGES.renderPengukuranPage(state); };
    var akunS = document.getElementById('akunSearch');
    if (akunS) akunS.oninput = function () { PAGES.renderAkunPage(state); };
    var gudS = document.getElementById('gudangSearch');
    if (gudS) gudS.oninput = function () { PAGES.renderGudangPage(state); };
    var gudJ = document.getElementById('gudangFilterJenis');
    if (gudJ) gudJ.onchange = function () { state.gudangJenis = this.value; PAGES.renderGudangPage(state); };

    // Sortable table headers
    document.querySelectorAll('th.sortable[data-sort-tbl]').forEach(function (th) {
      th.onclick = function () {
        var tbl = th.getAttribute('data-sort-tbl');
        var key = th.getAttribute('data-sort-key');
        var target = tbl === 'p2tl' ? state.p2tlSort : state.ggnSort;
        if (target.key === key) target.dir = target.dir === 'asc' ? 'desc' : 'asc';
        else { target.key = key; target.dir = 'desc'; }
        if (tbl === 'p2tl') PAGES.renderP2tlPage(state);
        else PAGES.renderGangguanPage(state);
      };
    });

    // Export buttons
    var bExP = document.getElementById('btnExportP2tlXlsx');
    if (bExP) bExP.onclick = function () { EXP.exportP2tlExcel(state.filteredP2tl.length ? state.filteredP2tl : state.p2tl); };
    var bExG = document.getElementById('btnExportGgnXlsx');
    if (bExG) bExG.onclick = function () { EXP.exportGangguanExcel(state.filteredGgn.length ? state.filteredGgn : state.gangguan); };
    var bExU = document.getElementById('btnExportUkrXlsx');
    if (bExU) bExU.onclick = function () { EXP.exportPengukuranExcel(state.filteredUkr.length ? state.filteredUkr : state.pengukuran); };

    // Refresh
    var btnRef = document.getElementById('btnRefreshAll');
    if (btnRef) btnRef.onclick = function () { refreshLive(false); };

    // Drawer & Edit Modal close/save
    var drClose = document.getElementById('boDrawerClose');
    var drBack = document.getElementById('boDrawerBackdrop');
    if (drClose) drClose.onclick = DRAWER.closeDetail;
    if (drBack) drBack.onclick = DRAWER.closeDetail;
    var edClose = document.getElementById('boEditCancelBtn');
    var edSave = document.getElementById('boEditSaveBtn');
    if (edClose) edClose.onclick = DRAWER.closeEditModal;
    if (edSave) edSave.onclick = DRAWER.saveEditModal;

    // Delegated clicks (Detail drawer, map popup detail, dashboard quick jump)
    document.body.addEventListener('click', function (ev) {
      var det = ev.target.closest('.bo-open-det');
      if (det) {
        var tp = det.getAttribute('data-type');
        var idx = Number(det.getAttribute('data-idx'));
        var arr = tp === 'p2tl' ? state.filteredP2tl : (tp === 'gangguan' ? state.filteredGgn : state.filteredUkr);
        if (arr && arr[idx]) DRAWER.openDetail(tp, arr[idx]);
        return;
      }
      var mDet = ev.target.closest('.bo-map-open-det');
      if (mDet) {
        var mtp = mDet.getAttribute('data-type');
        var mid = mDet.getAttribute('data-id');
        var list = mtp === 'p2tl' ? state.p2tl : state.gangguan;
        var found = list.find(function (x) { return String(x.id_key || x.id || x.id_pelanggan) === String(mid); });
        if (found) DRAWER.openDetail(mtp, found);
        return;
      }
      var jmp = ev.target.closest('[data-jump-page]');
      if (jmp) {
        switchPage(jmp.getAttribute('data-jump-page'));
      }
    });

    // Gudang Insert Dus PC Modal + OCR AI
    var btnOpenIns = document.getElementById('btnOpenInsDus');
    var insModal = document.getElementById('boInsDusModal');
    var btnCloseIns = document.getElementById('btnCloseInsDus');
    if (btnOpenIns && insModal) {
      btnOpenIns.onclick = function () { insModal.classList.remove('hidden'); insModal.classList.add('flex'); };
    }
    if (btnCloseIns && insModal) {
      btnCloseIns.onclick = function () { insModal.classList.add('hidden'); insModal.classList.remove('flex'); };
    }
    var ocrFile = document.getElementById('insOcrFile');
    if (ocrFile) {
      ocrFile.onchange = function (ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = async function () {
          U.showToast('Memindai nomor meter dengan AI...', 'warning');
          var res = await API.callGas({ action: 'admin_scan_dus_ai', imageBase64: rd.result });
          if (res && res.status === 'success' && Array.isArray(res.meters)) {
            var ta = document.getElementById('insMeterList');
            if (ta) ta.value = (ta.value ? ta.value + '\n' : '') + res.meters.join('\n');
            U.showToast('AI mendeteksi ' + res.meters.length + ' nomor meter.', 'success');
          } else {
            U.showToast((res && res.message) || 'OCR gagal membaca label.', 'error');
          }
        };
        rd.readAsDataURL(f);
      };
    }
    var btnSaveIns = document.getElementById('btnSaveInsDus');
    if (btnSaveIns) {
      btnSaveIns.onclick = async function () {
        var ta = document.getElementById('insMeterList');
        var list = String((ta && ta.value) || '').split(/[\s,;]+/).map(function (s) { return s.replace(/[^0-9A-Za-z]/g, '').toUpperCase(); }).filter(function (s) { return s.length >= 6; });
        if (!list.length) { U.showToast('Isi minimal 1 nomor meter (min. 6 karakter).', 'warning'); return; }
        btnSaveIns.disabled = true; btnSaveIns.textContent = 'Menyimpan...';
        var res = await API.callGas({
          action: 'gudang_simpan_dus_mentah',
          palet_nama: (document.getElementById('insPalet').value || 'PALET-1').trim(),
          no_dus: (document.getElementById('insNoDus').value || '').trim(),
          jenis_meter: document.getElementById('insJenis').value,
          fasa: document.getElementById('insFasa').value,
          lapis: Number(document.getElementById('insLapis').value) || 1,
          kolom: Number(document.getElementById('insKolom').value) || 1,
          meters: list
        });
        btnSaveIns.disabled = false; btnSaveIns.textContent = 'Simpan ke Gudang Live';
        if (res && res.status === 'success') {
          U.showToast('Berhasil menyimpan ' + list.length + ' nomor meter ke Supabase!', 'success');
          if (ta) ta.value = '';
          if (insModal) { insModal.classList.add('hidden'); insModal.classList.remove('flex'); }
          refreshLive(false);
        } else {
          U.showToast((res && res.message) || 'Gagal menyimpan dus.', 'error');
        }
      };
    }

    // CSV Preview on DIL/KCT page (ready for future K2 6-month kWh import)
    var csvIn = document.getElementById('dilCsvPreviewInput');
    if (csvIn) {
      csvIn.onchange = function (ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          var lines = String(rd.result || '').split(/\r?\n/).filter(Boolean);
          var out = document.getElementById('dilCsvPreviewBox');
          if (out) {
            out.innerHTML = '<div class="text-xs font-bold text-emerald-600 mb-1">Terbaca ' + Math.max(0, lines.length - 1) + ' baris data dari ' + U.escH(f.name) + '</div>' +
              '<pre class="text-[11px] bg-slate-900 text-slate-100 p-3 rounded-xl overflow-x-auto max-h-48">' + U.escRaw(lines.slice(0, 8).join('\n')) + '</pre>';
          }
        };
        rd.readAsText(f);
      };
    }

    // Settings: Role Matrix, 1-Way Backup, Manual Connection Override
    var bLoadP = document.getElementById('btnLoadPermMatrix');
    var bSaveP = document.getElementById('btnSavePermMatrix');
    if (bLoadP) bLoadP.onclick = PAGES.loadPermMatrixLive;
    if (bSaveP) bSaveP.onclick = PAGES.savePermMatrixLive;

    var bBak = document.getElementById('btnRunBackupSheets');
    if (bBak) {
      bBak.onclick = async function () {
        if (!confirm('Jalankan Backup 1-Arah Supabase -> Google Sheets sekarang?')) return;
        bBak.disabled = true; bBak.textContent = 'Memproses Backup...';
        var res = await API.callGas({ action: 'admin_sync_supabase_to_sheets' });
        bBak.disabled = false; bBak.textContent = 'Jalankan Backup 1-Arah Sekarang';
        if (res && res.status === 'success') {
          U.showToast('Backup 1-Arah Supabase -> Sheets berhasil!', 'success');
          addAudit('BACKUP 1-ARAH', 'SISTEM', 'Supabase -> Google Sheets');
        } else {
          U.showToast((res && res.message) || 'Backup gagal.', 'error');
        }
      };
    }

    var bSaveConn = document.getElementById('btnSaveConnCfg');
    if (bSaveConn) {
      bSaveConn.onclick = function () {
        var g = (document.getElementById('setGasUrlInput').value || '').trim();
        var su = (document.getElementById('setSupaUrlInput').value || '').trim();
        var sk = (document.getElementById('setSupaKeyInput').value || '').trim();
        if (g) API.setGasUrl(g);
        if (su && sk) API.setSupaCfg(su, sk);
        U.showToast('Konfigurasi koneksi disimpan.', 'success');
        refreshLive(false);
      };
    }
  }

  function init() {
    try { applyTheme(localStorage.getItem(CFG.STORAGE_KEYS.THEME) || 'light', true); } catch (e) {}
    if (localStorage.getItem(CFG.STORAGE_KEYS.SIDEBAR_COLLAPSED) === '1') {
      var sb = document.getElementById('boSidebar');
      if (sb) sb.classList.add('collapsed');
    }
    bindEvents();
    if (applySessionUI()) {
      switchPage('dashboard');
      refreshLive(false);
      startAutoRefresh();
    }
  }

  global.BO_APP = {
    state: state,
    switchPage: switchPage,
    refreshLive: refreshLive
  };

  window.addEventListener('DOMContentLoaded', init);
})(window);
