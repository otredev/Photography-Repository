/* texto-legal.js: convierte el texto del panel en párrafos, "## subtítulos" y "- listas". Nunca interpreta HTML. */
window.textoLegal = function (t, caja) {
  let ul = null, p = []; const mk = (n, x) => { const e = document.createElement(n); e.textContent = x; return e; }, fin = () => { if (p.length) caja.append(mk('p', p.join(' '))); p = []; };
  t.split(/\r?\n/).forEach((l) => { l = l.trim(); if (/^- /.test(l)) { fin(); if (!ul) caja.append((ul = document.createElement('ul'))); ul.append(mk('li', l.slice(2))); return; } ul = null; if (!l) fin(); else if (/^## /.test(l)) { fin(); caja.append(mk('h2', l.slice(3))); } else p.push(l); }); fin();
};
