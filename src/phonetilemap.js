// NarrativeArchive © 2026 Somnag. All rights reserved. See LICENSE.
// The code and prompts in this file may not be copied, ported or adapted into another project,
// and may not be given to an AI to build something similar.
// 이 파일의 코드 · 지시문은 다른 프로젝트에 복사 · 옮겨 쓰기 · 참고해서 비슷하게 만들 수 없습니다.
// 캐릭터 휴대폰 · 지도 화면(다녀간 곳 · 도시 찾기 · 도시 · 동네 · 빈 화면) › 타일 지도: MapLibre GL + OpenFreeMap 벡터 타일에
// 지도 룰(docs/design/map.md › 타일 지도) 색을 입혀요. 시안 docs/mockups/phone-map/maplibre/index.html.
// - 지도 칸(.mp_bg)에 data-tm(어느 도시 · 동네 · 장소)이 있으면 그 칸에 붙어요. 화면이 다시 그려져도 지도 하나를 옮겨 붙여요(새로 안 만들어요).
// - 그림 지도는 안 써요(11-12 소망: 하나라도 있으면 안 돼요). 그리기 전엔 바탕색만, 못 그리면 바탕색에 한 줄(인터넷 · 지도에 없는 곳).
// - MapLibre(assets/maplibre, 800KB)와 좌표 표(phonemapspots.js)는 지도 칸이 처음 나올 때 한 번만 불러와요.
import { MAP_ICONS as ICONS } from './phonemapicons.js';
import { PLACE } from './phonemapcity.js';
import { townPlace, PIN } from './phonemapart.js';

const BASE = new URL('../assets/maplibre/', import.meta.url).href;
const TILES = 'https://tiles.openfreemap.org/planet', GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
let lib = null, spots = null;
export function loadLib() {
    if (window.maplibregl) return Promise.resolve(window.maplibregl);
    return lib || (lib = new Promise((res, rej) => {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = `${BASE}maplibre-gl.css`; document.head.appendChild(css);
        const s = document.createElement('script'); s.src = `${BASE}maplibre-gl.js`;
        s.onload = () => (window.maplibregl ? res(window.maplibregl) : rej(new Error('maplibre')));
        s.onerror = () => { lib = null; rej(new Error('maplibre')); };
        document.head.appendChild(s);
    }));
}
const loadSpots = () => spots || (spots = import('./phonemapspots.js').then(m => m.SPOTS));

// ---- where: a town (and its neighbourhood or a place in it) → a spot of the list [slug, cc, kind, lat, lon, city, names]
const key = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, '');
export function spotIn(S, city, words = []) {
    const i = townPlace(city), ko = i >= 0 ? PLACE[i][0] : String(city || ''), names = i >= 0 ? [ko, ...PLACE[i][1]] : [ko];
    const ks = names.map(key).filter(Boolean), ws = words.map(key).filter(w => w.length >= 2);
    const named = s => s[6].some(n => { const k = key(n); return k.length >= 2 && ws.some(w => w === k || (k.length >= 3 && w.includes(k)) || (w.length >= 3 && k.includes(w))); });
    const mine = S.filter(s => s[5] && ks.includes(key(s[5])));
    return mine.find(named)                                                           // a neighbourhood (or a place) of the town
        || S.find(s => !s[5] && s[6].some(n => ks.includes(key(n))))                  // the town is a spot itself (a village, an island)
        || mine.find(s => s[2].startsWith('도심')) || mine[0]                          // the town's middle
        || (ws.length ? S.find(s => !s[5] && named(s)) : null) || null;                // a place that is a spot of its own
}
// ---- visits the map has no place for: one pin a neighbourhood, with how many (12-21 소망: C). A visit with no
// neighbourhood gets no pin (it stays in the list); no spot is made up any more
// names[i] is in areas[i] = [the neighbourhood as written, its words] (or nothing); own = the names with a place on the map
export function areaGroups(names, areas, own) {
    const out = new Map();
    names.forEach((n, i) => {
        const a = areas[i], k = key(a?.[0]); if (own.has(n) || !k) return;
        if (!out.has(k)) out.set(k, { k, name: String(a[0]).trim(), words: a[1] || [], n: 0 });
        out.get(k).n++;
    });
    return [...out.values()];
}
// where the map writes that neighbourhood's name: labels = [{ ll, names: [...] }] of the tiles' place layer; the nearest to
// mid ([lng, lat]) when several are named so. "Bezirk Mitte", "강서구" also find Mitte, 강서
const bare = s => String(s || '').toLowerCase().trim().replace(/\s*(구|동|군|읍|면|区|區|-gu|-ku|-dong|bezirk|borough|district|arrondissement)$/u, '').replace(/^(bezirk|borough of|district of)\s+/u, '');
export function labelSpot(labels, name, mid = null) {
    const want = [...new Set([key(name), key(bare(name))])].filter(k => k.length >= 2);
    const d = l => (mid ? Math.hypot((l.ll[0] - mid[0]) * Math.cos(mid[1] * Math.PI / 180), l.ll[1] - mid[1]) : 0);
    for (const w of want) {
        const hit = labels.filter(l => l.names.some(n => { const k = key(n); return k === w || key(bare(n)) === w; })).sort((a, b) => d(a) - d(b))[0];
        if (hit) return hit.ll;
    }
    return null;
}
// the neighbourhood's own row in the list of spots (never the town's middle): [lng, lat]
export function hoodSpot(S, city, words = []) {
    const i = townPlace(city), ko = i >= 0 ? PLACE[i][0] : String(city || ''), ks = (i >= 0 ? [ko, ...PLACE[i][1]] : [ko]).map(key).filter(Boolean), ws = words.map(key).filter(w => w.length >= 2);
    const s = S.find(s => s[5] && ks.includes(key(s[5])) && s[6].some(n => { const k = key(n); return k.length >= 2 && ws.some(w => w === k || (k.length >= 3 && w.includes(k)) || (w.length >= 3 && k.includes(w))); }));
    return s ? [s[4], s[3]] : null;
}

