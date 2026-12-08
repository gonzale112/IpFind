const ENABLED_KEY = 'ipSearchEnabled';
const COLOR_KEY = 'ipSearchBgColor';

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get([ENABLED_KEY, COLOR_KEY], (data) => {
    const updates = {};
    if (typeof data[ENABLED_KEY] !== 'boolean') updates[ENABLED_KEY] = true;
    if (typeof data[COLOR_KEY] !== 'string') updates[COLOR_KEY] = '#ffffff';
    if (Object.keys(updates).length) chrome.storage.local.set(updates);
  });
});

function broadcast(data) {
  const payload = {
    type: 'IPFIND_UPDATE',
    enabled: data[ENABLED_KEY] !== false,
    color: typeof data[COLOR_KEY] === 'string' ? data[COLOR_KEY] : '#ffffff'
  };
  chrome.tabs.query({ url: 'https://logsparser.cypher-team.com/*' }, (tabs) => {
    tabs.forEach((tab) => {
      chrome.tabs.sendMessage(tab.id, payload).catch(() => { });
    });
  });
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (!changes[ENABLED_KEY] && !changes[COLOR_KEY]) return;
  chrome.storage.local.get([ENABLED_KEY, COLOR_KEY], broadcast);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url) return;
  if (tab.url.indexOf('https://logsparser.cypher-team.com/') !== 0) return;
  chrome.storage.local.get([ENABLED_KEY, COLOR_KEY], (data) => {
    const payload = {
      type: 'IPFIND_UPDATE',
      enabled: data[ENABLED_KEY] !== false,
      color: typeof data[COLOR_KEY] === 'string' ? data[COLOR_KEY] : '#ffffff'
    };
    chrome.tabs.sendMessage(tabId, payload).catch(() => { });
  });
});
