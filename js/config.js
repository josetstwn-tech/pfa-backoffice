/**
 * PFA Backoffice Pro v3.0 — Global Configuration & Constants
 * Pengembang: JODI SETIAWAN — PLN ULP Pelabuhan Ratu
 */
(function (global) {
  'use strict';

  var PFA_BO_CONFIG = {
    APP_NAME: 'PFA Backoffice Pro',
    APP_VERSION: '3.0.1',
    APP_MOBILE_VERSION: '2.4.3',
    UNIT_NAME: 'PT PLN (Persero) — ULP Pelabuhan Ratu',
    UNIT_PARENT: 'UP3 Sukabumi • UID Jawa Barat',
    DEVELOPER: 'JODI SETIAWAN — PLN ULP Pelabuhan Ratu',
    DEFAULT_CENTER: [-6.9882, 106.5511], // Pelabuhan Ratu, Sukabumi
    DEFAULT_ZOOM: 12,
    AUTO_REFRESH_MS: 60000, // 60 detik auto-refresh live

    // Diisi otomatis oleh PASANG_BACKOFFICE_PRO_v3.0.bat dari www/pfa-config.js
    GAS_API_URL: 'https://script.google.com/macros/s/AKfycbwaqwRMeiqZ8sjHj_AD62hTH9sWLdnOCp5XoUUcrzn7c6zCuPN0jKz0sDYMpwkrIRqzCw/exec',

    STORAGE_KEYS: {
      SESSION: 'pfa_bo_session_v3',
      GAS_URL: 'pfa_bo_gas_url',
      SUPA_URL: 'pfa_bo_supa_url',
      SUPA_KEY: 'pfa_bo_supa_key',
      THEME: 'pfa_bo_theme',
      SIDEBAR_COLLAPSED: 'pfa_bo_sb_collapsed'
    },

    PERM_ROLES: [
      { k: 'ADMIN', l: 'Admin' },
      { k: 'POSKO', l: 'Posko' },
      { k: 'P2TL', l: 'P2TL' },
      { k: 'PETUGAS', l: 'Petugas' },
      { k: 'SECURITY', l: 'Security' }
    ],

    PERM_MODS: {
      gangguan: 'Ganti Meter',
      pengukuran: 'Pengukuran APP',
      p2tl: 'P2TL',
      material: 'Material',
      posko_kwh: 'Posko kWh',
      kct: 'Cek KCT',
      dil: 'Master DIL',
      gudang_meter: 'Nomor Meter',
      surat_masuk: 'Surat Masuk',
      ai_chat: 'Asisten AI'
    }
  };

  global.PFA_BO_CONFIG = PFA_BO_CONFIG;
})(window);
