(function () {
  'use strict';

  var ENABLED_KEY = 'ipSearchEnabled';
  var COLOR_KEY = 'ipSearchBgColor';
  var button = document.getElementById('toggle');
  var colorInput = document.getElementById('colorInput');
  var colorCircle = document.getElementById('colorCircle');

  function render(data) {
    var enabled = data[ENABLED_KEY] !== false;
    var color = typeof data[COLOR_KEY] === 'string' ? data[COLOR_KEY] : '#ffffff';
    button.textContent = enabled ? 'Выключить' : 'Включить';
    button.classList.toggle('off', !enabled);
    colorInput.value = color;
    colorCircle.style.background = color;
  }

  chrome.storage.local.get([ENABLED_KEY, COLOR_KEY], render);

  button.addEventListener('click', function () {
    chrome.storage.local.get([ENABLED_KEY], function (data) {
      var enabled = data[ENABLED_KEY] !== false;
      chrome.storage.local.set({ 'ipSearchEnabled': !enabled }, function () {
        render({ 'ipSearchEnabled': !enabled, 'ipSearchBgColor': colorInput.value });
      });
    });
  });

  colorInput.addEventListener('input', function () {
    colorCircle.style.background = colorInput.value;
    chrome.storage.local.set({ 'ipSearchBgColor': colorInput.value });
  });
})();
