// OUTLIVE 100 — 게임 데이터 (난이도, 장, 좀비, 아이템, 제작, 은신처)

export const TILE = 16;
export const DAY_SECONDS = 300;          // 하루 5분
export const DAY_START = 6, NIGHT_START = 20; // 06:00~20:00 낮(3분 30초), 20:00~06:00 밤(1분 30초)
export const TOTAL_DAYS = 100;
export const CHECKPOINT_EVERY = 10;

export const DIFFICULTY = {
  easy:   { ko: '쉬움',   desc: '이야기와 탐험을 즐기고 싶다면. 죽으면 그날 아침으로 돌아가요.', zCount: 0.6, zHp: 0.75, zDmg: 0.6, loot: 1.4, drain: 0.7, horde: 0.6, senses: 0.8, death: 'day' },
  normal: { ko: '보통',   desc: '설계한 그대로의 생존. 죽으면 마지막 체크포인트로 돌아가요.', zCount: 1, zHp: 1, zDmg: 1, loot: 1, drain: 1, horde: 1, senses: 1, death: 'checkpoint' },
  hard:   { ko: '어려움', desc: '좀비가 많고 예민해요. 죽으면 체크포인트로 돌아가고 가방 속 물건 일부를 잃어요.', zCount: 1.5, zHp: 1.3, zDmg: 1.35, loot: 0.7, drain: 1.3, horde: 1.5, senses: 1.25, death: 'checkpoint-loss' },
};

// 지역(구역) — 3x3 배치. ch = 열리는 장
export const DISTRICTS = [
  { id: 'port',     ko: '항구',     ch: 7, gx: 0, gy: 0, floor: 'concrete', ground: 'dock' },
  { id: 'downtown', ko: '시내 중심가', ch: 8, gx: 1, gy: 0, floor: 'tile' },
  { id: 'military', ko: '군기지',   ch: 9, gx: 2, gy: 0, floor: 'concrete', ground: 'dirt' },
  { id: 'factory',  ko: '공장',     ch: 6, gx: 0, gy: 1, floor: 'concrete' },
  { id: 'police',   ko: '경찰서',   ch: 5, gx: 1, gy: 1, floor: 'tile' },
  { id: 'hospital', ko: '병원',     ch: 4, gx: 2, gy: 1, floor: 'white' },
  { id: 'home',     ko: '주택가',   ch: 1, gx: 0, gy: 2, floor: 'wood', ground: 'grass' },
  { id: 'market',   ko: '마트 거리', ch: 2, gx: 1, gy: 2, floor: 'tile' },
  { id: 'school',   ko: '학교',     ch: 3, gx: 2, gy: 2, floor: 'wood' },
];

export const CHAPTERS = [
  null,
  { ko: '적응', area: '주택가', intro: '감염 첫 열흘. 은신처를 다지고 살아남는 법을 익히자.' },
  { ko: '마트 거리', area: '마트 거리', intro: '마트 거리 바리케이드가 열렸다. 식량과 재료가 가득하지만 뚱보가 어슬렁거린다.' },
  { ko: '학교', area: '학교', intro: '학교 쪽 길이 열렸다. 빠른 달리미와 비명 지르는 울보를 조심하자.' },
  { ko: '병원', area: '병원', intro: '병원에는 약이 있다. 하지만 역병쟁이의 독가스는 감염을 퍼뜨린다.' },
  { ko: '경찰서', area: '경찰서', intro: '경찰서에서 총을 구할 수 있다. 총소리는 좀비를 부른다는 걸 잊지 말자. 50일째 밤, 무언가 거대한 것이 온다.' },
  { ko: '공장', area: '공장', intro: '공장에는 부품과 연료가 있다. 발전기를 만들 수 있다. 바닥을 기어다니는 소리에 귀 기울이자.' },
  { ko: '항구', area: '항구', intro: '항구가 열렸다. 안개 낀 날에는 보이지 않는 것이 걷는다. 물가는 피하자.' },
  { ko: '시내 중심가', area: '시내 중심가', intro: '시내에는 좀비 무리와 그 대장이 있다. 대장을 쓰러뜨리면 무리가 흩어진다.' },
  { ko: '군기지', area: '군기지', intro: '군기지에 무전기 부품이 있다. 군인 좀비와 벽에 숨은 잠복꾼을 조심하자.' },
  { ko: '구조', area: '은신처', intro: '무전기로 구조 신호를 보내자. 100일째 밤을 버티면 헬기가 온다.' },
];

