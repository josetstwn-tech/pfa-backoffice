/**
 * PFA Backoffice Pro v3.0 — Live API Layer (Supabase Direct + GAS Bridge)
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var CFG = global.PFA_BO_CONFIG;
  var U = global.BO_UTILS;

  function getGasUrl() {
    var saved = localStorage.getItem(CFG.STORAGE_KEYS.GAS_URL) || '';
    if (saved && saved.indexOf('https://script.google.com/macros/s/') === 0) return saved.trim();
    if (CFG.GAS_API_URL && CFG.GAS_API_URL.indexOf('https://script.google.com/macros/s/') === 0) {
      return CFG.GAS_API_URL.trim();
    }
    return '';
  }

  function setGasUrl(url) {
    if (url) localStorage.setItem(CFG.STORAGE_KEYS.GAS_URL, String(url).trim());
  }

  function getSupaCfg() {
    return {
      url: (localStorage.getItem(CFG.STORAGE_KEYS.SUPA_URL) || '').trim(),
      key: (localStorage.getItem(CFG.STORAGE_KEYS.SUPA_KEY) || '').trim()
    };
  }

  function setSupaCfg(url, key) {
    if (url) localStorage.setItem(CFG.STORAGE_KEYS.SUPA_URL, String(url).trim());
    if (key) localStorage.setItem(CFG.STORAGE_KEYS.SUPA_KEY, String(key).trim());
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(CFG.STORAGE_KEYS.SESSION) || 'null');
    } catch (e) {
      return null;
    }
  }

  function setSession(sess) {
    if (sess) localStorage.setItem(CFG.STORAGE_KEYS.SESSION, JSON.stringify(sess));
    else localStorage.removeItem(CFG.STORAGE_KEYS.SESSION);
  }

  async function callGas(payload) {
    var url = getGasUrl();
    if (!url) {
      return { status: 'error', message: 'URL GAS belum terhubung. Jalankan PASANG_BACKOFFICE_PRO_v3.0.bat atau atur di Pengaturan.' };
    }
    var sess = getSession();
    var bodyObj = Object.assign({}, payload || {});
    if (sess && sess.sessionToken && !bodyObj.sessionToken) {
      bodyObj.sessionToken = sess.sessionToken;
    }
    if (sess && sess.role && !bodyObj.adminRole) {
      bodyObj.adminRole = sess.role;
    }
    try {
      var res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(bodyObj)
      });
      var txt = await res.text();
      return JSON.parse(txt);
    } catch (e) {
      return { status: 'error', message: 'Gagal terhubung ke GAS: ' + String(e && e.message ? e.message : e) };
    }
  }

  async function fetchSupaJson(path, method, bodyObj) {
    var cfg = getSupaCfg();
    if (!cfg.url || !cfg.key) return null;
    var headers = {
      apikey: cfg.key,
      'Content-Type': 'application/json'
    };
    if (cfg.key.indexOf('eyJ') === 0) {
      headers.Authorization = 'Bearer ' + cfg.key;
    }
    var opts = { method: method || 'GET', headers: headers };
    if (bodyObj !== undefined) opts.body = JSON.stringify(bodyObj);
    var res = await fetch(cfg.url.replace(/\/+$/, '') + '/rest/v1/' + path, opts);
    if (!res.ok) return null;
    return res.json();
  }

  async function ensureSupaConfigFromGas() {
    var cur = getSupaCfg();
    if (cur.url && cur.key) return cur;
    var r = await callGas({ action: 'get_supabase_config' });
    if (r && r.status === 'success' && r.url && r.anonKey) {
      setSupaCfg(r.url, r.anonKey);
      return { url: r.url, key: r.anonKey };
    }
    return cur;
  }

  async function fetchSupaAllPaged(basePath) {
    var out = [];
    var pageSize = 1000;
    for (var pg = 0; pg < 8; pg++) {
      var sep = basePath.indexOf('?') !== -1 ? '&' : '?';
      var rows = await fetchSupaJson(basePath + sep + 'limit=' + pageSize + '&offset=' + (pg * pageSize), 'GET');
      if (!Array.isArray(rows) || !rows.length) break;
      out = out.concat(rows);
      if (rows.length < pageSize) break;
    }
    return out;
  }

  async function loginLive(username, password) {
    var uClean = String(username || '').trim();
    var pClean = String(password || '').trim();
    // 1. Jalur SUPER CEPAT (<0.4s): Direct Supabase RPC pfa_login_direct (tanpa tunggu GAS!)
    try {
      var cfg = getSupaCfg();
      if (cfg && cfg.url && cfg.key) {
        var sbRes = await fetchSupaJson('rpc/pfa_login_direct', 'POST', {
          p_username: uClean,
          p_password_plain: pClean
        });
        if (sbRes && sbRes.ok && sbRes.user) {
          var su = sbRes.user;
          var sessFast = {
            username: su.username || uClean,
            nama: su.nama || su.username || uClean,
            role: String(su.role || 'ADMIN').toUpperCase(),
            regu: su.regu || '',
            sessionToken: 'sb_direct_' + Date.now()
          };
          setSession(sessFast);
          return { ok: true, session: sessFast };
        }
        if (sbRes && sbRes.reason === 'INACTIVE') {
          return { ok: false, message: sbRes.message || 'Akun Anda nonaktif.' };
        }
        if (sbRes && sbRes.ok === false && sbRes.reason !== 'NOT_FOUND') {
          return { ok: false, message: sbRes.message || 'Username atau password salah.' };
        }
      }
    } catch (eSbLogin) {}

    // 2. Fallback GAS (hanya jika konfigurasi Supabase belum tersimpan di browser)
    var res = await callGas({ action: 'login', username: uClean, password: pClean });
    if (!res || res.status !== 'success') {
      return { ok: false, message: (res && res.message) || 'Username atau password salah.' };
    }
    var u = res.user || res.data || {};
    var sess = {
      username: u.username || uClean,
      nama: u.nama || u.username || uClean,
      role: String(u.role || 'ADMIN').toUpperCase(),
      regu: u.regu || '',
      sessionToken: res.sessionToken || u.sessionToken || ''
    };
    setSession(sess);
    await ensureSupaConfigFromGas();
    return { ok: true, session: sess };
  }

  async function loadAllLiveData(state, isBackground) {
    var cfg = await ensureSupaConfigFromGas();
    if (!cfg.url || !cfg.key) {
      return { ok: false, message: 'Konfigurasi Supabase belum tersedia.' };
    }

    var prevAppCount = state.approvals.filter(function (a) { return a.status === 'MENUNGGU'; }).length;
    var prevSuratCount = state.suratMasuk.filter(function (s) { return s.status === 'MENUNGGU'; }).length;

    var results = await Promise.all([
      fetchSupaJson('rekap_p2tl_ringkas?select=*&order=tanggal.desc,id.desc&limit=2000', 'GET').catch(function () { return null; }),
      fetchSupaJson('rekap_gangguan_ringkas?select=*&order=tanggal.desc,id.desc&limit=2000', 'GET').catch(function () { return null; }),
      fetchSupaJson('rekap_pengukuran_ringkas?select=*&order=tanggal.desc,id.desc&limit=600', 'GET').catch(function () { return null; }),
      fetchSupaJson('rpc/pfa_admin_list_users', 'POST', {}).catch(function () { return null; }),
      fetchSupaJson('rpc/pfa_get_db_stats', 'POST', {}).catch(function () { return null; }),
      fetchSupaAllPaged('gudang_meter_mentah?select=*&status=eq.TERSEDIA&order=id.desc').catch(function () { return null; }),
      fetchSupaJson('log_keluar_meter_mentah?select=*&order=created_at.desc&limit=200', 'GET').catch(function () { return null; }),
      fetchSupaJson('surat_masuk_security?select=*&order=created_at.desc&limit=200', 'GET').catch(function () { return null; })
    ]);

    var gotAny = false;
    if (Array.isArray(results[0])) { state.p2tl = results[0]; gotAny = true; }
    if (Array.isArray(results[1])) { state.gangguan = results[1]; gotAny = true; }
    if (Array.isArray(results[2])) { state.pengukuran = results[2]; gotAny = true; }
    if (Array.isArray(results[3])) { state.users = results[3]; }
    if (results[4] && typeof results[4] === 'object') { state.dbStats = results[4]; }
    if (Array.isArray(results[5])) { state.gudangRaw = results[5]; }
    if (Array.isArray(results[6])) {
      state.approvals = results[6].map(function (a) {
        return {
          id: a.id,
          noTrx: a.no_trx || a.id_key || ('TRX-' + a.id),
          tanggal: String(a.tanggal || a.created_at || '').slice(0, 16).replace('T', ' '),
          posko: a.tujuan || a.posko || a.regu || '-',
          petugas: a.penerima || a.operator || a.petugas || a.pemohon || '-',
          jenis: a.jenis_meter || a.jenis || 'PRABAYAR',
          jumlah: Number(a.jumlah_unit || a.jumlah || a.qty) || 0,
          status: String((a.approval_status === 'MENUNGGU_ADMIN' ? 'MENUNGGU' : (a.approval_status || a.status || 'MENUNGGU'))).toUpperCase(),
          daftarMeter: a.daftar_meter || a.no_meter_list || ''
        };
      });
    }
    if (Array.isArray(results[7])) {
      state.suratMasuk = results[7].map(function (s) {
        return {
          id: s.id,
          noAgenda: s.no_agenda || ('SRT-' + s.id),
          tanggal: String(s.tanggal || s.created_at || '').slice(0, 16).replace('T', ' '),
          pengirim: s.pengirim || s.asal_surat || '-',
          perihal: s.perihal || '-',
          penerima: s.penerima || s.petugas_security || '-',
          fotoUrl: s.foto_url || s.link_foto || '',
          status: String(s.status || 'MENUNGGU').toUpperCase()
        };
      });
    }

    state.lastSyncAt = new Date();

    if (isBackground && gotAny) {
      var newApp = state.approvals.filter(function (a) { return a.status === 'MENUNGGU'; }).length;
      var newSrt = state.suratMasuk.filter(function (s) { return s.status === 'MENUNGGU'; }).length;
      if (newApp > prevAppCount) U.showToast('Ada ' + (newApp - prevAppCount) + ' pengajuan penarikan meter baru!', 'warning');
      if (newSrt > prevSuratCount) U.showToast('Ada ' + (newSrt - prevSuratCount) + ' surat masuk baru dari Security!', 'warning');
    }

    return { ok: gotAny };
  }

  global.BO_API = {
    getGasUrl: getGasUrl,
    setGasUrl: setGasUrl,
    getSupaCfg: getSupaCfg,
    setSupaCfg: setSupaCfg,
    getSession: getSession,
    setSession: setSession,
    callGas: callGas,
    fetchSupaJson: fetchSupaJson,
    ensureSupaConfigFromGas: ensureSupaConfigFromGas,
    loginLive: loginLive,
    loadAllLiveData: loadAllLiveData
  };
})(window);
