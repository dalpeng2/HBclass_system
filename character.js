// ㅎㅂ교실 달팽길 - 학생 캐릭터와 굿즈
// 이름(name)은 자유롭게 바꿔도 되지만, id는 학생 데이터에 저장되므로 바꾸지 마세요.

// ---------- 여러 그림에서 함께 쓰는 모양 ----------
const BANGS = 'M28 58 C24 14 96 14 92 58 C86 44 74 38 62 43 C50 38 35 44 28 58 Z';
const TORSO = 'M41 90 Q60 84 79 90 L85 129 Q60 137 35 129 Z';

// ---------- 기본 캐릭터 ----------
// skin/line: 피부색과 테두리색, hair: 기본 머리, shirt: 기본 옷 색 (굿즈를 착용하면 굿즈로 바뀜)
const CHARACTERS = [
  {
    id: 'person_1', name: '씩씩이', skin: '#fde0c8', line: '#b4754a', shirt: '#60a5fa',
    hair: { front: '<path d="M27 58 C20 12 100 10 93 58 L87 46 Q66 46 50 32 Q46 44 33 46 Z" fill="#292524"/>' }
  },
  {
    id: 'person_2', name: '명랑이', skin: '#fbd3b0', line: '#a8683f', shirt: '#fb923c',
    hair: {
      back: '<path d="M78 26 C112 14 120 56 104 84 C102 66 94 52 80 44 Z" fill="#7c4a2d"/>',
      front: `<path d="${BANGS}" fill="#7c4a2d"/><circle cx="87" cy="32" r="5" fill="#22c55e"/>`
    }
  },
  {
    id: 'person_3', name: '차분이', skin: '#fde0c8', line: '#b4754a', shirt: '#a78bfa',
    hair: {
      back: '<path d="M24 56 C20 10 100 10 96 56 L101 116 Q60 126 19 116 Z" fill="#1c1917"/>',
      front: '<path d="M27 60 C22 13 98 13 93 60 Q84 48 60 28 Q36 48 27 60 Z" fill="#1c1917"/>'
    }
  },
  {
    id: 'person_4', name: '똑똑이', skin: '#e9b98f', line: '#8a5530', shirt: '#34d399',
    hair: { front: '<path d="M25 64 C18 10 102 10 95 64 L89 64 L88 49 Q60 43 32 49 L31 64 Z" fill="#44291a"/>' }
  },
  {
    id: 'person_5', name: '활발이', skin: '#c98f64', line: '#6f4023', shirt: '#facc15',
    hair: { front: '<path d="M27 57 Q19 42 29 36 Q27 22 42 23 Q48 11 61 18 Q75 11 80 23 Q94 22 92 37 Q101 44 93 57 Q88 49 82 43 Q76 48 70 41 Q62 48 55 41 Q48 48 41 42 Q33 48 27 57 Z" fill="#1c1917"/>' }
  },
  {
    id: 'person_6', name: '다정이', skin: '#fbd3b0', line: '#a8683f', shirt: '#f9a8d4',
    hair: {
      back: '<circle cx="60" cy="14" r="14" fill="#a3592a"/>',
      front: `<path d="${BANGS}" fill="#a3592a"/><path d="M49 24 Q60 29 71 24" fill="none" stroke="#ec4899" stroke-width="4" stroke-linecap="round"/>`
    }
  }
];

// ---------- 굿즈 ----------
const GOODS_SLOTS = [
  { id: 'hair', name: '헤어', icon: '💇' },
  { id: 'clothes', name: '옷', icon: '👕' },
  { id: 'acc', name: '소품', icon: '🎀' }
];

