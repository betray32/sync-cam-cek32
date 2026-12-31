'use strict';
(async () => {
  E = await pedir('estado');
  I.usar(E.ajustes.idioma);
  document.body.dataset.so = E.so;
  pintarBarra();
  const previa = sessionStorage.getItem('fuente');
  const f = E.fuentes.find((x) => x.id === previa && !x.ausente) || E.fuentes.find((x) => !x.ausente);
  if (f) abrirFuente(f.id); else pintar();
})();
