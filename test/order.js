/* ================= TIDES OF CHANGE — ORDER NOW =================
   Prices are read from the existing .price-row markup (single price source).
   Sending: opens the customer's email app with a pre-written order to
   ORDER_EMAIL. ORDER_ENDPOINT is reserved for a future automatic sender. */
(function () {
  'use strict';

  var ORDER_EMAIL = 'orders@tidesofchange.ca';
  var ORDER_ENDPOINT = 'https://gvexlysmyqitmvexfxep.supabase.co/functions/v1/toc-order-test'; // one-tap sender (TEST copy -> toc-order-test)
  // Optional Changing Tides account autofill (public publishable key; RLS limits reads to the signed-in user)
  var CT_URL = 'https://gvexlysmyqitmvexfxep.supabase.co';
  var CT_KEY = 'sb_publishable_R572xTOvVsbVmsJiU_wCWg_PBw0Wo7J';
  var MAX_QTY = 20;

  var main = document.getElementById('pricelist');
  if (!main) return;

  // ---------- state ----------
  var cart = {}; // key -> {name, strength, price, qty} — kept in memory for this visit
  function save() { /* in-memory only */ }

  function rowInfo(row) {
    var n = row.querySelector('.name');
    var s = row.querySelector('.strength');
    var p = row.querySelector('.price');
    if (!n || !p) return null;
    var name = n.textContent.trim();
    var strength = s ? s.textContent.trim() : '';
    var price = parseFloat(p.textContent.replace(/[^0-9.]/g, ''));
    if (!isFinite(price)) return null;
    return { key: (name + '|' + strength).toLowerCase(), name: name, strength: strength, price: price };
  }

  function money(n) { return '$' + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0); }
  function label(it) { return it.strength ? it.name + ' ' + it.strength : it.name; }

  function items() {
    return Object.keys(cart).map(function (k) { return cart[k]; }).filter(function (it) { return it.qty > 0; });
  }
  function totals() {
    var list = items(), count = 0, sum = 0;
    list.forEach(function (it) { count += it.qty; sum += it.qty * it.price; });
    return { list: list, count: count, sum: sum };
  }

  // Drop saved items whose price row no longer exists, and refresh prices from the page.
  var live = {};
  Array.prototype.forEach.call(main.querySelectorAll('.price-row'), function (row) {
    var info = rowInfo(row);
    if (info) live[info.key] = info;
  });
  Object.keys(cart).forEach(function (k) {
    if (!live[k]) { delete cart[k]; return; }
    cart[k].price = live[k].price;
    cart[k].name = live[k].name;
    cart[k].strength = live[k].strength;
  });

  // ---------- per-row Add buttons ----------
  function decorate(row) {
    if (row.querySelector('.add-btn')) return;
    var info = rowInfo(row);
    if (!info) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'add-btn';
    btn.setAttribute('data-key', info.key);
    btn.setAttribute('data-testid', 'add-' + info.key.replace(/[^a-z0-9]+/g, '-'));
    row.appendChild(btn);
    paintBtn(btn);
  }
  function paintBtn(btn) {
    var k = btn.getAttribute('data-key');
    var info = live[k];
    var q = cart[k] ? cart[k].qty : 0;
    btn.textContent = q ? '✓ ' + q : 'Add';
    btn.classList.toggle('in-cart', q > 0);
    btn.setAttribute('aria-label', q ? (label(info) + ': ' + q + ' in order. Add one more') : ('Add ' + label(info) + ' to order'));
  }
  function paintAll(keepSheet) {
    syncSvc();
    Array.prototype.forEach.call(document.querySelectorAll('.add-btn'), paintBtn);
    paintBar();
    if (!sheet.hidden && !keepSheet) renderSheet();
  }

  Array.prototype.forEach.call(main.querySelectorAll('.price-row'), decorate);
  // The A–Z view clones rows later; decorate those clones as they appear.
  var allList = document.getElementById('all-products-list');
  if (allList && 'MutationObserver' in window) {
    new MutationObserver(function () {
      Array.prototype.forEach.call(allList.querySelectorAll('.price-row'), decorate);
      Array.prototype.forEach.call(allList.querySelectorAll('.add-btn'), paintBtn);
    }).observe(allList, { childList: true });
  }

  main.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.add-btn');
    if (!btn) return;
    var k = btn.getAttribute('data-key');
    var info = live[k];
    if (!info) return;
    if (!cart[k]) cart[k] = { name: info.name, strength: info.strength, price: info.price, qty: 0 };
    cart[k].qty = Math.min(MAX_QTY, cart[k].qty + 1);
    save();
    paintAll();
  });

  // ---------- header CTA + floating bar ----------
  var header = document.querySelector('.header-inner');
  if (header) {
    var wrap = document.createElement('div');
    wrap.className = 'order-cta-wrap';
    wrap.innerHTML = '<button type="button" class="order-cta" id="orderNowTop" data-testid="order-now-top">Order now</button>';
    header.appendChild(wrap);
  }

  var bar = document.createElement('div');
  bar.className = 'order-bar';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Your order');
  bar.innerHTML =
    '<div class="order-bar-sum"><span class="order-bar-count" id="orderBarCount"></span>' +
    '<span class="order-bar-total" id="orderBarTotal"></span></div>' +
    '<button type="button" class="order-cta" id="orderNowBar" data-testid="order-now-bar">Review &amp; order</button>';
  document.body.appendChild(bar);

  function paintBar() {
    var t = totals();
    document.getElementById('orderBarCount').textContent = t.count + (t.count === 1 ? ' item' : ' items');
    document.getElementById('orderBarTotal').textContent = money(t.sum);
    var show = t.count > 0;
    bar.classList.toggle('visible', show);
    document.body.classList.toggle('has-order', show);
  }

  // ---------- order sheet ----------
  var sheet = document.createElement('div');
  sheet.className = 'order-sheet';
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="order-panel" role="dialog" aria-modal="true" aria-labelledby="orderTitle">' +
      '<div class="order-head"><h2 class="order-title" id="orderTitle">Your order</h2>' +
      '<button type="button" class="order-close" id="orderClose" aria-label="Close">×</button></div>' +
      '<div id="orderBody"></div>' +
    '</div>';
  document.body.appendChild(sheet);
  var body = sheet.querySelector('#orderBody');
  var lastFocus = null;
  var ct = { open: false, busy: false, msg: '', ok: false };
  var notice = []; // price-list changes found since the page was opened (owner 12 Dec 2026)
  // Edmonton delivery pricing (owner-set). FREE_OVER: items subtotal at/above which delivery + fuel are free; null = never.
  var DELIVERY_FEE = 20, FUEL_FEE = 0, FREE_OVER = null; // owner 10 Oct 2026: no free delivery
  // In-person area (owner 10 Oct 2026): Edmonton to Fort Saskatchewan = Edmonton T5/T6, Sherwood Park/Strathcona T8A-T8H, Fort Saskatchewan T8L.
  var AREA_RE = /^(T5[A-Z]|T6[A-Z]|T8[ABCEGHL])$/;
  var AREA_TEXT = 'Edmonton, Sherwood Park and Fort Saskatchewan';
  function inArea(postal) { return AREA_RE.test(String(postal || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)); }
  var FUEL_NAME = 'Rising Tide fuel surcharge';
  var FUEL_NOTE = 'Includes our Rising Tide fuel surcharge. Fuel prices are running high, and this keeps in-person delivery running until the tide goes out.';
  function fees(sum, method) {
    if (!method) return { delivery: 0, fuel: 0, free: false, express: false, none: true };
    if (method === METHODS[2]) return { delivery: 0, fuel: 0, free: false, express: false, pickup: true };
    if (method !== METHODS[0]) return { delivery: 0, fuel: 0, free: false, express: true };
    var free = FREE_OVER != null && sum >= FREE_OVER;
    return { delivery: free ? 0 : DELIVERY_FEE, fuel: free ? 0 : FUEL_FEE, free: free, express: false };
  }
  function totalsHtml() {
    var t = totals(), f = fees(t.sum, form.method), h = '';
    h += '<div class="order-fee-row"><span>Items</span><span>' + money(t.sum) + '</span></div>';
    if (f.none) {
      h += '<div class="order-fee-row"><span>Delivery</span><span>Choose below</span></div>';
    } else if (f.pickup) {
      h += '<div class="order-fee-row"><span>Pick up in person</span><span>No delivery charge</span></div>';
    } else if (f.express) {
      h += '<div class="order-fee-row"><span>Express mail</span><span>Canada Post rate</span></div>';
    } else if (f.free) {
      h += '<div class="order-fee-row"><span>In-person delivery</span><span class="free">Free</span></div>';
    } else {
      h += '<div class="order-fee-row"><span>In-person delivery</span><span>' + money(f.delivery) + '</span></div>';
    }
    h += '<div class="order-total-row"><span>Estimated total</span><span data-testid="order-total">' + money(t.sum + f.delivery + f.fuel) + (f.express ? '+' : '') + '</span></div>';
    h += '<p class="order-total-note">' + (f.express ? 'CAD, plus Canada Post express postage. ' : 'CAD. ') + 'Final total confirmed by our team before payment.</p>';
    if (!f.none && !f.express && !f.pickup && !f.free) h += '<p class="order-total-note fuel-note">' + FUEL_NOTE + '</p>';
    if (!f.express && FREE_OVER != null && !f.free) h += '<p class="order-total-note">Free in-person delivery on orders of ' + money(FREE_OVER) + ' or more.</p>';
    return h;
  }
  var METHODS = ['In-person delivery (Edmonton area)', 'Express mail (Canada Post rate)', 'Pick up in person'];
  var PROVINCES = ['Alberta', 'British Columbia', 'Manitoba', 'New Brunswick', 'Newfoundland and Labrador', 'Northwest Territories', 'Nova Scotia', 'Nunavut', 'Ontario', 'Prince Edward Island', 'Quebec', 'Saskatchewan', 'Yukon'];
  var PROV_CODE = { 'Alberta': 'AB', 'British Columbia': 'BC', 'Manitoba': 'MB', 'New Brunswick': 'NB', 'Newfoundland and Labrador': 'NL', 'Northwest Territories': 'NT', 'Nova Scotia': 'NS', 'Nunavut': 'NU', 'Ontario': 'ON', 'Prince Edward Island': 'PE', 'Quebec': 'QC', 'Saskatchewan': 'SK', 'Yukon': 'YT' };
  var form = { name: '', phone: '', email: '', method: '', street: '', unit: '', city: '', province: 'Alberta', postal: '', address: '', notes: '', ack: false };
  // Canadian postal code: A1A 1A1 (space optional while typing).
  function normPostal(v) { var c = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 6 ? c.slice(0, 3) + ' ' + c.slice(3) : String(v || '').toUpperCase().trim(); }
  function postalOk(v) { return /^[ABCEGHJ-NPRSTVXY][0-9][ABCEGHJ-NPRSTV-Z] ?[0-9][ABCEGHJ-NPRSTV-Z][0-9]$/.test(normPostal(v)); }
  // One line for the order email: "Unit 4, 123 Main St, Red Deer, AB T5K 1A1"
  function fullAddress() {
    var st = [form.unit.trim() ? 'Unit ' + form.unit.trim().replace(/^(unit|apt|suite|#)\s*/i, '') : '', form.street.trim()].filter(Boolean).join(', ');
    return [st, form.city.trim(), (PROV_CODE[form.province] || form.province) + ' ' + normPostal(form.postal)].filter(function (x) { return x && x.trim(); }).join(', ');
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function renderSheet() {
    var t = totals();
    var rows = t.list.length ? t.list.map(function (it) {
      var k = (it.name + '|' + it.strength).toLowerCase();
      return '<li class="order-item">' +
        '<div class="order-item-info"><span class="order-item-name">' + esc(label(it)) + '</span>' +
        '<span class="order-item-meta">' + money(it.price) + ' each</span></div>' +
        '<div class="qty"><button type="button" data-dec="' + esc(k) + '" aria-label="One less ' + esc(label(it)) + '">−</button>' +
        '<output aria-live="polite">' + it.qty + '</output>' +
        '<button type="button" data-inc="' + esc(k) + '" aria-label="One more ' + esc(label(it)) + '">+</button></div>' +
        '<span class="order-line-total">' + money(it.qty * it.price) + '</span></li>';
    }).join('') : '<li class="order-empty">Nothing added yet. Tap <strong>Add</strong> beside any item on the price list.</li>';

    body.innerHTML =
      noticeHtml() +
      '<p class="order-sub">Pick your items, add your details, and send. We confirm every order personally.</p>' +
      '<ul class="order-items">' + rows + '</ul>' +
      (t.list.length ?
        mixBox() +
        '<div class="order-totals" id="orderTotals">' + totalsHtml() + '</div>' +
        ctBlock() +
        '<form class="order-form" id="orderForm" novalidate>' +
          field('ofName', 'Name', '<input id="ofName" name="name" autocomplete="name" required value="' + esc(form.name) + '">') +
          field('ofPhone', 'Phone', '<input id="ofPhone" name="phone" type="tel" autocomplete="tel" inputmode="tel" value="' + esc(form.phone) + '">') +
          field('ofEmail', 'Email', '<input id="ofEmail" name="email" type="email" autocomplete="email" inputmode="email" value="' + esc(form.email) + '">') +
          field('ofMethod', 'Delivery method', '<select id="ofMethod" name="method"><option value=""' + (form.method ? '' : ' selected') + ' disabled>Choose delivery method</option>' +
            METHODS.map(function (o) { return '<option' + (form.method === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>') +
          '<p class="order-total-note" id="ofMethodNote">' + methodNote() + '</p>' +
          '<p class="order-total-note order-mix-note" id="ofMixNote" data-testid="mix-note"' + (mixNote() ? '' : ' hidden') + '>' + esc(mixNote()) + '</p>' +
          '<fieldset class="order-addr"' + (form.method === METHODS[2] ? ' hidden' : '') + '><legend>Delivery address</legend>' +
            field('ofStreet', 'Street address', '<input id="ofStreet" name="street" autocomplete="address-line1" placeholder="123 Main Street" value="' + esc(form.street) + '">') +
            field('ofUnit', 'Unit / apt (optional)', '<input id="ofUnit" name="unit" autocomplete="address-line2" placeholder="Unit 4" value="' + esc(form.unit) + '">') +
            field('ofCity', 'City', '<input id="ofCity" name="city" autocomplete="address-level2" placeholder="Edmonton" value="' + esc(form.city) + '">') +
            '<div class="order-addr-row">' +
              field('ofProv', 'Province', '<select id="ofProv" name="province" autocomplete="address-level1">' +
                PROVINCES.map(function (o) { return '<option' + (form.province === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>') +
              field('ofPostal', form.method === METHODS[0] ? 'Postal code (optional)' : 'Postal code', '<input id="ofPostal" name="postal" autocomplete="postal-code" autocapitalize="characters" maxlength="7" placeholder="T5K 1A1" value="' + esc(form.postal) + '">') +
            '</div>' +
          '</fieldset>' +
          field('ofNotes', 'Notes (optional)', '<textarea id="ofNotes" name="notes" placeholder="Anything we should know">' + esc(form.notes) + '</textarea>') +
          '<label class="order-check"><input type="checkbox" id="ofAck"' + (form.ack ? ' checked' : '') + '> I understand these products are for research purposes only.</label>' +
          '<div class="order-hp" aria-hidden="true"><label>Leave blank<input id="ofWebsite" name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<p class="order-pay"><strong>Payment:</strong> Interac e-Transfer after we confirm your order. No card details needed.</p>' +
          '<p class="order-error" id="orderError" role="alert"></p>' +
          '<button type="submit" class="order-cta order-send" data-testid="order-send">Send order</button>' +
          '<div class="order-alt"><button type="button" class="order-link" id="orderCopy">Copy order</button>' +
          '<button type="button" class="order-link" id="orderClear">Clear order</button></div>' +
          '<p class="order-status" id="orderStatus" role="status"></p>' +
        '</form>'
      : '');

    var f = body.querySelector('#orderForm');
    if (f) {
      f.addEventListener('input', function () { capture(); var er = body.querySelector('#orderError'); if (er) er.textContent = ''; });
      f.addEventListener('change', capture);
      f.addEventListener('submit', submit);
      body.querySelector('#orderCopy').addEventListener('click', copyOrder);
      var o = body.querySelector('#ctOpen'); if (o) o.addEventListener('click', function () { capture(); ct.open = true; ct.msg = ''; renderSheet(); var e = body.querySelector('#ctEmail'); if (e) e.focus(); });
      var c = body.querySelector('#ctCancel'); if (c) c.addEventListener('click', function () { capture(); ct.open = false; ct.msg = ''; renderSheet(); });
      var g = body.querySelector('#ctGo'); if (g) g.addEventListener('click', ctSignInAndFill);
      var cp = body.querySelector('#ctPass'); if (cp) cp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ctSignInAndFill(); } });
      body.querySelector('#orderClear').addEventListener('click', function () {
        cart = {}; save(); paintAll();
      });
    }
  }
  function ctBlock() {
    if (ct.ok) return '<div class="ct-fill ct-done" role="status">' + esc(ct.msg) + '</div>';
    if (!ct.open) {
      return '<div class="ct-fill"><button type="button" class="order-link ct-toggle" id="ctOpen" data-testid="ct-open">Have a Changing Tides account? Fill in my details</button></div>';
    }
    return '<div class="ct-fill ct-open">' +
      '<p class="ct-title">Fill in from your Changing Tides account</p>' +
      '<p class="ct-note">Optional. We only copy your name and email into this form, then sign you straight back out. Nothing else is shared.</p>' +
      field('ctEmail', 'Changing Tides email', '<input id="ctEmail" type="email" autocomplete="username" inputmode="email">') +
      field('ctPass', 'Password', '<input id="ctPass" type="password" autocomplete="current-password">') +
      '<p class="order-error" id="ctError" role="alert">' + esc(ct.msg) + '</p>' +
      '<div class="order-alt"><button type="button" class="order-cta ct-go" id="ctGo" data-testid="ct-go"' + (ct.busy ? ' disabled' : '') + '>' + (ct.busy ? 'Checking…' : 'Sign in &amp; fill') + '</button>' +
      '<button type="button" class="order-link" id="ctCancel">Cancel</button></div>' +
    '</div>';
  }

  function ctFetch(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ apikey: CT_KEY, 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(CT_URL + path, opts).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} return { ok: r.ok, status: r.status, json: j }; });
    });
  }

  function ctSignInAndFill() {
    capture();
    var em = (body.querySelector('#ctEmail') || {}).value || '';
    var pw = (body.querySelector('#ctPass') || {}).value || '';
    if (!em.trim() || !pw) { ct.msg = 'Enter your Changing Tides email and password.'; renderSheet(); return; }
    ct.busy = true; ct.msg = ''; renderSheet();
    var token = null;
    ctFetch('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email: em.trim(), password: pw }) })
      .then(function (res) {
        if (!res.ok || !res.json || !res.json.access_token) {
          var code = res.json && (res.json.error_code || res.json.code || res.json.error);
          var m = res.json && (res.json.msg || res.json.error_description || res.json.message) || '';
          if (/not.?confirmed/i.test(String(code) + ' ' + m)) throw new Error('Please confirm your Changing Tides email first, then try again.');
          if (res.status === 400 || res.status === 401) throw new Error('That email and password didn’t match a Changing Tides account.');
          throw new Error('Couldn’t reach Changing Tides right now. You can fill the form in by hand.');
        }
        token = res.json.access_token;
        var user = res.json.user || {};
        var meta = user.user_metadata || {};
        return ctFetch('/rest/v1/profiles?select=display_name&id=eq.' + encodeURIComponent(user.id), { headers: { Authorization: 'Bearer ' + token } })
          .then(function (p) {
            var dn = p.ok && Array.isArray(p.json) && p.json[0] && p.json[0].display_name;
            return { email: user.email || em.trim(), name: (dn || meta.display_name || meta.full_name || '').trim() };
          });
      })
      .then(function (info) {
        var filled = [];
        if (info.name && !/@/.test(info.name)) { form.name = info.name; filled.push('name'); }
        if (info.email) { form.email = info.email; filled.push('email'); }
        ct.ok = true; ct.busy = false;
        ct.msg = 'Filled in your ' + (filled.join(' and ') || 'details') + ' from Changing Tides. You’ve been signed back out. Please add your phone and delivery address.';
      })
      .catch(function (err) {
        ct.busy = false; ct.msg = err && err.message ? err.message : 'Something went wrong. You can fill the form in by hand.';
      })
      .then(function () {
        if (token) ctFetch('/auth/v1/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }).catch(function () {});
        renderSheet();
      });
  }

  function methodNote() {
    if (form.method === METHODS[2]) return 'No delivery charge. We’ll send you the pick-up details with your order confirmation.';
    return form.method === METHODS[1]
      ? 'Express mail is charged at the Canada Post rate for your address. We’ll confirm the exact amount before you pay.'
      : form.method === METHODS[0]
        ? 'In-person delivery is ' + money(DELIVERY_FEE) + ', for ' + AREA_TEXT + ' only. Anywhere else? Choose Express mail.'
        : 'In-person delivery (' + money(DELIVERY_FEE) + ') is for ' + AREA_TEXT + ' only. Everywhere else: Express mail.';
  }
  // Mixing / pen loading note (owner 11 Dec 2026). Vials can't be mailed mixed: services are for in-person delivery and pick-up only.
  var RECON_KEY = 'reconstitution service|', PENLOAD_KEY = 'pen loading|';
  function svcInCart() { return items().some(function (it) { var k = (it.name + '|' + it.strength).toLowerCase(); return k === RECON_KEY || k === PENLOAD_KEY; }); }
  // Rows in Kits & Supplies and Services are not vials.
  var NONVIAL = {};
  Array.prototype.forEach.call(main.querySelectorAll('[aria-labelledby=sec-supplies] .price-row, [aria-labelledby=sec-services] .price-row'), function (row) { var i = rowInfo(row); if (i) NONVIAL[i.key] = true; });
  // Easy mixing boxes (owner 11 Dec 2026): Reconstitution and Pen loading follow the vial count.
  function keyOf(it) { return (it.name + '|' + it.strength).toLowerCase(); }
  function vialCount() { var n = 0; if (!NONVIAL) return 0; items().forEach(function (it) { if (!NONVIAL[keyOf(it)]) n += it.qty; }); return n; }
  function setSvc(k, q) { var info = live[k]; if (!info) return; if (q > 0) { if (!cart[k]) cart[k] = { name: info.name, strength: info.strength, price: info.price, qty: 0 }; cart[k].qty = Math.min(MAX_QTY, q); } else delete cart[k]; }
  function syncSvc() {
    if (!NONVIAL) return;
    var v = vialCount();
    if (cart[RECON_KEY]) setSvc(RECON_KEY, v);
    if (cart[PENLOAD_KEY]) setSvc(PENLOAD_KEY, cart[RECON_KEY] ? v : 0);
  }
  function mixBox() {
    var r = live[RECON_KEY], p = live[PENLOAD_KEY], v = vialCount();
    if (!r || !p || !v) return '';
    var mix = !!cart[RECON_KEY], pen = !!cart[PENLOAD_KEY];
    return '<div class="order-mixbox" id="ofMixBox"' + (form.method === METHODS[1] ? ' hidden' : '') + '>' +
      '<label class="order-check"><input type="checkbox" id="ofMix" data-testid="mix-box"' + (mix ? ' checked' : '') + '> <span><strong>Mix my vials</strong> — Reconstitution, ' + money(r.price) + ' per vial (' + v + (v === 1 ? ' vial' : ' vials') + ')</span></label>' +
      (mix ? '<label class="order-check"><input type="checkbox" id="ofPen" data-testid="pen-box"' + (pen ? ' checked' : '') + '> <span><strong>Also load into my pen</strong> — ' + money(p.price) + ' per vial. Your own pen is fine.</span></label>' : '') +
      '</div>';
  }
  body.addEventListener('change', function (e) {
    var id = e.target && e.target.id;
    if (id !== 'ofMix' && id !== 'ofPen') return;
    capture();
    var v = vialCount();
    if (id === 'ofMix') { setSvc(RECON_KEY, e.target.checked ? v : 0); if (!e.target.checked) setSvc(PENLOAD_KEY, 0); }
    else setSvc(PENLOAD_KEY, e.target.checked && cart[RECON_KEY] ? v : 0);
    save(); paintAll();
  });
  function readyReminder() {
    var r = live[RECON_KEY], p = live[PENLOAD_KEY];
    if (!r || !p || form.method === METHODS[1] || !form.method) return '';
    var keys = items().map(function (it) { return (it.name + '|' + it.strength).toLowerCase(); });
    if (keys.indexOf(RECON_KEY) >= 0 || !keys.some(function (k) { return !NONVIAL[k]; })) return '';
    return 'Want your vials ready to use? We can mix them for ' + money(r.price) + ' per vial, and load them into your pen for another ' + money(p.price) + ' per vial (your own pen is fine). Just tell us when we confirm your order.';
  }
  function mixNote() {
    var r = live[RECON_KEY], p = live[PENLOAD_KEY];
    if (!r || !p) return '';
    if (form.method === METHODS[1]) return 'Vials are mailed unmixed (they can’t be mailed mixed). Reconstitution and Pen loading are for in-person delivery and pick-up only.';
    if (!vialCount()) return '';
    return 'Want your vials ready to use? Tick “Mix my vials” above (' + money(r.price) + ' per vial), and “Also load into my pen” (' + money(p.price) + ' per vial) if you like. Your own pen is fine. In-person delivery and pick-up only, since vials can’t be mailed mixed.';
  }
  function field(id, text, control) {
    return '<div class="order-field"><label for="' + id + '">' + text + '</label>' + control + '</div>';
  }
  function capture() {
    var g = function (id) { var el = body.querySelector('#' + id); return el ? el.value : ''; };
    form.name = g('ofName'); form.phone = g('ofPhone'); form.email = g('ofEmail');
    form.method = g('ofMethod') || form.method; form.street = g('ofStreet'); form.unit = g('ofUnit'); form.city = g('ofCity'); form.province = g('ofProv') || form.province; form.postal = g('ofPostal'); form.address = fullAddress(); form.notes = g('ofNotes');
    var mn = body.querySelector('#ofMethodNote'); if (mn) mn.textContent = methodNote();
    var mx = body.querySelector('#ofMixNote'); if (mx) { var mt = mixNote(); mx.textContent = mt; mx.hidden = !mt; }
    var mb = body.querySelector('#ofMixBox'); if (mb) mb.hidden = form.method === METHODS[1];
    var fa = body.querySelector('.order-addr'); if (fa) fa.hidden = form.method === METHODS[2];
    var pl = body.querySelector('label[for=ofPostal]'); if (pl) pl.textContent = form.method === METHODS[0] ? 'Postal code (optional)' : 'Postal code';
    var ot = body.querySelector('#orderTotals'); if (ot) ot.innerHTML = totalsHtml();
    var a = body.querySelector('#ofAck'); form.ack = !!(a && a.checked);
  }

  body.addEventListener('click', function (e) {
    var inc = e.target.getAttribute && e.target.getAttribute('data-inc');
    var dec = e.target.getAttribute && e.target.getAttribute('data-dec');
    var k = inc || dec;
    if (!k || !cart[k]) return;
    capture();
    cart[k].qty = Math.max(0, Math.min(MAX_QTY, cart[k].qty + (inc ? 1 : -1)));
    if (!cart[k].qty) delete cart[k];
    save();
    paintAll();
  });

  function orderText() {
    var t = totals();
    var lines = [
      'NEW ORDER REQUEST — Tides of Change',
      '',
      'Name: ' + form.name.trim(),
      'Phone: ' + (form.phone.trim() || '—'),
      'Email: ' + (form.email.trim() || '—'),
      'Delivery method: ' + form.method,
      'Delivery address: ' + (form.method === METHODS[2] ? '—' : form.address.trim().replace(/\s*\n\s*/g, ', ')),
      '',
      'Items:'
    ];
    t.list.forEach(function (it) {
      lines.push('• ' + it.qty + ' × ' + label(it) + ' @ ' + money(it.price) + ' = ' + money(it.qty * it.price));
    });
    var f = fees(t.sum, form.method);
    lines.push('', 'Items: ' + money(t.sum));
    if (f.pickup) lines.push('Pick up in person: no delivery charge');
    else if (f.express) lines.push('Express mail: Canada Post rate (confirmed before payment)');
    else lines.push('In-person delivery: ' + (f.free ? 'Free' : money(f.delivery)));
    lines.push('Estimated total: ' + money(t.sum + f.delivery + f.fuel) + ' CAD' + (f.express ? ' + Canada Post express postage' : '') + ' (final total confirmed before payment)');
    if (form.notes.trim()) lines.push('', 'Notes: ' + form.notes.trim());
    lines.push('', 'Payment: Interac e-Transfer after confirmation.', 'Customer confirmed: research purposes only.');
    return lines.join('\n');
  }

  function validate() {
    capture();
    if (!totals().count) return 'Add at least one item.';
    if (!form.name.trim()) return 'Please enter your name.';
    if (!form.phone.trim() && !form.email.trim()) return 'Please enter a phone number or email so we can confirm.';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'That email address doesn’t look right.';
    if (!form.method) return 'Please choose a delivery method.';
    var pickup = form.method === METHODS[2];
    if (!pickup && !form.street.trim()) return 'Please enter your street address.';
    if (!pickup && !form.city.trim()) return 'Please enter your city.';
    var inPerson = form.method === METHODS[0]; // owner 11 Dec 2026: postal code optional for in-person delivery
    if (!pickup && !inPerson && !form.postal.trim()) return 'Please enter your postal code.';
    if (!pickup && form.postal.trim() && !postalOk(form.postal)) return 'That postal code doesn’t look right. It should look like T5K 1A1.';
    if (inPerson && form.postal.trim() && !inArea(form.postal)) return 'In-person delivery is for ' + AREA_TEXT + ' only. For your postal code, please choose Express mail.';
    if (form.method === METHODS[1] && svcInCart()) return 'Reconstitution and Pen loading are for in-person delivery and pick-up only (vials can’t be mailed mixed). Please remove them, or choose in-person delivery or pick-up.';
    if (!form.ack) return 'Please tick the research-purposes box.';
    return '';
  }

  function submit(e) {
    e.preventDefault();
    var err = validate();
    var errEl = body.querySelector('#orderError');
    errEl.textContent = err;
    if (err) return;
    if (ORDER_ENDPOINT && window.fetch) return checkThenSend();
    openMailApp();
  }

  // ---------- fresh prices (owner 12 Dec 2026) ----------
  // An old copy of the page can hold old prices. Before sending, compare the cart with today's list.
  var SNAP = 'toc-order-refresh', LOADED_AT = Date.now(), checking = false;
  function listFrom(root) {
    var m = {};
    Array.prototype.forEach.call(root.querySelectorAll('#pricelist .price-row'), function (row) { var i = rowInfo(row); if (i) m[i.key] = i; });
    return m;
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function changesAgainst(fresh) {
    var out = [];
    items().forEach(function (it) {
      var f = own(fresh, keyOf(it)) ? fresh[keyOf(it)] : null;
      if (!f) out.push(label(it) + ' is no longer on the price list, so we took it out. Add a replacement from the list if you need one.');
      else if (f.price !== it.price) out.push(label(it) + ' is now ' + money(f.price) + ' (was ' + money(it.price) + ').');
    });
    return out;
  }
  function applyFresh(fresh) {
    var ch = changesAgainst(fresh);
    Object.keys(cart).forEach(function (k) {
      if (!own(fresh, k)) { delete cart[k]; return; }
      cart[k].price = fresh[k].price; cart[k].name = fresh[k].name; cart[k].strength = fresh[k].strength;
    });
    return ch;
  }
  function noticeHtml() {
    if (!notice || !notice.length) return '';
    return '<div class="order-notice" role="alert" data-testid="price-notice"><strong>Our price list was updated since you opened it.</strong> We updated your order:<ul>' +
      notice.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>Please check your total, then tap Send order again.</div>';
  }
  // Reload the page once to get today's list, keeping the cart and form for this tab only.
  function reloadFresh(open) {
    try {
      var last = +sessionStorage.getItem(SNAP + '-at') || 0;
      if (Date.now() - last < 120000) return false; // at most once every 2 minutes
      sessionStorage.setItem(SNAP + '-at', String(Date.now()));
      if (items().length) sessionStorage.setItem(SNAP, JSON.stringify({ cart: cart, form: form, open: !!open, at: Date.now() }));
      else sessionStorage.removeItem(SNAP);
    } catch (e) { return false; }
    location.replace(location.pathname + '?fresh=' + Date.now() + location.hash);
    return true;
  }
  function sendBtn(text, off) {
    var b = body.querySelector('[data-testid=order-send]');
    if (b) { b.disabled = !!off; b.textContent = text; }
  }
  function checkThenSend() {
    if (sending || checking) return;
    checking = true;
    sendBtn('Checking prices…', true);
    var done = false;
    function go() { if (done) return; done = true; checking = false; sendDirect(); }
    var timer = window.setTimeout(go, 5000); // slow connection: send anyway, the server still checks prices
    fetch(location.pathname + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (done) return;
        var fresh = html && window.DOMParser ? listFrom(new DOMParser().parseFromString(html, 'text/html')) : {};
        if (!Object.keys(fresh).length || !changesAgainst(fresh).length) { window.clearTimeout(timer); return go(); }
        done = true; checking = false; window.clearTimeout(timer);
        if (reloadFresh(true)) return;
        notice = applyFresh(fresh); save(); paintAll(); sendBtn('Send order', false);
      })
      .catch(function () { window.clearTimeout(timer); go(); });
  }
  function staleCheck() {
    if (document.visibilityState === 'hidden' || sending || checking) return;
    if (Date.now() - LOADED_AT < 3600000) return; // open for more than an hour
    if (body.querySelector('#orderForm')) capture();
    reloadFresh(!sheet.hidden);
  }
  document.addEventListener('visibilitychange', staleCheck);
  window.addEventListener('pageshow', function (e) { if (e.persisted) staleCheck(); });

  function openMailApp() {
    var subject = 'Order request — ' + form.name.trim();
    var href = 'mailto:' + ORDER_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(orderText());
    window.location.href = href;
    showDone();
  }

  var sending = false;
  function sendDirect() {
    if (sending) return;
    sending = true;
    var btn = body.querySelector('[data-testid=order-send]');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
    var hp = body.querySelector('#ofWebsite');
    var payload = {
      name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(),
      method: form.method, address: form.method === METHODS[2] ? '' : form.address.trim(), notes: form.notes.trim(), ack: form.ack,
      website: hp ? hp.value : '',
      items: totals().list.map(function (it) { return { name: it.name, size: it.strength, qty: it.qty, price: it.price }; })
    };
    fetch(ORDER_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j && j.ok, j: j || {} }; }); })
      .then(function (res) {
        sending = false;
        if (res.ok) { notice = []; return showSent(res.j.ref, res.j.customerCopy); }
        if (res.j && res.j.error === 'item_unavailable') { // an item changed on the list: refresh, never the email backup
          sendBtn('Send order', false);
          if (reloadFresh(true)) return;
          var e4 = body.querySelector('#orderError'); if (e4) e4.textContent = 'Our price list was updated. Pull down to refresh the page, then tap Send order again.';
          return;
        }
        if (res.j && res.j.error === 'out_of_area') { var b2 = body.querySelector('[data-testid=order-send]'); if (b2) { b2.disabled = false; b2.textContent = 'Send order'; } var e2 = body.querySelector('#orderError'); if (e2) e2.textContent = 'In-person delivery is for ' + AREA_TEXT + ' only. For your postal code, please choose Express mail.'; return; }
        if (res.j && (res.j.error === 'service_express' || res.j.error === 'service_qty')) { var b3 = body.querySelector('[data-testid=order-send]'); if (b3) { b3.disabled = false; b3.textContent = 'Send order'; } var e3 = body.querySelector('#orderError'); if (e3) e3.textContent = res.j.error === 'service_express' ? 'Vials can\u2019t be mailed mixed. Please remove mixing and pen loading, or choose in-person delivery or pick-up.' : 'Mixing and pen loading are one per vial. Please lower them to match your vials.'; return; }
        sendFailed();
      })
      .catch(function () { sending = false; sendFailed(); });
  }

  function sendFailed() {
    var btn = body.querySelector('[data-testid=order-send]');
    if (btn) { btn.disabled = false; btn.textContent = 'Send order'; }
    var er = body.querySelector('#orderError');
    if (er) er.innerHTML = 'Couldn’t send just now. <button type="button" class="order-link" id="ofMailApp">Send with my email app instead</button>';
    var m = body.querySelector('#ofMailApp'); if (m) m.addEventListener('click', openMailApp);
  }

  function showSent(ref, customerCopy) {
    var summary = totals();
    var rr = readyReminder();
    body.innerHTML =
      '<div class="order-done">' +
        '<h3>Order received — thank you</h3>' +
        (ref ? '<p>Your order number is <strong>' + esc(ref) + '</strong>.</p>' : '') +
        '<p>We’ll reply to confirm your order and send Interac e-Transfer details.</p>' +
        (rr ? '<p class="order-mix-note" data-testid="ready-reminder">' + esc(rr) + '</p>' : '') +
        (customerCopy ? '<p>A copy is on its way to <strong>' + esc(form.email.trim()) + '</strong>.</p>' : '') +
        '<div class="order-alt"><button type="button" class="order-link" id="doneClear">Done</button></div>' +
      '</div>';
    cart = {}; save(); paintAll(true);
    body.querySelector('#doneClear').addEventListener('click', function () { closeSheet(); });
  }

  function showDone() {
    body.innerHTML =
      '<div class="order-done">' +
        '<h3>Almost done — tap Send in your email app</h3>' +
        '<p>Your email app should have opened with the order written out to <strong>' + ORDER_EMAIL + '</strong>. Just tap <strong>Send</strong>.</p>' +
        '<p>We’ll reply to confirm your order and send Interac e-Transfer details.</p>' +
        '<p>No email app opened? Copy the order and email it to ' + ORDER_EMAIL + '.</p>' +
        '<div class="order-alt"><button type="button" class="order-link" id="doneCopy">Copy order</button>' +
        '<button type="button" class="order-link" id="doneBack">Back to order</button>' +
        '<button type="button" class="order-link" id="doneClear">Start a new order</button></div>' +
        '<p class="order-status" id="orderStatus" role="status"></p>' +
      '</div>';
    body.querySelector('#doneCopy').addEventListener('click', copyOrder);
    body.querySelector('#doneBack').addEventListener('click', renderSheet);
    body.querySelector('#doneClear').addEventListener('click', function () { cart = {}; save(); paintAll(); closeSheet(); });
  }

  function copyOrder() {
    capture();
    var text = 'To: ' + ORDER_EMAIL + '\n\n' + orderText();
    var status = body.querySelector('#orderStatus');
    function ok() { if (status) status.textContent = 'Order copied — paste it into an email to ' + ORDER_EMAIL; }
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'absolute'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta); ok();
      } catch (e) { if (status) status.textContent = 'Couldn’t copy automatically.'; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, legacy);
    else legacy();
  }

  function openSheet() {
    lastFocus = document.activeElement;
    renderSheet();
    sheet.hidden = false;
    document.body.style.overflow = 'hidden';
    var c = sheet.querySelector('#orderClose');
    if (c) c.focus();
  }
  function closeSheet() {
    sheet.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var id = e.target && e.target.id;
    if (id === 'orderNowTop') {
      if (totals().count) openSheet();
      else {
        var nav = document.getElementById('goalnav');
        if (nav) nav.scrollIntoView({ behavior: 'smooth', block: 'start' });
        flashHint();
      }
    }
    if (id === 'orderNowBar') openSheet();
    if (id === 'orderClose') closeSheet();
  });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

  function flashHint() {
    var status = document.getElementById('shareStatus');
    if (!status) return;
    status.textContent = 'Tap “Add” beside any item to start your order';
    status.classList.add('visible');
    window.setTimeout(function () { status.classList.remove('visible'); }, 3200);
  }

  var restoreOpen = false;
  // Back from a fresh-price reload: put the cart and form back, and show what changed.
  (function restore() {
    var s = null;
    try { s = JSON.parse(sessionStorage.getItem(SNAP) || 'null'); sessionStorage.removeItem(SNAP); } catch (e) { s = null; }
    if (/[?&]fresh=/.test(location.search) && history.replaceState) history.replaceState(null, '', location.pathname + location.hash);
    if (!s || !s.cart || typeof s.cart !== 'object' || Date.now() - (Number(s.at) || 0) > 600000) return;
    var back = {};
    Object.keys(s.cart).forEach(function (k) {
      var it = s.cart[k];
      if (it && Number(it.qty) > 0) back[k] = { name: String(it.name || ''), strength: String(it.strength || ''), price: Number(it.price) || 0, qty: Math.max(1, Math.min(MAX_QTY, Math.floor(Number(it.qty)))) };
    });
    cart = back;
    notice = applyFresh(live);
    if (s.form && typeof s.form === 'object') Object.keys(form).forEach(function (k) { if (typeof s.form[k] === typeof form[k]) form[k] = s.form[k]; });
    restoreOpen = items().length > 0 && (s.open || notice.length > 0);
  })();

  paintAll();
  if (restoreOpen) { restoreOpen = false; openSheet(); }
})();
