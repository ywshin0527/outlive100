// OUTLIVE 100 — 게임 데이터 (액션판)
// 화면은 480x270 픽셀을 키워서 그린다. 1일 = 스테이지 1개, 10일마다 보스와 은신처(리스폰 지점).

export const VW = 480, VH = 270;
export const TOTAL_DAYS = 100;
export const GRAV = 980;

export const DIFFICULTY = {
  easy:   { ko: '쉬움',   desc: '좀비가 약해요. 죽으면 그날 처음부터 다시 해요.', hp: 0.7, dmg: 0.6, count: 0.8, coin: 1.3, death: 'day' },
  normal: { ko: '보통',   desc: '설계한 그대로. 죽으면 마지막 은신처(10일 단위)로 돌아가요.', hp: 1, dmg: 1, count: 1, coin: 1, death: 'cp' },
  hard:   { ko: '어려움', desc: '좀비가 많고 세요. 죽으면 은신처로 돌아가고 돈의 절반을 잃어요.', hp: 1.35, dmg: 1.4, count: 1.3, coin: 0.9, death: 'cp-loss' },
};

// 10개 구역 (장). sky: 하늘 위/아래, far: 먼 실루엣, mid: 건물 색, gnd: 땅
export const AREAS = [
  null,
  { ko: '주택가', en: 'SUBURB', sky: ['#f6b26b', '#e5735a'], far: '#9a5a63', mid: ['#c98f6a', '#a7746a', '#d4b483', '#8f8fa0'], gnd: '#5a6b3a', road: '#4a4a52', kind: 'house' },
  { ko: '마트 거리', en: 'MARKET ST.', sky: ['#ffc47a', '#e5835a'], far: '#a0606a', mid: ['#d9775a', '#e0b84a', '#5aa0a8', '#c8c0b0'], gnd: '#6a6a72', road: '#4a4a52', kind: 'shop' },
  { ko: '학교', en: 'SCHOOL', sky: ['#ffd08a', '#f0946a'], far: '#a46a5a', mid: ['#c9b48a', '#d8c8a0'], gnd: '#7a5a3a', road: '#555560', kind: 'school' },
  { ko: '병원', en: 'HOSPITAL', sky: ['#c8a0d0', '#e58a8a'], far: '#7a5a80', mid: ['#e8eef0', '#c8d6dc'], gnd: '#6a7078', road: '#4a4a52', kind: 'hospital' },
  { ko: '경찰서', en: 'PRECINCT', sky: ['#8aa0d0', '#d08a8a'], far: '#5a5a80', mid: ['#7a8aa8', '#c8c8d0', '#5a6a8a'], gnd: '#5a5a62', road: '#44444c', kind: 'police' },
  { ko: '공장', en: 'FACTORY', sky: ['#d0a070', '#8a5a4a'], far: '#5a4a48', mid: ['#8a7a6a', '#a0806a', '#6a6a6a'], gnd: '#4a4440', road: '#3a3a3e', kind: 'factory' },
  { ko: '항구', en: 'HARBOR', sky: ['#9ac8d8', '#e0a890'], far: '#5a7a8a', mid: ['#c84a3a', '#3a7aa8', '#e0b84a', '#4a8a5a'], gnd: '#6a6a6a', road: '#50505a', kind: 'port' },
  { ko: '시내 중심가', en: 'DOWNTOWN', sky: ['#6a5a9a', '#e07a6a'], far: '#3a3a5a', mid: ['#5a6a8a', '#8a9ab0', '#4a5a6a', '#a07a8a'], gnd: '#4a4a52', road: '#3a3a42', kind: 'city' },
  { ko: '군기지', en: 'MILITARY BASE', sky: ['#8a9a6a', '#c08a5a'], far: '#4a5a3a', mid: ['#6a7a4a', '#8a8a6a'], gnd: '#6a5a3a', road: '#4a4a40', kind: 'base' },
  { ko: '구조 지점', en: 'EXTRACTION', sky: ['#3a2a5a', '#c0504a'], far: '#2a2240', mid: ['#4a4a5a', '#5a4a5a'], gnd: '#3a3a42', road: '#2a2a32', kind: 'roof' },
];