// ---- how it looks (the map rule): colours, the special lands, road widths that grow when zoomed in
const C = { land: '#faf6ee', park: '#c3e9cc', forest: '#b1e0bc', vine: '#e6edc3', water: '#a7e4ee', road: '#ffffff', edge: '#e6dece', major: '#fbe9b8', majorEdge: '#ecd59a',
    school: '#f4e7c6', works: '#efece6', shop: '#fbf0d6', rail: '#b8b6b2', railDash: '#f4efe6', hood: '#6f6f6f', street: '#7a7770', waterInk: '#2f8fb6', rock: '#faf6ee', sand: '#faf6ee', ice: '#ffffff' };
const SAND = { shop: '#f2e1c2', land: '#f4e8d2', forest: '#dfe0b8', park: '#e7e3c3', rock: '#ebcfae', sand: '#f1dfbd', school: '#efe0c2', edge: '#e8d8bf' };
const SNOW = { shop: '#f3f0e8', land: '#f6f8fa', forest: '#dce9e3', park: '#e6efea', vine: '#e6efea', rock: '#e9edf1', sand: '#eef1f3', ice: '#ffffff', water: '#bfe2ee', edge: '#dde3e9', school: '#eef1f4', works: '#eceff2', major: '#f6ecd0', majorEdge: '#e2d5b3' };
const DEEP = { water: '#8ec7dd', waterInk: '#2a7598' }, EMERALD = { water: '#7fd9cf', sand: '#f4e3bd', waterInk: '#1f8a80' };
export function palette(kind, lat) {
    const a = Math.abs(lat), p = { ...C, ...(/사막/.test(kind) ? SAND : /눈/.test(kind) ? SNOW : {}) };
    if (/눈/.test(kind) && a >= 66) Object.assign(p, DEEP);
    if (a < 27) Object.assign(p, EMERALD);
    return p;
}
const W = (px, z0) => ['interpolate', ['exponential', 1.6], ['zoom'], z0 - 2, px * 0.45, z0, px, z0 + 4, px * 5];
export function tileStyle(z0, P = C) {
    const mid = ['secondary', 'tertiary'], maj = ['primary', 'trunk'], name = ['get', 'name'];
    const pick = cls => cls.includes('minor') ? ['any', ['in', ['get', 'class'], ['literal', cls]], ['all', ['==', ['get', 'class'], 'path'], ['==', ['get', 'subclass'], 'pedestrian']]] : ['in', ['get', 'class'], ['literal', cls]];
    const road = (id, cls, w, color) => ({ id, type: 'line', source: 't', 'source-layer': 'transportation', filter: ['all', pick(cls), ['!=', ['get', 'brunnel'], 'tunnel']],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w } });
    const rail = (id, yard, color, w, extra = {}) => ({ id, type: 'line', source: 't', 'source-layer': 'transportation',
        filter: ['all', ['==', ['get', 'class'], 'rail'], yard ? ['has', 'service'] : ['!', ['has', 'service']], ['!=', ['get', 'brunnel'], 'tunnel']], paint: { 'line-color': color, 'line-width': w, ...extra } });
    const label = (color, halo = 1.3) => ({ 'text-color': color, 'text-halo-color': '#ffffff', 'text-halo-width': halo });
    return { version: 8, glyphs: GLYPHS,
        sources: { t: { type: 'vector', url: TILES }, pois: { type: 'geojson', data: EMPTY }, pins: { type: 'geojson', data: EMPTY } },
        layers: [
            { id: 'land', type: 'background', paint: { 'background-color': P.land } },
            { id: 'cover', type: 'fill', source: 't', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', P.forest, 'grass', P.park, 'wetland', P.park,
                'farmland', ['match', ['get', 'subclass'], 'vineyard', P.vine, P.school], 'ice', P.ice, 'rock', P.rock, 'sand', P.sand, P.land] } },
            { id: 'use', type: 'fill', source: 't', 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', ['railway', 'industrial', 'school', 'university', 'college', 'kindergarten', 'cemetery', 'pitch', 'stadium', 'playground', 'commercial', 'retail']]],
                paint: { 'fill-color': ['match', ['get', 'class'], ['commercial', 'retail'], P.shop, ['railway', 'industrial'], P.works, ['cemetery', 'pitch', 'stadium', 'playground'], P.park, P.school] } },
            // a garden's swimming pool is no water (a Hawaiian street turns into a scatter of blue bits)
            { id: 'water', type: 'fill', source: 't', 'source-layer': 'water', filter: ['all', ['!=', ['get', 'brunnel'], 'tunnel'], ['!=', ['get', 'class'], 'swimming_pool']], paint: { 'fill-color': P.water } },
            { id: 'river', type: 'line', source: 't', 'source-layer': 'waterway', filter: ['all', ['in', ['get', 'class'], ['literal', ['river', 'canal']]], ['!=', ['get', 'brunnel'], 'tunnel']],
                paint: { 'line-color': P.water, 'line-width': W(2.5, z0) } },
            road('minorEdge', ['minor'], W(5.5 + 1.2, z0), P.edge), road('midEdge', mid, W(8 + 1.35, z0), P.edge),
            road('minorRoad', ['minor'], W(5.5, z0), P.road), road('midRoad', mid, W(8, z0), P.road),
            rail('railYard', true, P.rail, W(1.3, z0), { 'line-opacity': 0.75 }), rail('rail', false, P.rail, 2.2), rail('railDash', false, P.railDash, 0.9, { 'line-dasharray': [6.7, 5.6] }),
            road('majEdge', maj, W(10 + 1.35, z0), P.majorEdge), road('majRoad', maj, W(10, z0), P.major),
            road('motEdge', ['motorway'], W(11 + 1.35, z0), P.majorEdge), road('motRoad', ['motorway'], W(11, z0), P.major),
            { id: 'street', type: 'symbol', source: 't', 'source-layer': 'transportation_name', filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'minor']]],
                layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 9.5, 'symbol-spacing': 320, 'text-max-angle': 28, 'text-padding': 6 }, paint: label(P.street) },
            { id: 'waterName', type: 'symbol', source: 't', 'source-layer': 'water_name', layout: { 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 10.5 }, paint: label(P.waterInk, 1.2) },
            { id: 'riverName', type: 'symbol', source: 't', 'source-layer': 'waterway', filter: ['==', ['get', 'class'], 'river'],
                layout: { 'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 10.5, 'symbol-spacing': 400 }, paint: label(P.waterInk, 1.2) },
            { id: 'hood', type: 'symbol', source: 't', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
                layout: { 'text-field': ['upcase', name], 'text-font': ['Noto Sans Bold'], 'text-size': 10, 'text-letter-spacing': 0.12, 'text-padding': 24 }, paint: label(P.hood) },
            // 장소: 종류별 색 동그라미 + 같은 색 글씨(고르기는 pickPlaces), 그 위에 방문 핀
            { id: 'poi', type: 'symbol', source: 'pois', layout: { 'icon-image': ['get', 'k'], 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'], 'text-size': 10.5,
                'text-anchor': 'left', 'text-offset': [0.95, 0], 'icon-padding': 4, 'text-padding': 6, 'text-max-width': 9 }, paint: { 'text-color': ['get', 'col'], 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 } },
            { id: 'pin', type: 'symbol', source: 'pins', layout: { 'icon-image': 'vpin', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'text-font': ['Noto Sans Bold'],
                'text-field': ['case', ['has', 'cnt'], ['format', ['get', 'name'], {}, ' ', {}, ['image', ['get', 'cnt']], {}], ['get', 'name']],
                'text-size': 12.5, 'text-anchor': 'left', 'text-offset': [0.95, -1.35], 'text-optional': true, 'text-max-width': 12 }, paint: { 'text-color': '#161b22', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } },
        ] };
}
const EMPTY = { type: 'FeatureCollection', features: [] };

