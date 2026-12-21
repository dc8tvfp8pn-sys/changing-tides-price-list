/* ================= TIDES OF CHANGE — VIEW COA (lab test reports) =================
   Additive module: adds a small "View COA" link under a price row when we hold a
   lab test report (COA) for exactly that item and vial size. It never changes the
   .name / .strength / .price markup, so prices keep a single source.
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

  var main = document.getElementById('pricelist');
  if (!main) return;

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function keyOf(row) {
    var n = row.querySelector('.name');
    var s = row.querySelector('.strength');
    if (!n) return '';
    return (n.textContent.trim() + '|' + (s ? s.textContent.trim() : '')).toLowerCase();
  }

  var ICON = '<svg class="coa-ico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m3 15 2 2 4-4"/></svg>';

  // ---------- per-row link ----------
  function decorate(row) {
    if (row.querySelector('.coa-btn')) return;
    var item = row.querySelector('.item');
    var k = keyOf(row);
    if (!item || !own(COA_BY_KEY, k)) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'coa-btn';
    btn.setAttribute('data-coa', k);
    btn.setAttribute('data-testid', 'coa-' + k.replace(/[^a-z0-9]+/g, '-'));
    btn.setAttribute('aria-label', 'View COA lab test report for ' + COA_BY_KEY[k].product);
    btn.innerHTML = ICON + '<span>View COA</span>';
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
    '</div>';
  document.body.appendChild(sheet);
  var lastFocus = null;
  var prevOverflow = '';

  function openCoa(k) {
    if (!own(COA_BY_KEY, k)) return;
    var c = COA_BY_KEY[k];
    sheet.querySelector('#coaTitle').textContent = 'COA: ' + c.product;
    sheet.querySelector('#coaDesc').textContent =
      'Purity ' + c.purity + ' · amount in vial ' + c.amount + ' · tested ' + c.tested + ' · report ' + c.reportNo + '. ' +
      'Lab test report supplied with this batch; the testing lab is not an accredited lab. For research use only.';
    var img = sheet.querySelector('#coaImg');
    img.src = c.src;
    img.alt = 'Lab test report for ' + c.product + ', report ' + c.reportNo;
    sheet.querySelector('#coaImgLink').href = c.src;
    sheet.querySelector('#coaImgLink').setAttribute('aria-label', 'Open the lab test report for ' + c.product + ' full size');
    sheet.querySelector('#coaFull').href = c.src;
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
    if (btn) { e.preventDefault(); openCoa(btn.getAttribute('data-coa')); return; }
    if (t && t.id === 'coaClose') closeCoa();
  });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeCoa(); });
  document.addEventListener('keydown', function (e) {
    if (sheet.hidden) return;
    if (e.key === 'Escape') { closeCoa(); return; }
    if (e.key !== 'Tab') return;
    // keep keyboard focus inside the report window while it is open
    var f = sheet.querySelectorAll('button, a[href]');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!sheet.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
})();
