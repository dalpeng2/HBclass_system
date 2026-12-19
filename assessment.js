// ㅎㅂ교실 달팽길 - 수행평가
// state.assessments: [{ id, subject, title, date, criteria, scale, maxScore, published }]
// state.assessmentResults: { [평가 id]: { [학생 id]: { value, feedback } } }

// 평가 단계 이름(label)은 바꿔도 되지만, id는 저장된 기록과 연결되므로 바꾸지 마세요.
const ASSESSMENT_LEVELS = {
  level4: [
    { id: 'a', label: '매우 잘함', badge: 'badge-green' },
    { id: 'b', label: '잘함', badge: 'badge-blue' },
    { id: 'c', label: '보통', badge: 'badge-yellow' },
    { id: 'd', label: '노력 요함', badge: 'badge-orange' }
  ],
  level3: [
    { id: 'b', label: '잘함', badge: 'badge-green' },
    { id: 'c', label: '보통', badge: 'badge-yellow' },
    { id: 'd', label: '노력 요함', badge: 'badge-orange' }
  ]
};
const ASSESSMENT_SUBJECTS = ['국어', '수학', '사회', '과학', '영어', '도덕', '음악', '미술', '체육', '실과', '통합교과', '창의적 체험활동'];

let assessmentView = 'record'; // 'record': 기록하기 | 'overview': 전체 결과표
let selectedAssessmentId = '';