// 좀비. hp, sp=걷기 속도(px/s), dmg, from=나오기 시작하는 장, w=출현 비율
export const ZOMBIES = {
  wanderer: { ko: '떠돌이', hp: 40, sp: 34, dmg: 10, from: 1, w: 10, coin: 1, xp: 2, info: '가장 흔한 좀비. 천천히 다가와요.' },
  runner:   { ko: '달리미', hp: 24, sp: 96, dmg: 8, from: 1, w: 3, coin: 1, xp: 2, jumper: true, info: '엄청 빨라요. 점프로 따라와요.' },
  fat:      { ko: '뚱보', hp: 170, sp: 24, dmg: 18, from: 2, w: 3, coin: 4, xp: 6, heavy: true, info: '맷집이 세고 잘 안 밀려요. 산탄총이 잘 들어요.' },
  screamer: { ko: '울보', hp: 36, sp: 30, dmg: 0, from: 3, w: 1.5, coin: 3, xp: 5, scream: true, info: '멀리서 비명을 질러 좀비를 불러요. 먼저 처치!' },
  plague:   { ko: '역병쟁이', hp: 50, sp: 32, dmg: 8, from: 4, w: 3, coin: 2, xp: 4, gas: true, info: '쓰러지면 독가스가 터져요. 멀리서 쏘세요.' },
  police:   { ko: '경찰 좀비', hp: 90, sp: 36, dmg: 12, from: 5, w: 3, coin: 4, xp: 6, shield: true, info: '방패로 앞쪽 총알을 막아요. 뛰어 넘어 뒤를 쏘거나 발차기!' },
  crawler:  { ko: '기어다니미', hp: 30, sp: 60, dmg: 9, from: 6, w: 3, coin: 2, xp: 3, low: true, info: '키가 낮아 총알이 위로 지나가요. 아래로 조준하거나 발차기!' },
  drowned:  { ko: '물귀신', hp: 55, sp: 30, dmg: 8, from: 7, w: 2.5, coin: 3, xp: 5, spit: true, info: '멀리서 물을 뱉어요. 발차기로 튕겨낼 수 있어요.' },
  fog:      { ko: '안개쟁이', hp: 45, sp: 40, dmg: 12, from: 7, w: 1.5, coin: 3, xp: 5, blink: true, info: '반투명하고 순간이동을 해요.' },
  leader:   { ko: '무리 대장', hp: 200, sp: 38, dmg: 14, from: 8, w: 1, coin: 10, xp: 12, buff: true, info: '주변 좀비를 빠르고 세게 만들어요. 먼저 노리세요.' },
  soldier:  { ko: '군인 좀비', hp: 130, sp: 56, dmg: 15, from: 9, w: 3, coin: 6, xp: 8, jumper: true, info: '빠르고 단단해요. 수류탄을 자주 떨어뜨려요.' },
  lurker:   { ko: '잠복꾼', hp: 60, sp: 70, dmg: 18, from: 9, w: 1.5, coin: 4, xp: 6, ambush: true, info: '벽처럼 숨어 있다가 덮쳐요.' },
};