// 좀비 종류. sp=배회 속도, chase=추격 속도(px/s), sight=시야 거리(px), fov=시야 반각(도), hear=청각 배율
export const ZOMBIES = {
  wanderer: { hp: 30, sp: 14, chase: 30, dmg: 8, sight: 90, fov: 50, hear: 1, from: 1, weight: 10, weak: '시야가 좁아요. 뒤로 몰래 다가가 공격하면 큰 피해를 줘요.' },
  sleeper:  { hp: 30, sp: 14, chase: 34, dmg: 8, sight: 80, fov: 55, hear: 1.2, from: 1, weight: 3, sleep: true, weak: '자는 동안 공격하면 큰 피해를 줘요. 웅크리고 지나가면 깨지 않아요.' },
  fat:      { hp: 110, sp: 10, chase: 20, dmg: 15, sight: 80, fov: 50, hear: 0.8, from: 2, weight: 4, barricade: 3, r: 8, weak: '느려요. 때리고 물러나기를 반복하세요. 바리케이드를 빨리 부숴요.' },
  runner:   { hp: 18, sp: 18, chase: 66, dmg: 6, sight: 110, fov: 70, hear: 1.1, from: 3, weight: 5, weak: '몸이 약해요. 좁은 통로로 유인해서 한 방에.' },
  screamer: { hp: 20, sp: 12, chase: 22, dmg: 0, sight: 100, fov: 60, hear: 1.2, from: 3, weight: 2, scream: true, weak: '들키면 비명으로 주변 좀비를 불러요. 들키기 전에 조용히 처치!' },
  plague:   { hp: 35, sp: 12, chase: 26, dmg: 6, sight: 85, fov: 50, hear: 1, from: 4, weight: 4, gas: true, weak: '쓰러지면 독가스가 터져요. 총이나 병으로 멀리서 처치하세요.' },
  police:   { hp: 60, sp: 13, chase: 30, dmg: 10, sight: 95, fov: 55, hear: 1, from: 5, weight: 4, armor: true, weak: '앞에서는 방탄조끼 때문에 피해가 줄어요. 뒤를 노리세요.' },
  giant:    { hp: 900, sp: 12, chase: 30, dmg: 30, sight: 140, fov: 80, hear: 1, from: 99, weight: 0, boss: true, charge: true, r: 12, barricade: 6, weak: '돌진을 옆으로 피하면 벽에 부딪혀 기절해요. 그때가 공격 기회!' },
  crawler:  { hp: 20, sp: 10, chase: 28, dmg: 7, sight: 70, fov: 60, hear: 1.3, from: 6, weight: 4, small: true, smell: true, weak: '잘 안 보여요. 소리와 손전등으로 찾으세요.' },
  fog:      { hp: 35, sp: 12, chase: 34, dmg: 10, sight: 100, fov: 70, hear: 1, from: 7, weight: 0, fog: true, weak: '안개 낀 날에만 나와요. 손전등을 비추면 모습이 드러나요.' },
  drowned:  { hp: 45, sp: 12, chase: 30, dmg: 9, sight: 90, fov: 60, hear: 1, from: 7, weight: 0, grab: true, weak: '붙잡히면 느려져요. 물가에서 멀리 떨어지세요.' },
  leader:   { hp: 140, sp: 14, chase: 32, dmg: 12, sight: 110, fov: 70, hear: 1, from: 8, weight: 1, leader: true, weak: '주변 좀비를 빠르게 만들어요. 대장을 쓰러뜨리면 무리가 흩어져요.' },
  soldier:  { hp: 90, sp: 16, chase: 44, dmg: 14, sight: 110, fov: 60, hear: 1.1, from: 9, weight: 4, smell: true, rich: true, weak: '강하지만 귀한 물자를 떨어뜨려요. 함정과 지형을 활용하세요.' },
  lurker:   { hp: 50, sp: 0, chase: 52, dmg: 16, sight: 130, fov: 120, hear: 1.3, from: 9, weight: 2, lurk: true, weak: '벽에 붙어 숨어 있어요. 손전등이나 가까운 거리에서만 보여요.' },
  mutant:   { hp: 2600, sp: 14, chase: 34, dmg: 26, sight: 200, fov: 120, hear: 1, from: 99, weight: 0, boss: true, final: true, r: 14, barricade: 8, weak: '체력이 줄 때마다 변해요. 동료와 방어 시설을 모두 동원하세요.' },
};

