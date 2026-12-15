window.IvettaPay = (function () {
  'use strict';
  function base() { return (localStorage.getItem('ivetta_pay_base') || '').replace(/\/$/, ''); }
  function mode() { return base() ? 'backend' : 'mock'; }
  async function post(path, obj) {
    const r = await fetch(base() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
    if (!r.ok) throw new Error('server_' + r.status);
    return r.json();
  }
  async function get(path) {
    const r = await fetch(base() + path);
    if (!r.ok) throw new Error('server_' + r.status);
    return r.json();
  }
  function mockPay(card) {
    return new Promise(res => setTimeout(() => {
      const d = String(card.number || '').replace(/\D/g, '');
      if (d === '4111111111111111') res({ ok: true, mode: 'mock', license: { key: 'IVETTA-MOCK-' + d.slice(-4), issuedAt: Date.now(), amount: 399, last4: d.slice(-4) } });
      else if (d === '4000000000000002') res({ ok: false, mode: 'mock', error: 'declined' });
      else res({ ok: false, mode: 'mock', error: 'invalid' });
    }, 900));
  }
  // ВИТОК 81: device-local ключ доступа (guard продукта на бэкенде)
  function accessKey() {
    let k = localStorage.getItem('ivetta_access_key');
    if (!k) { k = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('ivetta_access_key', k); }
    return k;
  }
  async function pay(card) {
    if (!base()) return mockPay(card);
    const created = await post('/api/payments/pdd/init', { tariff: 'full', accessKey: accessKey() });
    if (created.payUrl) { sessionStorage.setItem('ivetta_pay_id', created.paymentId); location.assign(created.payUrl); return new Promise(() => {}); }
    return { ok: false, mode: 'backend', error: 'no_pay_url' };
  }
  function status(id) { return get('/api/payments/pdd/status/' + id); }
  async function resume() {
    const u = new URLSearchParams(location.search);
    const id = u.get('id') || u.get('orderId');
    if (!id || !base()) return null;
    try {
      const s = await status(id);
      return { ok: s.status === 'succeeded', status: s.status, license: s.license, id: id };
    } catch (e) { return { ok: false, status: 'network', id: id }; }
  }
  return { pay: pay, status: status, resume: resume, mode: mode, base: base };
})();