// ㅎㅂ교실 달팽길 - 학급 규칙 & 벌점 체크판
// 체크 세 칸을 모두 채우면 벌점이 한 번 등록됨 (state.pointLogs에 기록 하나)
// state.penaltyChecks: { [학생 id]: { [항목 id]: { marks: [체크 시각 또는 '', ...3칸], logId: 등록된 벌점 기록 id } } }

const PENALTY_SLOTS = [0, 1, 2]; // 벌점 한 번이 등록되기까지 필요한 체크 칸

function getPenaltyItems() {
  return state.pointPresets.filter(p => p.type === 'minus');
}

function getPenaltyLogs(studentId) {
  return state.pointLogs.filter(l => l.points < 0 && (!studentId || l.studentId === studentId));
}

function getPenaltyTotal(studentId) {
  return getPenaltyLogs(studentId).reduce((sum, l) => sum + l.points, 0);
}

function getPenaltyCell(studentId, presetId) {
  const cell = (state.penaltyChecks[studentId] || {})[presetId];
  return { marks: PENALTY_SLOTS.map(i => cell?.marks?.[i] || ''), logId: cell?.logId || '' };
}

function setPenaltyCell(studentId, presetId, cell) {
  const row = state.penaltyChecks[studentId] || (state.penaltyChecks[studentId] = {});
  if (cell && cell.marks.some(Boolean)) row[presetId] = cell;
  else delete row[presetId];
}

// 예전 방식(체크 한 번 = 벌점 한 번)으로 체크판에 남아 있던 기록을 새 방식으로 옮김
function migratePenaltyChecks(data) {
  const oldChecks = data.pointLogs.filter(l => l.slot !== undefined);
  if (oldChecks.length === 0) return false;
  data.pointLogs = data.pointLogs.filter(l => l.slot === undefined);
  oldChecks.forEach(l => {
    const row = data.penaltyChecks[l.studentId] || (data.penaltyChecks[l.studentId] = {});
    const cell = row[l.presetId] || (row[l.presetId] = { marks: PENALTY_SLOTS.map(() => ''), logId: '' });
    cell.marks[l.slot] = l.createdAt || todayStr();
    if (cell.marks.every(Boolean)) {
      const { slot, ...log } = l;
      data.pointLogs.push(log);
      cell.logId = log.id;
    }
  });
  return true;
}

function renderPenaltyTotal(studentId) {
  const total = getPenaltyTotal(studentId);
  return `<span class="badge ${total < 0 ? 'badge-red' : 'badge-gray'}">${total}점</span>`;
}