// 아이템. type: res(재료) food drink med melee gun ammo throw tool key
export const ITEMS = {
  wood:     { ko: '나무판자', type: 'res', stack: 20, desc: '제작과 바리케이드 수리에 써요.' },
  cloth:    { ko: '천', type: 'res', stack: 20, desc: '붕대와 화염병의 재료.' },
  nails:    { ko: '못', type: 'res', stack: 30, desc: '무기 강화와 함정에 써요.' },
  scrap:    { ko: '고철', type: 'res', stack: 20, desc: '튼튼한 시설을 만들 때 필요해요.' },
  parts:    { ko: '기계 부품', type: 'res', stack: 15, desc: '발전기, 감시탑 등에 필요해요.' },
  fuel:     { ko: '연료', type: 'res', stack: 10, desc: '발전기와 화염병에 써요.' },
  seeds:    { ko: '씨앗', type: 'res', stack: 10, desc: '텃밭에 심으면 매일 채소가 자라요.' },
  elec:     { ko: '전자 부품', type: 'res', stack: 10, desc: '무전기와 발전기에 필요해요.' },
  radio:    { ko: '무전기 부품', type: 'res', stack: 5, desc: '군기지에서만 나와요. 무전기에 3개 필요.' },
  canned:   { ko: '통조림', type: 'food', stack: 5, food: 40, desc: '배고픔 +40' },
  snack:    { ko: '과자', type: 'food', stack: 8, food: 15, desc: '배고픔 +15' },
  veg:      { ko: '채소', type: 'food', stack: 8, food: 25, water: 5, desc: '배고픔 +25, 목마름 +5' },
  water:    { ko: '물병', type: 'drink', stack: 5, water: 40, desc: '목마름 +40' },
  soda:     { ko: '음료수', type: 'drink', stack: 5, water: 20, food: 5, desc: '목마름 +20, 배고픔 +5' },
  coffee:   { ko: '커피', type: 'drink', stack: 5, water: 10, rest: 30, desc: '피로 -30' },
  bandage:  { ko: '붕대', type: 'med', stack: 8, heal: 25, desc: '체력 +25' },
  medkit:   { ko: '구급상자', type: 'med', stack: 3, heal: 70, desc: '체력 +70' },
  pills:    { ko: '항생제', type: 'med', stack: 5, cure: 60, desc: '감염 -60' },
  bat:      { ko: '몽둥이', type: 'melee', dmg: 12, dur: 40, rate: 0.45, reach: 18, desc: '기본 근접 무기.' },
  nailbat:  { ko: '못 박은 몽둥이', type: 'melee', dmg: 19, dur: 55, rate: 0.45, reach: 18, desc: '못을 박아 더 아파요.' },
  pipe:     { ko: '쇠파이프', type: 'melee', dmg: 15, dur: 90, rate: 0.5, reach: 20, desc: '튼튼해서 오래 써요.' },
  axe:      { ko: '소방 도끼', type: 'melee', dmg: 28, dur: 70, rate: 0.65, reach: 19, desc: '강하지만 느려요.' },
  machete:  { ko: '마체테', type: 'melee', dmg: 22, dur: 90, rate: 0.38, reach: 18, desc: '빠르고 날카로워요.' },
  spear:    { ko: '창', type: 'melee', dmg: 16, dur: 50, rate: 0.5, reach: 28, desc: '멀리서 찌를 수 있어요.' },
  // 총: mag=탄창, reload=재장전(초), rate=발사 간격(누르고 있으면 계속 발사), pierce=관통 수
  pistol:   { ko: '권총', type: 'gun', dmg: 24, ammo: 'ammo9', rate: 0.16, mag: 12, reload: 0.8, noise: 230, spread: 0.04, range: 220, desc: '기본 총. 누르고 있으면 빠르게 쏴요. R로 재장전.' },
  smg:      { ko: '기관단총', type: 'gun', dmg: 13, ammo: 'ammo9', rate: 0.07, mag: 30, reload: 1.2, noise: 260, spread: 0.11, range: 190, desc: '권총탄을 쓰는 연사 총. 탄을 빨리 써요.' },
  shotgun:  { ko: '산탄총', type: 'gun', dmg: 12, pellets: 7, ammo: 'shells', rate: 0.5, mag: 6, reload: 1.3, noise: 320, spread: 0.3, range: 130, desc: '가까이서 무리를 한 번에 날려 버려요.' },
  rifle:    { ko: '소총', type: 'gun', dmg: 38, ammo: 'ammo556', rate: 0.11, mag: 30, reload: 1.4, noise: 330, spread: 0.035, range: 280, pierce: 2, desc: '연사되는 강력한 총. 좀비를 꿰뚫어요.' },
  ammo9:    { ko: '권총탄', type: 'ammo', stack: 150, desc: '권총·기관단총 탄약.' },
  shells:   { ko: '산탄', type: 'ammo', stack: 48, desc: '산탄총 탄약.' },
  ammo556:  { ko: '소총탄', type: 'ammo', stack: 150, desc: '소총 탄약.' },
  bottle:   { ko: '빈 병', type: 'throw', stack: 6, noise: 170, desc: '던지면 깨지는 소리로 좀비를 유인해요.' },
  molotov:  { ko: '화염병', type: 'throw', stack: 4, fire: true, noise: 120, desc: '불바다를 만들어요.' },
  grenade:  { ko: '수류탄', type: 'throw', stack: 4, boom: true, noise: 400, desc: '넓은 범위에 큰 피해.' },
  trap:     { ko: '가시 함정', type: 'place', stack: 5, desc: '설치하면 밟은 좀비에게 피해를 줘요.' },
  board:    { ko: '보강 판자', type: 'res', stack: 10, desc: '바리케이드를 한 번에 크게 수리해요.' },
};

