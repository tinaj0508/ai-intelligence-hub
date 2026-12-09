// Applies the saved/OS theme before first paint (external file so CSP can forbid inline scripts).
;(function () {
  var t = null
  try { t = localStorage.getItem('aih-theme') } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  document.documentElement.setAttribute('data-theme', t)
})()
