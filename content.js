(function () {
  'use strict';

  if (window.__ipfindInjected) return;
  window.__ipfindInjected = true;

  var PANEL_ID = 'ipfind-panel';
  var HISTORY_KEY = 'ipfind_history';
  var ENABLED_KEY = 'ipSearchEnabled';
  var COLOR_KEY = 'ipSearchBgColor';
  var IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
  var findIp = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
  var enabled = true;
  var bgColor = '#ffffff';
  var lastQuery = '';

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function notify(message, type) {
    try {
      if (window.ArizonaNotifications && typeof window.ArizonaNotifications.show === 'function') {
        window.ArizonaNotifications.show(message, type || 'info');
        return;
      }
    } catch (e) { }
    console.log('[IpFind] ' + message);
  }

  function getTable() {
    return document.querySelector('table.table');
  }

  function getRows() {
    var body = document.querySelector('table.table tbody');
    if (!body) return [];
    return Array.prototype.slice.call(body.querySelectorAll('tr')).filter(function (tr) {
      return tr.cells && tr.cells.length >= 2;
    });
  }

  function getIpCell(tr) {
    if (!tr || !tr.cells) return null;
    try {
      if (typeof window.getIpCellFromRow === 'function') return window.getIpCellFromRow(tr);
    } catch (e) { }
    return tr.cells[3] || tr.cells[2] || null;
  }

  function isIpLike(value) {
    return IPV4.test(String(value || '').trim());
  }

  function getHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(function (item) {
        return typeof item === 'string';
      }).slice(0, 8) : [];
    } catch (e) {
      return [];
    }
  }

  function pushHistory(ip) {
    try {
      var list = getHistory().filter(function (item) { return item !== ip; });
      list.unshift(ip);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 8)));
    } catch (e) { }
  }

  function currentServer() {
    var params = new URLSearchParams(window.location.search);
    var fromUrl = params.get('server_number');
    if (fromUrl) return fromUrl;
    var select = document.querySelector('select[name="server_number"]');
    return select && select.value ? select.value : '5';
  }

  function buildUrl(ip) {
    var url = new URL(window.location.origin + window.location.pathname);
    var params = new URL(window.location.href).searchParams;
    params.forEach(function (value, key) {
      if (key === 'ip' || key === 'player' || key === 'page' || key === 'dynamic[109]') return;
      if (key === 'limit' || key === 'server_number') return;
      url.searchParams.append(key, value);
    });
    url.searchParams.set('server_number', currentServer());
    url.searchParams.set('ip', ip.trim());
    url.searchParams.set('limit', '1000');
    url.searchParams.set('sort', params.get('sort') || 'desc');
    return url.toString();
  }

  function setStatus(panel, text, state) {
    var status = panel ? panel.querySelector('.ipfind-status') : null;
    if (!status) return;
    status.hidden = true;
    status.textContent = '';
    status.dataset.state = '';
  }

  function applyColor(panel) {
    if (!panel) return;
    panel.style.setProperty('--ipfind-user-bg', bgColor);
  }

  function go(ip) {
    var value = String(ip || '').trim();
    if (!isIpLike(value)) {
      notify('Введите корректный IPv4-адрес, например 91.235.225.64', 'warning');
      return false;
    }
    pushHistory(value);
    lastQuery = value;
    window.location.href = buildUrl(value);
    return true;
  }

  function applyAddressList(text) {
    var found = String(text || '').match(findIp) || [];
    var valid = found.filter(function (item) { return isIpLike(item); });
    var panel = document.getElementById(PANEL_ID);
    var input = panel ? panel.querySelector('.ipfind-input') : null;
    if (!valid.length || !input) return false;
    input.value = valid[0];
    valid.slice(0, 8).reverse().forEach(function (ip) { pushHistory(ip); });
    renderChips(panel);
    return true;
  }

  function renderChips(panel) {
    if (!panel) return;
    var host = panel.querySelector('.ipfind-history');
    if (!host) return;
    var items = getHistory();
    host.hidden = items.length === 0;
    host.innerHTML = items.map(function (ip) {
      return '<button type="button" class="ipfind-chip" data-ip="' + escapeHtml(ip) + '">' + escapeHtml(ip) + '</button>';
    }).join('');
    Array.prototype.slice.call(host.querySelectorAll('[data-ip]')).forEach(function (button) {
      button.addEventListener('click', function () {
        var input = panel.querySelector('.ipfind-input');
        if (input) input.value = button.dataset.ip;
        go(button.dataset.ip);
      });
    });
  }

  function highlightOnPage(ip) {
    var value = String(ip || '').trim();
    if (!isIpLike(value)) {
      notify('Введите корректный IPv4-адрес', 'warning');
      return 0;
    }
    var hits = 0;
    var matchesRow = function (tr) {
      if (!tr || !tr.cells) return false;
      var ipCell = getIpCell(tr);
      if (ipCell && (ipCell.textContent || '').indexOf(value) !== -1) return true;
      return Array.prototype.slice.call(tr.cells).some(function (cell) {
        return (cell.textContent || '').indexOf(value) !== -1;
      });
    };
    getRows().forEach(function (tr) {
      tr.classList.remove('ipfind-hit');
      if (matchesRow(tr)) {
        tr.classList.add('ipfind-hit');
        hits++;
      }
    });
    var panel = document.getElementById(PANEL_ID);
    setStatus(panel, '', '');
    if (hits > 0) {
      var first = document.querySelector('tr.ipfind-hit');
      if (first && first.scrollIntoView) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    return hits;
  }

  function createPanel() {
    var panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.className = 'ipfind-panel';
    panel.innerHTML = [
      '<div class="ipfind-head">',
      '  <span class="ipfind-title">Поиск по IP</span>',
      '</div>',
      '<div class="ipfind-row">',
      '  <div class="ipfind-field">',
      '    <input type="text" class="ipfind-input" placeholder="91.235.225.64" autocomplete="off" spellcheck="false">',
      '  </div>',
      '  <button type="button" class="ipfind-go">Найти логи</button>',
      '  <button type="button" class="ipfind-page" title="Подсветить строки с этим IP на текущей странице">На странице</button>',
      '</div>',
      '<div class="ipfind-history" hidden></div>',
      '<div class="ipfind-status" hidden></div>'
    ].join('\n');
    return panel;
  }

  function bindPanel(panel) {
    var input = panel.querySelector('.ipfind-input');
    var goBtn = panel.querySelector('.ipfind-go');
    var pageBtn = panel.querySelector('.ipfind-page');
    if (!input || !goBtn || !pageBtn) return;

    goBtn.addEventListener('click', function () { go(input.value); });
    pageBtn.addEventListener('click', function () { highlightOnPage(input.value); });

    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      go(input.value);
    });

    input.addEventListener('paste', function () {
      setTimeout(function () { applyAddressList(input.value); }, 30);
    });

    input.addEventListener('input', function () {
      setStatus(panel, '', '');
    });

    renderChips(panel);
    applyColor(panel);
  }

  function findIdField() {
    var fields = Array.prototype.slice.call(document.querySelectorAll('input, textarea'));
    var byName = fields.find(function (el) {
      var name = el.getAttribute('name') || '';
      return name.indexOf('dynamic[109]') !== -1;
    });
    if (byName) return byName;

    var direct = document.querySelector('input[name="dynamic[109]"]');
    if (direct) return direct;
    var labels = Array.prototype.slice.call(document.querySelectorAll('label, .label'));
    var label = labels.find(function (el) {
      var text = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      return text.indexOf('id или имя игрока') === 0;
    });
    if (label) {
      var scope = label.parentElement;
      for (var i = 0; i < 4 && scope; i++) {
        var field = scope.querySelector('input:not([type="hidden"]), textarea');
        if (field) return field;
        scope = scope.parentElement;
      }
    }
    return null;
  }

  var COLUMN_CLASSES = ['col', 'form-group', 'mb-3', 'filter-item', 'form-row'];

  function isColumn(node) {
    if (!node) return false;
    var className = typeof node.className === 'string'
      ? node.className
      : (node.getAttribute ? (node.getAttribute('class') || '') : '');
    if (!className) return false;
    var tokens = className.split(/\s+/).filter(Boolean);
    if (tokens.some(function (name) { return COLUMN_CLASSES.indexOf(name) !== -1; })) return true;
    return tokens.some(function (name) { return /^col-(\w+-)?(\d+|auto)$/.test(name); });
  }

  function findColumn(element) {
    var node = element;
    for (var depth = 0; node && depth < 8; depth++) {
      if (isColumn(node)) return node;
      node = node.parentElement;
    }
    return element ? element.parentElement : null;
  }

  function placePanel(panel) {
    var field = findIdField();
    if (field) {
      var column = findColumn(field);
      if (column && column.parentNode) {
        column.parentNode.insertBefore(panel, column.nextSibling);
        return true;
      }
      if (field.parentNode) {
        field.parentNode.insertBefore(panel, field.nextSibling);
        return true;
      }
    }
    var form = document.querySelector('form.filter');
    if (form && form.parentNode) {
      form.parentNode.insertBefore(panel, form.nextSibling);
      return true;
    }
    var table = getTable();
    var card = table ? ((typeof table.closest === 'function' && table.closest('.card')) || table) : null;
    if (card && card.parentNode) {
      card.parentNode.insertBefore(panel, card);
      return true;
    }
    return false;
  }

  function removePanel() {
    var existing = document.getElementById(PANEL_ID);
    if (existing) existing.remove();
    getRows().forEach(function (tr) { tr.classList.remove('ipfind-hit'); });
  }

  function inject() {
    var existing = document.getElementById(PANEL_ID);
    if (!enabled) {
      removePanel();
      return;
    }
    if (existing) {
      renderChips(existing);
      applyColor(existing);
      return;
    }
    var panel = createPanel();
    if (!placePanel(panel)) return;
    bindPanel(panel);

    var fromUrl = new URLSearchParams(window.location.search).get('ip');
    var input = panel.querySelector('.ipfind-input');
    if (fromUrl && input) {
      input.value = fromUrl;
      pushHistory(fromUrl);
      renderChips(panel);
    }
  }

  function applyUpdate(data) {
    enabled = data.enabled !== false;
    bgColor = typeof data.color === 'string' ? data.color : '#ffffff';
    if (enabled) inject();
    else removePanel();
    applyColor(document.getElementById(PANEL_ID));
  }

  chrome.runtime.onMessage.addListener(function (message) {
    if (message && message.type === 'IPFIND_UPDATE') applyUpdate(message);
  });

  chrome.storage.local.get([ENABLED_KEY, COLOR_KEY], function (data) {
    applyUpdate({
      enabled: data[ENABLED_KEY] !== false,
      color: typeof data[COLOR_KEY] === 'string' ? data[COLOR_KEY] : '#ffffff'
    });
  });

  var observer = new MutationObserver(function () {
    if (enabled && !document.getElementById(PANEL_ID)) inject();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  window.IpFind = {
    isIpLike: isIpLike,
    go: go,
    highlightOnPage: highlightOnPage,
    applyAddressList: applyAddressList,
    getHistory: getHistory,
    inject: inject,
    removePanel: removePanel,
    setEnabled: function (value) { applyUpdate({ enabled: value, color: bgColor }); },
    lastQuery: function () { return lastQuery; }
  };
})();
