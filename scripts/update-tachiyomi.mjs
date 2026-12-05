// 試し読みコーナーの本文を青空文庫から取ってきて data/tachiyomi.js を作ります。
// GitHub Actions（.github/workflows/update-tachiyomi.yml）が data/tachiyomi-list.js の変更を見て自動で動かします。
// 手元で動かすとき: node scripts/update-tachiyomi.mjs （unzip コマンドが必要）
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const LIST_URL = 'https://www.aozora.gr.jp/index_pages/list_person_all_extended_utf8.zip';
const MAX_CHARS = 2400; // 1冊あたりの試し読みの長さ（文字数の目安）
const UA = 'komorebi-shoten-tachiyomi (+https://github.com/ninniku229/virtualbooksotre)';

export function readList(file) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
  return ctx.window.SHOP_TACHIYOMI_LIST || [];
}

export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
    if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift().map(h => h.replace(/^﻿/, ''));
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}

const norm = s => String(s).normalize('NFKC').replace(/[\s　『』「」]/g, '').replace(/鷗/g, '鴎').replace(/龍/g, '竜').replace(/ゝ/g, 'す');
const KANA_RANK = ['新字新仮名', '新字旧仮名', '旧字新仮名', '旧字旧仮名'];

export function findWork(rows, item) {
  const t = norm(item.title), a = norm(item.author);
  const mine = rows.filter(r => norm(r['姓'] + r['名']) === a && r['役割フラグ'] === '著者' && r['作品著作権フラグ'] !== 'あり' && /^https?:.*\.html$/.test(r['XHTML/HTMLファイルURL']));
  const rank = r => KANA_RANK.indexOf(r['文字遣い種別']) + 1 || 9;
  const pickBest = list => list.sort((x, y) => rank(x) - rank(y) || +x['作品ID'] - +y['作品ID'])[0];
  if (item.card) { const c = mine.find(r => r['図書カードURL'] === item.card); if (c) return c; }
  return pickBest(mine.filter(r => norm(r['作品名']) === t)) || pickBest(mine.filter(r => norm(r['作品名']).startsWith(t))) || pickBest(mine.filter(r => norm(r['作品名']).includes(t)));
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEnt = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e] ?? m));
const escHTML = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// 青空文庫のXHTMLから本文の冒頭を取り出す。ふりがな（ruby）は残し、他のタグは外す
export function extract(html) {
  const start = html.indexOf('<div class="main_text">');
  if (start < 0) throw new Error('main_text が見つかりません');
  let end = html.indexOf('<div class="bibliographical_information">', start); if (end < 0) end = html.length;
  let body = html.slice(start + 23, end);
  body = body.replace(/\r?\n/g, '').replace(/<span class="notes">[\s\S]*?<\/span>/g, '')
    .replace(/<img[^>]*class="gaiji"[^>]*>/g, '※')
    .replace(/<img[^>]*>/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|h\d)>/gi, '\n');
  // ruby を一時的な記号にして、ほかのタグを全部外す
  body = body.replace(/<ruby>([\s\S]*?)<\/ruby>/g, (m, inner) => {
    const rb = (inner.match(/<rb>([\s\S]*?)<\/rb>/) || [, inner.replace(/<rp>[\s\S]*?<\/rp>|<rt>[\s\S]*?<\/rt>/g, '')])[1];
    const rt = (inner.match(/<rt>([\s\S]*?)<\/rt>/) || [, ''])[1];
    return '\u0001' + rb.replace(/<[^>]+>/g, '') + '\u0002' + rt.replace(/<[^>]+>/g, '') + '\u0003';
  }).replace(/<[^>]+>/g, '');
  const paras = []; let count = 0, more = false;
  for (const line of body.split('\n')) {
    const raw = decodeEnt(line).replace(/\s+$/, '');
    if (!raw.trim()) { if (paras.length && paras[paras.length - 1] !== '') paras.push(''); continue; }
    const plain = raw.replace(/\u0001([^\u0002]*)\u0002[^\u0003]*\u0003/g, '$1');
    if (count > 0 && count + plain.length > MAX_CHARS) { more = true; break; }
    let use = raw;
    if (count + plain.length > MAX_CHARS * 1.3) { use = cutAt(raw, MAX_CHARS - count); more = true; }
    count += plain.length;
    paras.push(escHTML(use).replace(/\u0001([^\u0002]*)\u0002([^\u0003]*)\u0003/g, (m, rb, rt) => rt ? `<ruby>${rb}<rp>（</rp><rt>${rt}</rt><rp>）</rp></ruby>` : rb));
    if (use !== raw) break;
  }
  while (paras[0] === '') paras.shift();
  while (paras[paras.length - 1] === '') paras.pop();
  const bib = html.slice(end).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  const credit = decodeEnt(bib).split('\n').map(s => s.trim()).filter(s => /^(底本：|入力：|校正：)/.test(s)).join('　');
  return { paras, more, chars: count, credit };
}

// とても長い段落は、目安の文字数をこえた最初の「。」で切る（ふりがなの記号はこわさない）
function cutAt(raw, n) {
  let c = 0, inRt = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\u0002') inRt = true; else if (ch === '\u0003') inRt = false;
    else if (ch !== '\u0001' && !inRt) { c++; if (c >= n && ch === '。') return raw.slice(0, i + 1); }
  }
  return raw;
}

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

async function main() {
  const list = readList(path.join(ROOT, 'data/tachiyomi-list.js'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aozora-'));
  const zip = path.join(tmp, 'list.zip');
  fs.writeFileSync(zip, await get(LIST_URL));
  const csvName = execFileSync('unzip', ['-Z1', zip]).toString().split('\n').find(n => n.endsWith('.csv'));
  const rows = parseCSV(execFileSync('unzip', ['-p', zip, csvName], { maxBuffer: 1 << 28 }).toString('utf8'));
  console.log(`青空文庫の作品リスト: ${rows.length} 行`);
  const out = {}, missing = [];
  for (const item of list) {
    const w = findWork(rows, item);
    if (!w) { missing.push(item.title); console.warn(`見つからない: ${item.title} / ${item.author}`); continue; }
    try {
      const html = new TextDecoder('shift_jis').decode(await get(w['XHTML/HTMLファイルURL']));
      const ex = extract(html);
      out[item.shop || item.title] = { title: w['作品名'], author: item.author, kana: w['文字遣い種別'], card: w['図書カードURL'], more: ex.more, credit: ex.credit, paras: ex.paras };
      console.log(`OK ${w['作品名']}（${ex.chars}字${ex.more ? '・続きあり' : '・全文'}）`);
    } catch (e) { missing.push(item.title); console.warn(`取得できない: ${item.title}: ${e.message}`); }
    await new Promise(r => setTimeout(r, 1500)); // 青空文庫のサーバーに負担をかけないよう、1冊ずつ間をあける
  }
  const js = `// 自動生成ファイル（scripts/update-tachiyomi.mjs）。手で直さず data/tachiyomi-list.js を編集してください。\n// 本文は青空文庫（https://www.aozora.gr.jp/）より。著作権の切れた作品です。\nwindow.SHOP_TACHIYOMI = ${JSON.stringify(out, null, 1)};\n`;
  fs.writeFileSync(path.join(ROOT, 'data/tachiyomi.js'), js);
  console.log(`書き出し: ${Object.keys(out).length} 冊${missing.length ? `（見つからない: ${missing.join('、')}）` : ''}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main().catch(e => { console.error(e); process.exit(1); });