// ---- places (the map rule: 4 on a screen, more than 120px apart, sights first, one to eat or drink, one station)
const KIND = { place_of_worship: 'church', museum: 'museum', art_gallery: 'gallery', theatre: 'theatre', cinema: 'cinema', music: 'music', library: 'library', castle: 'castle', monument: 'monument',
    attraction: 'landmark', zoo: 'zoo', aquarium: 'aquarium', park: 'park', garden: 'garden', stadium: 'stadium', swimming: 'swim', golf: 'golf', playground: 'playground', cafe: 'cafe', restaurant: 'food',
    fast_food: 'food', bar: 'bar', beer: 'beer', bakery: 'bakery', lodging: 'hotel', hospital: 'hospital', pharmacy: 'pharmacy', college: 'university', school: 'school', town_hall: 'townhall',
    police: 'police', fire_station: 'fire', post: 'post', bank: 'bank', bus: 'bus', ferry_terminal: 'ferry', harbor: 'harbour', aerialway: 'cable', railway: 'train', cemetery: 'cemetery',
    information: 'info', campsite: 'camp', marketplace: 'market', department_store: 'mall', shop: 'shop', lighthouse: 'lighthouse' };
const SUB = { cafe: 'cafe', ice_cream: 'cafe', restaurant: 'food', fast_food: 'food', food_court: 'food', bar: 'bar', pub: 'beer', biergarten: 'beer', bakery: 'bakery', wine: 'wine', museum: 'museum',
    gallery: 'gallery', arts_centre: 'gallery', theatre: 'theatre', cinema: 'cinema', concert_hall: 'music', music_venue: 'music', library: 'library', castle: 'castle', palace: 'palace', ruins: 'ruin',
    monument: 'monument', memorial: 'monument', statue: 'statue', viewpoint: 'view', attraction: 'landmark', artwork: 'artwork', zoo: 'zoo', aquarium: 'aquarium', theme_park: 'wheel', park: 'park',
    garden: 'garden', cemetery: 'cemetery', grave_yard: 'cemetery', stadium: 'stadium', sports_centre: 'sports', swimming_pool: 'swim', water_park: 'swim', golf_course: 'golf', playground: 'playground',
    marketplace: 'market', mall: 'mall', department_store: 'mall', hotel: 'hotel', hostel: 'hotel', guest_house: 'hotel', motel: 'hotel', hospital: 'hospital', pharmacy: 'pharmacy', university: 'university',
    college: 'university', school: 'school', kindergarten: 'school', townhall: 'townhall', police: 'police', fire_station: 'fire', post_office: 'post', bank: 'bank', bus_station: 'bus', ferry_terminal: 'ferry',
    marina: 'harbour', lighthouse: 'lighthouse', tower: 'tower', station: 'train', halt: 'train', subway: 'metro', tram_stop: 'tram', camp_site: 'camp', information: 'info', fountain: 'fountain',
    place_of_worship: 'church', peak: 'mountain', beach: 'beach', hot_spring: 'spring', public_bath: 'spring', books: 'shop', clothes: 'shop', gift: 'shop' };