const curls = colors => [[30, 48], [35, 35], [46, 27], [60, 24], [74, 27], [85, 35], [90, 48]]
  .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="10" fill="${colors[i % colors.length]}"/>`).join('');

// back: 몸 뒤에 그려지는 부분 / front: 앞에 그려지는 부분
const GOODS = [
  { id: 'hair_short', slot: 'hair', name: '단정한 머리', front: `<path d="${BANGS}" fill="#44403c"/>` },
  { id: 'hair_bob', slot: 'hair', name: '단발머리', back: '<path d="M24 56 C20 12 100 12 96 56 L98 88 Q90 94 82 88 L38 88 Q30 94 22 88 Z" fill="#78350f"/>', front: `<path d="${BANGS}" fill="#78350f"/>` },
  { id: 'hair_twin', slot: 'hair', name: '양갈래 머리', back: '<ellipse cx="19" cy="66" rx="10" ry="18" fill="#92400e"/><ellipse cx="101" cy="66" rx="10" ry="18" fill="#92400e"/>', front: `<path d="${BANGS}" fill="#92400e"/><circle cx="25" cy="50" r="5" fill="#ec4899"/><circle cx="95" cy="50" r="5" fill="#ec4899"/>` },
  { id: 'hair_curly', slot: 'hair', name: '뽀글 머리', front: curls(['#57342a', '#6b4034']) },
  { id: 'hair_spiky', slot: 'hair', name: '번개 머리', front: '<path d="M28 56 L22 34 L36 36 L34 16 L50 27 L60 8 L70 27 L86 16 L84 36 L98 34 L92 56 L80 43 L70 50 L60 41 L50 50 L40 43 Z" fill="#2563eb" stroke="#1e40af" stroke-width="1.5" stroke-linejoin="round"/>' },
  { id: 'hair_rainbow', slot: 'hair', name: '무지개 머리', front: curls(['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#6366f1', '#a855f7']) },

  { id: 'clothes_stripe', slot: 'clothes', sleeve: '#dbeafe', name: '줄무늬 티셔츠', front: `<path d="${TORSO}" fill="#fff" stroke="#1d4ed8" stroke-width="2"/><path d="M40 99 Q60 94 80 99 M38 110 Q60 105 82 110 M37 121 Q60 116 83 121" fill="none" stroke="#1d4ed8" stroke-width="5"/>` },
  { id: 'clothes_overall', slot: 'clothes', sleeve: '#fde047', name: '멜빵바지', front: `<path d="${TORSO}" fill="#fde047"/><path d="M45 89 L50 89 L51 102 L69 102 L70 89 L75 89 L76 106 L82 108 L85 129 Q60 137 35 129 L38 108 L44 106 Z" fill="#2563eb"/><rect x="53" y="107" width="14" height="10" rx="2" fill="#1d4ed8"/><circle cx="50" cy="102" r="2" fill="#fff"/><circle cx="70" cy="102" r="2" fill="#fff"/>` },
  { id: 'clothes_hoodie', slot: 'clothes', sleeve: '#16a34a', name: '후드티', front: `<path d="${TORSO}" fill="#16a34a" stroke="#166534" stroke-width="2"/><path d="M42 90 Q60 106 78 90" fill="none" stroke="#166534" stroke-width="5" stroke-linecap="round"/><path d="M55 98 V108 M65 98 V108" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M47 125 L51 114 H69 L73 125 Z" fill="#15803d"/>` },
  { id: 'clothes_dress', slot: 'clothes', sleeve: '#f472b6', name: '물방울 원피스', front: '<path d="M43 90 Q60 84 77 90 L78 106 L94 133 Q60 144 26 133 L42 106 Z" fill="#f472b6" stroke="#be185d" stroke-width="2" stroke-linejoin="round"/><path d="M42 106 Q60 111 78 106" fill="none" stroke="#be185d" stroke-width="3"/><g fill="#fff"><circle cx="45" cy="120" r="3"/><circle cx="60" cy="125" r="3"/><circle cx="75" cy="120" r="3"/><circle cx="53" cy="97" r="2.5"/><circle cx="67" cy="97" r="2.5"/></g>' },
  { id: 'clothes_hanbok', slot: 'clothes', sleeve: '#fef3c7', name: '한복', front: '<path d="M42 106 L78 106 L93 133 Q60 144 27 133 Z" fill="#dc2626"/><path d="M41 90 Q60 84 79 90 L82 110 Q60 115 38 110 Z" fill="#fef3c7" stroke="#d97706" stroke-width="1.5"/><path d="M49 88 L62 101 L71 88" fill="none" stroke="#2563eb" stroke-width="3.5"/><path d="M62 101 L57 123 M62 101 L67 120" stroke="#2563eb" stroke-width="3.5" stroke-linecap="round"/>' },
  { id: 'clothes_cape', slot: 'clothes', sleeve: '#1d4ed8', name: '영웅 망토', back: '<path d="M40 88 L80 88 L104 138 Q82 130 60 138 Q38 130 16 138 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2" stroke-linejoin="round"/>', front: `<path d="${TORSO}" fill="#1d4ed8"/><path d="M60 98 L64 107 L73 107 L66 113 L69 122 L60 116 L51 122 L54 113 L47 107 L56 107 Z" fill="#facc15"/><path d="M41 91 Q60 100 79 91" fill="none" stroke="#dc2626" stroke-width="5" stroke-linecap="round"/>` },

  { id: 'acc_glasses', slot: 'acc', name: '동그란 안경', front: '<g fill="#fff" fill-opacity="0.35" stroke="#1e293b" stroke-width="2.5"><circle cx="47" cy="60" r="10"/><circle cx="73" cy="60" r="10"/></g><path d="M57 60 Q60 57 63 60" fill="none" stroke="#1e293b" stroke-width="2.5"/>' },
  { id: 'acc_sunglasses', slot: 'acc', name: '선글라스', front: '<path d="M34 53 H86 L84 64 Q82 70 74 70 Q65 70 62 59 H58 Q55 70 46 70 Q38 70 36 64 Z" fill="#0f172a"/><path d="M42 57 L48 57 L43 64 Z M70 57 L76 57 L71 64 Z" fill="#fff" opacity="0.5"/>' },
  { id: 'acc_ribbon', slot: 'acc', name: '왕리본', front: '<path d="M82 34 L66 23 L67 43 Z M82 34 L98 23 L97 43 Z" fill="#ec4899" stroke="#be185d" stroke-width="2" stroke-linejoin="round"/><circle cx="82" cy="34" r="5" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/>' },
  { id: 'acc_cap', slot: 'acc', name: '야구 모자', front: '<path d="M30 42 C30 10 90 10 90 42 Z" fill="#ef4444" stroke="#991b1b" stroke-width="2"/><path d="M28 42 Q60 32 92 42 Q110 45 108 51 Q60 42 28 48 Z" fill="#b91c1c"/><circle cx="60" cy="18" r="3" fill="#991b1b"/>' },
  { id: 'acc_crown', slot: 'acc', name: '황금 왕관', front: '<path d="M38 33 L34 8 L48 20 L60 3 L72 20 L86 8 L82 33 Q60 26 38 33 Z" fill="#facc15" stroke="#a16207" stroke-width="2" stroke-linejoin="round"/><circle cx="60" cy="21" r="3.5" fill="#ef4444"/><circle cx="46" cy="25" r="2.5" fill="#38bdf8"/><circle cx="74" cy="25" r="2.5" fill="#38bdf8"/>' },
  { id: 'acc_scarf', slot: 'acc', name: '포근한 목도리', front: '<path d="M66 92 L78 92 L82 118 L70 120 Z" fill="#0d9488"/><path d="M37 85 Q60 100 83 85 L84 94 Q60 109 36 94 Z" fill="#14b8a6" stroke="#0f766e" stroke-width="1.5"/><path d="M71 113 L81 111" stroke="#fff" stroke-width="2"/>' }
];

