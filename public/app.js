(() => {
  const PITY_THRESHOLD = 79;
  const INVENTORY_MAX = 50;
  const SELL_PRICE = { C: 100, B: 300, A: 1000, S: 5000 };
  const ENHANCE_RATES = [95, 90, 85, 75, 65, 55, 45, 35, 25, 15];
  const ENHANCE_MAX = 10;
  const ERROR_TEXT = {
    INSUFFICIENT_GOLD: '골드가 부족합니다',
    INSUFFICIENT_GEMS: '젬이 부족합니다',
    INVENTORY_FULL: '인벤토리가 가득 찼습니다',
    INVALID_COUNT: '잘못된 뽑기 횟수입니다',
    ITEM_NOT_FOUND: '아이템을 찾을 수 없습니다',
    MAX_LEVEL: '최대 강화 단계입니다',
    GOLD_CAP: '보유 골드 한도를 넘어 판매할 수 없습니다',
  };

  const $ = (sel) => document.querySelector(sel);
  const fmt = (n) => Number(n).toLocaleString('ko-KR');
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') node.className = v;
      else node.setAttribute(k, v);
    }
    if (text !== undefined) node.textContent = text;
    return node;
  };

  let toastTimer = null;
  function showError(code) {
    const toast = $('[data-test="error-toast"]');
    toast.textContent = ERROR_TEXT[code] || `오류가 발생했습니다 (${code})`;
    toast.dataset.code = code;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2500);
  }

  async function api(method, url, payload) {
    let res;
    try {
      res = await fetch(url, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
    } catch (e) {
      showError('NETWORK_ERROR');
      return null;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showError(data.error || `HTTP_${res.status}`);
      return null;
    }
    return data;
  }

  // ---- 렌더링 ----

  function renderState(state) {
    $('[data-test="gold"]').textContent = fmt(state.gold);
    $('[data-test="gems"]').textContent = fmt(state.gems);
    $('[data-test="pity-remaining"]').textContent = PITY_THRESHOLD - state.pity;
    $('[data-test="inventory-count"]').textContent = `${state.inventory.length}/${INVENTORY_MAX}`;
    renderInventory(state.inventory);
  }

  function renderInventory(items) {
    const list = $('[data-test="inventory-list"]');
    list.replaceChildren();
    if (items.length === 0) {
      list.append(el('li', { class: 'empty', 'data-test': 'inventory-empty' }, '인벤토리가 비어 있습니다'));
      return;
    }
    for (const item of items) {
      const li = el('li', { 'data-test': 'inventory-item', 'data-item-id': item.id, 'data-grade': item.grade, 'data-level': item.level });
      li.append(el('span', { class: `grade g-${item.grade}`, 'data-test': 'item-grade' }, item.grade));
      const info = el('div', { class: 'info' });
      info.append(el('span', { 'data-test': 'item-level' }, `+${item.level}`));
      info.append(el('small', { 'data-test': 'item-id' }, `#${item.id}`));
      li.append(info);

      const enhanceBtn = el('button', { class: 'btn', 'data-test': 'btn-enhance', 'data-item-id': item.id });
      if (item.level >= ENHANCE_MAX) {
        enhanceBtn.textContent = '최대';
      } else {
        enhanceBtn.textContent = `강화 ${ENHANCE_RATES[item.level]}%`;
        enhanceBtn.append(el('small', {}, `🪙 ${fmt(1000 * (item.level + 1))}`));
      }
      enhanceBtn.addEventListener('click', () => enhance(item.id));

      const sellBtn = el('button', { class: 'btn danger', 'data-test': 'btn-sell', 'data-item-id': item.id }, '판매');
      sellBtn.append(el('small', {}, `🪙 ${fmt(SELL_PRICE[item.grade])}`));
      sellBtn.addEventListener('click', () => sell(item.id));

      li.append(enhanceBtn, sellBtn);
      list.append(li);
    }
  }

  function renderGachaResult(items) {
    const list = $('[data-test="gacha-result"]');
    list.replaceChildren();
    items.forEach((it, i) => {
      const li = el('li', { class: `g-${it.grade}`, 'data-test': 'gacha-result-item', 'data-grade': it.grade, 'data-item-id': it.id });
      li.style.animationDelay = `${i * 40}ms`;
      li.append(document.createTextNode(it.grade));
      li.append(el('small', {}, `#${it.id}`));
      list.append(li);
    });
  }

  function renderEnhanceRates() {
    const body = $('#enhance-rates-body');
    ENHANCE_RATES.forEach((rate, level) => {
      const tr = el('tr', { 'data-test': `enhance-rate-${level}` });
      tr.append(el('td', {}, `+${level} → +${level + 1}`));
      tr.append(el('td', {}, `${rate}%`));
      tr.append(el('td', {}, fmt(1000 * (level + 1))));
      tr.append(el('td', {}, level <= 6 ? '유지' : '1단계 하락'));
      body.append(tr);
    });
  }

  function setEnhanceLog(text, cls) {
    const log = $('[data-test="enhance-result"]');
    log.textContent = text;
    log.className = `enhance-log ${cls || ''}`;
  }

  // ---- 액션 ----

  async function refresh() {
    const state = await api('GET', '/api/state');
    if (state) renderState(state);
  }

  async function gacha(count) {
    const data = await api('POST', '/api/gacha', { count });
    if (!data) return;
    renderGachaResult(data.result.items);
    renderState(data.state);
  }

  async function enhance(itemId) {
    const data = await api('POST', '/api/enhance', { itemId });
    if (!data) return;
    const { success, level } = data.result;
    setEnhanceLog(success ? `#${itemId} 강화 성공! +${level}` : `#${itemId} 강화 실패… +${level}`, success ? 'ok' : 'fail');
    renderState(data.state);
  }

  async function sell(itemId) {
    const data = await api('POST', '/api/sell', { itemId });
    if (!data) return;
    setEnhanceLog(`#${itemId} 판매 완료 (+${fmt(data.result.gold)} 골드)`, 'ok');
    renderState(data.state);
  }

  function gmLog(label, data) {
    const log = $('[data-test="gm-log"]');
    log.textContent = `${label}: ${JSON.stringify(data ? data.result : null)}\n` + log.textContent;
  }

  async function gm(path, payload, label) {
    const data = await api('POST', `/api/gm/${path}`, payload);
    if (data) renderState(data.state);
    gmLog(label, data);
  }

  const numOrUndefined = (v) => (v === '' ? undefined : Number(v));

  function bindEvents() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('hidden', p.id !== `panel-${tab.dataset.tab}`));
      });
    });
    $('[data-test="btn-gacha-1"]').addEventListener('click', () => gacha(1));
    $('[data-test="btn-gacha-10"]').addEventListener('click', () => gacha(10));

    $('[data-test="gm-reset"]').addEventListener('click', () => {
      $('[data-test="gacha-result"]').replaceChildren();
      setEnhanceLog('');
      gm('reset', undefined, 'reset');
    });
    $('[data-test="gm-give"]').addEventListener('click', () => gm('give', {
      gold: numOrUndefined($('[data-test="gm-gold-input"]').value),
      gems: numOrUndefined($('[data-test="gm-gems-input"]').value),
    }, 'give'));
    $('[data-test="gm-seed"]').addEventListener('click', () => {
      const raw = $('[data-test="gm-seed-input"]').value.trim();
      const seed = /^-?\d+$/.test(raw) ? Number(raw) : raw;
      gm('seed', { seed }, 'seed');
    });
    $('[data-test="gm-set-pity"]').addEventListener('click', () => gm('set-pity', {
      count: numOrUndefined($('[data-test="gm-pity-input"]').value),
    }, 'set-pity'));
  }

  async function init() {
    renderEnhanceRates();
    bindEvents();
    const cfg = await api('GET', '/api/config');
    if (cfg && cfg.gmEnabled) $('[data-test="tab-gm"]').classList.remove('hidden');
    await refresh();
  }

  init();
})();