// 제작법. lv=작업대 레벨
export const RECIPES = [
  { out: 'bat', n: 1, lv: 1, need: { wood: 3 } },
  { out: 'bandage', n: 2, lv: 1, need: { cloth: 2 } },
  { out: 'board', n: 1, lv: 1, need: { wood: 2, nails: 2 } },
  { out: 'spear', n: 1, lv: 1, need: { wood: 3, scrap: 1 } },
  { out: 'nailbat', n: 1, lv: 2, need: { bat: 1, nails: 6 } },
  { out: 'trap', n: 2, lv: 2, need: { wood: 2, nails: 4 } },
  { out: 'molotov', n: 1, lv: 2, need: { bottle: 1, cloth: 1, fuel: 1 } },
  { out: 'pipe', n: 1, lv: 2, need: { scrap: 4 } },
  { out: 'medkit', n: 1, lv: 3, need: { bandage: 2, pills: 1, cloth: 2 } },
  { out: 'machete', n: 1, lv: 3, need: { scrap: 5, wood: 1, parts: 1 } },
  { out: 'ammo9', n: 15, lv: 1, need: { scrap: 1 } },
  { out: 'shells', n: 6, lv: 2, need: { scrap: 2 } },
  { out: 'ammo556', n: 15, lv: 3, need: { scrap: 2, parts: 1 } },
];

