// ㅎㅂ교실 달팽길 - 자리 배치 (선생님 전용)
// state.seating: { mode, rule, pairCols, pair: [학생 id 또는 ''], group: [학생 id 또는 ''] }
// pair: 2칸씩 한 짝, 앞줄 왼쪽부터 순서대로 / group: 4칸씩 한 모둠. 두 배치는 따로 저장됨.

const SEAT_RULES = {
  pair: [
    { id: 'any', label: '성별 상관없이' },
    { id: 'mixed', label: '남녀끼리 짝 (남여)' },
    { id: 'same', label: '같은 성별끼리 짝 (남남 · 여여)' }
  ],
  group: [
    { id: 'any', label: '성별 상관없이' },
    { id: 'mixed', label: '모둠마다 남녀 고루 섞기' },
    { id: 'same', label: '같은 성별끼리 모둠' }
  ]
};
const GROUP_SIZE = 4;

let selectedSeatStudentId = '';
let seatUndoStack = []; // 이 화면에서 바꾼 내용 되돌리기용 (새로고침하면 비워짐)

// ---------- 그림 ----------
function getDeskSvg(empty) {
  const top = empty ? '#f1f5f9' : '#f3c98b';
  const edge = empty ? '#cbd5e1' : '#a8692f';
  const side = empty ? '#e2e8f0' : '#d99f58';
  const chair = empty ? '#e2e8f0' : '#7fb2d9';
  const chairEdge = empty ? '#cbd5e1' : '#3f759f';
  return `
    <svg viewBox="0 0 120 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="34" y="62" width="52" height="20" rx="6" fill="${chair}" stroke="${chairEdge}" stroke-width="2"/>
      <rect x="30" y="81" width="60" height="10" rx="5" fill="${chair}" stroke="${chairEdge}" stroke-width="2"/>
      <rect x="4" y="10" width="112" height="56" rx="7" fill="${side}" stroke="${edge}" stroke-width="2"/>
      <rect x="4" y="6" width="112" height="54" rx="7" fill="${top}" stroke="${edge}" stroke-width="2"/>
      ${empty ? '' : '<path d="M14 16 H62 M52 52 H106" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.45"/>'}
    </svg>
  `;
}

function getBoardSvg() {
  return `
    <svg class="seat-board" viewBox="0 0 600 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="칠판과 교탁">
      <rect x="60" y="4" width="480" height="66" rx="6" fill="#a8692f"/>
      <rect x="68" y="11" width="464" height="51" rx="3" fill="#256b4b"/>
      <path d="M90 22 Q200 16 300 24 M360 52 Q440 46 510 53" fill="none" stroke="#fff" stroke-width="2" opacity="0.12"/>
      <text x="300" y="45" text-anchor="middle" font-size="24" font-weight="800" fill="#f8fafc" font-family="Noto Sans KR, sans-serif">칠 판</text>
      <rect x="54" y="68" width="492" height="7" rx="3" fill="#8a5324"/>
      <rect x="430" y="64" width="22" height="5" rx="2" fill="#fff"/><rect x="457" y="64" width="16" height="5" rx="2" fill="#fde047"/>
      <rect x="478" y="60" width="28" height="9" rx="2" fill="#475569"/>
      <rect x="250" y="82" width="100" height="27" rx="5" fill="#d99f58" stroke="#a8692f" stroke-width="2"/>
      <text x="300" y="101" text-anchor="middle" font-size="14" font-weight="700" fill="#5b3413" font-family="Noto Sans KR, sans-serif">교탁</text>
    </svg>
  `;
}

// ---------- 자리 데이터 ----------
// 삭제된 학생과 중복을 빼고, 학생 수에 맞게 책상 수를 채운 배열
function getSeats(mode) {
  const valid = new Set(state.students.map(s => s.id));
  const seats = (state.seating[mode] || []).map(id => (valid.delete(id) ? id : ''));
  while (seats.length && !seats[seats.length - 1]) seats.pop();
  const unit = mode === 'pair' ? state.seating.pairCols * 2 : GROUP_SIZE;
  const size = Math.max(1, Math.ceil(Math.max(seats.length, state.students.length) / unit)) * unit;
  while (seats.length < size) seats.push('');
  return seats;
}

