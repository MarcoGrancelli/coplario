// Ventana "Grabaciones" de cada ficha. Va aparte del programa principal: agrega su botón a las fichas
// que tienen grabaciones y pide los datos grandes recién al abrir. Nada se pide a YouTube hasta tocar ▶.
(function () {
  'use strict';
  var yo = document.currentScript, BASE = 'datos_canciones/', V = yo ? (yo.src.split('?v=')[1] || '') : '';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pedir = function (nombre) {
    return new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = BASE + nombre + '?v=' + V; s.onload = ok; s.onerror = function () { s.remove(); mal(new Error(nombre)); };
      document.head.appendChild(s);
    });
  };
  // Marco (15 dic 2026): por ahora solo lo que se puede escuchar. Con true vuelven las letras sin grabación.
  var CON_LETRAS = false;
  var lista = document.getElementById('resultados'), datos = null;
  var CONTACTO = yo ? yo.getAttribute('data-contacto') || '' : ''; // sin dirección no se ofrece aportar
  var registro = function (art) {
    var D = window.COPLAS_DATOS, r = D.registros[Number(art.dataset.i)], col = D.columnas;
    return { id: r[col.indexOf('id')], texto: r[col.indexOf('texto')] };
  };

  function poner() {
    var indice = window.CANCIONES_INDICE;
    if (!indice || !window.COPLAS_DATOS) return;
    lista.querySelectorAll('article.copla:not([data-canciones])').forEach(function (art) {
      var id = registro(art).id, n = indice[id], w = (window.LETRAS_WEB_INDICE || {})[id], botones = art.querySelector('.botones');
      art.setAttribute('data-canciones', n || 0);
      if (!botones || (!n && !w && !CONTACTO)) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = n || w ? 'cn-abrir' : 'cn-aportar';
      b.textContent = n ? '♪ ' + (n === 1 ? '1 grabación' : n + ' grabaciones')
        : w ? '≡ ' + (w === 1 ? '1 letra publicada' : w + ' letras publicadas') : '♪ Conozco una grabación';
      botones.insertBefore(b, botones.querySelector('.menu'));
    });
  }
  if (!lista) return;
  Promise.all([pedir('canciones_indice.js'), CON_LETRAS && pedir('letras_web_indice.js').catch(function () { /* sin letras publicadas */ })]).then(function () {
    new MutationObserver(poner).observe(lista, { childList: true, subtree: true });
    poner();
    document.dispatchEvent(new Event('canciones-listas'));
  }).catch(function () { /* sin canciones, el sitio funciona igual */ });

  var GRADOS = [['cn-m1', 'Copla entera'], ['cn-m2', 'Con variantes'], ['cn-m3', 'Solo un fragmento']];
  var reloj = function (s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  var fondo, cuerpo, pie, volverA;

  function cerrar() {
    if (!fondo || fondo.hidden) return;
    fondo.hidden = true; pie.hidden = true; pie.innerHTML = '';
    document.body.style.overflow = '';
    if (volverA && volverA.isConnected) volverA.focus();
  }
  function armar() {
    fondo = document.createElement('div');
    fondo.className = 'cn-fondo'; fondo.hidden = true;
    fondo.innerHTML = '<div class="cn-ventana" role="dialog" aria-modal="true" aria-labelledby="cnTitulo">'
      + '<div class="cn-cabeza"><div><h2 id="cnTitulo"></h2><p></p></div><button type="button" class="cn-cerrar" aria-label="Cerrar">✕</button></div>'
      + '<div class="cn-medio"><div class="cn-cuerpo"></div><div class="cn-pie" hidden></div></div></div>';
    document.body.appendChild(fondo);
    cuerpo = fondo.querySelector('.cn-cuerpo'); pie = fondo.querySelector('.cn-pie');
    fondo.addEventListener('click', function (e) { if (e.target === fondo || e.target.closest('.cn-cerrar')) cerrar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrar(); });
  }

  // Dónde está «trozo» en el verso como palabras enteras: una "A" suelta no es la de "rama".
  function esLetra(ch) { return !!ch && (ch.toLowerCase() !== ch.toUpperCase() || (ch >= '0' && ch <= '9')); }
  function buscarPalabras(verso, trozo, desde) {
    var v = verso.toLowerCase(), t = trozo.toLowerCase(), en = v.indexOf(t, desde);
    while (en >= 0 && ((esLetra(t.charAt(0)) && esLetra(v.charAt(en - 1))) || (esLetra(t.charAt(t.length - 1)) && esLetra(v.charAt(en + t.length))))) en = v.indexOf(t, en + 1);
    return en;
  }

  // La copla del libro con lo que cambia al cantarla: tachado lo del libro, resaltado lo cantado.
  function variante(versos, dif) {
    var filas = dif.map(function (d) {
      var verso = versos[d.verso - 1] || '', html = '', desde = 0, sueltas = [];
      d.cambios.forEach(function (c) {
        var libro = c[0], canto = c[1];
        var en = libro ? buscarPalabras(verso, libro, desde) : -1;
        if (en < 0) { sueltas.push(libro ? '<del>' + esc(libro) + '</del>' + (canto ? ' <ins>' + esc(canto) + '</ins>' : '') : 'agrega <ins>' + esc(canto) + '</ins>'); return; }
        html += esc(verso.slice(desde, en)) + '<del>' + esc(verso.slice(en, en + libro.length)) + '</del>' + (canto ? ' <ins>' + esc(canto) + '</ins>' : '');
        desde = en + libro.length;
      });
      html += esc(verso.slice(desde));
      return '<span>' + html + (sueltas.length ? ' <em>(' + sueltas.join('; ') + ')</em>' : '') + '</span>';
    });
    return '<div class="cn-variante"><small>Así cambia en esta versión</small>' + filas.join('') + '</div>';
  }

  function fila(titulo, versos, v, i, varias) {
    var c = datos.canciones[v[0]], nombre = c[0], artista = c[1], anio = c[2], video = c[3], ajuste = c[4], deezer = c[5];
    var grado = v[1], cuantos = v[2], seg = v[3], sello = v[4], dif = v[5];
    var insignia = sello === 1 ? '<span class="cn-marca cn-autor">Versión del autor</span>'
      : sello === 2 || (varias && i === 0 && sello === 0) ?'<span class="cn-marca cn-ref">Versión de referencia</span>' : '';
    // ajuste: 2 = el video dura igual que la grabación con tiempos, 1 = casi igual, 0 = es otra grabación
    var salta = video && ajuste && seg >= 0, inicio = salta ? Math.max(0, seg - (ajuste === 2 ? 2 : 8)) : 0;
    var q = encodeURIComponent(artista + ' ' + nombre);
    var info = [grado === 2 ? cuantos.replace('/', ' de ') + ' versos' : GRADOS[grado][1].toLowerCase()];
    if (seg >= 0) info.push('la copla suena hacia el ' + reloj(seg));
    if (anio) info.push('grabada desde ' + anio);
    var ficha = estudio().canciones[artista + '|' + nombre];
    if (ficha && ficha[0]) info.push('intérprete de ' + ficha[0]);
    if (ficha && ficha[1]) info.push(ficha[1]);
    var suya = filaEstudio(artista, nombre);
    if (suya && suya[3] && suya[3] !== nombre) info.push('disco «' + suya[3] + '»');
    // la letra donde se halló la copla: LRCLIB, o la página que dice que la canta este intérprete
    var pagina = suya && /^https?:\/\//.test(suya[8] || '') ? suya[8] : '';
    // con video puesto en una entrada de blog, la copla está en la letra escrita ahí, no escuchada en el video
    if (suya && suya[9] && (pagina || suya[9].indexOf('cuadernillo') >= 0)) info.push(suya[9].indexOf('sin comprobar') >= 0 ? 'la letra está en la entrada del blog que trae este video: sin comprobar en el audio' : 'letra según ' + suya[9]);
    var prueba = suya && suya[7] ? '<a target="_blank" rel="noopener" href="https://lrclib.net/api/get/' + Number(suya[7]) + '" title="La letra en LRCLIB, donde se encontró la coincidencia">Fuente</a>'
      : pagina ? '<a target="_blank" rel="noopener" href="' + esc(pagina) + '" title="La página donde está la letra con la copla">Fuente</a>' : '';
    var aviso = salta ? '<em class="cn-salta">▶ empieza ' + (ajuste === 2 ? 'en' : 'cerca de') + ' la copla</em>'
      : video && seg >= 0 ? '<em class="cn-entera">el video es otra grabación: empieza desde el principio</em>' : '';
    var que = ' data-que="' + esc(artista + ': ' + nombre) + '" aria-label="Reproducir ' + esc(artista) + '">▶</button>';
    return '<div class="cn-version"' + (i > 1 ? ' hidden' : '') + '>'
      + (video ? '<button type="button" class="cn-play" data-video="' + esc(video) + '" data-desde="' + inicio + '"' + que
        : deezer ? '<button type="button" class="cn-play" data-deezer="' + Number(deezer) + '"' + que : '<span class="cn-sin">♪</span>')
      + '<div class="cn-quien"><b>' + esc(artista) + insignia + '</b><small>' + esc(info.join(' · ')) + '</small>' + aviso + '</div>'
      + '<div class="cn-ir">'
      + '<a target="_blank" rel="noopener" href="' + (video ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(video) + (inicio ? '&t=' + inicio + 's' : '') : 'https://www.youtube.com/results?search_query=' + q) + '">' + (video ? 'YouTube' : 'Buscar en YouTube') + '</a>'
      + (deezer ? '<a target="_blank" rel="noopener" href="https://www.deezer.com/track/' + Number(deezer) + '">Deezer</a>' : '')
      + '<a target="_blank" rel="noopener" href="https://open.spotify.com/search/' + q + '">Buscar en Spotify</a>' + prueba + '</div>'
      + (dif ? variante(versos, dif) : '') + '</div>';
  }

  // Datos para estudiosos (datos_estudio.mjs): país, estilos, disco, fuente y la lista sin recortes.
  // Si el archivo no está, la ventana funciona igual, sin esos datos.
  var SIN_ESTUDIO = { canciones: {}, coplas: {}, fecha: '' };
  var estudio = function () { return window.CANCIONES_ESTUDIO || SIN_ESTUDIO; };
  var copla = { id: '', versos: [], cita: '' };
  var filaEstudio = function (artista, nombre) {
    return (estudio().coplas[copla.id] || []).filter(function (f) { return f[1] === artista && f[0] === nombre; })[0];
  };
  var GRADO_TEXTO = ['copla entera', 'copla entera con variantes', 'solo un fragmento'];

  // Todas las grabaciones de la copla abierta, en un archivo para planilla, con la cita de cada una.
  function descargar() {
    var medios = {};
    datos.canciones.forEach(function (c) { medios[c[1] + '|' + c[0]] = c; });
    var enlace = location.href.split('#')[0] + '#copla=' + encodeURIComponent(copla.id);
    var hoy = new Date().toISOString().slice(0, 10);
    var cabeza = ['copla', 'cita_de_la_copla', 'versos', 'cancion', 'interprete', 'pais_del_interprete', 'fuente_del_pais', 'estilos_discogs', 'disco', 'primer_anio_grabado', 'coincidencia', 'versos_coincidentes', 'segundo', 'youtube', 'deezer', 'fuente_de_la_letra', 'enlace_coplario', 'busqueda_hecha', 'consultado'];
    var filas = (estudio().coplas[copla.id] || []).map(function (f) {
      var ficha = estudio().canciones[f[1] + '|' + f[0]] || ['', ''], m = medios[f[1] + '|' + f[0]] || [];
      var sinOir = String(f[9] || '').indexOf('sin comprobar') >= 0 ? ' (en la letra publicada; sin comprobar en el audio)' : '';
      return [copla.id, copla.cita, copla.versos.join(' / '), f[0], f[1], ficha[0], ficha[2] || '', ficha[1], f[3], f[2] || '', GRADO_TEXTO[f[4]] + sinOir, f[5], f[6] >= 0 ? f[6] : '',
        m[3] ? 'https://www.youtube.com/watch?v=' + m[3] : '', m[5] ? 'https://www.deezer.com/track/' + m[5] : '',
        f[7] ? 'https://lrclib.net/api/get/' + f[7] : /^https?:\/\//.test(f[8] || '') ? f[8] : '', enlace, estudio().fecha, hoy];
    }).concat(letrasDe(copla.id).map(function (x) {
      // letra publicada en una página: sin grabación, las columnas de audio quedan vacías
      return [copla.id, copla.cita, copla.versos.join(' / '), x[0], x[1], '', '', '', '', '', GRADO_TEXTO[x[4]], x[5], '', '', '',
        x[3], enlace, (window.LETRAS_WEB || {}).fecha || '', hoy];
    }));
    var celda = function (v) {
      var s = String(v);
      if (/^[=+@-]/.test(s)) s = "'" + s; // que la planilla no tome un título como fórmula
      return '"' + s.replace(/"/g, '""') + '"';
    };
    var texto = '﻿' + [cabeza].concat(filas).map(function (f) { return f.map(celda).join(';'); }).join('\r\n') + '\r\n';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    a.download = 'coplario_' + copla.id + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  var COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
  // Grabaciones de campo: [título, informante, año, ficha del CSIC, archivo en Commons, carpeta, primer verso]
  function filaCampo(g, i) {
    var titulo = g[0], quien = g[1] || 'Informante sin nombre', anio = g[2], pieza = g[3], archivo = g[4], carpeta = g[5];
    var verso = g[6] && titulo.toLowerCase().indexOf(g[6].toLowerCase()) < 0 ? 'primer verso: «' + g[6] + '»' : '';
    var info = [titulo, verso, anio ? 'grabada en ' + anio : ''].filter(Boolean).join(' · ');
    return '<div class="cn-version"' + (i > 1 ? ' hidden' : '') + '>'
      + (archivo ? '<button type="button" class="cn-play" data-audio="' + esc(carpeta + '/' + encodeURIComponent(archivo)) + '" data-que="' + esc(quien + ': ' + titulo) + '" aria-label="Reproducir ' + esc(quien) + '">▶</button>' : '<span class="cn-sin">♪</span>')
      + '<div class="cn-quien"><b>' + esc(quien) + '</b><small>' + esc(info) + '</small></div>'
      + '<div class="cn-ir"><a target="_blank" rel="noopener" href="https://musicatradicional.imf.csic.es/piece/' + Number(pieza) + '">Ficha en el CSIC</a>'
      + (archivo ? '<a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(archivo) + '">Wikimedia</a>' : '') + '</div></div>';
  }
  function seccionCampo(c) {
    if (!c) return '';
    var n = c[0], filas = c.slice(1), ocultas = filas.length - 2;
    return '<section class="cn-cancion" data-grado="campo"><h3>Grabaciones de campo<span class="cn-marca cn-m2">Empieza igual</span></h3>'
      + '<p class="cn-nota">Solo consta el primer verso: lo que sigue puede cantarse distinto. Fichas del Fondo de Música Tradicional IMF-CSIC; audios de la Fundación Joaquín Díaz, con licencia libre, en Wikimedia Commons.</p>'
      + filas.map(filaCampo).join('')
      + (ocultas > 0 ? '<button type="button" class="cn-mas">Ver ' + (ocultas === 1 ? '1 grabación más' : ocultas + ' grabaciones más') + '</button>' : '')
      + (n > filas.length ? '<p class="cn-nota">Hay ' + (n - filas.length) + ' grabaciones más que no se muestran.</p>' : '')
      + '</section>';
  }

  // Páginas donde la letra está escrita (preparar_letras_web.mjs): [título, autor, sitio, enlace, grado,
  // versos, diferencias]. No son grabaciones: van aparte y sin reproductor.
  var letrasDe = function (id) { return ((window.LETRAS_WEB || {}).coplas || {})[id] || []; };
  function filaLetra(versos, x, i) {
    var cuanto = x[4] === 2 ? String(x[5]).replace('/', ' de ') + ' versos' : GRADOS[x[4]][1].toLowerCase();
    return '<div class="cn-version"' + (i > 1 ? ' hidden' : '') + '><span class="cn-sin">≡</span>'
      + '<div class="cn-quien"><b>' + esc(x[0]) + '</b><small>' + esc([x[1], x[2], cuanto].filter(Boolean).join(' · ')) + '</small></div>'
      + '<div class="cn-ir"><a target="_blank" rel="noopener" href="' + esc(x[3]) + '">Ver la letra</a></div>'
      + (x[6] ? variante(versos, x[6]) : '') + '</div>';
  }
  function seccionLetras(id, versos) {
    var filas = letrasDe(id), total = (window.LETRAS_WEB_INDICE || {})[id] || filas.length, ocultas = filas.length - 2;
    if (!filas.length) return '';
    return '<section class="cn-cancion" data-grado="web"><h3>Letra publicada en internet</h3>'
      + '<p class="cn-nota">Páginas donde está escrita la letra. No indican una grabación identificada.</p>'
      + filas.map(function (x, i) { return filaLetra(versos, x, i); }).join('')
      + (ocultas > 0 ? '<button type="button" class="cn-mas">Ver ' + (ocultas === 1 ? '1 página más' : ocultas + ' páginas más') + '</button>' : '')
      + (total > filas.length ? '<p class="cn-nota">Hay ' + (total - filas.length) + ' páginas más que no se muestran.</p>' : '')
      + '</section>';
  }

  function mostrar(id, versos) {
    var grupos = datos.coplas[id] || [], campo = (datos.campo || {})[id];
    var suman = grupos.reduce(function (s, g) { return s + g[0]; }, 0);
    var total = (window.CANCIONES_INDICE[id] || suman) - (campo ? campo[0] : 0); // grabaciones, sin las de campo
    var letras = (window.LETRAS_WEB_INDICE || {})[id] || 0;
    var cuenta = [total ? (total === 1 ? '1 grabación' : total + ' grabaciones') : '', campo ? (total ? campo[0] + ' de campo' : campo[0] === 1 ? '1 grabación de campo' : campo[0] + ' grabaciones de campo') : '',
      letras ? (letras === 1 ? '1 letra publicada' : letras + ' letras publicadas') : ''].filter(Boolean);
    fondo.querySelector('h2').textContent = 'Aparece en ' + cuenta.join(' y ');
    fondo.querySelector('.cn-cabeza p').textContent = versos.join(' / ');
    var secciones = grupos.map(function (g) {
      var n = g[0], versiones = g.slice(1), titulo = datos.canciones[versiones[0][0]][0];
      var grado = Math.min.apply(null, versiones.map(function (v) { return v[1]; }));
      var ocultas = versiones.length - 2, fuera = n - versiones.length;
      return '<section class="cn-cancion" data-grado="' + grado + '"><h3>' + esc(titulo) + '<span class="cn-marca ' + GRADOS[grado][0] + '">' + GRADOS[grado][1] + '</span></h3>'
        + versiones.map(function (v, i) { return fila(titulo, versos, v, i, versiones.length > 1); }).join('')
        + (ocultas > 0 ? '<button type="button" class="cn-mas">Ver ' + (ocultas === 1 ? '1 versión más' : ocultas + ' versiones más') + '</button>' : '')
        + (fuera > 0 ? '<p class="cn-nota">Hay ' + fuera + ' versiones más que no se muestran.</p>' : '')
        + '</section>';
    });
    var presentes = [0, 1, 2].filter(function (g) { return secciones.some(function (s) { return s.indexOf('data-grado="' + g + '"') >= 0; }); });
    var filtros = presentes.length > 1 ? '<div class="cn-barra"><button type="button" class="cn-chip" data-g="" aria-pressed="true">Todas</button>'
      + presentes.map(function (g) { return '<button type="button" class="cn-chip" data-g="' + g + '" aria-pressed="false">' + GRADOS[g][1] + '</button>'; }).join('') + '</div>' : '';
    var todas = (estudio().coplas[id] || []).length;
    var bajar = todas || letras ? '<button type="button" class="cn-bajar">Descargar los datos (CSV, con cita)</button>' : '';
    cuerpo.innerHTML = filtros + secciones.join('') + seccionCampo(campo) + seccionLetras(id, versos) + bajar
      + (total > suman ? '<p class="cn-nota">Hay ' + (total - suman) + ' grabaciones más que no se muestran.</p>' : '')
      + (CONTACTO ? '<button type="button" class="cn-aportar-dentro">¿Conocés ' + (total || campo ? 'otra' : 'una') + ' grabación de esta copla?</button>' : '');
    cuerpo.scrollTop = 0;
    cuerpo.dataset.id = id;
  }

  // Aportar una grabación: el sitio no tiene servidor, así que arma un correo ya escrito que la persona manda.
  function aportar(id, versos) {
    fondo.querySelector('h2').textContent = 'Conozco una grabación';
    fondo.querySelector('.cn-cabeza p').textContent = versos.join(' / ');
    var campo = function (nombre, rotulo, pista) {
      return '<label>' + rotulo + '<input name="' + nombre + '" autocomplete="off"' + (pista ? ' placeholder="' + pista + '"' : '') + '></label>';
    };
    cuerpo.innerHTML = '<form class="cn-form">'
      + campo('quien', 'Quién canta') + campo('titulo', 'Título de la canción o del disco')
      + campo('enlace', 'Enlace para escucharla (si tenés)', 'https://') + campo('minuto', 'Minuto en que suena la copla (si lo sabés)', '1:25')
      + '<label>Algo más: lugar, año, género, cómo cambia la letra<textarea name="nota" rows="3"></textarea></label>'
      + '<div class="cn-ir"><a class="cn-gmail" target="_blank" rel="noopener">Enviar por Gmail</a><a class="cn-correo">Enviar con otro correo</a></div>'
      + '<p class="cn-nota">Se abre un correo ya escrito: lo revisás y lo mandás vos.</p></form>';
    var form = cuerpo.querySelector('form');
    var rotulos = { quien: 'Quién canta', titulo: 'Título', enlace: 'Enlace', minuto: 'Minuto', nota: 'Algo más' };
    var escribir = function () {
      var asunto = 'Coplario: grabación de la copla ' + id;
      var cuerpoMail = versos.join('\n') + '\n\n' + Object.keys(rotulos).map(function (k) { return rotulos[k] + ': ' + form.elements[k].value.trim(); }).join('\n');
      form.querySelector('.cn-gmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(CONTACTO) + '&su=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpoMail);
      form.querySelector('.cn-correo').href = 'mailto:' + CONTACTO + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpoMail);
    };
    form.addEventListener('input', escribir);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    escribir();
    cuerpo.scrollTop = 0;
    form.elements.quien.focus();
  }
  var versosDe = function (texto) {
    return texto.replace(/\[\[.*?\]\]/g, '').split('\n').map(function (v) { return v.replace(/\s{2,}/g, ' ').trim(); }).filter(function (v) { return /[\p{L}\p{N}]/u.test(v); });
  };
  var versosAbiertos = [];

  lista.addEventListener('click', function (e) {
    var b = e.target.closest('.cn-abrir, .cn-aportar'); if (!b) return;
    var r = registro(b.closest('article.copla'));
    var art = b.closest('article.copla'), cita = art.querySelector('p.cita');
    var versos = versosAbiertos = versosDe(r.texto);
    copla = { id: r.id, versos: versos, cita: cita ? cita.textContent.trim() : '' };
    if (!fondo) armar();
    volverA = b;
    fondo.hidden = false; document.body.style.overflow = 'hidden';
    fondo.querySelector('.cn-cerrar').focus();
    if (b.classList.contains('cn-aportar')) { aportar(r.id, versos); return; }
    fondo.querySelector('h2').textContent = 'Grabaciones';
    fondo.querySelector('.cn-cabeza p').textContent = versos.join(' / ');
    cuerpo.innerHTML = '<p class="cn-nota">Cargando…</p>';
    Promise.all([
      datos ? null : pedir('canciones.js').then(function () { datos = window.CANCIONES_DATOS; }),
      window.CANCIONES_ESTUDIO ? null : pedir('estudio.js').catch(function () { /* sin datos extra */ }),
      window.LETRAS_WEB || !CON_LETRAS ? null : pedir('letras_web.js').catch(function () { /* sin letras publicadas */ })
    ])
      .then(function () { mostrar(r.id, versos); })
      .catch(function () { cuerpo.innerHTML = '<p class="cn-nota">No se pudieron cargar las grabaciones. Revisá la conexión y volvé a probar.</p>'; });
  });

  document.addEventListener('click', function (e) {
    var d = e.target.closest && e.target.closest('.cn-aportar-dentro');
    if (d) { aportar(cuerpo.dataset.id, versosAbiertos); return; }
    if (e.target.closest && e.target.closest('.cn-bajar')) { descargar(); return; }
    var t = e.target.closest && e.target.closest('.cn-play, .cn-mas, .cn-chip, .cn-quitar'); if (!t) return;
    var sonando = function (fila) {
      cuerpo.querySelectorAll('.cn-sonando').forEach(function (x) { x.classList.remove('cn-sonando'); });
      if (fila) fila.classList.add('cn-sonando');
    };
    if (t.classList.contains('cn-quitar')) {
      pie.hidden = true; pie.innerHTML = ''; sonando(null);
    } else if (t.classList.contains('cn-play') && t.dataset.audio) {
      // el original de Commons es .ogg; la copia en mp3 la hace Wikimedia, para los navegadores que no lo tocan
      var ruta = t.dataset.audio, base = ruta.slice(ruta.lastIndexOf('/') + 1);
      pie.hidden = false;
      pie.innerHTML = '<div class="cn-pie-cab"><p>' + esc(t.dataset.que) + '</p><button type="button" class="cn-quitar" aria-label="Quitar el reproductor">✕</button></div>'
        + '<audio controls autoplay><source src="' + COMMONS + esc(ruta) + '" type="audio/ogg"><source src="' + COMMONS + 'transcoded/' + esc(ruta) + '/' + esc(base) + '.mp3" type="audio/mpeg"></audio>';
      sonando(t.closest('.cn-version'));
    } else if (t.classList.contains('cn-play')) {
      var yt = t.dataset.video;
      var src = yt ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(yt) + '?autoplay=1&start=' + Number(t.dataset.desde)
        : 'https://widget.deezer.com/widget/auto/track/' + Number(t.dataset.deezer) + '?autoplay=true';
      pie.hidden = false;
      pie.innerHTML = '<div class="cn-pie-cab"><p>' + esc(t.dataset.que) + '</p><button type="button" class="cn-quitar" aria-label="Quitar el reproductor">✕</button></div>'
        + '<iframe class="' + (yt ? 'cn-youtube' : 'cn-deezer') + '" title="Reproductor" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="' + src + '"></iframe>';
      sonando(t.closest('.cn-version'));
    } else if (t.classList.contains('cn-mas')) {
      t.parentNode.querySelectorAll('.cn-version[hidden]').forEach(function (x) { x.hidden = false; });
      t.remove();
    } else {
      cuerpo.querySelectorAll('.cn-chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === t)); });
      cuerpo.querySelectorAll('.cn-cancion').forEach(function (s) { s.hidden = t.dataset.g !== '' && s.dataset.grado !== t.dataset.g; });
    }
  });
})();
