import * as ST from '../../../../script.js';
import * as EXT from '../../../extensions.js';

const MOD = 'player_state';
const RINGS = [['ขาว', '10+ ปี', '⚪'], ['เหลือง', '100+ ปี', '🟡'], ['ม่วง', '1,000+ ปี', '🟣'], ['ดำ', '10,000+ ปี', '⚫'], ['แดง', '100,000+ ปี', '🔴'], ['ส้มทอง', '500,000+ ปี', '🟠'], ['ทอง', '1,000,000 ปี', '🔆']];
const EXT_BONE = 'ส่วนภายนอก';
const BONES = ['หัว', 'ลำตัว', 'หลัง', 'แขนซ้าย', 'แขนขวา', 'ขาซ้าย', 'ขาขวา', EXT_BONE];
const SP_NOTES = [['หลัก', 'หลัก'], ['วิญญาณยุทธ์คู่', 'วิญญาณยุทธ์คู่'], ['อื่นๆ', 'อื่นๆ (ระบุ)']];
const MAX_RING = 10; // วงที่ 10 = วงแหวนเทพ (ตบะ ??? ผู้เล่นกำหนดสี/ที่มาเอง)
const DUAL = 'วิญญาณยุทธ์คู่';
const hasDual = d => d.spirits.some(x => x.note === DUAL);
const subCount = t => (t >= 6 ? 3 : t >= 4 ? 1 : 0); // แดง/ส้มทอง = +1, ทอง(ล้านปี) = +3
const uid = () => Math.random().toString(36).slice(2, 8);
const D0 = () => ({ name: '', gender: 'ชาย', age: '', level: '', spirits: [], rings: [], rings2: [], skills: [], bones: [], others: [], gear: [], notes: '' });
const DEF = { enabled: true, depth: 1, scan: false, scanDepth: 4, pos: null };

function S() {
    const es = EXT.extension_settings;
    if (!es[MOD]) es[MOD] = {};
    const s = es[MOD];
    for (const k in DEF) if (s[k] === undefined) s[k] = DEF[k];
    if (!s.data) s.data = {};
    const d = s.data, z = D0();
    for (const k in z) if (d[k] === undefined) d[k] = z[k];
    // ย้ายข้อมูลจากเวอร์ชันเก่า
    if (typeof d.items === 'string' && d.items.trim()) d.gear.push({ n: 'อุปกรณ์ (ย้ายจากช่องเดิม)', d: d.items.trim() });
    delete d.items;
    if (typeof d.spirit === 'string' && d.spirit.trim()) d.spirits.push({ id: uid(), n: d.spirit.trim(), note: 'หลัก', x: '', k: '' });
    delete d.spirit;
    d.spirits.forEach(x => { if (!x.id) x.id = uid(); });
    if (!Array.isArray(d.rings2)) d.rings2 = [];
    if (d.rings.length > MAX_RING) d.rings.length = MAX_RING;
    if (d.rings2.length > MAX_RING) d.rings2.length = MAX_RING;
    return s;
}

