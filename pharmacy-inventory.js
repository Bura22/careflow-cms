/* ═══════════════════════════════════════════════════════════════
   pharmacy-inventory.js — CareFlow CMS
   Load AFTER app.js:  <script src="pharmacy-inventory.js"></script>
   Depends on: window.db (Supabase client), window.showToast()
════════════════════════════════════════════════════════════════ */

'use strict';

const PharmacyInventory = (() => {

  const TABLE = 'pharmacy_inventory';

  /* ── State ── */
  let _allRows  = [];   // full result set from Supabase
  let _filtered = [];   // after search / category filter

  /* ── DOM refs ── */
  const el = id => document.getElementById(id);

  const DOM = {
    get section()        { return el('pharmacy-inventory-view'); },
    get tbody()          { return el('pi-tbody'); },
    get tableWrap()      { return el('pi-table-wrap'); },
    get loading()        { return el('pi-loading'); },
    get empty()          { return el('pi-empty'); },
    get search()         { return el('pi-search'); },
    get catFilter()      { return el('pi-category-filter'); },
    get addBtn()         { return el('pi-add-btn'); },
    get emptyAddBtn()    { return el('pi-empty-add-btn'); },
    get stockCount()     { return el('pi-stock-count'); },
    get lowBadge()       { return el('pi-low-stock-count'); },
    get lowNum()         { return el('pi-low-stock-num'); },
    // Modal
    get overlay()        { return el('pi-modal-overlay'); },
    get modalTitle()     { return el('pi-modal-title'); },
    get modalClose()     { return el('pi-modal-close'); },
    get modalCancel()    { return el('pi-modal-cancel'); },
    get modalSave()      { return el('pi-modal-save'); },
    get modalBtnLabel()  { return el('pi-modal-btn-label'); },
    get modalBtnSpinner(){ return el('pi-modal-btn-spinner'); },
    // Fields
    get fId()      { return el('pi-field-id'); },
    get fName()    { return el('pi-field-name'); },
    get fCat()     { return el('pi-field-category'); },
    get fStock()   { return el('pi-field-stock'); },
    get fReorder() { return el('pi-field-reorder'); },
    get fPrice()   { return el('pi-field-price'); },
    get fExpiry()  { return el('pi-field-expiry'); },
    // Field errors
    get errName()  { return el('pi-err-name'); },
    get errStock() { return el('pi-err-stock'); },
    get errPrice() { return el('pi-err-price'); },
  };

  /* ── Supabase client guard ── */
  function db() {
    if (window.db) return window.db;
    toast('Database not ready. Please refresh.', 'error');
    return null;
  }

  /* ── Toast helper (falls back gracefully) ── */
  function toast(msg, type = 'success') {
    if (typeof window.showToast === 'function') {
      window.showToast(msg, type);
    } else {
      // Minimal fallback — remove if showToast is always present
      console.info(`[PharmacyInventory] [${type}] ${msg}`);
    }
  }

  /* ══════════════════════════════════════════
     DATA — FETCH
  ══════════════════════════════════════════ */
  async function fetchInventory() {
    setState('loading');

    const client = db();
    if (!client) { setState('empty'); return; }

    try {
      const { data, error } = await client
        .from(TABLE)
        .select('*')
        .order('medicine_name', { ascending: true });

      if (error) throw error;

      _allRows = data || [];
      applyFilters();
      updateSummary();
    } catch (err) {
      console.error('[PharmacyInventory] Fetch error:', err);
      toast('Failed to load inventory: ' + (err.message || 'Unknown error'), 'error');
      setState('empty');
    }
  }

  /* ══════════════════════════════════════════
     DATA — SAVE (insert or update)
  ══════════════════════════════════════════ */
  async function saveRecord() {
    if (!validateModal()) return;

    const client = db();
    if (!client) return;

    setModalLoading(true);

    const id      = DOM.fId?.value.trim();
    const payload = {
      medicine_name: DOM.fName.value.trim(),
      category:      DOM.fCat.value,
      stock_level:   parseInt(DOM.fStock.value, 10),
      reorder_level: parseInt(DOM.fReorder.value, 10),
      unit_price:    parseFloat(DOM.fPrice.value),
      expiry_date:   DOM.fExpiry.value || null,
    };

    try {
      let error;
      if (id) {
        // UPDATE
        ({ error } = await client.from(TABLE).update(payload).eq('id', id));
        if (!error) toast(`"${payload.medicine_name}" updated successfully.`, 'success');
      } else {
        // INSERT
        ({ error } = await client.from(TABLE).insert([payload]));
        if (!error) toast(`"${payload.medicine_name}" added to inventory.`, 'success');
      }

      if (error) throw error;

      closeModal();
      await fetchInventory();
    } catch (err) {
      console.error('[PharmacyInventory] Save error:', err);
      toast('Save failed: ' + (err.message || 'Unknown error'), 'error');
    } finally {
      setModalLoading(false);
    }
  }

  /* ══════════════════════════════════════════
     DATA — DELETE
  ══════════════════════════════════════════ */
  async function deleteRecord(id, name) {
    // Use the app's polished confirmAction modal instead of browser confirm()
    if (typeof window.confirmAction === 'function') {
      window.confirmAction(
        'Delete Medicine',
        'This will permanently remove the item from your inventory. This action cannot be undone.',
        async () => {
          const client = db();
          if (!client) return;
          try {
            const { error } = await client.from(TABLE).delete().eq('id', id);
            if (error) throw error;
            toast(`"${name}" removed from inventory.`, 'success');
            await fetchInventory();
          } catch (err) {
            console.error('[PharmacyInventory] Delete error:', err);
            toast('Delete failed: ' + (err.message || 'Unknown error'), 'error');
          }
        },
        name   // passes the medicine name to the item-chip
      );
    } else {
      // Fallback if confirmAction isn't available
      if (!confirm(`Delete "${name}" from inventory? This cannot be undone.`)) return;
      const client = db();
      if (!client) return;
      try {
        const { error } = await client.from(TABLE).delete().eq('id', id);
        if (error) throw error;
        toast(`"${name}" removed from inventory.`, 'success');
        await fetchInventory();
      } catch (err) {
        console.error('[PharmacyInventory] Delete error:', err);
        toast('Delete failed: ' + (err.message || 'Unknown error'), 'error');
      }
    }
  }

  /* ══════════════════════════════════════════
     DATA — ADJUST STOCK (increment / decrement)
  ══════════════════════════════════════════ */
  async function adjustStock(id, name, currentLevel, delta) {
    const newLevel = currentLevel + delta;
    if (newLevel < 0) {
      toast('Stock cannot go below 0.', 'error');
      return;
    }

    const client = db();
    if (!client) return;

    // Optimistic UI — update the local array immediately
    const row = _allRows.find(r => r.id === id);
    if (row) row.stock_level = newLevel;
    applyFilters();

    try {
      const { error } = await client
        .from(TABLE)
        .update({ stock_level: newLevel })
        .eq('id', id);

      if (error) throw error;

      toast(
        `${name}: stock ${delta > 0 ? 'increased' : 'decreased'} to ${newLevel}.`,
        'success'
      );
      updateSummary();
    } catch (err) {
      // Rollback the optimistic change
      if (row) row.stock_level = currentLevel;
      applyFilters();
      console.error('[PharmacyInventory] Adjust stock error:', err);
      toast('Stock update failed: ' + (err.message || 'Unknown error'), 'error');
    }
  }

  /* ══════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════ */
  function applyFilters() {
    const q   = (DOM.search?.value || '').toLowerCase().trim();
    const cat = DOM.catFilter?.value || '';

    _filtered = _allRows.filter(row => {
      const matchQ   = !q || row.medicine_name.toLowerCase().includes(q) || row.category.toLowerCase().includes(q);
      const matchCat = !cat || row.category === cat;
      return matchQ && matchCat;
    });

    renderTable();
  }

  function renderTable() {
    const tbody = DOM.tbody;
    if (!tbody) return;

    if (_filtered.length === 0) {
      setState('empty');
      return;
    }

    setState('table');

    tbody.innerHTML = _filtered.map(row => buildRow(row)).join('');
  }

  function buildRow(row) {
    const isLowStock  = row.stock_level <= row.reorder_level;
    const expiryClass = getExpiryClass(row.expiry_date);
    const expiryLabel = row.expiry_date ? formatDate(row.expiry_date) : '—';
    const price       = parseFloat(row.unit_price).toFixed(2);

    const lowFlag = isLowStock
      ? `<span class="pi-low-stock-flag" aria-label="Low stock warning">
           <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
             <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
           </svg>Low
         </span>`
      : '';

    // Escape values used in data attributes to avoid HTML injection
    const safeName = escHtml(row.medicine_name);
    const safeId   = escHtml(row.id);

    return `
      <tr class="${isLowStock ? 'pi-low-stock' : ''}" data-id="${safeId}">
        <td>
          <span class="pi-med-name">${safeName}</span>${lowFlag}
        </td>
        <td><span class="pi-category-pill">${escHtml(row.category)}</span></td>
        <td class="pi-col-num">
          <span class="pi-stock-chip">${row.stock_level}</span>
        </td>
        <td class="pi-col-num">${row.reorder_level}</td>
        <td class="pi-col-num">ETB ${price}</td>
        <td class="${expiryClass}">${expiryLabel}</td>
        <td class="pi-col-actions">
          <div class="pi-stock-controls">
            <button
              class="pi-icon-btn"
              data-action="decrement"
              data-id="${safeId}"
              data-name="${safeName}"
              data-stock="${row.stock_level}"
              aria-label="Decrease stock for ${safeName}"
              ${row.stock_level === 0 ? 'disabled' : ''}
            >−</button>
            <span class="pi-stock-val">${row.stock_level}</span>
            <button
              class="pi-icon-btn"
              data-action="increment"
              data-id="${safeId}"
              data-name="${safeName}"
              data-stock="${row.stock_level}"
              aria-label="Increase stock for ${safeName}"
            >+</button>
          </div>
        </td>
        <td class="pi-col-actions">
          <div class="pi-row-actions">
            <button
              class="pi-btn pi-btn--ghost"
              style="height:30px;font-size:0.76rem;padding:0 10px;"
              data-action="edit"
              data-id="${safeId}"
              aria-label="Edit ${safeName}"
            >Edit</button>
            <button
              class="pi-btn pi-btn--danger"
              data-action="delete"
              data-id="${safeId}"
              data-name="${safeName}"
              aria-label="Delete ${safeName}"
            >Delete</button>
          </div>
        </td>
      </tr>`;
  }

  /* ══════════════════════════════════════════
     SUMMARY BAR
  ══════════════════════════════════════════ */
  function updateSummary() {
    const lowCount = _allRows.filter(r => r.stock_level <= r.reorder_level).length;

    if (DOM.stockCount) DOM.stockCount.textContent = _allRows.length;

    if (DOM.lowBadge && DOM.lowNum) {
      DOM.lowNum.textContent = lowCount;
      DOM.lowBadge.classList.toggle('hidden', lowCount === 0);
    }
  }

  /* ══════════════════════════════════════════
     UI STATES
  ══════════════════════════════════════════ */
  function setState(state) {
    DOM.loading?.classList.toggle('hidden', state !== 'loading');
    DOM.empty?.classList.toggle('hidden',   state !== 'empty');
    DOM.tableWrap?.classList.toggle('hidden', state !== 'table');
  }

  /* ══════════════════════════════════════════
     MODAL
  ══════════════════════════════════════════ */
  function openModal(row = null) {
    clearModalErrors();

    if (row) {
      if (DOM.modalTitle) DOM.modalTitle.textContent = 'Edit Medicine';
      if (DOM.modalBtnLabel) DOM.modalBtnLabel.textContent = 'Save Changes';
      if (DOM.fId) DOM.fId.value = row.id;
      if (DOM.fName) DOM.fName.value = row.medicine_name;
      if (DOM.fCat) DOM.fCat.value = row.category;
      if (DOM.fStock) DOM.fStock.value = row.stock_level;
      if (DOM.fReorder) DOM.fReorder.value = row.reorder_level;
      if (DOM.fPrice) DOM.fPrice.value = parseFloat(row.unit_price).toFixed(2);
      if (DOM.fExpiry) DOM.fExpiry.value = row.expiry_date || '';
    } else {
      if (DOM.modalTitle) DOM.modalTitle.textContent = 'Add New Medicine';
      if (DOM.modalBtnLabel) DOM.modalBtnLabel.textContent = 'Save Medicine';
      if (DOM.fId) DOM.fId.value = '';
      if (DOM.fName) DOM.fName.value = '';
      if (DOM.fCat) DOM.fCat.value = 'General';
      if (DOM.fStock) DOM.fStock.value = '';
      if (DOM.fReorder) DOM.fReorder.value = '10';
      if (DOM.fPrice) DOM.fPrice.value = '';
      if (DOM.fExpiry) DOM.fExpiry.value = '';
    }

    DOM.overlay?.classList.remove('hidden');
    setTimeout(() => DOM.fName?.focus(), 80);
  }

  function closeModal() {
    DOM.overlay?.classList.add('hidden');
    clearModalErrors();
  }

  function setModalLoading(loading) {
    if (DOM.modalSave) DOM.modalSave.disabled = loading;
    DOM.modalBtnLabel?.classList.toggle('hidden', loading);
    DOM.modalBtnSpinner?.classList.toggle('hidden', !loading);
  }

  function validateModal() {
    clearModalErrors();
    let valid = true;

    if (!DOM.fName?.value.trim()) {
      if (DOM.errName) DOM.errName.textContent = 'Medicine name is required.';
      DOM.fName?.classList.add('input-error');
      valid = false;
    }

    const stock = parseInt(DOM.fStock?.value, 10);
    if (DOM.fStock?.value === '' || isNaN(stock) || stock < 0) {
      if (DOM.errStock) DOM.errStock.textContent = 'Enter a valid stock level (≥ 0).';
      DOM.fStock?.classList.add('input-error');
      valid = false;
    }

    const price = parseFloat(DOM.fPrice?.value);
    if (DOM.fPrice?.value === '' || isNaN(price) || price < 0) {
      if (DOM.errPrice) DOM.errPrice.textContent = 'Enter a valid price (≥ 0).';
      DOM.fPrice?.classList.add('input-error');
      valid = false;
    }

    return valid;
  }

  function clearModalErrors() {
    [DOM.fName, DOM.fStock, DOM.fPrice].forEach(i => i?.classList.remove('input-error'));
    [DOM.errName, DOM.errStock, DOM.errPrice].forEach(e => { if (e) e.textContent = ''; });
  }

  /* ══════════════════════════════════════════
     HELPERS
  ══════════════════════════════════════════ */
  function getExpiryClass(dateStr) {
    if (!dateStr) return '';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(dateStr);
    exp.setHours(0, 0, 0, 0);
    const daysLeft = Math.floor((exp - today) / 86400000);
    if (daysLeft < 0)   return 'pi-expiry-expired';
    if (daysLeft <= 90) return 'pi-expiry-warn';
    return '';
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric'
      });
    } catch { return dateStr; }
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function findRowById(id) {
    return _allRows.find(r => r.id === id) || null;
  }

  /* ══════════════════════════════════════════
     EVENT BINDING
  ══════════════════════════════════════════ */
  function bindEvents() {
    // Search / filter
    DOM.search?.addEventListener('input', applyFilters);
    DOM.catFilter?.addEventListener('change', applyFilters);

    // Add button (header & empty state)
    DOM.addBtn?.addEventListener('click', () => openModal());
    DOM.emptyAddBtn?.addEventListener('click', () => openModal());

    // Modal close
    DOM.modalClose?.addEventListener('click', closeModal);
    DOM.modalCancel?.addEventListener('click', closeModal);
    DOM.overlay?.addEventListener('click', e => {
      if (e.target === DOM.overlay) closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !DOM.overlay?.classList.contains('hidden')) closeModal();
    });

    // Modal save
    DOM.modalSave?.addEventListener('click', saveRecord);

    // Table delegation — adjust stock, edit, delete
    DOM.tbody?.addEventListener('click', async e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;

      const action = btn.dataset.action;
      const id     = btn.dataset.id;
      const name   = btn.dataset.name || '';
      const stock  = parseInt(btn.dataset.stock, 10);

      if (action === 'increment') {
        await adjustStock(id, name, stock, +1);
      } else if (action === 'decrement') {
        await adjustStock(id, name, stock, -1);
      } else if (action === 'edit') {
        const row = findRowById(id);
        if (row) openModal(row);
      } else if (action === 'delete') {
        await deleteRecord(id, name);
      }
    });
  }

  /* ══════════════════════════════════════════
     PUBLIC — init()
     Call when the SPA navigates to this section.
     e.g.:  case 'pharmacy': PharmacyInventory.init(); break;
  ══════════════════════════════════════════ */
  async function init() {
    bindEvents();
    await fetchInventory();
  }

  /* ══════════════════════════════════════════
     PUBLIC — refresh()
     Call to silently reload without re-binding events.
  ══════════════════════════════════════════ */
  async function refresh() {
    await fetchInventory();
  }

  return { init, refresh };

})();

window.PharmacyInventory = PharmacyInventory;