// 10일마다 보스
export const BOSSES = {
  10:  { id: 'fat',      ko: '거대 뚱보',       scale: 2,   hp: 1400, pats: ['slam', 'summon'] },
  20:  { id: 'runner',   ko: '질주왕',          scale: 1.8, hp: 1700, pats: ['dash', 'leap'] },
  30:  { id: 'screamer', ko: '울보 여왕',       scale: 1.9, hp: 2000, pats: ['scream', 'summon', 'leap'] },
  40:  { id: 'plague',   ko: '역병 덩어리',     scale: 2.1, hp: 2500, pats: ['spit', 'gas', 'slam'] },
  50:  { id: 'giant',    ko: '거인',            scale: 1.6, hp: 3200, pats: ['charge', 'slam', 'summon'] },
  60:  { id: 'crawler',  ko: '기어다니미 어미', scale: 2.4, hp: 3400, pats: ['dash', 'summon', 'spit'] },
  70:  { id: 'drowned',  ko: '심해 물귀신',     scale: 2,   hp: 3900, pats: ['spit', 'leap', 'summon'] },
  80:  { id: 'leader',   ko: '무리의 왕',       scale: 2,   hp: 4500, pats: ['charge', 'scream', 'summon', 'slam'] },
  90:  { id: 'soldier',  ko: '좀비 사령관',     scale: 2,   hp: 5200, pats: ['grenade', 'dash', 'summon', 'leap'] },
  100: { id: 'mutant',   ko: '변이체',          scale: 1.7, hp: 8000, pats: ['charge', 'spit', 'slam', 'summon', 'leap', 'gas'] },
};

// 총. 탄약은 무한, 탄창과 재장전만 있음
export const WEAPONS = {
  pistol:  { ko: '권총',       dmg: 18, rate: 0.17, mag: 12, reload: 0.75, spread: 0.03, speed: 520, price: 0,    desc: '기본 총. 무난해요.', col: '#5a5a64', len: 7 },
  smg:     { ko: '기관단총',   dmg: 10, rate: 0.065, mag: 32, reload: 1.1, spread: 0.09, speed: 520, price: 250,  desc: '빗발치는 연사.', col: '#3a3a44', len: 9 },
  shotgun: { ko: '산탄총',     dmg: 11, rate: 0.55, mag: 6, reload: 1.2, spread: 0.26, speed: 460, pellets: 7, price: 400,  desc: '가까이 몰린 무리를 날려 버려요.', col: '#8a5a30', len: 11, knock: 2.2 },
  rifle:   { ko: '돌격소총',   dmg: 26, rate: 0.1, mag: 30, reload: 1.3, spread: 0.035, speed: 640, price: 700,  desc: '세고 빠르고 2마리를 꿰뚫어요.', col: '#55623e', len: 12, pierce: 2 },
  flame:   { ko: '화염방사기', dmg: 5, rate: 0.03, mag: 90, reload: 1.6, spread: 0.18, speed: 230, price: 1100, desc: '짧은 거리를 불바다로. 계속 타는 피해.', col: '#a03a2a', len: 11, flame: true, life: 0.42 },
  minigun: { ko: '미니건',     dmg: 13, rate: 0.04, mag: 120, reload: 2.2, spread: 0.07, speed: 600, price: 1800, desc: '멈추지 않는 탄막. 쏘는 동안 느려져요.', col: '#4a4a50', len: 13, slow: 0.55 },
  rocket:  { ko: '로켓포',     dmg: 90, rate: 0.9, mag: 3, reload: 1.8, spread: 0.01, speed: 300, price: 2400, desc: '맞은 곳 주변이 모두 터져요.', col: '#4a6a3a', len: 14, boom: 46 },
};
export const WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'flame', 'minigun', 'rocket'];

// 은신처 강화 (돈으로)
export const UPGRADES = {
  dmg:    { ko: '총기 개조',     max: 8, base: 120, step: 110, desc: lv => `모든 총 피해 +${lv * 10}%` },
  hp:     { ko: '방탄 조끼',     max: 8, base: 100, step: 100, desc: lv => `최대 체력 +${lv * 15}` },
  nade:   { ko: '수류탄 주머니', max: 4, base: 150, step: 150, desc: lv => `수류탄 최대 ${3 + lv}개` },
  dash:   { ko: '운동화',       max: 4, base: 140, step: 140, desc: lv => `대시 쿨타임 -${lv * 12}%` },
  magnet: { ko: '자석 장갑',     max: 3, base: 90,  step: 90,  desc: lv => `돈·아이템 줍는 범위 +${lv * 40}%` },
};