/* ---------- ข้อความที่ส่งให้ AI ---------- */
const keysOf = k => String(k || '').split(/[,\n]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
const spActive = (sp, text) => { const ks = keysOf(sp.k); return !ks.length || ks.some(k => text.includes(k)); };

function skillLines(s, d, text) {
    const sp = s.sp ? d.spirits.find(x => x.id === s.sp) : null;
    if (sp && !spActive(sp, text)) return '';
    if (!spActive(s, text)) return '';
    const tag = sp && d.spirits.length > 1 && sp.n ? ` (${sp.n})` : '';
    const R = RINGS[s.t], pre = s.r ? `ทักษะที่ ${s.r} ` : 'ทักษะ ', out = [];
    if (s.n) out.push(`- ${pre}${s.n}${tag}${R ? ` [${R[0]} ${R[1]}]` : ''}${s.d ? `: ${s.d}` : ''}`);
    (s.subs || []).slice(0, subCount(s.t)).forEach(u => { if (u.n) out.push(`- ${pre}${u.n}${tag}${u.d ? `: ${u.d}` : ''}`); });
    return out.join('\n');
}
function boneAge(b) {
    if (b.y === 'x') return b.ya ? `อายุ ${b.ya}` : '';
    const R = RINGS[b.y]; return b.y !== '' && R ? `${R[0]} ${R[1]}` : '';
}
function build(d, text = '') {
    const L = [];
    const head = [d.name && `ชื่อ ${d.name}`, d.gender, d.age && `อายุ ${d.age}`, d.level && `ระดับ ${d.level}`].filter(Boolean).join(' | ');
    if (head) L.push(head);
    const sps = d.spirits.filter(x => x.n);
    if (sps.length) L.push('วิญญาณยุทธ์: ' + sps.map(x => `${x.n}${x.note === 'อื่นๆ' ? (x.x ? ` (${x.x})` : '') : x.note ? ` (${x.note})` : ''}`).join(', '));
    const ringStr = a => a.map((r, i) => i === MAX_RING - 1
        ? `${i + 1}.วงแหวนเทพ(ตบะ ???${r.c ? `, สี${r.c}` : ''}${r.n ? `, ที่มา: ${r.n}` : ''})`
        : `${i + 1}.${RINGS[r.t]?.[0] || '?'}${r.n ? `(${r.n})` : ''}`).join(', ');
    const dual = hasDual(d), mainSp = d.spirits.find(x => x.n && x.note === 'หลัก'), dualSp = d.spirits.find(x => x.n && x.note === DUAL);
    if (d.rings.length) L.push(`วงแหวน${dual ? `ของวิญญาณยุทธ์หลัก${mainSp ? ` (${mainSp.n})` : ''}` : ''} ${d.rings.length} วง: ` + ringStr(d.rings));
    if (dual && d.rings2.length) L.push(`วงแหวนของวิญญาณยุทธ์คู่${dualSp ? ` (${dualSp.n})` : ''} ${d.rings2.length} วง: ` + ringStr(d.rings2));
    const list = (t, a, f) => { const x = a.map(f).filter(Boolean); if (x.length) L.push(t + ':\n' + x.join('\n')); };
    list('ทักษะวิญญาณ (เรียกว่า "ทักษะที่ N ตามด้วยชื่อ" ทักษะของวงเดียวกันใช้เลข N เดียวกัน)', d.skills, s => skillLines(s, d, text));
    list('กระดูกวิญญาณ', d.bones, b => (b.n || b.a) && spActive(b, text) && `- ${b.p === EXT_BONE ? `ภายนอก${b.x ? `(${b.x})` : ''}` : b.p}: ${b.n || ''}${boneAge(b) ? ` [${boneAge(b)}]` : ''}${b.a ? ` — ${b.a}` : ''}`);
    list('ทักษะอื่น', d.others, o => o.n && spActive(o, text) && `- ${o.n}${o.d ? `: ${o.d}` : ''}`);
    list('อาวุธ/อุปกรณ์', d.gear, g => g.n && spActive(g, text) && `- ${g.n}${g.d ? `: ${g.d}` : ''}`);
    if (d.notes.trim()) L.push('อื่นๆ: ' + d.notes.trim());
    if (!L.length) return '';
    const gated = [d.spirits, d.skills, d.bones, d.others, d.gear].some(a => a.some(x => keysOf(x.k).length));
    return '[Player character state. This is authoritative and overrides any older <TS_LV> pc tag. The player character can use only the abilities listed here.'
        + (gated ? ' Entries that have trigger keywords (spirit skills, bones, other skills, gear) are listed only while one of their keywords appears in the recent messages.' : '') + ']\n' + L.join('\n');
}

function recentText(s, chat) {
    const arr = Array.isArray(chat) ? chat : (EXT.getContext?.().chat || []);
    return arr.slice(-Math.max(1, parseInt(s.scanDepth) || 4)).map(m => (m && m.mes) || '').join('\n').toLowerCase();
}
function compute(chat) { const s = S(); return build(s.data, recentText(s, chat)); }

function syncAvatar() {
    try {
        const f = ST.user_avatar;
        if (!f) return;
        const u = typeof ST.getThumbnailUrl === 'function' ? ST.getThumbnailUrl('persona', f) : `User Avatars/${encodeURIComponent(f)}`;
        document.documentElement.style.setProperty('--ts-user-avatar', `url("${u}")`);
    } catch (e) { console.error('[player-state] avatar', e); }
}

function apply(chat) {
    syncAvatar();
    try {
        const s = S(), T = ST.extension_prompt_types || {}, R = ST.extension_prompt_roles || {};
        ST.setExtensionPrompt(MOD, s.enabled ? compute(chat) : '', T.IN_CHAT ?? 1, Math.max(0, parseInt(s.depth) || 0), !!s.scan, R.SYSTEM ?? 0);
    } catch (e) { console.error('[player-state]', e); }
}
// ถูกเรียกก่อนสร้าง prompt ทุกครั้ง (รวมถึง regenerate/swipe) เพื่อเช็คคีย์เวิร์ดจากข้อความล่าสุด
globalThis.playerStateIntercept = async function (chat) { apply(chat); };

function save() { ST.saveSettingsDebounced(); apply(); renderMeta(); }

/* ---------- ตัวช่วยสร้าง UI ---------- */
const h = (t, a = {}, ...k) => {
    const e = document.createElement(t); let val;
    for (const [n, v] of Object.entries(a)) {
        if (n === 'class') e.className = v;
        else if (n === 'value') val = v;
        else if (n === 'checked') e.checked = v;
        else if (n.startsWith('on')) e.addEventListener(n.slice(2), v);
        else e.setAttribute(n, v);
    }
    e.append(...k.flat().filter(x => x != null));
    if (val !== undefined) e.value = val;
    return e;
};
const inp = (o, k, ph, type = 'text') => h('input', { type, placeholder: ph, value: String(o[k] ?? ''), oninput: e => { o[k] = e.target.value; save(); } });
const area = (o, k, ph) => h('textarea', { placeholder: ph, value: o[k] ?? '', oninput: e => { o[k] = e.target.value; save(); } });
const sel = (o, k, opts, cast, after) => h('select', { value: String(o[k] ?? ''), onchange: e => { o[k] = cast ? cast(e.target.value) : e.target.value; save(); if (after) after(); } },
    opts.map(([v, t]) => h('option', { value: String(v) }, t)));
const row = (label, ...c) => h('label', { class: 'ps-f' }, h('span', {}, label), ...c);

function section(title, arr, mk, render, hintText, onStructure, max) {
    const list = h('div'), head = h('div', { class: 'ps-sh' }, title);
    const addBtn = h('button', { class: 'ps-add', type: 'button', onclick: () => { if (max && arr.length >= max) return; arr.push(mk()); save(); draw(); if (onStructure) onStructure(); } }, '+ เพิ่ม');
    const draw = () => {
        list.replaceChildren(...arr.map((it, i) => h('div', { class: 'ps-card' },
            h('button', { class: 'ps-x', type: 'button', onclick: () => { arr.splice(i, 1); save(); draw(); if (onStructure) onStructure(); } }, 'ลบ'),
            render(it, i, draw))));
        if (max) { head.textContent = `${title} (${arr.length}/${max})`; addBtn.style.display = arr.length >= max ? 'none' : ''; }
    };
    draw();
    return h('div', { class: 'ps-sec' }, head, hintText ? h('div', { class: 'ps-hint' }, hintText) : null, list, addBtn);
}

function ringCard(r, i) {
    if (i === MAX_RING - 1) { // ช่องที่ 10: วงแหวนเทพเท่านั้น
        r.god = true; if (r.c === undefined) r.c = ''; if (r.n === undefined) r.n = '';
        return [h('div', { class: 'ps-line' }, h('b', {}, `วงที่ ${i + 1} • วงแหวนเทพ`), h('span', { class: 'ps-hint' }, 'ตบะ: ???')),
            inp(r, 'c', 'สีของวงแหวน (กำหนดเอง)'), inp(r, 'n', 'ที่มา (กำหนดเอง)')];
    }
    if (r.god) { delete r.god; delete r.c; } // วงเทพที่เลื่อนขึ้นมาจากการลบวงก่อนหน้า
    if (r.t === undefined) r.t = 1;
    return [h('div', { class: 'ps-line' }, h('b', {}, `วงที่ ${i + 1}`), sel(r, 't', RINGS.map((x, k) => [k, `${x[2]} ${x[0]} ${x[1]}`]), Number)), inp(r, 'n', 'ที่มา/หมายเหตุ (ไม่บังคับ)')];
}
function ringSections(d) {
    const mk = arr => () => (arr.length >= MAX_RING - 1 ? { god: true, c: '', n: '' } : { t: 1, n: '' });
    const one = (title, arr, hint) => section(title, arr, mk(arr), ringCard, hint, null, MAX_RING);
    const base = 'ใส่ได้สูงสุด 10 วง วงที่ 10 เป็นวงแหวนเทพเท่านั้น (ตบะ ???) ผู้เล่นกำหนดสีและที่มาเอง';
    return hasDual(d)
        ? [one('วงแหวนวิญญาณ: วิญญาณยุทธ์หลัก', d.rings, base), one('วงแหวนวิญญาณ: วิญญาณยุทธ์คู่', d.rings2, 'ช่องแยกของวิญญาณยุทธ์คู่ ' + base)]
        : [one('วงแหวนวิญญาณ', d.rings, base)];
}

function spiritCard(sp, i, draw) {
    const n = inp(sp, 'n', 'ชื่อวิญญาณยุทธ์');
    n.addEventListener('change', rebuild);
    const nodes = [h('div', { class: 'ps-line' }, n, sel(sp, 'note', SP_NOTES, null, rebuild))];
    if (sp.note === 'อื่นๆ') {
        const x = inp(sp, 'x', 'หมายเหตุ เช่น วิญญาณยุทธ์ร่างที่ 2');
        if (!sp.x) x.classList.add('ps-need');
        x.addEventListener('input', () => x.classList.toggle('ps-need', !sp.x));
        nodes.push(x);
    }
    nodes.push(inp(sp, 'k', 'คีย์เวิร์ดเรียกใช้ คั่นด้วย , เช่น ค้อนเฮ่าเทียน, เฮ่าเทียน'));
    return nodes;
}

function skillCard(s, i, draw) {
    if (s.t === undefined) s.t = 1;
    if (s.r === undefined) s.r = '';
    if (s.sp === undefined) s.sp = '';
    if (!Array.isArray(s.subs)) s.subs = [];
    const need = subCount(s.t);
    while (s.subs.length < need) s.subs.push({ n: '', d: '' });
    const sps = S().data.spirits.filter(x => x.n);
    const nodes = [];
    if (sps.length) nodes.push(sel(s, 'sp', [['', 'ไม่ผูกกับวิญญาณยุทธ์ใด (ส่งทุกข้อความ)'], ...sps.map(x => [x.id, `ของ: ${x.n}`])]));
    nodes.push(
        h('div', { class: 'ps-line' },
            sel(s, 'r', [['', 'วงที่ ?'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => [x, `วงที่ ${x}`])], null, draw),
            sel(s, 't', RINGS.map((x, k) => [k, `${x[2]} ${x[0]} ${x[1]}`]), Number, draw)),
        inp(s, 'n', 'ชื่อทักษะ (ชื่อเต็ม)'), area(s, 'd', 'ผลของทักษะ'), inp(s, 'k', 'คีย์เวิร์ดเรียกใช้ คั่นด้วย , (เว้นว่าง = ส่งทุกข้อความ)'));
    if (need) {
        nodes.push(h('div', { class: 'ps-subs' },
            h('div', { class: 'ps-hint' }, `ทักษะย่อยของวงนี้ (เรียกว่า "ทักษะที่ ${s.r || 'N'} ตามด้วยชื่อ")`),
            s.subs.slice(0, need).map((u, j) => h('div', { class: 'ps-sub' }, inp(u, 'n', `ชื่อทักษะย่อย ${j + 1}`), area(u, 'd', 'ผลของทักษะ')))));
    }
    return nodes;
}

function boneCard(b, i, draw) {
    if (b.y === undefined) b.y = '';
    if (b.ya === undefined) b.ya = '';
    return [
        h('div', { class: 'ps-line' }, sel(b, 'p', BONES.map(x => [x, x]), null, draw), inp(b, 'n', 'ชื่อ/ที่มา')),
        ...(b.p === EXT_BONE ? [inp(b, 'x', 'ระบุส่วนภายนอก เช่น หาง ปีก เขา')] : []),
        h('div', { class: 'ps-line' }, sel(b, 'y', [['', 'อายุ ?'], ...RINGS.map((x, k) => [k, `${x[2]} ${x[0]} ${x[1]}`]), ['x', 'อื่นๆ (ระบุเอง)']], null, draw),
            ...(b.y === 'x' ? [inp(b, 'ya', 'เช่น 50,000 ปี')] : [])),
        area(b, 'a', 'ความสามารถ'), inp(b, 'k', 'คีย์เวิร์ดเรียกใช้ คั่นด้วย , (เว้นว่าง = ส่งทุกข้อความ)')];
}

let body, hint, pv, cnt, ov, fab, tabs;
const tabEls = {};
let cur = 'info';
const TABS = [['info', 'ข้อมูล'], ['spirit', 'วิญญาณยุทธ์'], ['ring', 'วงแหวน'], ['skill', 'ทักษะวิญญาณ'], ['bone', 'กระดูกวิญญาณ'],
    ['other', 'ทักษะอื่นๆ'], ['gear', 'อาวุธ/อุปกรณ์'], ['note', 'สถานะ/อื่นๆ'], ['set', 'ตั้งค่า']];
const tabCount = (k, d) => ({ spirit: d.spirits.length, ring: d.rings.length + (hasDual(d) ? d.rings2.length : 0), skill: d.skills.length, bone: d.bones.length, other: d.others.length, gear: d.gear.length })[k] || 0;
function updateTabs() {
    const d = S().data;
    TABS.forEach(([k]) => { const b = tabEls[k]; if (!b) return; const n = tabCount(k, d); b.lastChild.textContent = n ? String(n) : ''; });
}
function markTabs(center) {
    TABS.forEach(([k]) => tabEls[k]?.classList.toggle('ps-on', k === cur));
    const el = tabEls[cur];
    if (center && el && tabs) tabs.scrollTo?.({ left: el.offsetLeft - (tabs.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
}
function goTab(k) { cur = k; buildBody(); body.scrollTop = 0; markTabs(true); }

function renderMeta() {
    if (!hint) return;
    const d = S().data, lv = parseInt(d.level) || 0;
    hint.textContent = lv ? `ระดับ ${lv} = วงแหวน ${Math.floor(lv / 10)} วง (ที่ใส่ไว้ ${hasDual(d) ? `หลัก ${d.rings.length} / คู่ ${d.rings2.length}` : `${d.rings.length}`} วง)` : '';
    const t = compute();
    pv.textContent = t || '(ว่าง ไม่ส่งอะไรให้ AI)';
    cnt.textContent = `${t.length} ตัวอักษร`;
    updateTabs();
}

function rebuild() { const y = body.scrollTop; buildBody(); body.scrollTop = y; }

function pageNodes(k, d) {
    switch (k) {
    case 'spirit': return [section('วิญญาณยุทธ์', d.spirits, () => ({ id: uid(), n: '', note: S().data.spirits.length ? 'วิญญาณยุทธ์คู่' : 'หลัก', x: '', k: '' }), spiritCard,
        'ใส่ได้มากกว่า 1 โดยเลือกหมายเหตุ ช่องคีย์เวิร์ด: เว้นว่าง = ส่งทักษะของวิญญาณนี้ทุกข้อความ / ใส่คำ = ส่งเมื่อมีคำนั้นในข้อความล่าสุด', rebuild)];
    case 'ring': return ringSections(d);
    case 'skill': return [section('ทักษะวิญญาณ', d.skills, () => ({ n: '', r: '', t: 1, sp: '', d: '', k: '', subs: [] }), skillCard)];
    case 'bone': return [section('กระดูกวิญญาณ', d.bones, () => ({ p: BONES[0], x: '', y: '', ya: '', n: '', a: '', k: '' }), boneCard)];
    case 'other': return [section('ทักษะอื่นๆ', d.others, () => ({ n: '', d: '', k: '' }), o => [inp(o, 'n', 'ชื่อทักษะ/เขตแดน/เทคนิค'), area(o, 'd', 'ผลของทักษะ'), inp(o, 'k', 'คีย์เวิร์ดเรียกใช้ คั่นด้วย , (เว้นว่าง = ส่งทุกข้อความ)')])];
    case 'gear': return [section('อาวุธและอุปกรณ์', d.gear, () => ({ n: '', d: '', k: '' }), g => [inp(g, 'n', 'ชื่ออาวุธ/อุปกรณ์'), area(g, 'd', 'ความสามารถ'), inp(g, 'k', 'คีย์เวิร์ดเรียกใช้ คั่นด้วย , (เว้นว่าง = ส่งทุกข้อความ)')])];
    case 'note': return [row('สถานะ/อื่นๆ', area(d, 'notes', 'เช่น บาดเจ็บ เงื่อนไขพิเศษ'))];
    case 'set': {
        const st = S();
        return [
            h('div', { class: 'ps-sh' }, 'ข้อความที่ส่งให้ AI ตอนนี้ (', cnt, ')'), pv,
            h('div', { class: 'ps-opts' },
                h('label', {}, 'ความลึกในแชท ', h('input', { type: 'number', min: '0', max: '20', value: String(st.depth), oninput: e => { st.depth = e.target.value; save(); } })),
                h('label', {}, 'สแกนคีย์เวิร์ดย้อนหลัง ', h('input', { type: 'number', min: '1', max: '30', value: String(st.scanDepth), oninput: e => { st.scanDepth = e.target.value; save(); } }), ' ข้อความ'),
                h('label', { class: 'ps-chk' }, h('input', { type: 'checkbox', checked: !!st.scan, onchange: e => { st.scan = e.target.checked; save(); } }), ' ให้ World Info สแกนข้อมูลนี้'),
                h('button', { type: 'button', class: 'ps-reset', onclick: () => { if (confirm('ล้างข้อมูลผู้เล่นทั้งหมด?')) { st.data = D0(); save(); buildBody(); } } }, 'ล้างข้อมูล'))];
    }
    default: return [
        h('div', { class: 'ps-g3' }, row('ชื่อ', inp(d, 'name', 'ชื่อตัวละคร')), row('เพศ', sel(d, 'gender', ['ชาย', 'หญิง', 'อื่นๆ'].map(x => [x, x]))), row('อายุ (ปี)', inp(d, 'age', '6', 'number'))),
        row('ระดับพลังวิญญาณ', inp(d, 'level', '1-100', 'number')),
        hint];
    }
}

function buildBody() {
    body.replaceChildren(...pageNodes(cur, S().data));
    renderMeta();
}

/* ---------- หน้าต่างอยู่กลางพื้นที่ที่มองเห็นเสมอ ---------- */
function fit() {
    const v = window.visualViewport;
    if (!ov || !v) return;
    Object.assign(ov.style, { left: v.offsetLeft + 'px', top: v.offsetTop + 'px', width: v.width + 'px', height: v.height + 'px', right: 'auto', bottom: 'auto' });
}
function openPanel(v) {
    ov.classList.toggle('ps-open', v);
    if (v) { fit(); buildBody(); body.scrollTop = 0; markTabs(true); }
}

/* ---------- ปุ่มลอย (กดค้างเพื่อย้าย) ---------- */
function clampPos(x, y) {
    return { x: Math.min(Math.max(4, x), window.innerWidth - 60), y: Math.min(Math.max(4, y), window.innerHeight - 60) };
}
function place(p) { const c = clampPos(p.x, p.y); fab.style.left = c.x + 'px'; fab.style.top = c.y + 'px'; return c; }

function init() {
    const s = S();
    hint = h('div', { class: 'ps-hint' });
    pv = h('pre', { class: 'ps-pv' });
    cnt = h('span');
    body = h('div', { class: 'ps-body' });
    const close = () => openPanel(false);

    tabs = h('nav', { class: 'ps-tabs' }, TABS.map(([k, t]) => (tabEls[k] = h('button', { type: 'button', class: 'ps-tab', onclick: () => goTab(k) }, t, h('i', { class: 'ps-tn' })))));
    tabs.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tabs.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

    const panel = h('div', { class: 'ps-panel' },
        h('div', { class: 'ps-head' }, h('b', {}, 'ข้อมูลผู้เล่น'),
            h('label', { class: 'ps-chk' }, h('input', { type: 'checkbox', checked: s.enabled, onchange: e => { s.enabled = e.target.checked; save(); } }), ' ส่งให้ AI'),
            h('button', { type: 'button', class: 'ps-close', 'aria-label': 'ปิด', onclick: close }, '✕')),
        tabs, body);
    ov = h('div', { class: 'ps-ov', onclick: e => { if (e.target === ov) close(); } }, panel);

    fab = h('button', { class: 'ps-fab', type: 'button', title: 'ข้อมูลผู้เล่น (กดค้างเพื่อย้าย)', 'aria-label': 'ข้อมูลผู้เล่น' });
    document.body.append(ov, fab);
    place(s.pos || { x: window.innerWidth - 70, y: Math.round(window.innerHeight * 0.6) });

    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov.classList.contains('ps-open')) close(); });
    window.visualViewport?.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('scroll', fit);

    let timer, dragging = false, suppress = false, sx = 0, sy = 0, ox = 0, oy = 0;
    fab.addEventListener('contextmenu', e => e.preventDefault());
    fab.addEventListener('pointerdown', e => {
        fab.setPointerCapture(e.pointerId);
        sx = e.clientX; sy = e.clientY; dragging = false;
        const r = fab.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
        timer = setTimeout(() => { dragging = true; fab.classList.add('ps-drag'); navigator.vibrate?.(15); }, 350);
    });
    fab.addEventListener('pointermove', e => {
        if (!dragging) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) clearTimeout(timer); return; }
        place({ x: e.clientX - ox, y: e.clientY - oy });
    });
    const end = () => {
        clearTimeout(timer);
        if (dragging) { s.pos = clampPos(parseFloat(fab.style.left), parseFloat(fab.style.top)); ST.saveSettingsDebounced(); suppress = true; }
        dragging = false; fab.classList.remove('ps-drag');
    };
    fab.addEventListener('pointerup', end);
    fab.addEventListener('pointercancel', end);
    fab.addEventListener('click', () => { if (suppress) { suppress = false; return; } openPanel(true); });
    window.addEventListener('resize', () => { s.pos = place({ x: parseFloat(fab.style.left) || 0, y: parseFloat(fab.style.top) || 0 }); fit(); });

    apply();
    const ev = ST.event_types || {};
    ['CHAT_CHANGED', 'PERSONA_CHANGED', 'MESSAGE_SENT', 'MESSAGE_RECEIVED', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED'].forEach(k => { if (ev[k]) ST.eventSource?.on?.(ev[k], () => apply()); });
}

if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
