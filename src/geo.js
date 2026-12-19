// Группировка серверов по странам — только по тому, что написано в названии сервера (порт Geo.kt).
const { protoLabel } = require('./sub');
const EU = 'Европа', AS = 'Азия', NA = 'Америка', OTHER = 'Другие';
const europe = new Set('AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA XK TR'.split(' '));
const asia = new Set('AE AM AZ BD BH CN GE HK ID IL IN IQ IR JO JP KG KR KW KZ LB LK MN MO MY NP OM PH PK QA SA SG TH TJ TM TW UZ VN'.split(' '));
const america = new Set('CA US MX CU PA CR GT DO JM BR AR CL CO PE'.split(' '));
const badCodes = new Set('IN IS ID AS TO OR SO ON DO GO MY ME BY AM IT NO AT BE'.split(' '));
const aliases = { usa: 'US', 'united states': 'US', 'сша': 'US', uk: 'GB', britain: 'GB', england: 'GB', 'великобритания': 'GB', holland: 'NL',
  'нидерланд': 'NL', uae: 'AE', 'эмират': 'AE', turkiye: 'TR', 'турция': 'TR', czech: 'CZ', 'чехия': 'CZ', 'россия': 'RU', russia: 'RU',
  korea: 'KR', 'корея': 'KR', 'hong kong': 'HK', 'гонконг': 'HK', 'швейцария': 'CH', 'швеция': 'SE', 'германия': 'DE', 'франция': 'FR',
  'финляндия': 'FI', 'испания': 'ES', 'польша': 'PL', 'израиль': 'IL', 'казахстан': 'KZ', 'латвия': 'LV', 'литва': 'LT', 'эстония': 'EE',
  'украина': 'UA', 'сингапур': 'SG', 'япония': 'JP', 'канада': 'CA', 'италия': 'IT', 'австрия': 'AT', 'норвегия': 'NO', 'румыния': 'RO' };
const cities = [['berlin', 'Берлин'], ['frankfurt', 'Франкфурт'], ['falkenstein', 'Фалькенштайн'], ['nuremberg', 'Нюрнберг'], ['amsterdam', 'Амстердам'],
  ['helsinki', 'Хельсинки'], ['madrid', 'Мадрид'], ['warsaw', 'Варшава'], ['warszawa', 'Варшава'], ['tel aviv', 'Тель-Авив'], ['tel-aviv', 'Тель-Авив'],
  ['zurich', 'Цюрих'], ['london', 'Лондон'], ['paris', 'Париж'], ['stockholm', 'Стокгольм'], ['vienna', 'Вена'], ['prague', 'Прага'], ['moscow', 'Москва'],
  ['istanbul', 'Стамбул'], ['tokyo', 'Токио'], ['singapore', 'Сингапур'], ['new york', 'Нью-Йорк'], ['los angeles', 'Лос-Анджелес'], ['dallas', 'Даллас'],
  ['miami', 'Майами'], ['chicago', 'Чикаго'], ['toronto', 'Торонто'], ['kyiv', 'Киев'], ['riga', 'Рига'], ['vilnius', 'Вильнюс'], ['tallinn', 'Таллин'],
  ['oslo', 'Осло'], ['copenhagen', 'Копенгаген'], ['milan', 'Милан'], ['rome', 'Рим'], ['lisbon', 'Лиссабон'], ['bucharest', 'Бухарест'], ['sofia', 'София'],
  ['dubai', 'Дубай'], ['seoul', 'Сеул'], ['almaty', 'Алматы'], ['astana', 'Астана'], ['tbilisi', 'Тбилиси'], ['yerevan', 'Ереван'],
  ['берлин', 'Берлин'], ['франкфурт', 'Франкфурт'], ['амстердам', 'Амстердам'], ['хельсинки', 'Хельсинки'], ['мадрид', 'Мадрид'], ['варшава', 'Варшава'],
  ['тель-авив', 'Тель-Авив'], ['цюрих', 'Цюрих'], ['лондон', 'Лондон'], ['париж', 'Париж'], ['москва', 'Москва'], ['стамбул', 'Стамбул']];

const codes = []; for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) codes.push(String.fromCharCode(a, b));
const dnRu = new Intl.DisplayNames(['ru'], { type: 'region' }), dnEn = new Intl.DisplayNames(['en'], { type: 'region' });
const valid = new Set(), names = [];
for (const c of codes) {
  try {
    const en = dnEn.of(c), ru = dnRu.of(c);
    if (!en || en === c) continue;
    valid.add(c);
    for (const n of [en, ru]) if (n && n.length >= 4) names.push([n.toLowerCase(), c]);
  } catch { /* не страна */ }
}
names.sort((a, b) => b[0].length - a[0].length);

const flagOf = (iso) => (iso && iso.length === 2 ? String.fromCodePoint(0x1F1E6 + iso.charCodeAt(0) - 65, 0x1F1E6 + iso.charCodeAt(1) - 65) : '🌐');
function isoFromFlag(s) {
  const cps = Array.from(s).map(c => c.codePointAt(0));
  for (let i = 0; i + 1 < cps.length; i++) {
    if (cps[i] >= 0x1F1E6 && cps[i] <= 0x1F1FF && cps[i + 1] >= 0x1F1E6 && cps[i + 1] <= 0x1F1FF)
      return String.fromCharCode(65 + cps[i] - 0x1F1E6, 65 + cps[i + 1] - 0x1F1E6);
  }
  return null;
}
function isoOf(name) {
  const f = isoFromFlag(name); if (f) return f;
  const low = name.toLowerCase();
  const tokens = new Set(low.split(/[^a-zа-яё]+/));
  for (const [k, v] of Object.entries(aliases)) if (k.length <= 3 ? tokens.has(k) : low.includes(k)) return v;
  for (const [n, iso] of names) if (low.includes(n)) return iso;
  for (const tok of name.split(/[^A-Za-z]+/)) {
    if (tok.length === 2 && tok === tok.toUpperCase() && valid.has(tok) && !badCodes.has(tok)) return tok === 'UK' ? 'GB' : tok;
  }
  return null;
}
const cityOf = (name) => { const low = name.toLowerCase(); for (const [k, v] of cities) if (low.includes(k)) return v; return ''; };
const regionOf = (iso) => (europe.has(iso) ? EU : asia.has(iso) ? AS : america.has(iso) ? NA : OTHER);
const countryName = (iso) => { try { const n = dnRu.of(iso); return n && n !== iso ? n.charAt(0).toUpperCase() + n.slice(1) : iso; } catch { return iso; } };

/** Список серверов -> группы по странам (внутри — разные протоколы). */
function groupServers(servers) {
  const by = new Map();
  for (const s of servers) {
    const iso = isoOf(s.name);
    const key = iso || 'x:' + s.name;
    if (!by.has(key)) by.set(key, { key, iso: iso || '', flag: flagOf(iso), title: iso ? countryName(iso) : s.name,
      city: cityOf(s.name), region: iso ? regionOf(iso) : OTHER, servers: [] });
    const g = by.get(key);
    if (!g.city) g.city = cityOf(s.name);
    g.servers.push(s);
  }
  const out = [...by.values()];
  for (const g of out) g.protocols = [...new Set(g.servers.map(protoLabel))];
  return out.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
}
module.exports = { groupServers, EU, AS, NA, OTHER };