function getSortedAssessments() {
  return [...state.assessments].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function getSortedStudentList() {
  return [...state.students].sort((a, b) => a.number - b.number);
}

function getAssessmentResult(assessmentId, studentId) {
  return (state.assessmentResults[assessmentId] || {})[studentId] || { value: '', feedback: '' };
}

function hasResultValue(result) {
  return result.value !== '' && result.value !== undefined && result.value !== null;
}

function renderResultBadge(assessment, result) {
  if (!hasResultValue(result)) return '<span class="badge badge-gray">미입력</span>';
  if (assessment.scale === 'score') {
    return `<span class="badge badge-blue">${escapeHtml(result.value)} / ${escapeHtml(assessment.maxScore)}점</span>`;
  }
  const level = (ASSESSMENT_LEVELS[assessment.scale] || []).find(l => l.id === result.value);
  return level ? `<span class="badge ${level.badge}">${level.label}</span>` : '<span class="badge badge-gray">미입력</span>';
}

function countAssessmentDone(assessment) {
  return state.students.filter(s => hasResultValue(getAssessmentResult(assessment.id, s.id))).length;
}

// 입력 현황 + 단계별 인원(또는 평균)
function getAssessmentSummary(assessment) {
  const values = state.students
    .map(s => getAssessmentResult(assessment.id, s.id))
    .filter(hasResultValue)
    .map(r => r.value);
  const progress = `입력 ${values.length} / ${state.students.length}명`;
  if (values.length === 0) return progress;
  if (assessment.scale === 'score') {
    const avg = values.reduce((sum, v) => sum + Number(v), 0) / values.length;
    return `${progress} · 평균 ${Math.round(avg * 10) / 10}점`;
  }
  const counts = ASSESSMENT_LEVELS[assessment.scale]
    .map(l => `${l.label} ${values.filter(v => v === l.id).length}명`);
  return `${progress} · ${counts.join(', ')}`;
}

// ---------- 선생님 화면 ----------
function renderTeacherAssessments(container) {
  const assessments = getSortedAssessments();
  if (!assessments.some(a => a.id === selectedAssessmentId)) {
    selectedAssessmentId = assessments[0]?.id || '';
  }
  const viewButton = (view, label) => `
    <button type="button" class="btn btn-sm ${assessmentView === view ? 'btn-primary' : 'btn-outline'}" aria-pressed="${assessmentView === view}" onclick="switchAssessmentView('${view}')">${label}</button>
  `;

  container.innerHTML = `
    <div style="display:flex; gap:8px; margin-bottom:16px;">
      ${viewButton('record', '✏️ 평가 기록하기')}
      ${viewButton('overview', '📊 전체 결과표')}
    </div>
    ${assessmentView === 'overview'
      ? renderAssessmentOverview(assessments)
      : renderAssessmentList(assessments) + renderAssessmentRecord(assessments.find(a => a.id === selectedAssessmentId))}
  `;
}

function renderAssessmentList(assessments) {
  return `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📝 수행평가 목록</h3>
        <button type="button" class="btn btn-sm btn-orange" onclick="openAssessmentModal()">+ 새 수행평가 추가</button>
      </div>
      ${assessments.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">등록된 수행평가가 없습니다. 첫 수행평가를 추가해 보세요.</p>' : `
        <div class="table-wrap">
          <table class="mission-table">
            <thead><tr><th>날짜</th><th>과목</th><th>평가 이름</th><th>입력</th><th>학생 공개</th><th>관리</th></tr></thead>
            <tbody>
              ${assessments.map(a => {
                const isActive = a.id === selectedAssessmentId;
                return `
                  <tr class="${isActive ? 'active' : ''}">
                    <td style="white-space:nowrap;">${escapeHtml(a.date)}</td>
                    <td><strong>${escapeHtml(a.subject)}</strong></td>
                    <td><strong>${escapeHtml(a.title)}</strong></td>
                    <td id="assessment-count-${a.id}" style="white-space:nowrap;">${countAssessmentDone(a)} / ${state.students.length}명</td>
                    <td><span class="badge ${a.published ? 'badge-green' : 'badge-gray'}">${a.published ? '공개 중' : '🔒 비공개'}</span></td>
                    <td>
                      <div style="display:flex; gap:6px; white-space:nowrap;">
                        <button type="button" class="btn btn-xs ${isActive ? 'btn-primary' : 'btn-outline'}" onclick="selectAssessment('${a.id}')">기록</button>
                        <button type="button" class="btn btn-xs btn-outline" onclick="toggleAssessmentPublished('${a.id}')">${a.published ? '비공개로' : '공개하기'}</button>
                        <button type="button" class="btn btn-xs btn-outline" onclick="openAssessmentModal('${a.id}')">수정</button>
                        <button type="button" class="btn btn-xs btn-danger" onclick="deleteAssessment('${a.id}')">삭제</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderAssessmentRecord(a) {
  if (!a) return '';
  return `
    <div class="card" id="assessment-record-card" style="scroll-margin-top:76px;">
      <div class="card-header">
        <div>
          <span class="badge badge-blue" style="margin-bottom:6px;">${escapeHtml(a.subject)}</span>
          <h3 style="font-size:18px; font-weight:800;">${escapeHtml(a.title)}</h3>
          ${a.criteria ? `<p style="font-size:13px; color:var(--text-muted); margin-top:4px; white-space:pre-wrap;">평가 기준: ${escapeHtml(a.criteria)}</p>` : ''}
          <p id="assessment-summary" style="font-size:13px; font-weight:600; margin-top:6px;">${getAssessmentSummary(a)}</p>
        </div>
        <span style="font-size:13px; color:var(--text-muted);">입력하면 자동 저장됩니다</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>번호 / 이름</th><th>결과</th><th style="width:45%;">한 줄 의견 (공개하면 학생에게도 보임)</th></tr></thead>
          <tbody>
            ${getSortedStudentList().map(stu => {
              const result = getAssessmentResult(a.id, stu.id);
              const input = a.scale === 'score' ? `
                <div style="display:flex; align-items:center; gap:6px; white-space:nowrap;">
                  <input type="number" class="assessment-score" min="0" max="${escapeHtml(a.maxScore)}" step="any" value="${escapeHtml(result.value)}"
                    aria-label="${escapeHtml(stu.name)} 점수" style="width:90px;" onchange="saveAssessmentScore('${a.id}', '${stu.id}', this)" onkeydown="moveToNextInput(event)" />
                  / ${escapeHtml(a.maxScore)}점
                </div>
              ` : `
                <div style="display:flex; gap:6px; white-space:nowrap;">
                  ${ASSESSMENT_LEVELS[a.scale].map(l => `
                    <button type="button" class="btn btn-xs ${result.value === l.id ? 'btn-primary' : 'btn-outline'}" aria-pressed="${result.value === l.id}" onclick="setAssessmentLevel('${a.id}', '${stu.id}', '${l.id}')">${l.label}</button>
                  `).join('')}
                </div>
              `;
              return `
                <tr>
                  <td style="white-space:nowrap;"><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                  <td>${input}</td>
                  <td><input type="text" class="assessment-feedback" value="${escapeHtml(result.feedback)}" placeholder="선택 입력" aria-label="${escapeHtml(stu.name)} 의견"
                    style="min-width:200px;" onchange="saveAssessmentFeedback('${a.id}', '${stu.id}', this)" onkeydown="moveToNextInput(event)" /></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAssessmentOverview(assessments) {
  const students = getSortedStudentList();
  return `
    <div class="card">
      <div class="card-header"><h3 class="card-title">📊 전체 수행평가 결과표</h3></div>
      ${assessments.length === 0 || students.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">표시할 수행평가나 학생이 없습니다.</p>' : `
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">평가 이름을 누르면 기록 화면으로 이동합니다. 결과에 마우스를 올리면 의견이 보입니다.</p>
        <div class="table-wrap overview-wrap">
          <table class="overview-table">
            <thead>
              <tr>
                <th class="overview-name">학생</th>
                ${assessments.map(a => `
                  <th><button type="button" class="overview-mission-btn" onclick="selectAssessment('${a.id}')">[${escapeHtml(a.subject)}] ${escapeHtml(a.title)}</button></th>
                `).join('')}
              </tr>
            </thead>
            <tbody>
              ${students.map(stu => `
                <tr>
                  <td class="overview-name"><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                  ${assessments.map(a => {
                    const result = getAssessmentResult(a.id, stu.id);
                    return `<td title="${escapeHtml(result.feedback)}">${renderResultBadge(a, result)}${result.feedback ? ' 💬' : ''}</td>`;
                  }).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function rerenderAssessments() {
  renderTeacherAssessments(document.getElementById('main-content'));
}

window.switchAssessmentView = function(view) {
  assessmentView = view;
  rerenderAssessments();
};

window.selectAssessment = function(assessmentId) {
  selectedAssessmentId = assessmentId;
  assessmentView = 'record';
  rerenderAssessments();
  document.getElementById('assessment-record-card')?.scrollIntoView({ block: 'start' });
};

// 한 학생의 결과를 일부만 바꿔 저장. 성공하면 true
function updateAssessmentResult(assessmentId, studentId, changes) {
  if (session?.role !== 'teacher') return false;
  if (!state.assessments.some(a => a.id === assessmentId)) {
    showToast('이미 삭제된 수행평가입니다.', 'error');
    return false;
  }
  const results = state.assessmentResults[assessmentId] || (state.assessmentResults[assessmentId] = {});
  const next = { ...getAssessmentResult(assessmentId, studentId), ...changes };
  if (!hasResultValue(next) && !next.feedback) delete results[studentId];
  else results[studentId] = next;
  saveState(state);
  return true;
}

// 화면을 다시 그리지 않고 숫자만 갱신 (입력 중 커서 유지)
function refreshAssessmentCounts(assessmentId) {
  const a = state.assessments.find(item => item.id === assessmentId);
  const summary = document.getElementById('assessment-summary');
  const count = document.getElementById(`assessment-count-${assessmentId}`);
  if (a && summary) summary.textContent = getAssessmentSummary(a);
  if (a && count) count.textContent = `${countAssessmentDone(a)} / ${state.students.length}명`;
}

window.setAssessmentLevel = function(assessmentId, studentId, levelId) {
  const current = getAssessmentResult(assessmentId, studentId).value;
  // 선택된 단계를 다시 누르면 입력 취소
  if (updateAssessmentResult(assessmentId, studentId, { value: current === levelId ? '' : levelId })) rerenderAssessments();
};

window.saveAssessmentScore = function(assessmentId, studentId, input) {
  const a = state.assessments.find(item => item.id === assessmentId);
  const raw = input.value.trim();
  const score = Number(raw);
  if (input.validity.badInput || (raw !== '' && (Number.isNaN(score) || score < 0 || score > a?.maxScore))) {
    showToast(`0점부터 ${a?.maxScore}점까지 입력할 수 있습니다.`, 'error');
    input.value = getAssessmentResult(assessmentId, studentId).value;
    return;
  }
  if (updateAssessmentResult(assessmentId, studentId, { value: raw === '' ? '' : score })) {
    input.defaultValue = input.value;
    refreshAssessmentCounts(assessmentId);
  }
};

window.saveAssessmentFeedback = function(assessmentId, studentId, input) {
  if (updateAssessmentResult(assessmentId, studentId, { feedback: input.value.trim() })) {
    input.defaultValue = input.value;
  }
};

// Enter를 누르면 다음 학생의 같은 칸으로 이동
window.moveToNextInput = function(event) {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  const inputs = [...document.querySelectorAll(`.${event.target.className}`)];
  const next = inputs[inputs.indexOf(event.target) + 1];
  if (next) next.focus();
  else event.target.blur();
};

window.toggleAssessmentPublished = function(assessmentId) {
  const a = state.assessments.find(item => item.id === assessmentId);
  if (!a) return;
  if (!a.published && !confirm(`"${a.title}" 결과와 의견을 학생들에게 공개할까요? 학생은 자기 결과만 볼 수 있습니다.`)) return;
  a.published = !a.published;
  saveState(state);
  showToast(a.published ? '학생들에게 공개했습니다.' : '비공개로 바꿨습니다.', 'success');
  rerenderAssessments();
};

window.deleteAssessment = function(assessmentId) {
  const a = state.assessments.find(item => item.id === assessmentId);
  if (!a || !confirm(`"${a.title}" 수행평가와 학생들의 결과를 모두 삭제할까요?`)) return;
  state.assessments = state.assessments.filter(item => item.id !== assessmentId);
  delete state.assessmentResults[assessmentId];
  saveState(state);
  showToast('수행평가를 삭제했습니다.');
  rerenderAssessments();
};

window.openAssessmentModal = function(assessmentId = '') {
  const isEdit = Boolean(assessmentId);
  const initial = isEdit
    ? state.assessments.find(a => a.id === assessmentId)
    : { subject: '', title: '', date: todayStr(), criteria: '', scale: 'level4', maxScore: 100 };
  if (!initial) return;
  const getValues = () => Object.values(state.assessmentResults[assessmentId] || {}).filter(hasResultValue).map(r => r.value);
  const scaleLocked = isEdit && getValues().length > 0;
  const option = (value, label) => `<option value="${value}" ${initial.scale === value ? 'selected' : ''}>${label}</option>`;

  openModal(isEdit ? '수행평가 수정' : '새 수행평가 추가', `
    <form id="assessment-form">
      <div class="form-group">
        <label for="as-subject">과목</label>
        <input type="text" id="as-subject" list="as-subject-list" value="${escapeHtml(initial.subject)}" placeholder="선택하거나 직접 입력" required />
        <datalist id="as-subject-list">${ASSESSMENT_SUBJECTS.map(s => `<option value="${s}"></option>`).join('')}</datalist>
      </div>
      <div class="form-group">
        <label for="as-title">평가 이름</label>
        <input type="text" id="as-title" value="${escapeHtml(initial.title)}" placeholder="예: 주장하는 글쓰기" required />
      </div>
      <div class="form-group">
        <label for="as-date">평가 날짜</label>
        <input type="date" id="as-date" value="${escapeHtml(initial.date)}" required />
      </div>
      <div class="form-group">
        <label for="as-criteria">평가 기준 (선택)</label>
        <textarea id="as-criteria" rows="3" placeholder="예: 주장과 알맞은 근거를 들어 글을 쓸 수 있다.">${escapeHtml(initial.criteria)}</textarea>
      </div>
      <div class="form-group">
        <label for="as-scale">평가 방식</label>
        <select id="as-scale" ${scaleLocked ? 'disabled' : ''}>
          ${option('level4', '4단계 (매우 잘함 · 잘함 · 보통 · 노력 요함)')}
          ${option('level3', '3단계 (잘함 · 보통 · 노력 요함)')}
          ${option('score', '점수')}
        </select>
        ${scaleLocked ? '<span style="font-size:12px; color:var(--text-muted);">이미 입력한 결과가 있어 평가 방식은 바꿀 수 없습니다.</span>' : ''}
      </div>
      <div class="form-group ${initial.scale === 'score' ? '' : 'hidden'}" id="as-max-group">
        <label for="as-max">만점</label>
        <input type="number" id="as-max" min="1" value="${escapeHtml(initial.maxScore)}" required />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="submit" class="btn btn-orange">${isEdit ? '수정 내용 저장' : '추가'}</button>
      </div>
    </form>
  `);

  const scaleSelect = document.getElementById('as-scale');
  const maxInput = document.getElementById('as-max');
  scaleSelect.addEventListener('change', () => {
    document.getElementById('as-max-group').classList.toggle('hidden', scaleSelect.value !== 'score');
    if (scaleSelect.value !== 'score') maxInput.value = 100;
  });

  document.getElementById('assessment-form').addEventListener('submit', e => {
    e.preventDefault();
    const values = {
      subject: document.getElementById('as-subject').value.trim(),
      title: document.getElementById('as-title').value.trim(),
      date: document.getElementById('as-date').value,
      criteria: document.getElementById('as-criteria').value.trim(),
      scale: scaleSelect.value,
      maxScore: Number(maxInput.value)
    };
    if (!values.subject || !values.title) {
      showToast('과목과 평가 이름을 입력하세요.', 'error');
      return;
    }
    if (isEdit) {
      const target = state.assessments.find(a => a.id === assessmentId);
      if (!target) {
        closeModal();
        showToast('이미 삭제된 수행평가입니다.', 'error');
        return;
      }
      // 창을 연 뒤 다른 탭에서 결과가 입력됐을 수 있으므로 저장 시점에 다시 확인
      const existing = getValues();
      if (existing.length > 0 && values.scale !== target.scale) {
        showToast('이미 입력한 결과가 있어 평가 방식을 바꿀 수 없습니다.', 'error');
        return;
      }
      if (values.scale === 'score' && existing.some(v => v > values.maxScore)) {
        showToast('이미 입력한 점수보다 만점을 낮출 수 없습니다.', 'error');
        return;
      }
      Object.assign(target, values);
    } else {
      const created = { id: uid('as'), ...values, published: false };
      state.assessments.push(created);
      selectedAssessmentId = created.id;
    }
    saveState(state);
    closeModal();
    assessmentView = 'record';
    showToast(isEdit ? '수행평가를 수정했습니다.' : '수행평가를 추가했습니다.', 'success');
    rerenderAssessments();
  });
};

// ---------- 학생 화면 (공개된 평가의 본인 결과만) ----------
function renderStudentAssessments(container, student) {
  const published = getSortedAssessments().filter(a => a.published);
  container.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">📝 나의 수행평가</h3></div>
      ${published.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">아직 공개된 수행평가 결과가 없습니다.</p>' : published.map(a => {
        const result = getAssessmentResult(a.id, student.id);
        return `
          <div style="border:1px solid var(--border-color); border-radius:12px; padding:16px; margin-bottom:12px;">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <div>
                <span class="badge badge-gray">${escapeHtml(a.subject)}</span>
                <span style="font-size:12px; color:var(--text-muted);">${escapeHtml(a.date)}</span>
                <div style="font-size:16px; font-weight:800; margin-top:4px;">${escapeHtml(a.title)}</div>
              </div>
              ${hasResultValue(result) ? renderResultBadge(a, result) : '<span class="badge badge-gray">아직 결과가 없어요</span>'}
            </div>
            ${a.criteria ? `<p style="font-size:13px; color:var(--text-muted); margin-top:8px; white-space:pre-wrap;">평가 기준: ${escapeHtml(a.criteria)}</p>` : ''}
            ${result.feedback ? `<p style="font-size:14px; margin-top:10px; padding:10px 12px; background:#fff7ed; border-radius:10px;">🐌 ${escapeHtml(result.feedback)}</p>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}
