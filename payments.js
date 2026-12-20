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
  async function backendPay(card, email) {
    const created = await bpost('/api/payments/pdd/init', { tariff: 'full', accessKey: accessKey(), ...(email ? { email } : {}) });
    if (created.payUrl) { sessionStorage.setItem('ivetta_pay_id', created.paymentId); location.assign(created.payUrl); return new Promise(() => {}); }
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
      if (s.status === 'succeeded' && s.license) { const l = s.license; return { id: id, key: l.key, issuedAt: l.issuedAt, amount: l.amount, currency: CURRENCY, last4: l.last4 || null, provider: 'robokassa' }; }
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

  return { MODE, PRICE, CURRENCY, TRIAL_DAYS, luhn, validateCard, pay, digits, resumePay, base, modeNow };
})();