// ---------- 데이터 읽기 ----------
// student.character = { base, owned: [{ itemId, missionId }], equipped: { hair, clothes, acc } }
function getCharacter(student) {
  const saved = student.character || {};
  return {
    chosen: CHARACTERS.some(c => c.id === saved.base),
    base: CHARACTERS.find(c => c.id === saved.base) || CHARACTERS[0],
    owned: Array.isArray(saved.owned) ? saved.owned : [],
    equipped: saved.equipped || {}
  };
}

// 완주했지만 아직 굿즈를 고르지 않은 코스 목록 (코스 하나당 굿즈 하나)
function getRewardMissions(state, student) {
  const claimed = new Set(getCharacter(student).owned.map(o => o.missionId));
  return [...state.olleMissions]
    .sort((a, b) => a.order - b.order)
    .filter(m => !claimed.has(m.id) && state.studentStamps.some(
      s => s.studentId === student.id && s.missionId === m.id && s.stage === 'finish'
    ));
}

// ---------- 그림 ----------
function getCharacterSvg(base, equipped = {}, size = 120) {
  const wornIn = slotId => GOODS.find(g => g.slot === slotId && g.id === equipped[slotId]);
  // 굿즈를 착용하지 않은 부분은 캐릭터의 기본 머리와 옷으로 표시
  const hair = wornIn('hair') || base.hair;
  const clothes = wornIn('clothes') || {
    sleeve: base.shirt,
    front: `<path d="${TORSO}" fill="${base.shirt}"/><path d="M50 88 Q60 97 70 88" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`
  };
  const acc = wornIn('acc') || {};
  const skin = `fill="${base.skin}" stroke="${base.line}" stroke-width="1.5"`;

  return `
    <svg width="${size}" height="${Math.round(size * 1.3)}" viewBox="0 -12 120 156" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${clothes.back || ''}
      ${hair.back || ''}
      <path d="M44 124 H56 V137 H44 Z M64 124 H76 V137 H64 Z" ${skin}/>
      <path d="M38 118 H82 L80 133 H62 L60 128 L58 133 H40 Z" fill="#475569"/>
      <ellipse cx="48" cy="138" rx="10" ry="5" fill="#334155"/>
      <ellipse cx="72" cy="138" rx="10" ry="5" fill="#334155"/>
      <path d="M53 84 H67 V95 H53 Z" fill="${base.skin}"/>
      ${clothes.front || ''}
      <circle cx="29" cy="118" r="6" ${skin}/>
      <circle cx="91" cy="118" r="6" ${skin}/>
      <g fill="${clothes.sleeve}" stroke="rgba(15,23,42,0.35)" stroke-width="1.5">
        <ellipse cx="35" cy="104" rx="7" ry="13" transform="rotate(22 35 104)"/>
        <ellipse cx="85" cy="104" rx="7" ry="13" transform="rotate(-22 85 104)"/>
      </g>
      <circle cx="27" cy="62" r="6" ${skin}/>
      <circle cx="93" cy="62" r="6" ${skin}/>
      <circle cx="60" cy="58" r="33" ${skin}/>
      <path d="M42 51 Q47 48 52 51 M68 51 Q73 48 78 51" fill="none" stroke="${base.line}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="47" cy="60" r="4" fill="#1e293b"/><circle cx="48.5" cy="58.5" r="1.3" fill="#fff"/>
      <circle cx="73" cy="60" r="4" fill="#1e293b"/><circle cx="74.5" cy="58.5" r="1.3" fill="#fff"/>
      <ellipse cx="38" cy="70" rx="5" ry="3" fill="#fb7185" opacity="0.45"/>
      <ellipse cx="82" cy="70" rx="5" ry="3" fill="#fb7185" opacity="0.45"/>
      <path d="M58 66 Q60 68 62 66" fill="none" stroke="${base.line}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M52 73 Q60 82 68 73 Z" fill="#be123c" stroke="#9f1239" stroke-width="1.5" stroke-linejoin="round"/>
      ${hair.front || ''}
      ${acc.front || ''}
    </svg>
  `;
}

function getStudentCharacterSvg(student, size) {
  const ch = getCharacter(student);
  return getCharacterSvg(ch.base, ch.equipped, size);
}
