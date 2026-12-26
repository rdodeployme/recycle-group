// Styro: site behaviour. Plain JavaScript, no dependencies.
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var qs = new URLSearchParams(location.search);

  /* Header */
  var head = $('.head'), burger = $('.burger');
  function onHead() { head.classList.toggle('solid', scrollY > 40); }
  onHead(); addEventListener('scroll', onHead, { passive: true });
  function menu(open) {
    head.classList.toggle('open', open); root.classList.toggle('menu-open', open);
    head.style.setProperty('--top', head.getBoundingClientRect().bottom + 'px');
    burger.setAttribute('aria-expanded', open);
    doc.body.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', function () { menu(!head.classList.contains('open')); });
  $$('.nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && head.classList.contains('open')) { menu(false); burger.focus(); } });
  matchMedia('(min-width:1081px)').addEventListener('change', function () { menu(false); });

  /* Films: play only while visible, never on reduced motion or data saver */
  $$('video[data-src]').forEach(function (v) {
    if (still || (navigator.connection && navigator.connection.saveData)) return;
    v.addEventListener('playing', function () { v.classList.add('live'); }); // stays hidden if the phone blocks autoplay
    new IntersectionObserver(function (e) {
      if (e[0].isIntersecting) { if (!v.src) v.src = matchMedia('(max-width:900px)').matches ? v.dataset.src.replace('.mp4', '-m.mp4') : v.dataset.src; var p = v.play(); if (p) p.catch(function () {}); } else if (v.src) v.pause();
    }, { rootMargin: '200px' }).observe(v);
  });

  /* Material strip */
  $$('.strip a').forEach(function (a, i, all) {
    function on() { all.forEach(function (b) { b.classList.toggle('on', a === b); }); }
    a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
  });

  /* Phone action bar: appears once the page's own opening buttons have scrolled away */
  var dock = $('.dock');
  if (dock) {
    var first = $('.seq,.film.top,.slabs'), typing = false;
    var readDock = function () { var on = !typing && first.getBoundingClientRect().bottom < innerHeight * .4; dock.classList.toggle('show', on); };
    addEventListener('scroll', readDock, { passive: true }); readDock();
    doc.addEventListener('focusin', function (e) { typing = e.target.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]),select,textarea'); readDock(); });
    doc.addEventListener('focusout', function () { typing = false; readDock(); });
  }

  /* Load to product: a press line passes through the photo. Raw material above it, finished product below. */
  var turn = $('.turn-track');
  if (turn && !still) (function () {
    var tstage = $('.turn-stage'), tp = $$('.turn-pair', turn), off = doc.createElement('canvas'), gl = off.getContext('webgl', { alpha: false, antialias: false });
    // Drawn off screen, then copied to a plain canvas: some browsers clip a live WebGL layer under a sticky header
    var cvs = doc.createElement('canvas'), c2 = cvs.getContext('2d', { alpha: false });
    if (!gl) return;
    var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var FS = [
      'precision highp float;uniform sampler2D A,B;uniform vec2 R,IA,IB;uniform float L,M;',
      'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
      'float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(vec2(i,7.)),h(vec2(i+1.,7.)),f);}',
      'vec2 cov(vec2 p,vec2 I){float s=max(R.x/I.x,R.y/I.y);return (p-R*.5)/(I*s)+.5;}',
      'vec3 ta(vec2 p){return texture2D(A,cov(p,IA)).rgb;}vec3 tb(vec2 p){return texture2D(B,cov(p,IB)).rgb;}',
      'void main(){vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);float U=min(R.y,R.x*1.6);float ln=L;',
      // dropping in a new load: a ragged edge of lumps instead of steel
      ' if(M<.5)ln+=(n1(p.x/U*9.)+.5*n1(p.x/U*31.)-.75)*U*.12;',
      ' float d=(p.y-ln)/U;vec3 c;',
      ' if(d<0.){c=ta(p);c*=mix(.72,1.,smoothstep(0.,.16,-d));}else{',
      '  c=tb(p)*mix(.3,1.,smoothstep(0.,.42,d));',
      '  for(int k=0;k<3;k++){float s=U*(k==0?.030:k==1?.018:.011),rng=k==0?.13:k==1?.3:.52;float fk=float(k);',
      '   vec2 q=vec2(p.x+fk*13.,p.y-L*(1.6+fk*.35));q.y+=h(vec2(floor(q.x/s),fk))*s*9.;vec2 g=floor(q/s);float r=h(g+fk*17.);',
      '   vec2 o=vec2(h(g+3.1),h(g+9.7))*.44+.28;float rad=(.16+.26*h(g+5.3))*(1.-.35*fk/2.);',
      '   vec2 e=q/s-g-o;float ang=h(g+1.9)*3.14;e=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*e;e.y*=1.35;',
      '   float keep=step(pow(clamp(d/rng,0.,1.),.55),r)*step(d,rng);float m=keep*smoothstep(rad,rad*.72,length(e));',
      '   vec2 src=vec2((g.x+o.x)*s-fk*13.,ln-U*(.04+.2*h(g+21.)))+e*s*.9;c=mix(c,ta(src)*(1.08-e.y/rad*.45),m);}}',
      // the screen deck seen side-on: round wires with one wire weaving between them
      ' if(M>.5){float w=U*.062,x=p.x/w,y=(p.y-L)/w;c*=mix(1.,.45,smoothstep(1.1,.0,abs(y-.25)));',
      '  float wy=cos(3.14159*x)*.3,sl=-sin(3.14159*x)*.94;float dw=(y-wy)/sqrt(1.+sl*sl);float fx=fract(x+.5)-.5;float dc=length(vec2(fx,y));',
      '  vec3 st=vec3(.55,.62,.61);float tw=.115;if(abs(dw)<tw){float z=sqrt(1.-dw*dw/(tw*tw));c=st*(.16+.55*z+.75*pow(max(0.,z*.8-dw/tw*.6),6.));}',
      '  if(dc<.185){float z=sqrt(1.-dc*dc/.0343);c=st*(.12+.42*z+.85*pow(max(0.,dot(vec3(fx,y,0.)/.185,vec3(-.35,-.62,0.))+z*.7),7.));}}',
      ' float v=smoothstep(1.,.35,length((p/R-.5)*vec2(1.1,1.2)));gl_FragColor=vec4(c*mix(.52,.86,v),1.);}'].join('\n');
    function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
    var pr, un = {};
    try {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ['A', 'B', 'R', 'IA', 'IB', 'L', 'M'].forEach(function (k) { un[k] = gl.getUniformLocation(pr, k); });
    } catch (x) { return; }
    var N = tp.length, px = matchMedia('(max-width:820px),(max-height:500px)').matches ? 800 : 1120, raf2 = 0, ready = false;
    function tex(name) {
      return new Promise(function (ok, no) {
        var im = new Image(); im.onerror = no; im.onload = function () {
          try {
            var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
            [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
            ok({ t: t, w: im.naturalWidth, h: im.naturalHeight });
          } catch (x) { no(x); }
        };
        im.src = 'assets/img/' + name + '-' + px + '.webp';
      });
    }
    function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
    var sets = [];
    function draw2() {
      raf2 = 0; if (!ready) return;
      var H = tstage.offsetHeight, W = tstage.clientWidth, box = turn.getBoundingClientRect();
      if (box.bottom < -50 || box.top > innerHeight + 50) return;
      var r = Math.min(devicePixelRatio || 1, 1.5), cw = Math.round(W * r), ch = Math.round(H * r);
      if (cvs.width !== cw || cvs.height !== ch) { off.width = cvs.width = cw; off.height = cvs.height = ch; gl.viewport(0, 0, cw, ch); }
      var g = clamp(-box.top / (turn.offsetHeight - H), 0, 1) * (N - .22), i = Math.min(N - 1, Math.floor(g)), t = g - i;
      var over = .09, l, up = 1, a = i, z = i; // l runs from below the frame (all raw) to above it (all product)
      if (t < .78 || i === N - 1) l = 1 + over - ease((t - .1) / .5) * (1 + 2 * over);
      else { up = 0; a = i + 1; l = -over + ease((t - .78) / .22) * (1 + 2 * over); }
      var y = l * H;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sets[a][0].t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sets[z][1].t);
      gl.uniform1i(un.A, 0); gl.uniform1i(un.B, 1); gl.uniform2f(un.R, cw, ch); gl.uniform2f(un.IA, sets[a][0].w, sets[a][0].h); gl.uniform2f(un.IB, sets[z][1].w, sets[z][1].h);
      gl.uniform1f(un.L, y * r); gl.uniform1f(un.M, up); gl.drawArrays(gl.TRIANGLES, 0, 3); c2.drawImage(off, 0, 0);
      tp.forEach(function (p, k) {
        $('.t-in', p).style.clipPath = k === a ? 'inset(0 0 ' + Math.max(0, H - y) + 'px 0)' : 'inset(0 0 100% 0)';
        $('.t-out', p).style.clipPath = k === z ? 'inset(' + Math.max(0, y) + 'px 0 0 0)' : 'inset(100% 0 0 0)';
        p.classList.toggle('act', k === z && l < .45);
      });
    }
    function ask() { if (!raf2) raf2 = requestAnimationFrame(draw2); }
    new IntersectionObserver(function (e, ob) {
      if (!e[0].isIntersecting) return; ob.disconnect();
      Promise.all(tp.map(function (p) { return Promise.all([tex(p.dataset.in), tex(p.dataset.out)]); })).then(function (s) {
        // Switch before the reader arrives, and hold their place if they're already past it
        var after = turn.getBoundingClientRect().bottom < 0, h0 = root.scrollHeight;
        sets = s; ready = true; tstage.insertBefore(cvs, tstage.firstChild); turn.classList.add('on'); turn.style.setProperty('--n', N);
        if (after) scrollBy({ top: root.scrollHeight - h0, behavior: 'instant' });
        draw2(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
      }).catch(function () {}); // the plain before-and-after pictures stay
    }, { rootMargin: '250% 0px' }).observe(turn);
    off.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ready = false; turn.classList.remove('on'); cvs.remove(); tp.forEach(function (p) { $('.t-in', p).style.clipPath = $('.t-out', p).style.clipPath = ''; }); });
  })();

  function bads(scope) {
    var first = null;
    $$('.bad-f,.yn.err', scope).forEach(function (n) { n.classList.remove('bad-f', 'err'); });
    $$('[required]', scope).forEach(function (el) {
      if (el.disabled) return; var ok = true, mark = el;
      if (el.type === 'radio') { ok = !!$('input[name="' + el.name + '"]:checked', scope); mark = el.closest('.yn'); if (!ok) mark.classList.add('err'); }
      else if (el.type === 'checkbox') { ok = el.checked; mark = el.closest('.confirm'); if (!ok) mark.classList.add('bad-f'); }
      else { ok = el.checkValidity() && el.value.trim() !== ''; if (!ok) el.classList.add('bad-f'); }
      el.setAttribute('aria-invalid', !ok); if (!ok && !first) first = el;
    });
    $$('[data-one]', scope).forEach(function (g) { if (!$('input:checked', g)) { $$('.opt', g).forEach(function (o) { o.classList.add('bad-f'); }); first = first || $('input', g); } });
    return first;
  }
  function say(el, t, bad) { el.textContent = t; el.className = 'status' + (bad ? ' bad' : ''); }
  function see(el) { el.focus({ preventScroll: true }); (el.closest('.fld,.yn,.confirm,.opts') || el).scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); }

  /* Foam checker */
  var ck = $('.checker');
  if (ck) {
    var pages = $$('.ck', ck);
    var go = function (n) { pages.forEach(function (p, i) { p.classList.toggle('on', i === n); }); $$('.status', ck).forEach(function (s) { s.textContent = ''; }); var h = $('h3', pages[n]); h.tabIndex = -1; h.focus({ preventScroll: true }); if (ck.getBoundingClientRect().top < 0) ck.scrollIntoView({ block: 'start' }); };
    var ans = function (n) { var r = $('[name=' + n + ']:checked', ck); return r && r.value; };
    var verdict = function () {
      var m = $$('[name=ck_mat]:checked', ck).map(function (i) { return i.value; }), no = [], fix = [];
      function box(c, h, p, a) { return '<div class="verdict ' + c + '"><h3>' + h + '</h3>' + p + '</div><div class="acts">' + a + '</div>'; }
      var call = '<a class="btn" href="tel:+61427888222">Call 0427 888 222</a>';
      if (ans('ck_food') === 'Yes') no.push('Foam that has held fish, meat or other food can’t be recycled here.');
      if (ans('ck_white') === 'No') no.push('We take white polystyrene only. Coloured foam can’t go through with it.');
      if (m.indexOf('Foil-backed insulation') > -1) no.push('Insulation with foil on it can’t be recycled here.');
      if (m.indexOf('Loose fill or packing peanuts') > -1) no.push('We don’t take loose fill or packing peanuts.');
      if (no.length) return box('no', no.length > 1 || m.length < 2 ? 'Not this foam' : 'Not all of it', '<ul>' + no.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><p>Got clean white packaging foam as well? Keep it apart and we can take that.</p>', '<a class="btn line" href="what-we-take.html">See what we take</a>');
      if (m.indexOf('Something else') > -1) return box('', 'Send us a photo', '<p>There are a few foams that look like polystyrene and aren’t. A photo is enough for us to tell you.</p>', call + '<a class="btn line" href="book.html">Send the details</a>');
      if (ans('ck_dry') === 'No') fix.push('Keep it dry, or let it dry out first.');
      if (ans('ck_tape') === 'Yes') fix.push('Take off the tape, cardboard and plastic film.');
      var q = 'book.html?' + new URLSearchParams({ m: m.join(', ') });
      if (fix.length) return box('', 'Nearly. Do this first', '<ul>' + fix.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><p>Then it’s one for us.</p>', '<a class="btn" href="' + q + '">Get a price</a>');
      return box('yes', 'Yes, we’ll take it', '<p>Clean, dry, white polystyrene is what the plant runs on. Tell us how much you have and how often.</p>', '<a class="btn" href="' + q + '">Get a price</a>');
    };
    ck.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-to2')) { if (!$('[name=ck_mat]:checked', ck)) { $('.status', pages[0]).textContent = 'Pick at least one.'; return; } go(1); }
      else if (b.hasAttribute('data-to3')) { if (['ck_white', 'ck_dry', 'ck_food', 'ck_tape'].some(function (n) { return !ans(n); })) { $('.status', pages[1]).textContent = 'Answer every question.'; return; } $('[data-verdict]', ck).innerHTML = verdict(); go(2); }
      else if (b.hasAttribute('data-back')) go(0);
      else if (b.hasAttribute('data-again')) { $$('input', ck).forEach(function (i) { i.checked = false; }); go(0); }
    });
  }

  /* What foam costs you now: straight arithmetic on the visitor's own figures */
  var calc = $('.calc');
  if (calc) {
    var f = ['size', 'lifts', 'price', 'share'].map(function (n) { return $('#c-' + n); });
    var sum = function () {
      var v = f.map(function (i) { return Math.max(0, parseFloat(i.value) || 0); }), cost = v[1] * v[2] * 52 * v[3] / 100, vol = v[0] * v[1] * 52 * v[3] / 100;
      $('#c-share-out').textContent = v[3] + '%';
      $('#c-cost').textContent = '$' + Math.round(cost).toLocaleString('en-AU');
      $('#c-vol').textContent = 'That’s about ' + Math.round(vol).toLocaleString('en-AU') + ' m³ of foam.';
      calc.style.setProperty('--w', clamp(56 + Math.log(1 + vol) * 17, 56, 170) + 'px'); calc.style.setProperty('--h', (8 + v[3] * .6) + 'px');
      $('#c-use').href = 'book.html?' + new URLSearchParams({ qty: 'About ' + Math.round(vol) + ' m³ a year', now: v[0] + ' m³ bin, ' + v[1] + ' lifts a week at $' + v[2] + ' a lift, about ' + v[3] + '% foam' });
    };
    f.forEach(function (i) { i.addEventListener('input', sum); }); sum();
  }

  /* Enquiry: opens a finished email in the visitor's own mail app, and shows the text to copy if none opens */
  var form = $('#enquiry');
  if (form) {
    var need = qs.get('need'), r = need && $('[data-need="' + need + '"]', form); if (r) r.checked = true;
    if (qs.get('qty')) $('#q-qty').value = qs.get('qty');
    if (qs.get('now')) $('#q-now').value = qs.get('now');
    if (qs.get('m')) $('#q-notes').value = 'Foam type: ' + qs.get('m') + '\n';
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var st = $('.status', form), b = bads(form);
      if (b) { say(st, 'Fill in the marked fields.', true); see(b); return; }
      say(st, '');
      var d = new FormData(form), lines = [];
      $$('[data-l]', form).forEach(function (x) { var v = (d.get(x.dataset.l) || '').trim(); if (v) lines.push(x.dataset.t + ': ' + v); });
      var body = lines.join('\n'), sub = 'Polystyrene: ' + d.get('need') + ', ' + d.get('company');
      var link = 'mailto:info@styro.com.au?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body);
      $('.sent').textContent = body; $('#mail').href = link; form.hidden = true;
      var done = $('#done'); done.classList.add('show'); var h = $('h2', done); h.tabIndex = -1; h.focus({ preventScroll: true }); done.scrollIntoView({ block: 'center' });
      location.href = link;
    });
    $('#copy').addEventListener('click', function () { var t = this; navigator.clipboard.writeText($('.sent').textContent).then(function () { t.textContent = 'Copied'; }).catch(function () { getSelection().selectAllChildren($('.sent')); }); });
    $('#edit').addEventListener('click', function () { $('#done').classList.remove('show'); form.hidden = false; form.scrollIntoView(); });
  }
})();
