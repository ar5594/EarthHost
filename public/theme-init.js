(function () {
  var theme = 'dark';
  try {
    var saved = localStorage.getItem('host-panel-theme');
    if (saved === 'light' || saved === 'dark') {
      theme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      theme = 'light';
    }
  } catch (error) {
    theme = 'dark';
  }

  document.documentElement.dataset.theme = theme;

  var meta = document.getElementById('themeColorMeta');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f7f9' : '#0b0b0d');
})();
