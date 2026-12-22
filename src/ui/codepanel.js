// Code panel: types the real source of the current flower module, in step
// with the timeline. Section markers ("── grow", "── bloom", "── idle")
// decide which part of the file is typed during which phase.

const KW = new Set('const let var function return for of in if else export import from new class while this true false null undefined break continue'.split(' '));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TOKEN = /(\/\/.*$)|('(?:\\.|[^'\\])*'?|"(?:\\.|[^"\\])*"?|`(?:\\.|[^`\\])*`?)|(\b\d+(?:\.\d+)?(?:e-?\d+)?\b)|([A-Za-z_$][\w$]*)(\s*\()?|(=>|[-+*/%=<>!&|?:]+)|(\s+)|(.)/g;

export function highlight(line) {
  let out = '';
  TOKEN.lastIndex = 0;
  let m;
  while ((m = TOKEN.exec(line))) {
    if (m[1]) out += `<i class="c">${esc(m[1])}</i>`;
    else if (m[2]) out += `<i class="s">${esc(m[2])}</i>`;
    else if (m[3]) out += `<i class="n">${m[3]}</i>`;
    else if (m[4]) {
      const w = m[4];
      if (KW.has(w)) out += `<i class="k">${w}</i>`;
      else if (m[5]) out += `<i class="f">${w}</i>`;
      else if (/^[A-Z][A-Z0-9_]+$/.test(w) || w === 'PI' || w === 'TAU') out += `<i class="u">${w}</i>`;
      else if (/^[A-Z]/.test(w)) out += `<i class="t">${w}</i>`;
      else out += w;
      if (m[5]) out += esc(m[5]);
    } else if (m[6]) out += `<i class="o">${esc(m[6])}</i>`;
    else out += esc(m[0]);
    if (m[0] === '') TOKEN.lastIndex++;
  }
  return out;
}

export class CodePanel {
  constructor(root) {
    this.root = root;
    this.title = root.querySelector('.code-file');
    this.body = root.querySelector('.code-body');
    this.status = root.querySelector('.code-status');
  }

  setSource(name, src) {
    this.src = src.replace(/\r/g, '');
    this.lines = this.src.split('\n');
    this.title.textContent = `src/flowers/${name}`;
    const at = (key) => {
      const i = this.src.indexOf(key);
      if (i < 0) return -1;
      return this.src.lastIndexOf('\n', i) + 1;
    };
    const g = at('── grow'), bl = at('── bloom'), id = at('── idle');
    const total = this.src.length;
    // [char offset, T] knots: header + grow code during T 0..1, bloom during 1..2, idle after
    this.knots = [[0, 0], [g > 0 ? g : total * 0.1, 0.12], [bl > 0 ? bl : total * 0.6, 1], [id > 0 ? id : total * 0.9, 2], [total, 2.45]];
    this.body.innerHTML = '';
    this.shown = 0; // fully rendered lines
    this.typed = -1;
    this.cur = null;
  }

  charsAt(T) {
    const k = this.knots;
    for (let i = 1; i < k.length; i++) {
      if (T <= k[i][1]) {
        const f = (T - k[i - 1][1]) / (k[i][1] - k[i - 1][1]);
        return Math.floor(k[i - 1][0] + (k[i][0] - k[i - 1][0]) * Math.max(0, f));
      }
    }
    return this.src.length;
  }

  update(T, phaseLabel) {
    if (!this.src) return;
    if (phaseLabel !== this.lastLabel) {
      this.status.textContent = phaseLabel;
      this.lastLabel = phaseLabel;
    }
    const n = this.charsAt(T);
    if (n === this.typed) return;
    this.typed = n;
    // which line is the cursor on?
    let rem = n, line = 0;
    while (line < this.lines.length && rem > this.lines[line].length) {
      rem -= this.lines[line].length + 1;
      line++;
    }
    // after a jump, catch up over a few frames instead of all at once
    if (line - this.shown > 14) { line = this.shown + 14; rem = this.lines[line].length; this.typed = -1; }
    while (this.shown < line) {
      if (!this.cur) this.cur = this.addLine(this.shown);
      this.cur.code.innerHTML = highlight(this.lines[this.shown]) || ' ';
      this.cur.el.classList.remove('typing');
      this.cur = null;
      this.shown++;
    }
    if (line < this.lines.length) {
      if (!this.cur) this.cur = this.addLine(line);
      this.cur.code.innerHTML = highlight(this.lines[line].slice(0, Math.max(0, rem))) + '<b class="caret"></b>';
    }
    this.body.scrollTop = this.body.scrollHeight;
  }

  addLine(i) {
    const el = document.createElement('div');
    el.className = 'ln typing';
    el.innerHTML = `<span class="no">${i + 1}</span><span class="cd"></span>`;
    // wrapped lines continue under their own indentation
    const cd = el.lastChild, hang = this.lines[i].search(/\S|$/) + 2;
    cd.style.paddingLeft = `${hang}ch`; cd.style.textIndent = `-${hang}ch`;
    this.body.appendChild(el);
    return { el, code: el.lastChild };
  }
}