// ---------- 선생님 화면 ----------
function renderTeacherPoints(container) {
  const students = [...state.students].sort((a, b) => a.number - b.number);
  const items = getPenaltyItems();

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">⚠️ 벌점 체크판</h3>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-outline" onclick="resetPenaltyBoard()">🔄 체크 칸 비우기</button>
          <button type="button" class="btn btn-sm btn-orange" onclick="openPenaltyItemModal()">+ 벌점 항목 추가</button>
        </div>
      </div>
      ${items.length === 0 || students.length === 0 ? `
        <p style="color:var(--text-muted); font-size:14px;">${items.length === 0 ? '벌점 항목을 먼저 추가해 주세요.' : '등록된 학생이 없습니다.'}</p>
      ` : `
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">칸을 누르면 체크되고, <strong>세 칸이 모두 채워지면 벌점이 한 번 등록됩니다.</strong> 체크한 칸을 다시 누르면 취소됩니다.</p>
        <div class="table-wrap overview-wrap">
          <table class="overview-table penalty-table">
            <thead>
              <tr>
                <th class="overview-name">학생</th>
                ${items.map(p => `
                  <th>
                    <div class="penalty-item">
                      <span>${escapeHtml(p.title)}</span>
                      <button type="button" class="icon-btn" title="항목 삭제" aria-label="${escapeHtml(p.title)} 항목 삭제" onclick="deletePreset('${p.id}')">&times;</button>
                    </div>
                    <span class="badge badge-red">${escapeHtml(p.points)}점</span>
                  </th>
                `).join('')}
                <th>누적 벌점</th>
              </tr>
            </thead>
            <tbody>
              ${students.map(stu => `
                <tr>
                  <td class="overview-name"><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                  ${items.map(p => `
                    <td id="penalty-cell-${stu.id}-${p.id}">${renderPenaltyCell(stu, p)}</td>
                  `).join('')}
                  <td id="penalty-total-${stu.id}">${renderPenaltyTotal(stu.id)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">📜 벌점 기록</h3></div>
      <div id="penalty-history">${renderPenaltyHistory()}</div>
    </div>
  `;
}

function renderPenaltyCell(stu, item) {
  const { marks, logId } = getPenaltyCell(stu.id, item.id);
  return `
    <div class="penalty-slots ${logId ? 'full' : ''}">
      ${PENALTY_SLOTS.map(slot => `
        <button type="button" class="penalty-check ${marks[slot] ? 'on' : ''}" aria-pressed="${Boolean(marks[slot])}"
          aria-label="${stu.number}번 ${escapeHtml(stu.name)}, ${escapeHtml(item.title)}, ${slot + 1}번째 칸"
          title="${marks[slot] ? `${escapeHtml(marks[slot])} 체크` : ''}"
          onclick="togglePenaltyCheck('${stu.id}', '${item.id}', ${slot})">${marks[slot] ? '✓' : ''}</button>
      `).join('')}
    </div>
    ${logId ? `
      <div class="penalty-done">벌점 등록됨
        <button type="button" class="btn btn-xs btn-outline" onclick="restartPenaltyCell('${stu.id}', '${item.id}')" title="벌점은 그대로 두고 칸만 비워 다시 셉니다">칸 비우기</button>
      </div>
    ` : ''}
  `;
}

function renderPenaltyHistory() {
  const logs = getPenaltyLogs().reverse();
  if (logs.length === 0) return '<p style="color:var(--text-muted); font-size:14px;">아직 기록된 벌점이 없습니다.</p>';
  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>일시</th><th>학생</th><th>사유</th><th>벌점</th><th>관리</th></tr></thead>
        <tbody>
          ${logs.map(log => {
            const stu = state.students.find(s => s.id === log.studentId);
            return `
              <tr>
                <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(log.createdAt)}</td>
                <td><strong>${stu ? `${stu.number}번 ${escapeHtml(stu.name)}` : '삭제된 학생'}</strong></td>
                <td>${escapeHtml(log.title)}</td>
                <td><span class="badge badge-red">${escapeHtml(log.points)}점</span></td>
                <td><button type="button" class="btn btn-xs btn-outline" onclick="deletePointLog('${log.id}')">취소</button></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function rerenderPenalties() {
  renderTeacherPoints(document.getElementById('main-content'));
}

// 표의 스크롤 위치가 유지되도록 누른 칸, 합계, 기록만 갱신
function refreshPenaltyCell(studentId, presetId) {
  const stu = state.students.find(s => s.id === studentId);
  const item = getPenaltyItems().find(p => p.id === presetId);
  document.getElementById(`penalty-cell-${studentId}-${presetId}`).innerHTML = renderPenaltyCell(stu, item);
  document.getElementById(`penalty-total-${studentId}`).innerHTML = renderPenaltyTotal(studentId);
  document.getElementById('penalty-history').innerHTML = renderPenaltyHistory();
}

window.togglePenaltyCheck = function(studentId, presetId, slot) {
  const item = getPenaltyItems().find(p => p.id === presetId);
  const stu = state.students.find(s => s.id === studentId);
  if (!item || !stu) {
    showToast('이미 삭제된 학생이나 항목입니다.', 'error');
    rerenderPenalties();
    return;
  }
  const cell = getPenaltyCell(studentId, presetId);
  const now = `${todayStr()} ${nowDisplay().split(' ')[1]}`;
  cell.marks[slot] = cell.marks[slot] ? '' : now;

  if (cell.logId) {
    // 세 칸 중 하나를 지우면 등록된 벌점도 취소
    state.pointLogs = state.pointLogs.filter(l => l.id !== cell.logId);
    cell.logId = '';
    showToast(`${stu.name} 학생의 "${item.title}" 벌점 등록을 취소했습니다.`);
  } else if (cell.marks.every(Boolean)) {
    cell.logId = uid('log');
    state.pointLogs.push({ id: cell.logId, studentId, presetId, title: item.title, points: item.points, createdAt: now });
    showToast(`${stu.name} 학생에게 "${item.title}" 벌점 ${item.points}점이 등록되었습니다.`, 'success');
  }
  setPenaltyCell(studentId, presetId, cell);
  saveState(state);
  refreshPenaltyCell(studentId, presetId);
  document.querySelectorAll(`#penalty-cell-${studentId}-${presetId} .penalty-check`)[slot]?.focus();
};

// 등록된 벌점은 남기고 칸만 비워서 다시 세기
window.restartPenaltyCell = function(studentId, presetId) {
  if (!state.students.some(s => s.id === studentId) || !getPenaltyItems().some(p => p.id === presetId)) {
    rerenderPenalties();
    return;
  }
  setPenaltyCell(studentId, presetId, null);
  saveState(state);
  refreshPenaltyCell(studentId, presetId);
};

window.resetPenaltyBoard = function() {
  if (!confirm('모든 학생의 체크 칸을 비울까요? 세 칸을 못 채운 체크도 사라집니다. 이미 등록된 벌점은 그대로 남습니다.')) return;
  state.penaltyChecks = {};
  saveState(state);
  showToast('체크 칸을 비웠습니다.', 'success');
  rerenderPenalties();
};

window.openPenaltyItemModal = function() {
  openModal('벌점 항목 추가', `
    <form id="penalty-item-form">
      <div class="form-group">
        <label for="penalty-title">규칙 / 벌점 이름</label>
        <input type="text" id="penalty-title" placeholder="예: 복도에서 뛰기" required />
      </div>
      <div class="form-group">
        <label for="penalty-points">체크 3번이 모이면 줄 벌점 (숫자만 입력)</label>
        <input type="number" id="penalty-points" min="1" max="20" value="1" required />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="submit" class="btn btn-primary">추가</button>
      </div>
    </form>
  `);
  document.getElementById('penalty-item-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('penalty-title').value.trim();
    const points = -Math.abs(Number(document.getElementById('penalty-points').value));
    if (!title || !points) {
      showToast('벌점 이름과 1점 이상의 점수를 입력하세요.', 'error');
      return;
    }
    state.pointPresets.push({ id: uid('pre'), title, type: 'minus', points });
    saveState(state);
    closeModal();
    showToast('벌점 항목이 추가되었습니다.', 'success');
    rerenderPenalties();
  });
};

window.deletePreset = function(presetId) {
  const item = state.pointPresets.find(p => p.id === presetId);
  if (!item || !confirm(`"${item.title}" 항목을 체크판에서 삭제할까요? 이미 준 벌점 기록은 남습니다.`)) return;
  state.pointPresets = state.pointPresets.filter(p => p.id !== presetId);
  Object.values(state.penaltyChecks).forEach(row => { delete row[presetId]; });
  saveState(state);
  rerenderPenalties();
};

window.deletePointLog = function(logId) {
  if (!confirm('이 벌점 기록을 취소할까요?')) return;
  state.pointLogs = state.pointLogs.filter(l => l.id !== logId);
  // 이 벌점을 만든 체크 칸도 함께 비움
  Object.values(state.penaltyChecks).forEach(row => {
    Object.keys(row).forEach(presetId => { if (row[presetId].logId === logId) delete row[presetId]; });
  });
  saveState(state);
  showToast('벌점 기록을 취소했습니다.');
  rerenderPenalties();
};

// ---------- 학생 화면 ----------
// 학생 본인의 항목별 체크 횟수 (많이 체크된 항목부터)
function getMyPenaltyStatus(studentId) {
  return getPenaltyItems()
    .map(item => {
      const { marks, logId } = getPenaltyCell(studentId, item.id);
      const count = marks.filter(Boolean).length;
      return { item, count, left: PENALTY_SLOTS.length - count, registered: Boolean(logId) };
    })
    .sort((a, b) => b.count - a.count);
}

function renderPenaltyDots({ count, left, registered }) {
  const level = registered ? 'full' : left === 1 ? 'danger' : '';
  return `
    <span class="penalty-dots ${level}" role="img" aria-label="${PENALTY_SLOTS.length}번 중 ${count}번 체크됨">
      ${PENALTY_SLOTS.map(i => `<span class="${i < count ? 'on' : ''}">${i < count ? '✓' : ''}</span>`).join('')}
    </span>
  `;
}

function getPenaltyMessage({ count, left, registered }) {
  if (registered) return '벌점이 등록됐어요. 다시 힘내서 지켜봐요!';
  if (count === 0) return '잘 지키고 있어요! 👍';
  if (left === 1) return '한 번만 더 체크되면 벌점이에요!';
  return `앞으로 ${left}번 더 체크되면 벌점이에요.`;
}

// 도장판(첫 화면) 위쪽 안내: 아직 벌점이 되지 않은 체크가 있을 때만
function renderPenaltyNotice(student) {
  const warnings = getMyPenaltyStatus(student.id).filter(s => s.count > 0 && !s.registered);
  if (warnings.length === 0) return '';
  const urgent = warnings.some(s => s.left === 1);
  return `
    <div class="card penalty-notice ${urgent ? 'urgent' : ''}">
      <div class="card-header" style="margin-bottom:10px;">
        <h3 class="card-title">${urgent ? '🚨 조심! 한 번만 더 체크되면 벌점이에요' : '✋ 규칙을 조금만 더 신경 써 볼까요?'}</h3>
        <button type="button" class="btn btn-xs btn-outline" onclick="openStudentPointsTab()">자세히 보기</button>
      </div>
      ${warnings.map(s => `
        <div class="penalty-status">
          ${renderPenaltyDots(s)}
          <strong>${escapeHtml(s.item.title)}</strong>
          <span>${getPenaltyMessage(s)}</span>
        </div>
      `).join('')}
    </div>
  `;
}

window.openStudentPointsTab = function() {
  currentTab = 'points';
  renderStudentShell();
  window.scrollTo(0, 0);
};

function renderStudentPoints(container, student) {
  const logs = getPenaltyLogs(student.id).reverse();
  const statuses = getMyPenaltyStatus(student.id);
  container.innerHTML = `
    ${statuses.length > 0 ? `
      <div class="card">
        <div class="card-header"><h3 class="card-title">✋ 나의 규칙 체크</h3></div>
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">같은 규칙에 체크가 ${PENALTY_SLOTS.length}번 모이면 벌점이 돼요. 벌점이 되기 전에 조심해요!</p>
        ${statuses.map(s => `
          <div class="penalty-status">
            ${renderPenaltyDots(s)}
            <strong>${escapeHtml(s.item.title)}</strong>
            <span>${getPenaltyMessage(s)}</span>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">내 누적 벌점</div>
        <div class="stat-value" style="color:var(--danger-red);">${getPenaltyTotal(student.id)}점</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3 class="card-title">📜 나의 벌점 기록</h3></div>
      ${logs.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">기록된 벌점이 없어요. 규칙을 잘 지키고 있네요! 🐌</p>' : `
        <div class="table-wrap">
          <table>
            <thead><tr><th>일시</th><th>사유</th><th>벌점</th></tr></thead>
            <tbody>
              ${logs.map(l => `
                <tr>
                  <td style="color:var(--text-muted); font-size:13px;">${escapeHtml(l.createdAt)}</td>
                  <td>${escapeHtml(l.title)}</td>
                  <td><span class="badge badge-red">${escapeHtml(l.points)}점</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}