function getUnseatedStudents(seats) {
  return [...state.students].filter(s => !seats.includes(s.id)).sort((a, b) => a.number - b.number);
}

function saveSeats(seats) {
  const { mode } = state.seating;
  seatUndoStack.push({ mode, seats: [...state.seating[mode]] });
  if (seatUndoStack.length > 30) seatUndoStack.shift();
  state.seating[mode] = seats;
  selectedSeatStudentId = '';
  saveState(state);
  rerenderSeating();
}

function chunkSeats(seats, size) {
  const chunks = [];
  for (let i = 0; i < seats.length; i += size) chunks.push(seats.slice(i, i + size));
  return chunks;
}

// ---------- 랜덤 배정 ----------
function shuffled(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 남/여/미지정 학생 id를 각각 섞어서 반환. 미지정 학생은 어느 쪽과도 앉을 수 있음
function getShuffledByGender(students) {
  const pick = test => shuffled(students.filter(test).map(s => s.id));
  return {
    boys: pick(s => s.gender === '남'),
    girls: pick(s => s.gender === '여'),
    others: pick(s => s.gender !== '남' && s.gender !== '여')
  };
}

function makeRandomPairs(students, rule) {
  const { boys, girls, others } = getShuffledByGender(students);
  const pairs = [];
  if (rule === 'any') return chunkSeats(shuffled([...boys, ...girls, ...others]), 2);
  if (rule === 'mixed') {
    while (boys.length && girls.length) pairs.push([boys.pop(), girls.pop()]);
  } else {
    while (boys.length > 1) pairs.push([boys.pop(), boys.pop()]);
    while (girls.length > 1) pairs.push([girls.pop(), girls.pop()]);
  }
  // 규칙대로 짝지을 수 없는 나머지: 미지정 학생과 먼저 짝짓고, 그래도 남으면 서로 짝
  const rest = [...boys, ...girls];
  while (rest.length && others.length) pairs.push([rest.pop(), others.pop()]);
  pairs.push(...chunkSeats([...rest, ...others], 2));
  const full = shuffled(pairs.filter(p => p.length === 2)).map(shuffled);
  return [...full, ...pairs.filter(p => p.length === 1)];
}

function makeRandomGroups(students, rule) {
  const { boys, girls, others } = getShuffledByGender(students);
  const count = Math.ceil(students.length / GROUP_SIZE);
  const groups = Array.from({ length: count }, () => []);
  const ordered = rule === 'any'
    ? shuffled([...boys, ...girls, ...others])
    : [...boys, ...others, ...girls];

  if (rule === 'same') {
    // 성별 순서대로 잘라서 섞이는 모둠을 최대 하나로 줄임
    let start = 0;
    groups.forEach((group, i) => {
      const size = Math.floor(students.length / count) + (i < students.length % count ? 1 : 0);
      group.push(...ordered.slice(start, start + size));
      start += size;
    });
    return shuffled(groups).map(shuffled);
  }
  // 한 명씩 돌아가며 나누면 인원과 성별이 고르게 퍼짐
  ordered.forEach((id, i) => groups[i % count].push(id));
  if (rule === 'any') return groups;
  return shuffled(groups).map(group => {
    // [남 남 여 여] → [남 여 남 여]: 옆자리도 남녀가 섞이게
    const half = Math.ceil(group.length / 2);
    const first = group.slice(0, half);
    const second = group.slice(half);
    return first.flatMap((id, i) => (second[i] ? [id, second[i]] : [id]));
  });
}

function padUnits(units, size) {
  return units.flatMap(unit => [...unit, ...Array(size - unit.length).fill('')]);
}

// 규칙과 다르게 앉은 짝 또는 모둠 수 (인원 때문에 어쩔 수 없는 경우)
function countRuleExceptions(units, mode, rule) {
  if (rule === 'any') return 0;
  const genderOf = new Map(state.students.map(s => [s.id, s.gender]));
  return units.filter(unit => {
    const genders = unit.map(id => genderOf.get(id)).filter(g => g === '남' || g === '여');
    const kinds = new Set(genders).size;
    if (rule === 'same') return kinds > 1;
    return genders.length > 1 && kinds === 1;
  }).length;
}

window.randomizeSeats = function() {
  const { mode, rule } = state.seating;
  if (state.students.length === 0) {
    showToast('등록된 학생이 없습니다.', 'error');
    return;
  }
  const isPair = mode === 'pair';
  const units = isPair ? makeRandomPairs(state.students, rule) : makeRandomGroups(state.students, rule);
  const exceptions = countRuleExceptions(units, mode, rule);
  saveSeats(padUnits(units, isPair ? 2 : GROUP_SIZE));
  showToast(exceptions > 0
    ? `랜덤 배정 완료! 인원이 맞지 않아 ${isPair ? '짝' : '모둠'} ${exceptions}개는 조건과 다르게 앉았어요.`
    : '🎲 랜덤 배정 완료!', 'success');
};

window.arrangeSeatsByNumber = function() {
  const ids = [...state.students].sort((a, b) => a.number - b.number).map(s => s.id);
  if (state.seating.mode === 'pair') {
    saveSeats(ids);
  } else {
    // 1명만 남는 모둠이 없도록 인원을 고르게 나눔
    const count = Math.ceil(ids.length / GROUP_SIZE);
    const units = [];
    for (let i = 0, start = 0; i < count; i++) {
      const size = Math.floor(ids.length / count) + (i < ids.length % count ? 1 : 0);
      units.push(ids.slice(start, start + size));
      start += size;
    }
    saveSeats(padUnits(units, GROUP_SIZE));
  }
  showToast('번호순으로 배치했습니다.', 'success');
};

// ---------- 짝 자리 → 4명 모둠 ----------
function makeGroupsFromPairs() {
  const pairs = chunkSeats(getSeats('pair'), 2).map(p => p.filter(Boolean)).filter(p => p.length);
  const groups = [];
  pairs.forEach(pair => {
    const last = groups[groups.length - 1];
    if (last && last.length + pair.length <= GROUP_SIZE) last.push(...pair);
    else groups.push([...pair]);
  });
  // 1~2명만 남은 모둠에는 인원이 많은 뒤쪽 모둠에서 한 명씩 옮김
  while (groups.length > 1) {
    const smallest = groups.reduce((a, b) => (b.length < a.length ? b : a));
    const largest = groups.reduce((a, b) => (b.length >= a.length ? b : a));
    if (smallest.length >= 3 || largest.length - smallest.length <= 1) break;
    smallest.push(largest.pop());
  }
  return padUnits(groups, GROUP_SIZE);
}

window.switchSeatMode = function(mode) {
  if (!SEAT_RULES[mode] || mode === state.seating.mode) return;
  state.seating.mode = mode;
  selectedSeatStudentId = '';
  // 모둠 자리를 처음 열면 지금의 짝 자리로 자동 구성
  if (mode === 'group' && !getSeats('group').some(Boolean) && getSeats('pair').some(Boolean)) {
    state.seating.group = makeGroupsFromPairs();
    showToast('가까운 짝끼리 모아 4명 모둠으로 만들었습니다.', 'success');
  }
  saveState(state);
  rerenderSeating();
};

window.rebuildGroupsFromPairs = function() {
  if (!getSeats('pair').some(Boolean)) {
    showToast('먼저 "2명씩 앉기"에서 자리를 배치해 주세요.', 'error');
    return;
  }
  saveSeats(makeGroupsFromPairs());
  showToast('지금의 짝 자리로 모둠을 다시 만들었습니다.', 'success');
};

// ---------- 자리 바꾸기 ----------
// 학생을 해당 칸으로 옮김. 이미 앉은 학생이 있으면 서로 바꿈
function moveStudentToSeat(studentId, index) {
  const seats = getSeats(state.seating.mode);
  if (index >= seats.length || !state.students.some(s => s.id === studentId)) return;
  const from = seats.indexOf(studentId);
  if (from === index) return;
  const other = seats[index];
  seats[index] = studentId;
  if (from >= 0) seats[from] = other;
  saveSeats(seats);
}

window.clickSeat = function(index) {
  const id = getSeats(state.seating.mode)[index] || '';
  if (selectedSeatStudentId && selectedSeatStudentId !== id) {
    moveStudentToSeat(selectedSeatStudentId, index);
    return;
  }
  selectedSeatStudentId = selectedSeatStudentId ? '' : id;
  rerenderSeating();
};

window.clickUnseated = function(studentId) {
  selectedSeatStudentId = selectedSeatStudentId === studentId ? '' : studentId;
  rerenderSeating();
};

window.unseatSelected = function() {
  const seats = getSeats(state.seating.mode);
  const index = seats.indexOf(selectedSeatStudentId);
  if (index < 0) return;
  seats[index] = '';
  saveSeats(seats);
};

window.undoSeats = function() {
  const last = seatUndoStack.pop();
  if (!last) return;
  state.seating.mode = last.mode;
  state.seating[last.mode] = last.seats;
  selectedSeatStudentId = '';
  saveState(state);
  rerenderSeating();
};

window.setSeatOption = function(key, value) {
  if (key === 'rule') state.seating.rule = value;
  if (key === 'pairCols') state.seating.pairCols = Number(value);
  saveState(state);
  rerenderSeating();
};

window.dragSeatStart = function(event, studentId) {
  event.dataTransfer.setData('text/plain', studentId);
  event.dataTransfer.effectAllowed = 'move';
};

window.dropOnSeat = function(event, index) {
  event.preventDefault();
  moveStudentToSeat(event.dataTransfer.getData('text/plain'), index);
};

// ---------- 화면 ----------
function renderSeat(studentId, index, { editable, flipped }) {
  const stu = state.students.find(s => s.id === studentId);
  const classes = ['seat', flipped ? 'flipped' : '', stu ? '' : 'empty', editable && stu && stu.id === selectedSeatStudentId ? 'selected' : ''].join(' ');
  const content = `
    ${getDeskSvg(!stu)}
    <span class="seat-name">
      ${stu ? `${editable ? `<small>${stu.number}번${stu.gender === '남' || stu.gender === '여' ? ` · ${stu.gender}` : ''}</small>` : ''}<strong>${escapeHtml(stu.name)}</strong>` : (editable ? '<small>빈자리</small>' : '')}
    </span>
  `;
  if (!editable) return `<div class="${classes}">${content}</div>`;
  return `
    <button type="button" class="${classes}" onclick="clickSeat(${index})"
      aria-pressed="${Boolean(stu) && stu.id === selectedSeatStudentId}"
      ${stu ? `draggable="true" ondragstart="dragSeatStart(event, '${stu.id}')"` : ''}
      ondragover="event.preventDefault()" ondrop="dropOnSeat(event, ${index})">${content}</button>
  `;
}

function renderClassroom(editable) {
  const { mode, pairCols } = state.seating;
  const seats = getSeats(mode);
  const isPair = mode === 'pair';
  const units = chunkSeats(seats, isPair ? 2 : GROUP_SIZE);
  const cols = isPair ? pairCols : Math.min(units.length, units.length === 4 ? 2 : 3);
  return `
    <div class="classroom">
      ${getBoardSvg()}
      <div class="seat-units ${mode}" style="grid-template-columns: repeat(${cols}, minmax(${isPair ? 170 : 200}px, ${isPair ? 250 : 270}px));">
        ${units.map((unit, u) => {
          const start = u * unit.length;
          const desks = unit.map((id, i) => renderSeat(id, start + i, { editable, flipped: !isPair && i < 2 })).join('');
          if (isPair) return `<div class="seat-unit">${desks}</div>`;
          return `
            <div class="seat-group">
              <div class="seat-group-name">${u + 1}모둠 <small>(${unit.filter(Boolean).length}명)</small></div>
              <div class="seat-unit">${desks}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function rerenderSeating() {
  renderTeacherSeating(document.getElementById('main-content'));
}

function renderTeacherSeating(container) {
  const { mode, rule, pairCols } = state.seating;
  const isPair = mode === 'pair';
  const seats = getSeats(mode);
  const unseated = getUnseatedStudents(seats);
  if (!state.students.some(s => s.id === selectedSeatStudentId)) selectedSeatStudentId = '';
  const selected = state.students.find(s => s.id === selectedSeatStudentId);
  const noGender = state.students.filter(s => s.gender !== '남' && s.gender !== '여').length;
  const modeButton = (id, label) => `
    <button type="button" class="btn btn-sm ${mode === id ? 'btn-primary' : 'btn-outline'}" aria-pressed="${mode === id}" onclick="switchSeatMode('${id}')">${label}</button>
  `;

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${modeButton('pair', '👫 2명씩 앉기')}
          ${modeButton('group', '👥 4명 모둠')}
        </div>
        <button type="button" class="btn btn-sm btn-outline" onclick="openSeatingOverlay()">📺 크게 보기</button>
      </div>
      <div class="seat-controls">
        <select aria-label="랜덤 배정 조건" onchange="setSeatOption('rule', this.value)">
          ${SEAT_RULES[mode].map(r => `<option value="${r.id}" ${rule === r.id ? 'selected' : ''}>${r.label}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-sm btn-orange" onclick="randomizeSeats()">🎲 랜덤 배정</button>
        <button type="button" class="btn btn-sm btn-outline" onclick="arrangeSeatsByNumber()">🔢 번호순</button>
        ${isPair ? `
          <select aria-label="한 줄에 놓을 짝 수" onchange="setSeatOption('pairCols', this.value)">
            ${[2, 3, 4, 5].map(n => `<option value="${n}" ${pairCols === n ? 'selected' : ''}>${n}분단</option>`).join('')}
          </select>
        ` : '<button type="button" class="btn btn-sm btn-outline" onclick="rebuildGroupsFromPairs()">🔄 짝 자리로 모둠 만들기</button>'}
        <button type="button" class="btn btn-sm btn-outline" onclick="undoSeats()" ${seatUndoStack.length ? '' : 'disabled style="opacity:0.45; cursor:not-allowed;"'}>↩️ 되돌리기</button>
      </div>
      ${noGender > 0 && rule !== 'any' ? `<p style="font-size:13px; color:#c2410c; margin-top:10px;">성별이 "미지정"인 학생이 ${noGender}명 있어요. 학생 관리에서 성별을 정하면 조건에 더 잘 맞게 배정됩니다.</p>` : ''}
    </div>

    ${unseated.length > 0 ? `
      <div class="card">
        <div class="card-header" style="margin-bottom:10px;">
          <h3 class="card-title">🙋 자리가 없는 학생 (${unseated.length}명)</h3>
        </div>
        <div class="student-chip-grid">
          ${unseated.map(s => `
            <button type="button" class="student-chip ${s.id === selectedSeatStudentId ? 'selected' : ''}" style="font-family:inherit;" aria-pressed="${s.id === selectedSeatStudentId}"
              draggable="true" ondragstart="dragSeatStart(event, '${s.id}')" onclick="clickUnseated('${s.id}')">${s.number}번 ${escapeHtml(s.name)}</button>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <div class="card">
      <div class="seat-guide"><span>${selected
        ? `<strong>${escapeHtml(selected.name)}</strong> 학생을 골랐어요. 옮길 책상을 누르세요. 다른 학생이 앉아 있으면 서로 자리를 바꿉니다.`
        : '학생을 누른 다음 옮길 책상을 누르거나, 책상을 끌어다 놓으면 자리가 바뀝니다.'}</span>
        ${selected && seats.includes(selected.id) ? '<button type="button" class="btn btn-xs btn-outline" onclick="unseatSelected()">자리에서 빼기</button>' : ''}
      </div>
      ${renderClassroom(true)}
    </div>
  `;
}

// 교실 TV에 띄우는 큰 화면 (번호와 성별은 표시하지 않음)
window.openSeatingOverlay = function() {
  const overlay = document.createElement('div');
  overlay.className = 'presentation-overlay seating-overlay';
  overlay.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
      <div class="presentation-question" style="margin:0;">🪑 우리 반 자리</div>
      <button type="button" class="btn btn-danger">✕ 닫기</button>
    </div>
    ${renderClassroom(false)}
  `;
  document.body.appendChild(overlay);
  const closeButton = overlay.querySelector('button');
  closeButton.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('keydown', e => { if (e.key === 'Escape') overlay.remove(); });
  closeButton.focus();
};