// 은신처 업그레이드. 레벨별 비용
export const UPGRADES = {
  bench:     { ko: '작업대', max: 3, start: 1, cost: [null, null, { wood: 8, nails: 6, scrap: 3 }, { scrap: 8, parts: 4, elec: 1 }], desc: ['', '기본 제작', '강화 무기·함정·화염병', '구급상자·마체테·탄약'] },
  barricade: { ko: '바리케이드 강화', max: 3, start: 1, cost: [null, null, { wood: 10, nails: 10 }, { scrap: 10, nails: 10, parts: 2 }], desc: ['', '내구도 100', '내구도 180', '내구도 280'] },
  garden:    { ko: '텃밭', max: 2, start: 0, cost: [null, { wood: 4, seeds: 2 }, { wood: 6, seeds: 4, scrap: 2 }], desc: ['', '매일 아침 채소 2개', '매일 아침 채소 4개'] },
  rain:      { ko: '빗물 받이', max: 2, start: 0, cost: [null, { scrap: 4, cloth: 2 }, { scrap: 6, parts: 1 }], desc: ['', '매일 아침 물 1병 (비 오면 +2)', '매일 아침 물 2병 (비 오면 +3)'] },
  generator: { ko: '발전기', max: 1, start: 0, cost: [null, { parts: 4, scrap: 6, fuel: 2, elec: 1 }], desc: ['', '은신처 조명. 밤에 집 주변이 밝아요'] },
  tower:     { ko: '감시탑', max: 1, start: 0, cost: [null, { wood: 12, scrap: 6, parts: 2 }], desc: ['', '경비 동료가 탑에서 좀비를 쏘고, 미니맵에 습격이 보여요'] },
  radio:     { ko: '무전기', max: 1, start: 0, cost: [null, { radio: 3, elec: 3, parts: 3 }], desc: ['', '구조 신호를 보낼 수 있어요 (91일부터)'] },
  bag:       { ko: '큰 가방', max: 2, start: 0, cost: [null, { cloth: 6, nails: 2 }, { cloth: 10, scrap: 2 }], desc: ['', '가방 칸 +4', '가방 칸 +4'] },
};

// 상자 종류별 물자 (지역 가중치 포함)
export const LOOT = {
  house:    [['ammo9', 3], ['pistol', 0.3], ['canned', 3], ['snack', 4], ['water', 4], ['soda', 2], ['cloth', 4], ['wood', 3], ['bandage', 2], ['bottle', 3], ['seeds', 1], ['coffee', 1]],
  shop:     [['ammo9', 2], ['shotgun', 0.3], ['canned', 5], ['snack', 6], ['water', 5], ['soda', 4], ['coffee', 2], ['bottle', 3], ['cloth', 2], ['seeds', 2]],
  school:   [['ammo9', 2], ['smg', 0.3], ['snack', 4], ['water', 3], ['cloth', 3], ['wood', 4], ['nails', 3], ['bandage', 2], ['bat', 1], ['bottle', 2]],
  hospital: [['ammo9', 2], ['bandage', 6], ['pills', 4], ['medkit', 1], ['cloth', 4], ['water', 3], ['coffee', 1]],
  police:   [['ammo9', 6], ['smg', 1], ['shells', 3], ['shotgun', 0.8], ['bandage', 3], ['canned', 2], ['coffee', 2]],
  factory:  [['ammo9', 2], ['shells', 1], ['scrap', 6], ['parts', 4], ['fuel', 3], ['nails', 5], ['wood', 3], ['elec', 1], ['pipe', 1], ['axe', 0.6]],
  port:     [['ammo9', 2], ['shotgun', 0.4], ['canned', 4], ['water', 3], ['fuel', 3], ['scrap', 3], ['cloth', 3], ['parts', 2], ['shells', 1]],
  downtown: [['canned', 3], ['water', 3], ['elec', 3], ['parts', 2], ['medkit', 1], ['pills', 2], ['ammo9', 4], ['ammo556', 1], ['smg', 0.6], ['machete', 0.5]],
  military: [['radio', 2], ['ammo556', 6], ['rifle', 1], ['grenade', 2], ['medkit', 2], ['canned', 3], ['elec', 2], ['parts', 2]],
  car:      [['ammo9', 3], ['shells', 1], ['fuel', 3], ['scrap', 2], ['water', 2], ['snack', 2], ['parts', 1], ['bottle', 2]],
  drop:     [['medkit', 2], ['canned', 3], ['water', 3], ['ammo9', 4], ['shells', 2], ['ammo556', 2], ['smg', 1], ['rifle', 0.5], ['parts', 2], ['elec', 2], ['grenade', 1], ['pills', 2]],
};

