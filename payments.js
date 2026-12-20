'use strict';
window.IvettaPayments = (function () {
  const MODE = 'mock';
  const PRICE = 399, CURRENCY = 'RUB';
  const TRIAL_DAYS = 3;
  const delay = ms => new Promise(r => setTimeout(r, ms));
  const digits = s => String(s).replace(/\D/g, '');
  function luhn(num) {
    let sum = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = +num[i];
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d; alt = !alt;
    }
    return num.length >= 13 && sum % 10 === 0;
  }
  function validateCard(c) {
    const errors = {};
    const n = digits(c.number);
    if (!luhn(n)) errors.number = 'Проверь номер карты';
    const m = digits(c.exp);
    const mm = +m.slice(0, 2), yy = +m.slice(2, 4);
    const now = new Date(), cy = now.getFullYear() % 100, cm = now.getMonth() + 1;
    if (m.length !== 4 || mm < 1 || mm > 12 || yy < cy || (yy === cy && mm < cm)) errors.exp = 'Срок недействителен';
    if (digits(c.cvc).length < 3) errors.cvc = '3 цифры';
    return { ok: !Object.keys(errors).length, errors };
  }
  function modeNow() { return localStorage.getItem('ivetta_pay_mode') || (window.IVETTA_PAY_BASE ? 'backend' : MODE); }
  function base() { return (localStorage.getItem('ivetta_pay_base') || window.IVETTA_PAY_BASE || '').replace(/\/$/, ''); }
  async function bpost(path, obj) {
    let r;
    try {
      r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
    } catch (e) { const n = new Error('Сеть недоступна. Попробуйте ещё раз.'); n.code = 'network'; throw n; }
    if (!r.ok) {
      // ВИТОК 100: конкретная ошибка сервера (например, «Укажите email для чека» / PCI-guard)
      const body = await r.json().catch(() => null);
      const msg = body && body.message;
      const e = new Error(Array.isArray(msg) ? msg.join('; ') : (msg || 'Не удалось создать платёж. Попробуйте ещё раз.'));
      e.code = 'server'; e.status = r.status; throw e;
    }
    return r.json();
  }
  // ВИТОК 81: device-local ключ доступа (guard продукта на бэкенде)
  function accessKey() {
    let k = localStorage.getItem('ivetta_access_key');
    if (!k) { k = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('ivetta_access_key', k); }
    return k;
  }
  // ВИТОК 102/103: server-side lifetime entitlement — bearer в localStorage 'pdd_ent' (кросс-origin, НЕ cookie)
  const TOKEN_KEY = 'pdd_ent';
  const LEGACY_TOKEN_KEY = 'ivetta_device_token';
  function deviceToken() {
    try {
      const t = localStorage.getItem(TOKEN_KEY);
      if (t) return t;
      const legacy = localStorage.getItem(LEGACY_TOKEN_KEY);
      if (legacy) { localStorage.setItem(TOKEN_KEY, legacy); localStorage.removeItem(LEGACY_TOKEN_KEY); return legacy; }
      return null;
    } catch (e) { return null; }
  }
  function setDeviceToken(t) {
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(LEGACY_TOKEN_KEY);
    } catch (e) {}
  }
  // ВИТОК 103: restore по email ИЛИ номеру заказа из чека
  // ВИТОК 105: deviceId — токен на устройство (concurrent ≥2, restore не вытесняет предыдущие)
  function deviceId() {
    try {
      let d = localStorage.getItem('pdd_device_id');
      if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('pdd_device_id', d); }
      return d;
    } catch (e) { return undefined; }
  }
  async function restoreByKey(key) {
    const body = /@/.test(key) ? { email: key.trim(), deviceId: deviceId() } : { orderId: key.trim(), deviceId: deviceId() };
    let r;
    try {
      r = await fetch(base() + '/api/pdd/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch (e) { const n = new Error('Сеть недоступна. Попробуйте ещё раз.'); n.code = 'network'; throw n; }
    const j = await r.json().catch(() => null);
    if (!j) { const e = new Error('Не удалось связаться с сервером. Попробуйте ещё раз.'); e.code = 'server'; throw e; }
    return j; // {ok:true, token, email, orderId, license} | {ok:false, message}
  }
  async function restoreByEmail(email) { return restoreByKey(email); }
  async function checkEntitlement() {
    const t = deviceToken();
    if (!t || !base()) return null;
    try {
      const r = await fetch(base() + '/api/pdd/entitlement', { headers: { Authorization: 'Bearer ' + t } });
      if (!r.ok) return null;
      return await r.json(); // {active:true, license} | {active:false}
    } catch (e) { return null; }
  }
  async function backendPay(card, email) {
    const created = await bpost('/api/payments/pdd/init', { tariff: 'full', accessKey: accessKey(), ...(email ? { email } : {}) });
    if (created.payUrl) {
      sessionStorage.setItem('ivetta_pay_id', created.paymentId);
      // ВИТОК 103: номер заказа для поллинга restore после оплаты (invId из payUrl)
      try {
        const inv = new URL(created.payUrl).searchParams.get('InvId');
        if (inv) localStorage.setItem('pdd_pending_order', inv);
      } catch (e) {}
      location.assign(created.payUrl);
      return new Promise(() => {});
    }
    const e = new Error('no_pay_url'); e.code = 'server'; throw e;
  }
  async function resumePay() {
    const id = new URLSearchParams(location.search).get('pay_id') || sessionStorage.getItem('ivetta_pay_id');
    if (!id || !base()) return null;
    sessionStorage.removeItem('ivetta_pay_id');
    try {
      const r = await fetch(base() + '/api/payments/pdd/status/' + id);
      if (!r.ok) return null;
      const s = await r.json();
      if (s.status === 'succeeded' && s.license) { const l = s.license; if (s.restoreToken) setDeviceToken(s.restoreToken); return { id: id, key: l.key, issuedAt: l.issuedAt, amount: l.amount, currency: CURRENCY, last4: l.last4 || null, provider: 'robokassa' }; }
    } catch (e) {}
    return null;
  }
  async function pay(card, email) {
    if (modeNow() === 'backend' || modeNow() === 'yookassa') return backendPay(card, email);
    // ВИТОК 100: redirect-only — mock-демо без card-полей (карта не собирается нигде, кроме банка)
    await delay(1200);
    const rnd = () => Math.random().toString(36).slice(2, 6).toUpperCase();
    return { id: 'pay_' + Date.now().toString(36), key: 'IVETTA-' + rnd() + '-' + rnd(), issuedAt: Date.now(), amount: PRICE, currency: CURRENCY, last4: null, provider: 'mock' };
  }

  return { MODE, PRICE, CURRENCY, TRIAL_DAYS, luhn, validateCard, pay, digits, resumePay, base, modeNow, deviceToken, setDeviceToken, restoreByEmail, restoreByKey, checkEntitlement, deviceId };
})();