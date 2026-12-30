/* proteger.js: bloquea el clic derecho, la selección y el arrastre de fotos.
   Es una barrera de cortesía: no impide capturas de pantalla. */
(function () {
  'use strict';
  ['contextmenu', 'selectstart', 'dragstart'].forEach((n) => document.addEventListener(n, (e) => {
    if (!e.target.closest || !e.target.closest('input, textarea')) e.preventDefault();
  }));
})();
