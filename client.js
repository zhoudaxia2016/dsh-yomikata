window.__ModuleLoader__.load({
  id: 'dsh-yomikata',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useRef, useEffect, useMemo, useCallback } = React;

    // ---------------------------------------------------------------
    // Static labels (zh / en). The fence component has no locale seat;
    // this is the plugin's own dictionary keyed by the document's
    // translationLanguage (zh* -> zh, otherwise en).
    // ---------------------------------------------------------------
    const LABELS = {
      zh: {
        lang: 'zh-CN',
        words: '词汇',
        overview: '词汇表',
        back: '返回原文',
        showFurigana: '注音',
        translation: '译文',
        close: '关闭',
        pos: {
          noun: '名词', pronoun: '代词', numeral: '数词', verb: '动词',
          'i-adjective': 'い形容词', 'na-adjective': 'な形容词', adverb: '副词',
          particle: '助词', auxiliary: '助动词', conjunction: '接续词', interjection: '感叹词',
          determiner: '连体词', expression: '固定表达', affix: '接头/接尾词', other: '其他',
        },
        verbClass: { godan: '五段动词', ichidan: '一段动词', suru: 'サ变动词', kuru: 'カ变动词' },
        wordCount: (n) => `${n} 个词`,
        sentenceCount: (n) => `${n} 句`,
        loading: '正在解析 Yomikata 内容…',
        parseFailed: '无法解析 Yomikata 数据，已显示原始内容',
      },
      en: {
        lang: 'en',
        words: 'Words',
        overview: 'Vocabulary',
        back: 'Back to text',
        showFurigana: 'Furigana',
        translation: 'Translation',
        close: 'Close',
        pos: {
          noun: 'noun', pronoun: 'pronoun', numeral: 'numeral', verb: 'verb',
          'i-adjective': 'i-adjective', 'na-adjective': 'na-adjective', adverb: 'adverb',
          particle: 'particle', auxiliary: 'auxiliary', conjunction: 'conjunction', interjection: 'interjection',
          determiner: 'determiner', expression: 'expression', affix: 'affix', other: 'other',
        },
        verbClass: { godan: 'godan verb', ichidan: 'ichidan verb', suru: 'suru verb', kuru: 'kuru verb' },
        wordCount: (n) => `${n} words`,
        sentenceCount: (n) => `${n} sentences`,
        loading: 'Parsing Yomikata content…',
        parseFailed: 'Could not parse Yomikata data; showing the original content',
      },
    };
    const labelsFor = (lang) => (String(lang || '').toLowerCase().startsWith('zh') ? LABELS.zh : LABELS.en);

    // ---------------------------------------------------------------
    // Styles (theme tokens only)
    // ---------------------------------------------------------------
    // BEGIN YOMIKATA_CSS (generated from styles.css by build-css.mjs; do not edit here)
    const CSS = `.yk-root{font-family:inherit;color:var(--dsw-alias-label-primary);font-size:var(--dsh-content-font-size,14px);line-height:calc(26px + var(--dsh-content-font-delta,0px));margin:0}
.yk-card{position:relative;margin:16px 0;background:var(--dsw-alias-markdown-code-block);border:none;border-radius:var(--dsw-radius-lg);padding:14px 16px 12px;overflow:visible}
.yk-head{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}
.yk-title-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.yk-title{font-size:17px;font-weight:600;line-height:1.4;color:var(--dsw-alias-state-business-primary);margin:0}
.yk-badge{flex:0 0 auto;font-size:11px;line-height:1;padding:3px 7px;border-radius:6px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,var(--dsw-alias-border-l1));color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 16%,transparent);text-transform:uppercase;letter-spacing:.04em;font-weight:600}
.yk-badge.is-level{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 14%,transparent)}
.yk-summary{margin:0;font-size:13px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.yk-toolbar{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.yk-btn{appearance:none;-webkit-appearance:none;cursor:pointer;font:inherit;font-size:12px;line-height:1.4;padding:4px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-primary);display:inline-flex;align-items:center;gap:6px;transition:background .12s,color .12s,border-color .12s}
.yk-btn:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent);border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary)}
.yk-btn[aria-pressed="true"]{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 24%,transparent);border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary);font-weight:600}
.yk-btn:focus-visible,.yk-word:focus-visible,.yk-row:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.yk-body{display:flex;flex-direction:column;gap:10px}
.yk-para{display:flex;flex-direction:column;gap:10px}
.yk-para + .yk-para{border-top:1px solid var(--dsw-alias-border-l1);padding-top:10px}
.yk-sent{padding:8px 10px 8px 12px;border-left:2px solid var(--dsw-alias-border-l1);border-radius:2px 8px 8px 2px;transition:background .12s,border-color .12s}
.yk-sent:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 8%,transparent)}
.yk-sent.is-active{border-left-color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent)}
.yk-text{display:block;line-height:2.1;letter-spacing:.02em;word-break:break-word}
.yk-word{appearance:none;-webkit-appearance:none;background:transparent;border:none;border-bottom:1px solid transparent;padding:0 1px;margin:0 0 0 1px;font:inherit;color:inherit;cursor:pointer;border-radius:3px;position:relative;line-height:1.35;white-space:nowrap;transition:background .1s,color .1s,border-color .1s}
.yk-word:hover,.yk-word.is-active{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 22%,transparent);border-bottom-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary)}
.yk-word ruby{ruby-align:center;ruby-position:over}
.yk-word rt{font-size:max(11px,.78em);line-height:1.1;letter-spacing:0;color:var(--dsw-alias-state-business-primary);font-weight:500}
.yk-root.no-furigana rt{display:none}
.yk-punct{color:var(--dsw-alias-label-secondary)}
.yk-other{white-space:pre-wrap}
.yk-trans{margin-top:4px;font-size:13px;line-height:1.6;color:var(--dsw-alias-state-success-primary);font-weight:500}
.yk-grammar{margin-top:6px;display:flex;flex-direction:column;gap:2px}
.yk-grammar-item{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary)}
.yk-grammar-item b{color:var(--dsw-alias-state-warn-primary);font-weight:600;margin-right:4px}

/* word lookup popover */
.yk-pop{position:absolute;z-index:40;min-width:200px;max-width:min(320px,calc(100vw - 24px));background:var(--dsw-alias-bg-overlay);border:1px solid color-mix(in srgb,var(--dsw-alias-state-business-primary) 55%,var(--dsw-alias-border-l2));border-radius:10px;box-shadow:0 8px 24px color-mix(in srgb,var(--dsw-alias-label-primary) 28%,transparent);padding:10px 12px;font-size:13px;line-height:1.55;color:var(--dsw-alias-label-primary);pointer-events:auto}
.yk-pop-head{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding-right:26px}
.yk-pop-lemma{font-size:16px;font-weight:600;color:var(--dsw-alias-state-business-primary)}
.yk-pop-reading{font-size:12px;color:var(--dsw-alias-label-secondary)}
.yk-pop-pos{font-size:11px;color:var(--dsw-alias-label-secondary);margin-left:auto}
.yk-pop-inf{font-size:12px;color:var(--dsw-alias-state-business-primary);margin-top:2px}
.yk-pop-meaning{margin-top:6px;font-weight:600;color:var(--dsw-alias-state-success-primary)}
.yk-pop-note{margin-top:6px;font-size:12px;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1);padding-top:6px}
.yk-pop-close{position:absolute;top:4px;right:6px;appearance:none;background:transparent;border:none;color:var(--dsw-alias-label-tertiary);font-size:14px;cursor:pointer;line-height:1;padding:4px}
.yk-pop-close:hover{color:var(--dsw-alias-label-primary)}

/* vocabulary overview */
.yk-vocab{display:flex;flex-direction:column;gap:2px}
.yk-vocab-group{margin-top:10px;font-size:12px;color:var(--dsw-alias-state-business-primary);letter-spacing:.06em;text-transform:uppercase;font-weight:600}
.yk-row{appearance:none;-webkit-appearance:none;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) minmax(0,1.8fr) auto;gap:12px;align-items:baseline;width:100%;text-align:left;background:transparent;border:none;border-bottom:1px solid var(--dsw-alias-border-l1);padding:6px 4px;cursor:pointer;font:inherit;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;border-radius:0}
.yk-row:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 14%,transparent)}
.yk-row-lemma{font-weight:500}
.yk-row-reading{font-size:12px;color:var(--dsw-alias-label-secondary)}
.yk-row-reading small{display:block;font-size:12px;color:var(--dsw-alias-label-secondary)}
.yk-row-meaning{color:var(--dsw-alias-label-primary);font-weight:400}
.yk-row-pos{font-size:11px;color:var(--dsw-alias-label-secondary);justify-self:end;white-space:nowrap}
.yk-foot{margin-top:10px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.yk-streaming{display:flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:var(--dsw-alias-label-secondary)}

/* fallback */
.yk-fallback{border:1px solid var(--dsw-alias-state-warn-secondary);background:var(--dsw-alias-state-warn-tertiary);border-radius:10px;padding:10px 12px;font-size:13px;color:var(--dsw-alias-label-primary)}
.yk-fallback summary{cursor:pointer;color:var(--dsw-alias-state-warn-primary)}
.yk-fallback pre{margin:8px 0 0;font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary);max-height:240px;overflow:auto}

/* streaming / loading */
.yk-loading{display:flex;align-items:center;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;color:var(--dsw-alias-label-secondary);font-size:13px}
.yk-loading-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-business-primary);animation:yk-pulse 1.2s ease-in-out infinite}
@keyframes yk-pulse{0%,100%{opacity:.25}50%{opacity:1}}

@media (max-width:480px){
  .yk-card{padding:12px 12px 10px}
  .yk-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1.4fr)}
  .yk-row-pos{display:none}
  .yk-text{line-height:2.2}
  .yk-pop{max-width:calc(100vw - 16px)}
}
.yk-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);border:0}
`;
    // END YOMIKATA_CSS

    // ---------------------------------------------------------------
    // Validation: accept the Yomikata v1 document, otherwise return
    // null so the component falls back to raw/replay states.
    // ---------------------------------------------------------------
    function validateDoc(doc, allowMissingWords = false) {
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return null;
      if (doc.schemaVersion !== 1) return null;
      if (!Array.isArray(doc.paragraphs) || !doc.paragraphs.length) return null;
      const words = new Map();
      if (!Array.isArray(doc.words)) return null;
      for (const w of doc.words) {
        if (!w || typeof w.id !== 'string' || typeof w.lemma !== 'string') return null;
        words.set(w.id, {
          id: w.id, lemma: w.lemma, reading: typeof w.reading === 'string' ? w.reading : '',
          pos: typeof w.pos === 'string' ? w.pos : 'other', verbClass: w.verbClass || undefined,
          meaning: typeof w.meaning === 'string' ? w.meaning : '', notes: typeof w.notes === 'string' ? w.notes : undefined,
        });
      }
      const sentences = [];
      const paragraphs = [];
      let sid = 0;
      for (const p of doc.paragraphs) {
        if (!p || !Array.isArray(p.sentences) || !p.sentences.length) return null;
        const paragraph = [];
        for (const s of p.sentences) {
          sid += 1;
          if (!s || typeof s.text !== 'string' || !Array.isArray(s.tokens)) return null;
          const tokens = [];
          for (const t of s.tokens) {
            if (!t || typeof t.type !== 'string' || typeof t.text !== 'string') return null;
            if (t.type === 'word') {
              const word = words.get(t.wordId) || (allowMissingWords ? {
                id: typeof t.wordId === 'string' ? t.wordId : '',
                lemma: t.text, reading: '', pos: 'other', meaning: '',
              } : null);
              if (!word || !t.text) return null;
              const ruby = Array.isArray(t.ruby) ? t.ruby
                .filter(r => r && typeof r.text === 'string' && r.text)
                .map(r => ({ text: r.text, reading: typeof r.reading === 'string' && r.reading ? r.reading : undefined }))
                : undefined;
              tokens.push({
                type: 'word', text: t.text, word,
                ruby: ruby && ruby.length && ruby.map(r => r.text).join('') === t.text ? ruby : undefined,
                inflection: typeof t.inflection === 'string' && t.inflection ? t.inflection : undefined,
              });
            } else if (t.type === 'punctuation') {
              tokens.push({ type: 'punctuation', text: t.text });
            } else {
              tokens.push({ type: 'other', text: t.text });
            }
          }
          const sentence = {
            id: typeof s.id === 'string' ? s.id : `s${sid}`,
            text: s.text, tokens,
            translation: typeof s.translation === 'string' ? s.translation : undefined,
            grammar: Array.isArray(s.grammar) ? s.grammar
              .filter(g => g && typeof g.pattern === 'string' && typeof g.explanation === 'string')
              .slice(0, 3) : undefined,
          };
          paragraph.push(sentence);
          sentences.push(sentence);
        }
        paragraphs.push(paragraph);
      }
      if (!sid) return null;
      return {
        schemaVersion: 1,
        language: typeof doc.translationLanguage === 'string' ? doc.translationLanguage : 'zh-CN',
        title: typeof doc.title === 'string' ? doc.title : '',
        level: typeof doc.level === 'string' ? doc.level : undefined,
        summary: typeof doc.summary === 'string' ? doc.summary : undefined,
        paragraphs,
        sentences,
        words: [...words.values()],
      };
    }

    // ---------------------------------------------------------------
    // Streaming: while the fence body is still growing, recover every
    // complete sentence (and word entry) already present in the prefix.
    // ---------------------------------------------------------------
    function skipJsonSpace(text, i) {
      while (i < text.length && (text[i] === ' ' || text[i] === '\n' || text[i] === '\r' || text[i] === '\t')) i += 1;
      return i;
    }

    function readJsonString(text, start) {
      let i = start + 1;
      while (i < text.length) {
        const ch = text[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '"') {
          try { return { value: JSON.parse(text.slice(start, i + 1)), complete: true }; }
          catch (e) { return { value: undefined, complete: false }; }
        }
        i += 1;
      }
      return { value: undefined, complete: false };
    }

    function balancedObjectEnd(text, start) {
      let depth = 0, inString = false, escaped = false;
      for (let i = start; i < text.length; i += 1) {
        const ch = text[i];
        if (inString) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === '"') inString = false;
          continue;
        }
        if (ch === '"') { inString = true; continue; }
        if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) return i + 1;
        }
      }
      return -1;
    }

    function readCompleteObjects(text, arrayStart) {
      const out = [];
      let i = skipJsonSpace(text, arrayStart + 1);
      while (i < text.length && text[i] !== ']') {
        if (text[i] !== '{') break;
        const end = balancedObjectEnd(text, i);
        if (end === -1) break;
        try {
          const obj = JSON.parse(text.slice(i, end));
          if (!obj || typeof obj !== 'object') break;
          out.push(obj);
        } catch (e) { break; }
        i = skipJsonSpace(text, end);
        if (text[i] === ',') { i = skipJsonSpace(text, i + 1); continue; }
        break;
      }
      return out;
    }

    function findKeyArrayStart(text, key) {
      const needle = JSON.stringify(key);
      let from = 0;
      while (from < text.length) {
        const idx = text.indexOf(needle, from);
        if (idx === -1) return -1;
        let i = skipJsonSpace(text, idx + needle.length);
        if (text[i] === ':') {
          i = skipJsonSpace(text, i + 1);
          if (text[i] === '[') return i;
        }
        from = idx + needle.length;
      }
      return -1;
    }

    function extractStringField(text, key) {
      const needle = JSON.stringify(key);
      let from = 0;
      while (from < text.length) {
        const idx = text.indexOf(needle, from);
        if (idx === -1) return undefined;
        let i = skipJsonSpace(text, idx + needle.length);
        if (text[i] === ':') {
          i = skipJsonSpace(text, i + 1);
          if (text[i] === '"') {
            const parsed = readJsonString(text, i);
            return parsed.complete ? parsed.value : undefined;
          }
          return undefined;
        }
        from = idx + needle.length;
      }
      return undefined;
    }

    function parseStreamingDoc(code) {
      if (!code || code.indexOf('{') === -1) return null;
      const version = /"schemaVersion"\s*:\s*(\d+)/.exec(code);
      if (version && Number(version[1]) !== 1) return null;
      const rawParagraphs = [];
      let from = 0;
      while (from < code.length) {
        const idx = code.indexOf('"sentences"', from);
        if (idx === -1) break;
        let i = skipJsonSpace(code, idx + '"sentences"'.length);
        if (code[i] === ':') {
          i = skipJsonSpace(code, i + 1);
          if (code[i] === '[') {
            const sentences = readCompleteObjects(code, i);
            if (sentences.length) rawParagraphs.push({ sentences });
          }
        }
        from = idx + '"sentences"'.length;
      }
      if (!rawParagraphs.length) return null;
      const wordsStart = findKeyArrayStart(code, 'words');
      const words = wordsStart === -1 ? [] : readCompleteObjects(code, wordsStart);
      return validateDoc({
        schemaVersion: 1,
        translationLanguage: extractStringField(code, 'translationLanguage') || 'zh-CN',
        title: extractStringField(code, 'title') || '',
        level: extractStringField(code, 'level'),
        summary: extractStringField(code, 'summary'),
        paragraphs: rawParagraphs,
        words,
      }, true);
    }

    // ---------------------------------------------------------------
    // Components
    // ---------------------------------------------------------------
    function RubyToken({ token }) {
      if (token.type === 'punctuation') return h('span', { className: 'yk-punct' }, token.text);
      if (token.type === 'other') return h('span', { className: 'yk-other' }, token.text);
      return null;
    }

    function WordButton({ token, active, locked, popoverId, onHover, onLock, onFocus, onBlur }) {
      const ref = useRef(null);
      const handleEnter = useCallback(() => {
        onHover(ref.current);
      }, [onHover]);
      const handleFocus = useCallback(() => {
        if (ref.current) onFocus(ref.current);
      }, [onFocus]);
      const handleClick = useCallback((e) => {
        e.stopPropagation();
        onLock(ref.current, token);
      }, [onLock, token]);
      const className = 'yk-word' + (active ? ' is-active' : '') + (locked ? ' is-locked' : '');
      let content;
      if (token.ruby) {
        content = h('ruby', null,
          token.ruby.map((seg, i) => seg.reading
            ? h(React.Fragment, { key: i }, seg.text, h('rt', null, seg.reading))
            : h(React.Fragment, { key: i }, seg.text)));
      } else {
        content = token.text;
      }
      const ariaLabel = token.text
        + (token.word.lemma && token.word.lemma !== token.text ? `，${token.word.lemma}` : '')
        + (token.inflection ? `，${token.inflection}` : '');
      return h('button', {
        ref, type: 'button', className,
        'data-word-id': token.word.id,
        'aria-label': ariaLabel,
        'aria-controls': active ? popoverId : undefined,
        'aria-haspopup': 'dialog',
        'aria-expanded': !!locked,
        onMouseEnter: handleEnter,
        onMouseLeave: () => onHover(null),
        onFocus: handleFocus,
        onBlur: onBlur,
        onClick: handleClick,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (ref.current) onLock(ref.current, token); } },
      }, content);
    }

    function WordPopover({ info, labelSet, onClose, roomRef, popoverId, onKeepHover, onLeaveHover }) {
      const popRef = useRef(null);
      const [style, setStyle] = useState(null);
      useEffect(() => {
        const room = roomRef.current;
        const pop = popRef.current;
        if (!room || !pop || !info) return;
        const place = () => {
          const rr = room.getBoundingClientRect();
          const pr = pop.getBoundingClientRect();
          const ar = info.anchor.getBoundingClientRect();
          const pad = 8;
          const vw = window.innerWidth, vh = window.innerHeight;
          // Clamp in viewport coordinates, then convert to card-local for `left`/`top`.
          let viewLeft = ar.left + (ar.width - pr.width) / 2;
          viewLeft = Math.max(pad, Math.min(viewLeft, vw - pr.width - pad));
          const left = viewLeft - rr.left;
          let top = ar.bottom - rr.top + 6;
          if (ar.bottom + 6 + pr.height > vh - pad) top = ar.top - rr.top - pr.height - 6;
          top = Math.max(pad - rr.top, Math.min(top, vh - pad - pr.height - rr.top));
          setStyle({ left: Math.round(left), top: Math.round(top), position: 'absolute' });
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
      }, [info, roomRef]);
      const word = info.token.word;
      const posLabel = labelSet.pos[word.pos] || word.pos;
      const verbLabel = word.verbClass ? (labelSet.verbClass[word.verbClass] || word.verbClass) : '';
      return h('div', { ref: popRef, id: popoverId, className: 'yk-pop', role: 'dialog', 'aria-label': word.lemma, style: style || { left: 0, top: 0, visibility: 'hidden' }, onClick: (e) => e.stopPropagation(), onMouseEnter: onKeepHover, onMouseLeave: onLeaveHover },
        h('button', { type: 'button', className: 'yk-pop-close', onClick: onClose, 'aria-label': labelSet.close }, '×'),
        h('div', { className: 'yk-pop-head' },
          h('span', { className: 'yk-pop-lemma', lang: 'ja' }, word.lemma),
          word.reading && word.reading !== word.lemma ? h('span', { className: 'yk-pop-reading', lang: 'ja' }, word.reading) : null,
          h('span', { className: 'yk-pop-pos', lang: labelSet.lang }, posLabel + (verbLabel ? ' · ' + verbLabel : ''))),
        info.token.inflection ? h('div', { className: 'yk-pop-inf' }, info.token.inflection) : null,
        word.meaning ? h('div', { className: 'yk-pop-meaning' }, word.meaning) : null,
        word.notes ? h('div', { className: 'yk-pop-note' }, word.notes) : null);
    }

    function SentenceRow({ sentence, popoverId, labelSet, activeSentence, onHover, onFocus, onLock, onBlur, locked, activeAnchor, showTranslation }) {
      const active = activeSentence === sentence.id;
      return h('div', { className: 'yk-sent' + (active ? ' is-active' : ''), 'data-sentence-id': sentence.id },
        h('span', { className: 'yk-text', lang: 'ja' },
          sentence.tokens.map((t, i) => {
            if (t.type === 'word') {
              const isActive = !!activeAnchor && activeAnchor.token === t && activeAnchor.sentenceId === sentence.id;
              return h(WordButton, {
                key: i, token: t, active: isActive, locked: locked && isActive, popoverId,
                onHover: (el) => onHover(el, t, sentence.id),
                onFocus: (el) => onFocus(el, t, sentence.id),
                onBlur: () => onBlur(t, sentence.id),
                onLock: (el, tok) => onLock(el, tok, sentence.id),
              });
            }
            return h(RubyToken, { key: i, token: t });
          })),
        sentence.translation && showTranslation ? h('div', { className: 'yk-trans' }, sentence.translation) : null,
        sentence.grammar && sentence.grammar.length && showTranslation
          ? h('div', { className: 'yk-grammar' },
              sentence.grammar.map((g, i) => h('div', { key: i, className: 'yk-grammar-item' },
                h('b', { lang: 'ja' }, g.pattern), g.explanation)))
          : null);
    }

    function VocabRow({ word, labelSet, onPick }) {
      const posLabel = labelSet.pos[word.pos] || word.pos;
      return h('button', { type: 'button', className: 'yk-row', onClick: () => onPick(word) },
        h('span', { className: 'yk-row-lemma', lang: 'ja' }, word.lemma),
        h('span', { className: 'yk-row-reading' },
          h('span', { lang: 'ja' }, word.reading),
          word.notes ? h('small', null, word.notes) : null),
        h('span', { className: 'yk-row-meaning' }, word.meaning),
        h('span', { className: 'yk-row-pos', lang: labelSet.lang }, posLabel + (word.verbClass ? ' · ' + (labelSet.verbClass[word.verbClass] || word.verbClass) : '')));
    }

    function YomikataView({ doc, labelSet, streaming }) {
      const [showFurigana, setShowFurigana] = useState(true);
      const [showTranslation, setShowTranslation] = useState(true);
      const [tab, setTab] = useState('read');
      const [hoverInfo, setHoverInfo] = useState(null);
      const [lockedInfo, setLockedInfo] = useState(null);
      const [focusInfo, setFocusInfo] = useState(null);
      const [pendingWord, setPendingWord] = useState(null);
      const roomRef = useRef(null);
      const hideTimer = useRef(null);
      const popoverId = React.useId();
      const activeInfo = lockedInfo || focusInfo || hoverInfo;
      const activeSentence = activeInfo ? activeInfo.sentenceId : null;
      const cancelHoverHide = useCallback(() => {
        if (hideTimer.current !== null) { clearTimeout(hideTimer.current); hideTimer.current = null; }
      }, []);
      const scheduleHoverHide = useCallback(() => {
        if (hideTimer.current !== null) clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => { hideTimer.current = null; setHoverInfo(null); }, 220);
      }, []);

      // Drop stale anchors and popovers when the document instance changes.
      useEffect(() => {
        cancelHoverHide();
        setHoverInfo(null); setLockedInfo(null); setFocusInfo(null);
      }, [doc, cancelHoverHide]);

      useEffect(() => () => { if (hideTimer.current !== null) clearTimeout(hideTimer.current); }, []);

      useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') { cancelHoverHide(); setLockedInfo(null); setFocusInfo(null); setHoverInfo(null); } };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
      }, [cancelHoverHide]);

      useEffect(() => {
        const onDown = (e) => {
          if (!lockedInfo) return;
          const room = roomRef.current;
          if (room && room.querySelector('.yk-pop')?.contains(e.target)) return;
          if (e.target && e.target.closest && e.target.closest('.yk-word')) return;
          setLockedInfo(null);
        };
        document.addEventListener('pointerdown', onDown);
        return () => document.removeEventListener('pointerdown', onDown);
      }, [lockedInfo]);

      // A vocabulary row jumps to the word's first occurrence and opens its card.
      useEffect(() => {
        if (!pendingWord || tab !== 'read') return;
        const room = roomRef.current;
        if (!room) { setPendingWord(null); return; }
        const btn = [...room.querySelectorAll('[data-word-id]')]
          .find(el => el.getAttribute('data-word-id') === pendingWord.wordId);
        if (btn) {
          if (btn.scrollIntoView) btn.scrollIntoView({ block: 'center' });
          btn.focus({ preventScroll: true });
          setLockedInfo({ anchor: btn, token: pendingWord.token, sentenceId: pendingWord.sentenceId });
          setFocusInfo(null);
        }
        setPendingWord(null);
      }, [pendingWord, tab]);

      const onHover = useCallback((el, token, sentenceId) => {
        if (!el) { scheduleHoverHide(); return; }
        cancelHoverHide();
        setHoverInfo({ anchor: el, token, sentenceId });
      }, [cancelHoverHide, scheduleHoverHide]);
      const onFocus = useCallback((el, token, sentenceId) => {
        cancelHoverHide();
        setLockedInfo(null);
        setFocusInfo({ anchor: el, token, sentenceId });
      }, [cancelHoverHide]);
      const onBlur = useCallback((token, sentenceId) => {
        setFocusInfo((cur) => (cur && cur.token === token && cur.sentenceId === sentenceId ? null : cur));
      }, []);
      const onLock = useCallback((el, token, sentenceId) => {
        cancelHoverHide();
        setFocusInfo(null);
        setHoverInfo(null);
        setLockedInfo({ anchor: el, token, sentenceId });
      }, [cancelHoverHide]);

      const byPos = useMemo(() => {
        const groups = new Map();
        for (const w of doc.words) {
          if (!groups.has(w.pos)) groups.set(w.pos, []);
          groups.get(w.pos).push(w);
        }
        return [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
      }, [doc.words]);

      const occurrence = useMemo(() => {
        const map = new Map();
        for (const s of doc.sentences) {
          for (const t of s.tokens) {
            if (t.type === 'word' && !map.has(t.word.id)) map.set(t.word.id, { token: t, sentenceId: s.id });
          }
        }
        return map;
      }, [doc]);

      return h('div', { className: 'yk-root' + (showFurigana ? '' : ' no-furigana'), lang: doc.language || 'en' },
        h('div', { className: 'yk-card', ref: roomRef, onClick: () => { setLockedInfo(null); } },
          h('div', { className: 'yk-head' },
            h('div', { className: 'yk-title-row' },
              h('h3', { className: 'yk-title', lang: 'ja' }, doc.title || 'Yomikata'),
              doc.level ? h('span', { className: 'yk-badge is-level' }, doc.level) : null,
              h('span', { className: 'yk-badge', lang: 'ja' }, 'よみかた')),
            doc.summary ? h('p', { className: 'yk-summary' }, doc.summary) : null),
          h('div', { className: 'yk-toolbar', lang: labelSet.lang },
            h('button', { type: 'button', className: 'yk-btn', 'aria-pressed': showFurigana, onClick: () => setShowFurigana(v => !v) }, labelSet.showFurigana),
            h('button', { type: 'button', className: 'yk-btn', 'aria-pressed': showTranslation, onClick: () => setShowTranslation(v => !v) }, labelSet.translation),
            h('button', { type: 'button', className: 'yk-btn', 'aria-pressed': tab === 'vocab', onClick: () => setTab(tab === 'vocab' ? 'read' : 'vocab') }, tab === 'vocab' ? labelSet.back : `${labelSet.words} ${doc.words.length}`)),
          tab === 'read'
            ? h('div', { className: 'yk-body' },
                doc.paragraphs.map((paragraph, pi) => h('div', { className: 'yk-para', key: pi },
                  paragraph.map((s, i) => h(SentenceRow, {
                    key: s.id || `${pi}-${i}`, sentence: s, popoverId, labelSet,
                    activeSentence, activeAnchor: activeInfo,
                    locked: !!lockedInfo,
                    showTranslation,
                    onHover, onFocus, onBlur, onLock,
                  })))))
            : h('div', { className: 'yk-vocab' },
                h('div', { className: 'yk-vocab-group' }, `${labelSet.overview} · ${labelSet.wordCount(doc.words.length)}`),
                byPos.map(([pos, list]) => h(React.Fragment, { key: pos },
                  h('div', { className: 'yk-vocab-group', lang: labelSet.lang }, labelSet.pos[pos] || pos),
                  list.map((w) => h(VocabRow, {
                    key: w.id, word: w, labelSet,
                    onPick: (picked) => {
                      const occ = occurrence.get(picked.id);
                      if (occ) setPendingWord({ wordId: picked.id, ...occ });
                      cancelHoverHide();
                      setLockedInfo(null); setFocusInfo(null); setHoverInfo(null);
                      setTab('read');
                    },
                  }))))),
          activeInfo ? h(WordPopover, {
            info: activeInfo, labelSet, roomRef, popoverId,
            onKeepHover: cancelHoverHide,
            onLeaveHover: scheduleHoverHide,
            onClose: () => { cancelHoverHide(); setLockedInfo(null); setFocusInfo(null); setHoverInfo(null); },
          }) : null,
          streaming ? h('div', { className: 'yk-streaming', role: 'status' },
            h('span', { className: 'yk-loading-dot' }), h('span', null, labelSet.loading)) : null),
        h('div', { className: 'yk-foot', lang: labelSet.lang }, `${labelSet.sentenceCount(doc.sentences.length)} · ${labelSet.wordCount(doc.words.length)}`));
    }

    // ---------------------------------------------------------------
    // Fence component
    // ---------------------------------------------------------------
    function parseFence(code) {
      try {
        const doc = JSON.parse(code);
        return validateDoc(doc);
      } catch (e) {
        return null;
      }
    }

    function Fallback({ code, labelSet, message, tone }) {
      return h('details', { className: 'yk-fallback', open: true },
        h('summary', null, message),
        h('pre', null, code));
    }

    function YomikataFence(props) {
      const { code, streaming } = props;
      const fullDoc = useMemo(() => parseFence(code), [code]);
      const partialDoc = useMemo(
        () => (streaming && !fullDoc ? parseStreamingDoc(code) : null),
        [code, streaming, fullDoc],
      );
      const doc = fullDoc || partialDoc;
      const labelSet = doc ? labelsFor(doc.language) : LABELS.zh;
      if (!doc && streaming) {
        return h('div', { className: 'yk-loading' }, h('span', { className: 'yk-loading-dot' }), h('span', null, labelSet.loading));
      }
      if (!doc) {
        return h(Fallback, { code, labelSet: LABELS.zh, message: LABELS.zh.parseFailed });
      }
      return h(YomikataView, { doc, labelSet, streaming: streaming && !fullDoc });
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        // Inject theme-aware CSS once per plugin lifetime; removed on HMR/unload.
        ctx.effect(() => {
          const existing = document.getElementById('dsh-yomikata-style');
          if (existing) return () => {};
          const style = document.createElement('style');
          style.id = 'dsh-yomikata-style';
          style.textContent = CSS;
          document.head.appendChild(style);
          return () => { style.remove(); };
        }, 'dsh-yomikata: styles');
        ctx.slots.inject('conversation.chat.markdown.fence', () => ctx.slots.register({
          name: 'conversation.chat.markdown.fence', key: 'yomikata', id: 'dsh-yomikata',
        }, YomikataFence));
      },
    };
  },
});
