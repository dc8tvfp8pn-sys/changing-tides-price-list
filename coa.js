/* ================= TIDES OF CHANGE — VIEW COA (lab test reports) =================
   Additive module: adds a small "View COA" link beside the strength on every
   peptide row (the research sections; not Kits & Supplies or Services).
   - If we hold a lab test report (COA) for exactly that item and vial size, the
     link opens a short summary and the report picture.
   - If we do not (owner, 21 Dec 2026: "available upon request for now, so every
     pep has button"), it opens a short "Available upon request" note with a
     ready-made email to ask for it.
   It never changes the .name / .strength / .price markup, so prices keep a
   single source.
   Rules (owner, Dec 2026):
   - Only list a report when its vial size matches what is sold (MOTS-C is sold
     as 40 mg; its 20 mg report stays off this list until a 40 mg one arrives).
   - Client copies have the supplier contact line covered.
   - The issuer states it is NOT an accredited lab, so never say "certified".
   To add a report: put the picture in coa/ and add one entry below, keyed
   "name|strength" in lower case, exactly as the row reads. */
(function () {
  'use strict';

  var COA_BY_KEY = {
    'retatrutide|30 mg': {
      src: 'coa/retatrutide-30mg-RT30-20261013S6668.jpg',
      product: 'Retatrutide 30 mg',
      reportNo: 'RT30-20261013S6668',
      tested: 'Oct 14, 2026',
      purity: '99.85%',
      amount: '34.54 mg'
    }
  };

  var REQUEST_EMAIL = 'orders@tidesofchange.ca';

  // Peptide rows only: the grouped research sections and the A–Z copy of them.
  var main = document.getElementById('research');
  if (!main) return;

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function rowInfo(row) {
    var n = row.querySelector('.name');
    var s = row.querySelector('.strength');
    if (!n) return null;
    var name = n.textContent.trim();
    var strength = s ? s.textContent.trim() : '';
    if (!name) return null;
    return { key: (name + '|' + strength).toLowerCase(), product: strength ? name + ' ' + strength : name };
  }

  var ICON = '<svg class="coa-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m3 15 2 2 4-4"/></svg>';

  // ---------- per-row link ----------
  function decorate(row) {
    if (row.querySelector('.coa-btn')) return;
    var item = row.querySelector('.item');
    var info = rowInfo(row);
    if (!item || !info) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'coa-btn';
    btn.setAttribute('data-coa', info.key);
    btn.setAttribute('data-product', info.product);
    btn.setAttribute('data-testid', 'coa-' + info.key.replace(/[^a-z0-9]+/g, '-'));
    btn.setAttribute('aria-label', own(COA_BY_KEY, info.key)
      ? 'View COA lab test report for ' + info.product
      : 'COA lab test report for ' + info.product + ': available upon request');
    btn.innerHTML = ICON + '<span>View COA</span>';
    item.classList.add('has-coa');
    item.appendChild(btn);
  }
  function decorateAll() { Array.prototype.forEach.call(main.querySelectorAll('.price-row'), decorate); }
  decorateAll();
  // The A–Z view clones rows later; make sure those rows have the link too.
  var allList = document.getElementById('all-products-list');
  if (allList && 'MutationObserver' in window) {
    new MutationObserver(decorateAll).observe(allList, { childList: true });
  }

  // ---------- report window ----------
  var sheet = document.createElement('div');
  sheet.className = 'coa-sheet';
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="coa-panel" role="dialog" aria-modal="true" aria-labelledby="coaTitle" aria-describedby="coaDesc" data-testid="coa-dialog">' +
      '<div class="coa-head"><h2 class="coa-title" id="coaTitle"></h2>' +
      '<button type="button" class="coa-close" id="coaClose" aria-label="Close">×</button></div>' +
      '<p class="coa-desc" id="coaDesc"></p>' +
      '<a class="coa-img-link" id="coaImgLink" target="_blank" rel="noopener noreferrer" data-testid="coa-image-link"><img class="coa-img" id="coaImg" alt="" /></a>' +
      '<a class="coa-full" id="coaFull" target="_blank" rel="noopener noreferrer" data-testid="coa-open-full">Open full size</a>' +
      '<a class="coa-request" id="coaRequest" data-testid="coa-request-email">Request by email</a>' +
      '<p class="coa-request-note" id="coaRequestNote"></p>' +
    '</div>';
  document.body.appendChild(sheet);
  var lastFocus = null;
  var prevOverflow = '';

  function el(id) { return sheet.querySelector('#' + id); }

  function openCoa(k, product) {
    var has = own(COA_BY_KEY, k);
    var c = has ? COA_BY_KEY[k] : null;
    var name = has ? c.product : String(product || '');
    if (!name) return;
    el('coaTitle').textContent = 'COA: ' + name;
    el('coaImgLink').hidden = !has;
    el('coaFull').hidden = !has;
    el('coaRequest').hidden = has;
    el('coaRequestNote').hidden = has;
    var img = el('coaImg');
    if (has) {
      el('coaDesc').textContent =
        'Purity ' + c.purity + ' · amount in vial ' + c.amount + ' · tested ' + c.tested + ' · report ' + c.reportNo + '. ' +
        'Lab test report supplied with this batch; the testing lab is not an accredited lab. For research use only.';
      img.src = c.src;
      img.alt = 'Lab test report for ' + c.product + ', report ' + c.reportNo;
      el('coaImgLink').href = c.src;
      el('coaImgLink').setAttribute('aria-label', 'Open the lab test report for ' + c.product + ' full size');
      el('coaFull').href = c.src;
    } else {
      // No report on file for this item and vial size yet.
      el('coaDesc').textContent = 'Lab test report available upon request.';
      img.removeAttribute('src');
      img.alt = '';
      el('coaImgLink').removeAttribute('href');
      el('coaFull').removeAttribute('href');
      el('coaRequest').href = 'mailto:' + REQUEST_EMAIL +
        '?subject=' + encodeURIComponent('COA request: ' + name) +
        '&body=' + encodeURIComponent('Hello,\n\nPlease send me the lab test report (COA) for ' + name + '.\n\nThank you.');
      el('coaRequestNote').textContent = 'Or email ' + REQUEST_EMAIL + ' and tell us which item.';
    }
    lastFocus = document.activeElement;
    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.hidden = false;
    sheet.querySelector('.coa-panel').scrollTop = 0;
    sheet.querySelector('#coaClose').focus();
  }
  function closeCoa() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    document.body.style.overflow = prevOverflow;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t && t.closest && t.closest('.coa-btn');
    if (btn) { e.preventDefault(); openCoa(btn.getAttribute('data-coa'), btn.getAttribute('data-product')); return; }
    if (t && t.id === 'coaClose') closeCoa();
  });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeCoa(); });
  document.addEventListener('keydown', function (e) {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { closeCoa(); return; }
    if (e.key !== 'Tab') return;
    // keep keyboard focus inside the report window while it is open
    var f = Array.prototype.filter.call(sheet.querySelectorAll('button, a[href]'), function (n) { return !n.hidden; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