// an attraction the tiles name only that: its name says what it is (in the languages the map meets); a viewpoint is the coin telescope
const GUESS = [[/bridge|brücke|brucke|pont\b|ponte|puente|橋|대교|다리$/i, 'bridge'], [/clock|uhrturm|시계/i, 'clock'], [/tower|turm|\btour\b|torre|タワー|타워|塔/i, 'tower'],
    [/gate|\btor\b|tor$|porte\b|porta\b|puerta|門|문$/i, 'gate'], [/square|platz|^place |piazza|plaza|広場|광장/i, 'square'], [/fountain|brunnen|fontaine|fontana|噴水|분수/i, 'fountain'],
    [/statue|statua|銅像|동상/i, 'statue'], [/memorial|denkmal|monument|mahnmal|記念|기념/i, 'monument'], [/mill|mühle|moulin|mulino|풍차/i, 'windmill'],
    [/planetarium|observator|sternwarte|천문/i, 'observatory'], [/building|skyscraper|center$|centre$|hochhaus|빌딩|ビル/i, 'skyscraper'], [/castle|schloss|burg\b|château|castello|城$/i, 'castle'],
    [/church|kirche|cathedral|\bdom\b|basilica|성당|교회/i, 'church'], [/market|markt|marché|mercato|市場|시장/i, 'market'], [/museum|musée|museo|미술관|박물관/i, 'museum'],
    [/garden|garten|jardin|giardino|庭園|정원/i, 'garden'], [/sculpture|skulptur|art$/i, 'artwork']];
export const kindOf = p => (p.class === 'attraction' && p.subclass !== 'viewpoint' ? (GUESS.find(([re]) => re.test(p.name || '')) || [])[1] || (p.subclass === 'artwork' ? 'artwork' : 'landmark') : '')
    || SUB[p.subclass] || KIND[p.class] || '';
const FOOD = ['food', 'cafe', 'bar', 'beer', 'bakery', 'wine'];
const SIGHT = ['landmark', 'gate', 'skyscraper', 'square', 'artwork', 'bridge', 'clock', 'windmill', 'observatory', 'chapel', 'synagogue', 'pagoda', 'museum', 'gallery', 'theatre', 'cinema', 'music',
    'castle', 'palace', 'monument', 'statue', 'ruin', 'view', 'tower', 'lighthouse', 'zoo', 'aquarium', 'wheel', 'park', 'garden', 'stadium', 'church', 'cathedral', 'mosque', 'temple', 'shrine',
    'library', 'university', 'market', 'mall', 'beach', 'fountain', 'spring', 'mountain', 'harbour', 'airport'];
const TIER = k => SIGHT.includes(k) ? 0 : FOOD.includes(k) ? 1 : ['train', 'metro', 'ferry', 'cable'].includes(k) ? 2 : ['hotel', 'school', 'townhall', 'hospital'].includes(k) ? 3 : 9;
const NOT_PLACE = new Set(['clinic', 'doctors', 'dentist', 'veterinary', 'hairdresser', 'beauty', 'optician', 'bus_stop', 'subway_entrance', 'platform', 'supermarket', 'convenience', 'fuel', 'parking',
    'bicycle_parking', 'atm', 'toilets', 'post_box', 'charging_station', 'car_rental', 'car', 'laundry', 'dry_cleaning', 'mobile_phone', 'kiosk']);
export function choosePlaces(cand, max, near = () => false) {
    cand.sort((a, b) => a.t - b.t || a.r - b.r);
    const out = [], per = {}, cap = { 1: 1 + Math.floor((max - 4) / 2), 2: 1 + Math.floor((max - 4) / 2) };
    for (const x of cand) {
        if (out.length >= max || x.t === 9) break;
        if (cap[x.t] && (per[x.t] || 0) >= cap[x.t]) continue;
        if (near(x) || out.some(y => Math.hypot(y.xy.x - x.xy.x, y.xy.y - x.xy.y) < 120)) continue;
        out.push(x); per[x.t] = (per[x.t] || 0) + 1;
    }
    return out;
}

