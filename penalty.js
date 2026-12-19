// ㅎㅂ교실 달팽길 - 학급 규칙 & 벌점 체크판
// 체크 한 번 = state.pointLogs 기록 하나. 체크판에 표시되는 기록에는 presetId와 slot(0, 1, 2)이 있음.
// 예전에 준 상점(points > 0)은 데이터에는 남아 있지만 화면과 합계에서는 제외함.

const PENALTY_SLOTS = [0, 1, 2]; // 벌점 항목 하나당 체크 칸 수

function getPenaltyItems() {
  return state.pointPresets.filter(p => p.type === 'minus');
}

function getPenaltyLogs(studentId) {
  return state.pointLogs.filter(l => l.points < 0 && (!studentId || l.studentId === studentId));
}

function getPenaltyTotal(studentId) {
  return getPenaltyLogs(studentId).reduce((sum, l) => sum + l.points, 0);
}

function findPenaltyCheck(studentId, presetId, slot) {
  return state.pointLogs.find(l => l.studentId === studentId && l.presetId === presetId && l.slot === slot);
}

function renderPenaltyTotal(studentId) {
  const total = getPenaltyTotal(studentId);
  return `<span class="badge ${total < 0 ? 'badge-red' : 'badge-gray'}">${total}점</span>`;
}

// ---------- 선생님 화면 ----------
function renderTeacherPoints(container) {
  const students = [...state.students].sort((a, b) => a.number - b.number);
  const items = getPenaltyItems();
  const checks = new Map(
    state.pointLogs.filter(l => l.slot !== undefined).map(l => [`${l.studentId}|${l.presetId}|${l.slot}`, l])
  );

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
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">칸을 누르면 벌점이 기록되고, 한 번 더 누르면 취소됩니다. 항목마다 ${PENALTY_SLOTS.length}번까지 체크할 수 있습니다.</p>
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
                    <td>
                      <div class="penalty-slots">
                        ${PENALTY_SLOTS.map(slot => {
                          const log = checks.get(`${stu.id}|${p.id}|${slot}`);
                          return `<button type="button" class="penalty-check ${log ? 'on' : ''}" aria-pressed="${Boolean(log)}"
                            aria-label="${stu.number}번 ${escapeHtml(stu.name)}, ${escapeHtml(p.title)}, ${slot + 1}번째 칸"
                            title="${log ? `${escapeHtml(log.createdAt)} 체크` : ''}"
                            onclick="togglePenaltyCheck('${stu.id}', '${p.id}', ${slot}, this)">${log ? '✓' : ''}</button>`;
                        }).join('')}
                      </div>
                    </td>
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
window.togglePenaltyCheck = function(studentId, presetId, slot, button) {
  const item = getPenaltyItems().find(p => p.id === presetId);
  if (!item || !state.students.some(s => s.id === studentId)) {
    showToast('이미 삭제된 학생이나 항목입니다.', 'error');
    rerenderPenalties();
    return;
  }
  const existing = findPenaltyCheck(studentId, presetId, slot);
  let createdAt = '';
  if (existing) {
    state.pointLogs = state.pointLogs.filter(l => l.id !== existing.id);
  } else {
    createdAt = `${todayStr()} ${nowDisplay().split(' ')[1]}`;
    state.pointLogs.push({ id: uid('log'), studentId, presetId, slot, title: item.title, points: item.points, createdAt });
  }
  saveState(state);

  button.classList.toggle('on', !existing);
  button.setAttribute('aria-pressed', String(!existing));
  button.textContent = existing ? '' : '✓';
  button.title = existing ? '' : `${createdAt} 체크`;
  document.getElementById(`penalty-total-${studentId}`).innerHTML = renderPenaltyTotal(studentId);
  document.getElementById('penalty-history').innerHTML = renderPenaltyHistory();
};

window.resetPenaltyBoard = function() {
  if (!confirm('모든 학생의 체크 칸을 비울까요? 누적 벌점과 벌점 기록은 그대로 남습니다.')) return;
  state.pointLogs.forEach(l => { delete l.slot; });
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
        <label for="penalty-points">체크 한 번에 줄 벌점 (숫자만 입력)</label>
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
  saveState(state);
  rerenderPenalties();
};

window.deletePointLog = function(logId) {
  if (!confirm('이 벌점 기록을 취소할까요?')) return;
  state.pointLogs = state.pointLogs.filter(l => l.id !== logId);
  saveState(state);
  showToast('벌점 기록을 취소했습니다.');
  rerenderPenalties();
};

// ---------- 학생 화면 ----------
function renderStudentPoints(container, student) {
  const logs = getPenaltyLogs(student.id).reverse();
  container.innerHTML = `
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