// 레벨업 능력 (3개 중 1개)
export const PERKS = {
  power:   { ko: '강한 총알',   desc: '총 피해 +15%', max: 5 },
  rapid:   { ko: '빠른 손가락', desc: '연사 속도 +12%', max: 5 },
  mag:     { ko: '큰 탄창',     desc: '탄창 +35%', max: 3 },
  reload:  { ko: '빠른 장전',   desc: '재장전 시간 -25%', max: 3 },
  pierce:  { ko: '관통탄',      desc: '총알이 1마리 더 꿰뚫어요', max: 3 },
  multi:   { ko: '갈래탄',      desc: '쏠 때마다 총알 1발 추가', max: 2 },
  crit:    { ko: '급소 사격',   desc: '치명타 확률 +8% (2.5배 피해)', max: 4 },
  vamp:    { ko: '흡혈',        desc: '처치할 때마다 체력 +1', max: 3 },
  heart:   { ko: '강철 심장',   desc: '최대 체력 +25, 체력 모두 회복', max: 4 },
  boots:   { ko: '날쌘 발',     desc: '이동 속도 +10%', max: 3 },
  jump:    { ko: '3단 점프',    desc: '공중에서 한 번 더 점프', max: 1 },
  kick:    { ko: '강철 발차기', desc: '발차기 피해 +60%, 범위 증가', max: 3 },
  boom:    { ko: '폭발탄',      desc: '맞은 좀비가 12% 확률로 폭발', max: 3 },
  nade:    { ko: '수류탄 보급', desc: '수류탄 최대 +1, 모두 채움', max: 3 },
  magnet:  { ko: '자석',        desc: '줍는 범위 크게 증가', max: 2 },
  thorns:  { ko: '가시 갑옷',   desc: '맞으면 주변 좀비에게 피해', max: 2 },
  dashhit: { ko: '돌진 베기',   desc: '대시로 지나간 좀비에게 피해', max: 2 },
  regen:   { ko: '회복력',      desc: '초당 체력 0.6 회복', max: 3 },
};

export const OPENING = [
  { t: '처음엔 뉴스 속 이야기였다.', s: '"원인 불명의 감염… 시민 여러분은 실내에 머물러 주십시오."' },
  { t: '사흘 만에 도시는 그들의 것이 됐다.', s: '거리를 걷는 건 더 이상 사람이 아니었다.' },
  { t: '마지막 방송.', s: '"100일 뒤, 도시 반대편 옥상으로 구조 헬기가 갑니다."' },
  { t: '숨어 있을 시간은 없다.', s: '총을 들고, 도시를 가로질러 — 100일을 뚫고 살아남아라.' },
];

export const CONTROLS_PC = [
  ['A / D', '이동'], ['Space · W', '점프 (공중에서 한 번 더)'], ['마우스', '조준'], ['왼쪽 클릭', '사격 (누르고 있으면 연사)'],
  ['오른쪽 클릭 · F', '발차기 (밀쳐내기, 침 튕겨내기)'], ['Shift', '대시 (잠깐 무적)'], ['Q', '수류탄'], ['R', '재장전'],
  ['1~7 · 휠', '총 바꾸기'], ['S', '발판 아래로 내려가기'], ['Esc', '일시정지'],
];
export const CONTROLS_TOUCH = [
  ['왼쪽 조이스틱', '이동 (아래로 당기면 발판에서 내려가기)'], ['점프', '점프'], ['사격', '가까운 좀비 자동 조준 · 누르고 있으면 연사'],
  ['발차기', '밀쳐내기'], ['대시', '잠깐 무적으로 돌진'], ['수류탄', '던지기'], ['총 아이콘', '총 바꾸기'],
];