export const LOOT_AMOUNT = { ammo9: [12, 24], ammo556: [12, 25], shells: [4, 8], wood: [1, 3], cloth: [1, 3], nails: [2, 5], scrap: [1, 3] };

export const COMPANION_NAMES = [
  { name: '민수', look: { skin: '#e8b98f', hair: '#1f1a17', hairStyle: 'short', shirt: '#3d6fa8', pants: '#383c46', shoes: '#2a2a2a' } },
  { name: '지아', look: { skin: '#f3cfae', hair: '#6b3a26', hairStyle: 'messy', shirt: '#c06a8a', pants: '#3a4a5a', shoes: '#2a2a2a' } },
  { name: '한별', look: { skin: '#d9a878', hair: '#2a2a2a', hairStyle: 'cap', badge: '#f2f2f2', shirt: '#d49a3a', pants: '#4a4036', shoes: '#2a2a2a' } },
];
export const ROLES = {
  farmer: { ko: '농부', desc: '텃밭 수확이 두 배가 돼요.' },
  guard:  { ko: '경비', desc: '밤에 은신처로 오는 좀비를 공격해요.' },
  maker:  { ko: '제작자', desc: '매일 아침 붕대나 보강 판자를 만들어 둬요.' },
};

export const SKILLS = {
  melee:   { ko: '근접', desc: '근접 피해 +5%/레벨' },
  shoot:   { ko: '사격', desc: '총 정확도와 피해 증가' },
  craft:   { ko: '제작', desc: '제작할 때 재료를 아낄 확률' },
  stealth: { ko: '은신', desc: '발소리 -6%/레벨' },
};

export const WEATHER = {
  clear: { ko: '맑음' },
  rain:  { ko: '비', noise: 0.6, sight: 0.85 },
  fog:   { ko: '안개', noise: 1, sight: 0.55 },
  storm: { ko: '폭풍', noise: 0.45, sight: 0.7 },
};

export const OPENING = [
  { t: '처음에는 뉴스 속 이야기였다.', s: '"원인 불명의 감염… 시민 여러분은 실내에 머물러 주십시오."' },
  { t: '사흘 만에 도시는 조용해졌다.', s: '거리를 걷는 건 사람이 아니었다.' },
  { t: '라디오에서 마지막 방송이 흘러나왔다.', s: '"생존자는 100일을 버텨 주십시오. 구조 헬기가 갑니다. 무전기로 신호를 보내 주십시오."' },
  { t: '나는 주택가의 작은 집에 숨었다.', s: '오늘이 1일째. 살아남자.' },
];

export const TUTORIAL = [
  { id: 'move', text: 'WASD(모바일은 왼쪽 조이스틱)로 움직여 보세요.' },
  { id: 'loot', text: '빛나는 상자나 가구에 다가가 E(모바일은 [손] 버튼)로 뒤져 보세요.' },
  { id: 'stats', text: '왼쪽 위 수치를 확인하세요. 배고픔·목마름이 0이 되면 체력이 줄어요. 음식은 가방(Tab)에서 먹어요.' },
  { id: 'fight', text: '좀비들이 몰려와요! 마우스로 조준하고 클릭(누르고 있으면 연사)으로 쏘세요. R은 재장전. 모바일은 [사격]이 자동 조준해요.' },
  { id: 'barricade', text: '은신처 문의 바리케이드에서 E를 길게 눌러 나무판자로 수리하세요.' },
  { id: 'night', text: '밤이 오면 좀비가 은신처로 몰려와요. 은신처 안에서 버티거나 침대에서 잠을 자세요.' },
];
