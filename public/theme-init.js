// Applies the saved theme before first paint (external file so CSP can forbid inline scripts).
// Dark is the default; light only when the visitor chose it.
;(function () {
  var t = null
  try { t = localStorage.getItem('aih-theme') } catch (e) {}
  document.documentElement.setAttribute('data-theme', t === 'light' ? 'light' : 'dark')
})()