// ---- the one map (moved into whichever map box is on screen), its deeper twin for places, the visit pins
const live = { el: null, map: null, deep: null, slug: '', pal: '', z0: 14, found: [], pinKey: '', pinAt: new Map(), areaAt: new Map(), groups: [], shown: [], areas: [], city: '', S: [], color: '#3478f6', vis: 430 };
function pinImage(color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="54" height="54" viewBox="0 0 24 24"><path d="${PIN}" fill="${color}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.4" fill="#fff"/></svg>`;
    return new Promise(res => { const im = new Image(54, 54); im.onload = () => res(im); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
}
// a neighbourhood pin's count: a pill in the pin's colour, written after its name
function countImage(n, color) {
    const t = String(n), w = 13 + 7 * t.length;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="34" viewBox="0 0 ${w} 17"><rect width="${w}" height="17" rx="8.5" fill="${color}"/><text x="${w / 2}" y="12.4" text-anchor="middle" font-family="-apple-system, 'Segoe UI', Roboto, 'Noto Sans KR', sans-serif" font-size="11" font-weight="700" fill="#fff">${t}</text></svg>`;
    return new Promise(res => { const im = new Image(w * 2, 34); im.onload = () => res(im); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
}
function iconImage(k) {
    const [d, off, col] = ICONS[k];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="-8 -8 16 16"><circle r="7.5" fill="${col}"/><g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="translate(-5 -5) scale(.42)"><g transform="translate(${off[0]} ${off[1]})"><path d="${d}"/></g></g></svg>`;
    return new Promise(res => { const im = new Image(32, 32); im.onload = () => res(im); im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
}
function pickPlaces() {
    const map = live.map; if (!map || !map.getSource('pois')) return;
    const w = live.el.clientWidth, h = live.vis, c = map.project(map.getCenter()), max = 4 + Math.max(0, Math.round((map.getZoom() - live.z0) * 2));
    const pinned = new Set(live.shown.map(key)), pins = [...live.pinAt.values(), ...live.groups.map(g => g.ll)].map(ll => map.project(ll)), cand = [];
    for (const f of live.found) {
        const p = f.properties, k = kindOf(p);
        if (!k || !ICONS[k] || NOT_PLACE.has(p.subclass) || (k === 'hospital' && p.subclass !== 'hospital') || pinned.has(key(p.name))) continue;
        const xy = map.project(f.geometry.coordinates);
        if (xy.x < 24 || xy.x > w - 110 || xy.y < 112 || xy.y > h - 24) continue;
        cand.push({ f: { ...f, properties: { name: p.name, k, col: ICONS[k][2] } }, t: TIER(k), r: p.rank ?? 30, xy });
    }
    const near = x => pins.some(q => Math.hypot(q.x - x.xy.x, q.y - x.xy.y) < 70) || Math.hypot(c.x - x.xy.x, c.y - x.xy.y) < 24;
    map.getSource('pois').setData({ type: 'FeatureCollection', features: choosePlaces(cand, max, near).map(x => x.f) });
}
// a visit's pin: where the map has a place of that name. The rest share one pin a neighbourhood, at the map's own label for it
// (else its row in the list of spots), with how many; a visit with no neighbourhood has no pin
const PLACE_CLASS = new Set(['city', 'town', 'village', 'hamlet', 'borough', 'suburb', 'quarter', 'neighbourhood', 'isolated_dwelling', 'island']);
const HOOD_FILTER = ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]];
async function placePins() {
    const map = live.map; if (!map || !map.getSource('pins')) return;
    const w = live.el.clientWidth, h = live.vis, mid = map.getCenter(), run = live.run = (live.run || 0) + 1;
    for (const n of live.shown) {
        if (live.pinAt.has(n)) continue;
        const k = key(n), f = live.found.find(f => { const m = key(f.properties.name); return m && (m === k || (m.length >= 4 && k.includes(m)) || (k.length >= 4 && m.includes(k))) && mid.distanceTo({ lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }) < 1800; });
        if (f) live.pinAt.set(n, f.geometry.coordinates);
    }
    const own = live.shown.filter(n => live.pinAt.has(n)).slice(0, 7);
    let got = null;
    const labels = () => got ||= map.querySourceFeatures('t', { sourceLayer: 'place' }).filter(f => f.geometry.type === 'Point' && PLACE_CLASS.has(f.properties.class))
        .map(f => ({ ll: f.geometry.coordinates, names: ['name', 'name:latin', 'name:nonlatin', 'name_en', 'name_int'].map(x => f.properties[x]).filter(Boolean) }));
    const groups = [];
    for (const g of areaGroups(live.shown, live.areas, new Set(live.pinAt.keys()))) {
        if (!live.areaAt.has(g.k)) {
            const ll = labelSpot(labels(), g.name, [mid.lng, mid.lat]) || hoodSpot(live.S, live.city, g.words);
            if (ll) live.areaAt.set(g.k, ll);
        }
        if (live.areaAt.has(g.k)) groups.push({ ...g, ll: live.areaAt.get(g.k) });
    }
    live.groups = groups;
    // (a newer call takes over while a count's picture is made)
    for (const g of groups) if (!map.hasImage(`vcnt${g.n}`)) { const im = await countImage(g.n, live.color); if (live.map !== map || run !== live.run) return; if (!map.hasImage(`vcnt${g.n}`)) map.addImage(`vcnt${g.n}`, im, { pixelRatio: 2 }); }
    const at = [...own.map(n => live.pinAt.get(n)), ...groups.map(g => g.ll)];
    // all pins in sight once, and again when one more turns up (a neighbourhood whose label came with later tiles) — never
    // after the map was moved by hand
    const fitKey = JSON.stringify([own, groups.map(g => g.k)]);
    if (at.length && (!live.fitted || (fitKey !== live.fitKey && !live.moved))) {
        live.fitted = true; live.fitKey = fitKey;
        const pad = { top: 112, bottom: Math.max(0, live.el.clientHeight - h) + 36, left: 36, right: 150 };
        const room = { ...pad, bottom: 36 };   // the map's own padding already keeps the sheet's part out
        const off = at.some(ll => { const q = map.project(ll); return q.x < pad.left || q.x > w - pad.right || q.y < pad.top || q.y > h - 36; });
        if (off) {
            const b = at.reduce((bb, ll) => bb.extend(ll), new window.maplibregl.LngLatBounds(at[0], at[0]));
            const cam = map.cameraForBounds(b, { padding: room, maxZoom: live.z0 });   // never more than one step further out than the town's own scale
            if (cam) map.jumpTo({ center: cam.center, zoom: Math.max(live.z0 - 1, cam.zoom) });
        }
    }
    // the map's own label of a neighbourhood that wears a pin is not written twice
    const hid = JSON.stringify(groups.map(g => g.k));
    if (hid !== live.hid && map.getLayer('hood')) { live.hid = hid; const ks = new Set(groups.map(g => g.k)), names = [...new Set(labels().flatMap(l => l.names.some(n => ks.has(key(n)) || ks.has(key(bare(n)))) ? l.names : []))]; map.setFilter('hood', names.length ? ['all', HOOD_FILTER, ['!', ['in', ['get', 'name'], ['literal', names]]]] : HOOD_FILTER); }
    const cut = n => (n.length > 20 ? `${n.slice(0, 19)}…` : n), pt = (ll, properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: ll }, properties });
    map.getSource('pins').setData({ type: 'FeatureCollection', features: [...own.map(n => pt(live.pinAt.get(n), { name: cut(n) })), ...groups.map(g => pt(g.ll, { name: cut(g.name), cnt: `vcnt${g.n}` }))] });
}
function deepMap(gl, center, zoom) {
    let el = document.getElementById('na_tm_deep');
    if (!el) { el = document.createElement('div'); el.id = 'na_tm_deep'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = 'position: fixed; left: -10000px; top: 0; visibility: hidden; pointer-events: none;'; document.body.appendChild(el); }
    el.style.width = `${live.el.clientWidth * 2}px`; el.style.height = `${Math.min(live.el.clientHeight, live.vis + 120) * 2}px`;
    if (live.deep) live.deep.remove();
    live.deep = new gl.Map({ container: el, interactive: false, attributionControl: false, pixelRatio: 1, center, zoom: zoom + 1,
        style: { version: 8, sources: { t: { type: 'vector', url: TILES } }, layers: [{ id: 'p', type: 'circle', source: 't', 'source-layer': 'poi', paint: { 'circle-radius': 1, 'circle-opacity': 0 } }] } });
    live.deep.on('idle', () => {
        const seen = new Set(), out = [];
        for (const f of live.deep.querySourceFeatures('t', { sourceLayer: 'poi' })) {
            const p = f.properties, k = `${p.name}|${p.class}|${p.subclass}`;
            if (!p.name || seen.has(k) || f.geometry.type !== 'Point') continue;
            seen.add(k); out.push({ type: 'Feature', geometry: f.geometry, properties: p });
        }
        live.found = out; placePins().then(pickPlaces, () => {});
    });
}
// the map box on screen: <div class="mp_bg" data-tm='{"city","words":[…],"pins":[…],"vis":px}'>
// a country without a town (they live "in Germany"): its capital's middle
const CAPITAL = { de: 'berlin-mitte', kr: 'seoul-gwanghwamun', jp: 'tokyo-marunouchi', us: 'dc-mall', gb: 'london-westminster', fr: 'paris-saintgermain', it: 'rome-centro',
    cn: 'beijing-tiananmen', au: 'sydney-circularquay', ca: 'ottawa', no: 'oslo-sentrum', hk: 'hk-central', mo: 'macau-senado' };
const NO_PLACE = '지도에 없는 곳이에요', NO_NET = '지도를 불러오지 못했어요';
const say = (host, msg) => { if (host?.isConnected && !host.classList.contains('mp_tiled')) host.dataset.msg = msg; };
// a town our list does not have (Schmitten, 11-12 소망: A): OpenStreetMap's search (Nominatim) is asked once for the place
// and its town, and the answer kept in this browser (a miss too, so it is never asked again). One question at a time, at
// most one a second (its rule); only the place's and town's names are sent
const GEO_KEY = 'na_tm_geo';
let geoQ = Promise.resolve(), geoLast = 0;
const geoMem = () => { try { return JSON.parse(localStorage.getItem(GEO_KEY) || '{}') || {}; } catch { return {}; } };
async function geoAsk(q) {
    const mem = geoMem(); if (q in mem) return mem[q];
    const run = geoQ.then(async () => {
        const wait = geoLast + 1100 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
        geoLast = Date.now();
        let hit = null;
        try {
            const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
            if (!r.ok) return undefined;   // the service down: not kept, asked again next time
            const [x] = await r.json();
            if (x) hit = [Number(x.lat), Number(x.lon), x.category === 'natural' ? '산' : /^(village|hamlet|isolated_dwelling|farm)$/.test(x.type) ? '시골' : '도심'];
        } catch { return undefined; }
        try { const m = geoMem(); m[q] = hit; localStorage.setItem(GEO_KEY, JSON.stringify(m)); } catch {}
        return hit;
    });
    geoQ = run.catch(() => {});
    return run;
}
async function geoSpot(want) {
    const city = String(want.city || '').trim(), place = String((want.pins || [])[0] || '').trim();
    for (const q of [place && place.toLowerCase() !== city.toLowerCase() ? `${place}, ${city}` : '', city].filter(Boolean)) {
        const g = await geoAsk(q);
        if (g) return [`geo:${q.toLowerCase()}`, '', g[2] + (g[0] >= 60 ? '·눈' : ''), g[0], g[1], city, [city]];
    }
    return null;
}
export async function mountTiles(root) {
    live.root = root;
    const host = root?.querySelector?.('.mp_bg[data-tm]');
    if (!host) { if (live.el?.isConnected) live.el.remove(); const bare = root?.querySelector?.('.mp_bg:not([data-tm])'); if (bare) say(bare, NO_PLACE); return; }
    let want; try { want = JSON.parse(host.dataset.tm); } catch { return; }
    const S = await loadSpots(), cap = CAPITAL[String(want.cc || '').toLowerCase()];
    const spot = (want.city && spotIn(S, want.city, want.words || [])) || (cap && S.find(s => s[0] === cap)) || (want.city && await geoSpot(want)) || null;
    if (!spot) return say(host, NO_PLACE);
    if (!host.isConnected) return;
    let gl; try { gl = await loadLib(); } catch { return say(host, NO_NET); }
    if (!host.isConnected) return;
    const [slug, , kind, lat, lon] = spot, P = palette(kind, lat), pal = JSON.stringify(P);
    const wx = host.closest('.mp_wx');
    live.vis = Number(want.vis) || host.clientHeight;
    const pinKey = JSON.stringify([want.pins || [], want.areas || []]);
    Object.assign(live, { S, city: want.city || '' });
    if (live.map && live.slug === slug && live.pal === pal) {
        if (live.el.parentElement !== host) host.appendChild(live.el);
        live.map.resize();
        if (pinKey !== live.pinKey) { live.pinKey = pinKey; live.shown = want.pins || []; live.areas = want.areas || []; live.fitted = false; live.moved = false; placePins().then(pickPlaces, () => {}); }
        if (live.ready) { host.classList.add('mp_tiled'); wx?.classList.add('mp_tiles'); }
        return;
    }
    if (live.map) { live.map.remove(); live.map = null; }
    if (!live.el) { live.el = document.createElement('div'); live.el.className = 'mp_tile'; }
    host.appendChild(live.el);
    Object.assign(live, { slug, pal, pinKey, shown: want.pins || [], areas: want.areas || [], pinAt: new Map(), areaAt: new Map(), groups: [], hid: '[]', found: [], ready: false, fitted: false, fitKey: '', moved: false });
    const span = /도심/.test(kind) ? 1300 : 1550, w = host.clientWidth || 390;
    const z0 = live.z0 = Math.log2(78271.517 * Math.cos(lat * Math.PI / 180) * w / span);
    // the middle a little above the box's middle: the sheet covers its lower part
    setTimeout(() => { if (live.map === map && !live.ready) say(live.el?.closest('.mp_bg'), NO_NET); }, 9000);
    let map;
    try { map = live.map = new gl.Map({ container: live.el, style: tileStyle(z0, P), center: [lon, lat], zoom: z0, attributionControl: false, pixelRatio: Math.min(2, window.devicePixelRatio || 1),
        localIdeographFontFamily: '-apple-system, "Noto Sans KR", "Hiragino Sans", "PingFang SC", sans-serif', dragRotate: false, pitchWithRotate: false, fadeDuration: 150 }); }
    catch { live.map = null; return say(host, NO_NET); }   // no WebGL
    map.touchZoomRotate.disableRotation();
    if (live.vis < host.clientHeight) map.setPadding({ bottom: host.clientHeight - live.vis });
    const color = live.color = getComputedStyle(host).getPropertyValue('--axd').trim() || '#3478f6';
    map.on('styleimagemissing', async e => {
        if (map.hasImage(e.id)) return;
        const im = e.id === 'vpin' ? await pinImage(color) : /^vcnt\d+$/.test(e.id) ? await countImage(e.id.slice(4), color) : ICONS[e.id] ? await iconImage(e.id) : null;
        if (im && !map.hasImage(e.id)) map.addImage(e.id, im, { pixelRatio: 2 });
    });
    map.once('load', async () => { if (!map.hasImage('vpin')) map.addImage('vpin', await pinImage(color), { pixelRatio: 2 }); });
    map.once('idle', () => {
        if (live.map !== map) return;
        if (!map.queryRenderedFeatures().length) return say(live.el.closest('.mp_bg'), NO_NET);   // idle with nothing drawn: the tiles did not come
        live.ready = true;
        const h = live.el.closest('.mp_bg'); if (h) delete h.dataset.msg; h?.classList.add('mp_tiled'); h?.closest('.mp_wx')?.classList.add('mp_tiles');
        placePins().catch(() => {});
    });
    map.on('error', () => { if (!live.ready && live.map === map) { /* the drawn map stays */ } });
    map.getCanvas().addEventListener('webglcontextlost', () => { if (live.map !== map) return; live.slug = ''; live.ready = false; setTimeout(() => { if (live.root) mountTiles(live.root).catch(() => {}); }, 400); });
    map.on('movestart', e => { if (e.originalEvent) live.moved = true; });
    map.on('moveend', () => { pickPlaces(); live.deep?.jumpTo({ center: map.getCenter(), zoom: map.getZoom() + 1 }); });
    deepMap(gl, [lon, lat], z0);
}
// the box grew or shrank (the sheet was pulled down or back up)
export function resizeTiles(vis) { if (!live.map) return; if (vis) live.vis = vis; live.map.resize(); live.map.setPadding({ bottom: Math.max(0, live.el.clientHeight - live.vis) }); pickPlaces(); }
// how much of the box is map you see: down to the sheet (or the search sheet, or the card on a neighbourhood's map)
// (the phone is drawn on a 390 board and scaled to the window: on-screen lengths are turned back into the board's)
const scaleOf = el => { const r = el.getBoundingClientRect(); return el.offsetHeight ? r.height / el.offsetHeight : 1; };
function visOf(host) {
    const wx = host.closest('.mp_wx'), top = host.getBoundingClientRect().top, k = scaleOf(host) || 1;
    const s = wx?.querySelector('.mp_sheet, .mq_sheet, .mq_fc');
    const v = s ? (s.getBoundingClientRect().top - top) / k : host.clientHeight;
    return Math.max(160, Math.min(host.clientHeight, v));
}
// a sheet shorter than the screen sits low (the map gets the rest), never with an empty stretch under it
function fitSheet(root) {
    const wx = root.querySelector('.mp_wx'), sc = wx?.querySelector(':scope > .ax_scroll'), gap = sc?.querySelector('.mp_gap'), sheet = sc?.querySelector('.mp_sheet');
    if (!gap || !sheet || gap.dataset.fit || gap.dataset.room) return;
    gap.dataset.fit = '1';
    const kids = [...sheet.children].filter(e => e.offsetParent !== null && !e.classList.contains('ax_pad'));
    if (!kids.length) return;
    const used = (kids.at(-1).getBoundingClientRect().bottom - sheet.getBoundingClientRect().top) / (scaleOf(sheet) || 1) + 28, room = sc.clientHeight - gap.offsetHeight;
    if (used >= room) return;
    const h = Math.min(sc.clientHeight - 160, sc.clientHeight - used);
    gap.style.height = `${h}px`;
}
// the phone's screens are drawn again and again: a new map box gets the one map (watched, the way phonemapzoom.js does)
export function tileWatch(root) {
    let busy = false;
    new MutationObserver(() => {
        tileThumbs(root);
        const host = root.querySelector('.mp_bg[data-tm]');
        if (!host) { if (live.el?.isConnected && !live.el.closest('.mp_bg[data-tm]')) live.el.remove(); return; }
        if (host._tm || busy) return;
        host._tm = true; busy = true;
        requestAnimationFrame(() => { fitSheet(root); sheetRoom(root); host.dataset.vis ||= String(Math.round(visOf(host))); const d = JSON.parse(host.dataset.tm); d.vis = Number(host.dataset.vis); host.dataset.tm = JSON.stringify(d);
            mountTiles(root).catch(() => {}).finally(() => { busy = false; }); });
    }).observe(root, { childList: true, subtree: true });
}
// the sheet follows the finger: above it is a whole screen of scroll, and the screen opens scrolled to the sheet's place, so
// pulling the sheet down is the browser's own scroll (smooth on any phone; nothing on the page changes while it moves, which
// a style changed on every move would: docs/DESIGN.md 4장 함정). Two resting places: the sheet's place, and all the way down
// (the sheet gone, the whole screen map) — there a "목록" pill brings it back.
function sheetRoom(root) {
    const wx = root.querySelector('.mp_wx'), sc = wx?.querySelector(':scope > .ax_scroll'), gap = sc?.querySelector('.mp_gap');
    if (!gap || gap.dataset.room) return;
    const full = sc.clientHeight, room = Math.max(0, full - gap.offsetHeight);
    gap.dataset.room = String(room);
    gap.style.height = `${full}px`;
    // the sheet's resting place is one tall snap area from its place to the list's end: anywhere above its place the list
    // rests where the finger left it (a 1px place pulled it back down, 11-12); below it, the two places pull
    const tall = Math.max(full, sc.scrollHeight - room);
    for (const [y, h] of [[0, 1], [room, tall]]) { const m = document.createElement('i'); m.className = 'mp_snap'; m.style.top = `${y}px`; m.style.height = `${h}px`; sc.prepend(m); }
    sc.classList.add('mp_room');
    sc.scrollTop = room;
    let t = 0;
    sc.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => restAt(wx, sc, room), 120); }, { passive: true });
}
function restAt(wx, sc, room) {
    const low = sc.scrollTop < 24;
    if (wx.classList.contains('mp_low') === low) return;
    wx.classList.toggle('mp_low', low);
    if (live.map) { live.map.resize(); live.map.triggerRepaint(); }
    let up = wx.querySelector(':scope > .mp_up');
    if (low && !up) {
        const n = live.shown.length;
        up = document.createElement('button'); up.type = 'button'; up.className = 'mp_up';
        up.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1"/></svg>목록${n ? ` · ${n}곳` : ''}`;
        up.addEventListener('click', e => { e.stopPropagation(); sc.scrollTo({ top: room, behavior: 'smooth' }); });
        // the credit rides on the sheet's edge; with the sheet gone it stands over the pill
        const cr = wx.querySelector('.mp_credit')?.cloneNode(true); if (cr) { cr.classList.add('mp_credit2'); wx.appendChild(cr); }
        wx.appendChild(up);
    } else if (!low) { up?.remove(); wx.querySelector(':scope > .mp_credit2')?.remove(); }
}
// a town's neighbourhoods as little maps (찾은 도시 › 주변 동네): one hidden map goes to each in turn and takes a picture
// (no labels: at that size they are noise); the drawn map stays where it cannot
const THUMB = new Map();   // slug~dark → picture
let thumbMap = null, thumbQ = Promise.resolve();
function thumbStyle(z0, P) { const s = tileStyle(z0, P); s.layers = s.layers.filter(l => l.type !== 'symbol'); return s; }
function tileThumbs(root) {
    for (const b of root.querySelectorAll('.mq_hth[data-tt]:not([data-tdone])')) {
        b.dataset.tdone = '1';
        thumbQ = thumbQ.then(() => thumbOne(b)).catch(() => {});
    }
}
async function thumbOne(b) {
    if (!b.isConnected) return;
    const want = JSON.parse(b.dataset.tt), spot = spotIn(await loadSpots(), want.city, want.words || []);
    if (!spot) return;
    // its size is written on it (measuring mid-draw reads 0). A big town's card (나라 목록) is the town's own map shrunk:
    // drawn at the phone's width with its names, then shown small (시안 country-list B)
    const tw = Number(b.dataset.tw) || 96, th = Number(b.dataset.th) || 78, big = !!want.big;
    const w = big ? 390 : tw, h = big ? Math.round(390 * th / tw) : th, k = `${spot[0]}~${w}x${h}${big ? '~big' : ''}`;
    let pic = THUMB.get(k);
    if (!pic) {
        const gl = await loadLib();
        const span = big ? (/도심/.test(spot[2]) ? 1300 : 1550) : 900;
        const P = palette(spot[2], spot[3]), z0 = Math.log2(78271.517 * Math.cos(spot[3] * Math.PI / 180) * w / span);
        const style = big ? tileStyle(z0, P) : thumbStyle(z0, P);
        let el = document.getElementById('na_tm_thumb');
        if (!el) { el = document.createElement('div'); el.id = 'na_tm_thumb'; el.setAttribute('aria-hidden', 'true'); el.style.cssText = 'position: fixed; left: -10000px; top: 0; pointer-events: none;'; document.body.appendChild(el); }
        if (el.style.width !== `${w}px` || el.style.height !== `${h}px`) { el.style.width = `${w}px`; el.style.height = `${h}px`; thumbMap?.resize(); }
        if (!thumbMap) thumbMap = new gl.Map({ container: el, interactive: false, attributionControl: false, preserveDrawingBuffer: true, pixelRatio: 2, fadeDuration: 0, style, center: [spot[4], spot[3]], zoom: z0,
            localIdeographFontFamily: '-apple-system, "Noto Sans KR", "Hiragino Sans", "PingFang SC", sans-serif' });
        else { thumbMap.setStyle(style); thumbMap.jumpTo({ center: [spot[4], spot[3]], zoom: z0 }); }
        pic = await new Promise(res => { const t = setTimeout(() => res(''), 8000); thumbMap.once('idle', () => { clearTimeout(t); res(thumbMap.loaded() ? thumbMap.getCanvas().toDataURL('image/png') : ''); }); });
        if (!pic) return;
        THUMB.set(k, pic);
    }
    if (!b.isConnected) return;
    const img = document.createElement('img'); img.src = pic; img.alt = ''; img.width = tw; img.height = th; img.className = 'mq_timg';
    b.querySelector('.mq_tph, svg')?.replaceWith(img);   // the plain ground the button waits with
}
// for tools/dev (where the map is now): its middle, or null
export const tileCenter = () => (live.map ? live.map.getCenter().toArray() : null);
export const tileDebug = () => (live.map ? { zoom: live.map.getZoom(), z0: live.z0, vis: live.vis, h: live.el.clientHeight, pad: live.map.getPadding(), pins: [...live.pinAt].map(([n, ll]) => [n, Object.values(live.map.project(ll)).map(Math.round)]), groups: live.groups.map(g => [g.name, g.n, Object.values(live.map.project(g.ll)).map(Math.round)]), fitted: live.fitted } : null);
