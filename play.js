// ㅎㅂ교실 달팽길 - 놀이 모음 (선생님 전용)
// state.plays: [{ id, name, place, players, time, materials, howTo, note }]

const PLAY_PLACES = ['교실', '운동장', '체육관', '어디서나'];

let playSearch = '';
let playPlace = ''; // ''이면 전체

function getFilteredPlays() {
  const keyword = playSearch.trim().toLowerCase();
  return state.plays
    .filter(p => !playPlace || p.place === playPlace)
    .filter(p => !keyword || [p.name, p.howTo, p.materials, p.note].some(v => String(v || '').toLowerCase().includes(keyword)))
    .sort((a, b) => a.name.localeCompare(b.name, 'ko'));
}

function renderPlayInfo(p) {
  return [
    ['📍', '장소', p.place],
    ['👥', '인원', p.players],
    ['⏱️', '시간', p.time],
    ['🎒', '준비물', p.materials]
  ].filter(([, , value]) => value)
    .map(([icon, label, value]) => `<span class="badge badge-blue">${icon} ${label}: ${escapeHtml(value)}</span>`)
    .join('');
}

function renderTeacherPlays(container) {
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🎲 우리 반 놀이 모음</h3>
        <button type="button" class="btn btn-sm btn-orange" onclick="openPlayModal()">+ 새 놀이 추가</button>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="text" id="play-search" value="${escapeHtml(playSearch)}" placeholder="놀이 이름, 방법, 준비물로 찾기" aria-label="놀이 찾기" style="flex:1; min-width:200px;" />
        <select id="play-place-filter" aria-label="장소로 찾기" style="width:auto;">
          <option value="">모든 장소</option>
          ${PLAY_PLACES.map(place => `<option value="${place}" ${playPlace === place ? 'selected' : ''}>${place}</option>`).join('')}
        </select>
      </div>
    </div>
    <div id="play-list">${renderPlayList()}</div>
  `;

  // 검색 중 커서가 유지되도록 목록만 다시 그림
  const refreshList = () => { document.getElementById('play-list').innerHTML = renderPlayList(); };
  document.getElementById('play-search').addEventListener('input', e => {
    playSearch = e.target.value;
    refreshList();
  });
  document.getElementById('play-place-filter').addEventListener('change', e => {
    playPlace = e.target.value;
    refreshList();
  });
}

function renderPlayList() {
  const plays = getFilteredPlays();
  if (plays.length === 0) {
    return `<div class="card"><p style="color:var(--text-muted); font-size:14px;">${state.plays.length === 0 ? '등록된 놀이가 없습니다. 첫 놀이를 추가해 보세요!' : '조건에 맞는 놀이가 없습니다.'}</p></div>`;
  }
  return `
    <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">놀이 ${plays.length}개</p>
    <div class="play-grid">
      ${plays.map(p => `
        <div class="card play-card">
          <h3 style="font-size:18px; font-weight:800;">${escapeHtml(p.name)}</h3>
          <div class="play-info">${renderPlayInfo(p)}</div>
          <div class="play-howto">${escapeHtml(p.howTo)}</div>
          ${p.note ? `<p class="play-note">📝 ${escapeHtml(p.note)}</p>` : ''}
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:auto;">
            <button type="button" class="btn btn-xs btn-primary" onclick="openPlayOverlay('${p.id}')">📺 크게 보기</button>
            <button type="button" class="btn btn-xs btn-outline" onclick="openPlayModal('${p.id}')">수정</button>
            <button type="button" class="btn btn-xs btn-danger" onclick="deletePlay('${p.id}')">삭제</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

window.openPlayModal = function(playId = '') {
  const isEdit = Boolean(playId);
  const initial = isEdit
    ? state.plays.find(p => p.id === playId)
    : { name: '', place: '교실', players: '', time: '', materials: '', howTo: '', note: '' };
  if (!initial) return;

  openModal(isEdit ? '놀이 수정' : '새 놀이 추가', `
    <form id="play-form">
      <div class="form-group">
        <label for="play-name">놀이 이름</label>
        <input type="text" id="play-name" value="${escapeHtml(initial.name)}" placeholder="예: 무궁화 꽃이 피었습니다" required />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="play-place">장소</label>
          <select id="play-place">
            ${PLAY_PLACES.map(place => `<option value="${place}" ${initial.place === place ? 'selected' : ''}>${place}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label for="play-players">인원 (선택)</label>
          <input type="text" id="play-players" value="${escapeHtml(initial.players)}" placeholder="예: 반 전체, 4명씩" />
        </div>
        <div class="form-group">
          <label for="play-time">시간 (선택)</label>
          <input type="text" id="play-time" value="${escapeHtml(initial.time)}" placeholder="예: 10분" />
        </div>
      </div>
      <div class="form-group">
        <label for="play-materials">준비물 (선택)</label>
        <input type="text" id="play-materials" value="${escapeHtml(initial.materials)}" placeholder="예: 콩주머니 2개" />
      </div>
      <div class="form-group">
        <label for="play-howto">하는 방법</label>
        <textarea id="play-howto" rows="7" placeholder="1. 술래를 한 명 정해요.&#10;2. 술래는 벽을 보고 구호를 외쳐요.&#10;3. ..." required>${escapeHtml(initial.howTo)}</textarea>
      </div>
      <div class="form-group">
        <label for="play-note">선생님 메모 (선택, 크게 보기에는 나오지 않음)</label>
        <textarea id="play-note" rows="2" placeholder="예: 뛰다가 부딪히지 않도록 책상을 밀어두기">${escapeHtml(initial.note)}</textarea>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="submit" class="btn btn-orange">${isEdit ? '수정 내용 저장' : '추가'}</button>
      </div>
    </form>
  `);

  document.getElementById('play-form').addEventListener('submit', e => {
    e.preventDefault();
    const read = id => document.getElementById(id).value.trim();
    const values = {
      name: read('play-name'),
      place: read('play-place'),
      players: read('play-players'),
      time: read('play-time'),
      materials: read('play-materials'),
      howTo: read('play-howto'),
      note: read('play-note')
    };
    if (!values.name || !values.howTo) {
      showToast('놀이 이름과 하는 방법을 입력하세요.', 'error');
      return;
    }
    if (isEdit) {
      const target = state.plays.find(p => p.id === playId);
      if (!target) {
        closeModal();
        showToast('이미 삭제된 놀이입니다.', 'error');
        return;
      }
      Object.assign(target, values);
    } else {
      state.plays.push({ id: uid('play'), ...values });
      // 새로 추가한 놀이가 검색 조건에 가려지지 않도록 초기화
      playSearch = '';
      playPlace = '';
    }
    saveState(state);
    closeModal();
    showToast(isEdit ? '놀이를 수정했습니다.' : '놀이를 추가했습니다.', 'success');
    renderTeacherPlays(document.getElementById('main-content'));
  });
};

window.deletePlay = function(playId) {
  const play = state.plays.find(p => p.id === playId);
  if (!play || !confirm(`"${play.name}" 놀이를 삭제할까요?`)) return;
  state.plays = state.plays.filter(p => p.id !== playId);
  saveState(state);
  showToast('놀이를 삭제했습니다.');
  renderTeacherPlays(document.getElementById('main-content'));
};

// 교실 TV에 띄워 설명하는 큰 화면
window.openPlayOverlay = function(playId) {
  const p = state.plays.find(item => item.id === playId);
  if (!p) return;
  const overlay = document.createElement('div');
  overlay.className = 'presentation-overlay';
  overlay.innerHTML = `
    <div class="presentation-header">
      <div>
        <span class="badge badge-orange">🎲 오늘의 놀이</span>
        <div class="presentation-question" style="font-size:36px;">${escapeHtml(p.name)}</div>
        <div class="play-info large">${renderPlayInfo(p)}</div>
      </div>
      <button type="button" class="btn btn-danger">✕ 닫기</button>
    </div>
    <div class="card play-howto-large">${escapeHtml(p.howTo)}</div>
  `;
  document.body.appendChild(overlay);
  const closeButton = overlay.querySelector('button');
  closeButton.addEventListener('click', () => overlay.remove());
  overlay.addEventListener('keydown', e => { if (e.key === 'Escape') overlay.remove(); });
  closeButton.focus();
};
