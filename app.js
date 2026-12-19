// ㅎㅂ교실 달팽길 - 메인 애플리케이션 로직

const SESSION_KEY = 'hb_olle_session_v1';
const LAST_LOGIN_ROLE_KEY = 'hb_olle_last_role_v1';

let state = loadState();
let session = loadSession();
let currentTab = '';

// UI 임시 상태
let selectedStudentIdsForPoints = new Set();
let selectedTaskDate = todayStr();
let selectedTaskId = '';
let selectedMissionIdForStamp = '';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(sess) {
  session = sess;
  if (sess) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  } else {
    sessionStorage.removeItem(SESSION_KEY);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 2600);
}

function openModal(title, htmlContent) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = htmlContent;
  document.getElementById('modal-backdrop').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
}

function getStudentPointsSummary(studentId) {
  const logs = state.pointLogs.filter(l => l.studentId === studentId);
  let plus = 0;
  let minus = 0;
  for (const log of logs) {
    if (log.points > 0) plus += log.points;
    else minus += Math.abs(log.points);
  }
  return { plus, minus, net: plus - minus, logs };
}

function getStudentStamps(studentId) {
  return state.studentStamps.filter(s => s.studentId === studentId);
}

function getStampRecord(studentId, missionId, stage) {
  return state.studentStamps.find(
    s => s.studentId === studentId && s.missionId === missionId && s.stage === stage
  );
}

function getStageColor(stage) {
  if (stage === 'finish') return { color: '#16a34a', shellColor: '#4ade80' };
  if (stage === 'mid') return { color: '#0077b6', shellColor: '#38bdf8' };
  return { color: '#f97316', shellColor: '#fb923c' };
}

function renderGenderBadge(gender) {
  if (gender === '남') return '<span class="badge badge-blue">남</span>';
  if (gender === '여') return '<span class="badge badge-orange">여</span>';
  return '<span class="badge badge-gray">미지정</span>';
}

// 초기화
function initApp() {
  document.getElementById('login-snail-logo').innerHTML = getSnailSvg({
    color: '#f97316',
    shellColor: '#fb923c',
    stage: 'finish',
    stamped: true,
    size: 74
  });
  document.getElementById('sidebar-snail-logo').innerHTML = getSnailSvg({
    color: '#f97316',
    shellColor: '#fb923c',
    stage: 'start',
    stamped: true,
    size: 40
  });

  bindGlobalEvents();
  renderRoot();
}

function switchLoginTab(role, shouldFocus = true) {
  const targetRole = role === 'teacher' ? 'teacher' : 'student';
  document.querySelectorAll('.login-tab').forEach(t => {
    const isTarget = t.dataset.loginRole === targetRole;
    t.classList.toggle('active', isTarget);
    t.setAttribute('aria-selected', isTarget ? 'true' : 'false');
  });
  document.getElementById('student-login-form').classList.toggle('hidden', targetRole !== 'student');
  document.getElementById('teacher-login-form').classList.toggle('hidden', targetRole !== 'teacher');

  if (shouldFocus) {
    setTimeout(() => {
      const inputId = targetRole === 'teacher' ? 'teacher-login-pw' : 'student-login-name';
      document.getElementById(inputId)?.focus();
    }, 0);
  }
}

// 다른 탭에서 저장한 내용을 이 탭으로 가져오기 (옛 데이터로 덮어쓰는 것 방지)
function syncState() {
  if (!hasExternalChange()) return false;
  state = loadState();
  return true;
}

// 작성 중인 내용이 있으면 화면을 다시 그리지 않음
function isUserEditing() {
  if (!document.getElementById('modal-backdrop').classList.contains('hidden')) return true;
  const main = document.getElementById('main-content');
  if (main.contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return true;
  return [...main.querySelectorAll('input, textarea')].some(el => el.value !== el.defaultValue);
}

// 같은 이름 + 같은 PIN을 쓰는 다른 학생이 있는지 확인
function isLoginTaken(name, pin, exceptId = '') {
  return state.students.some(s => s.id !== exceptId && s.name === name && s.pin === pin);
}

function createUniquePin(name) {
  let pin = generatePin();
  while (isLoginTaken(name, pin)) pin = generatePin();
  return pin;
}

function bindGlobalEvents() {
  // 모든 조작 직전에 최신 데이터를 먼저 불러옴
  ['click', 'submit', 'change'].forEach(type => {
    document.addEventListener(type, syncState, true);
  });
  // 다른 탭에서 저장하면 화면도 갱신
  window.addEventListener('storage', e => {
    if (e.key !== STORAGE_KEY) return;
    if (syncState() && session && !isUserEditing()) renderRoot();
  });

  // 로그인 탭 전환
  document.querySelectorAll('.login-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      switchLoginTab(tab.dataset.loginRole, true);
    });
  });

  // 학생 로그인
  document.getElementById('student-login-form').addEventListener('submit', e => {
    e.preventDefault();
    state = loadState();
    const name = document.getElementById('student-login-name').value.trim();
    const pin = document.getElementById('student-login-pin').value.trim();

    const matches = state.students.filter(
      s => s.name === name && s.pin === pin
    );
    if (matches.length === 0) {
      showToast('학생 아이디(이름) 또는 비밀번호가 일치하지 않습니다.', 'error');
      return;
    }
    if (matches.length > 1) {
      showToast('이름과 비밀번호가 같은 친구가 있어요. 선생님께 PIN을 바꿔 달라고 말씀드려 주세요.', 'error');
      return;
    }
    const student = matches[0];
    localStorage.setItem(LAST_LOGIN_ROLE_KEY, 'student');
    saveSession({ role: 'student', studentId: student.id });
    currentTab = 'passport';
    showToast(`${student.name} 학생, ㅎㅂ교실 달팽길에 오신 걸 환영해요!`, 'success');
    renderRoot();
  });

  // 선생님 로그인
  document.getElementById('teacher-login-form').addEventListener('submit', e => {
    e.preventDefault();
    state = loadState();
    const id = document.getElementById('teacher-login-id').value.trim();
    const pw = document.getElementById('teacher-login-pw').value.trim();

    if (id !== state.teacher.id || pw !== state.teacher.password) {
      showToast('선생님 아이디 또는 비밀번호가 올바르지 않습니다.', 'error');
      return;
    }
    localStorage.setItem(LAST_LOGIN_ROLE_KEY, 'teacher');
    saveSession({ role: 'teacher' });
    currentTab = 'home';
    showToast(`${state.teacher.nickname}님, 안녕하세요!`, 'success');
    renderRoot();
  });

  // 로그아웃
  document.getElementById('logout-btn').addEventListener('click', () => {
    saveSession(null);
    document.getElementById('teacher-login-pw').value = '';
    document.getElementById('student-login-pin').value = '';
    renderRoot();
  });

  // 모달 닫기
  document.getElementById('modal-close-btn').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', e => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // 모바일 메뉴
  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  // 선생님 설정 및 데이터 백업/복원
  document.getElementById('teacher-settings-btn').addEventListener('click', openTeacherSettingsModal);
  document.getElementById('backup-btn').addEventListener('click', openBackupModal);
}

function renderRoot() {
  const loginView = document.getElementById('login-view');
  const dashView = document.getElementById('dashboard-view');

  if (!session) {
    loginView.classList.remove('hidden');
    dashView.classList.add('hidden');
    const lastRole = localStorage.getItem(LAST_LOGIN_ROLE_KEY) || 'student';
    switchLoginTab(lastRole, true);
    return;
  }

  // 학생 세션 유효성 체크
  if (session.role === 'student') {
    const exists = state.students.some(s => s.id === session.studentId);
    if (!exists) {
      saveSession(null);
      loginView.classList.remove('hidden');
      dashView.classList.add('hidden');
      return;
    }
  }

  loginView.classList.add('hidden');
  dashView.classList.remove('hidden');

  document.getElementById('topbar-date').textContent = `오늘 ${todayStr()}`;

  if (session.role === 'teacher') {
    renderTeacherShell();
  } else {
    renderStudentShell();
  }
}

// ==========================================
// 1. 달팽이 선생님 대시보드
// ==========================================
const TEACHER_TABS = [
  { id: 'home', icon: '🏠', label: 'ㅎㅂ교실 현황' },
  { id: 'mood', icon: '🌤️', label: '마음 날씨' },
  { id: 'students', icon: '🧑‍🎓', label: '학생 관리' },
  { id: 'points', icon: '⭐', label: '규칙 & 상·벌점' },
  { id: 'tasks', icon: '✅', label: '과제 체크' },
  { id: 'assessments', icon: '📝', label: '수행평가' },
  { id: 'roles', icon: '🧹', label: '1인 1역할' },
  { id: 'olle', icon: '🐌', label: '달팽길 미션 & 도장' },
  { id: 'qna', icon: '💬', label: '질문 & 답변 보드' }
];

function renderTeacherShell() {
  if (!TEACHER_TABS.some(t => t.id === currentTab)) currentTab = 'home';

  document.getElementById('sidebar-user-badge').textContent = state.teacher.nickname;
  document.getElementById('topbar-user-pill').textContent = `🐌 ${state.teacher.nickname}`;
  document.getElementById('teacher-settings-btn').classList.remove('hidden');
  document.getElementById('backup-btn').classList.remove('hidden');

  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = TEACHER_TABS.map(t => `
    <button type="button" class="nav-item ${currentTab === t.id ? 'active' : ''}" data-tab="${t.id}">
      <span>${t.icon}</span>
      <span>${t.label}</span>
    </button>
  `).join('');

  nav.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      if (currentTab === 'mood') selectedMoodDate = todayStr(); // 메뉴로 들어오면 항상 오늘부터 표시
      document.getElementById('sidebar').classList.remove('open');
      renderTeacherShell();
    });
  });

  const activeMeta = TEACHER_TABS.find(t => t.id === currentTab);
  document.getElementById('page-title').textContent = activeMeta ? activeMeta.label : '';

  const main = document.getElementById('main-content');
  switch (currentTab) {
    case 'home':
      renderTeacherHome(main);
      break;
    case 'mood':
      renderTeacherMood(main);
      break;
    case 'students':
      renderTeacherStudents(main);
      break;
    case 'points':
      renderTeacherPoints(main);
      break;
    case 'tasks':
      renderTeacherTasks(main);
      break;
    case 'assessments':
      renderTeacherAssessments(main);
      break;
    case 'roles':
      renderTeacherRoles(main);
      break;
    case 'olle':
      renderTeacherOlle(main);
      break;
    case 'qna':
      renderTeacherQna(main);
      break;
  }
}

// [교사] 홈 현황
function renderTeacherHome(container) {
  const totalStudents = state.students.length;
  const totalStamps = state.studentStamps.length;
  const todayTasks = state.tasks.filter(t => t.date === todayStr());
  let doneChecks = 0;
  const possibleChecks = todayTasks.length * totalStudents;
  todayTasks.forEach(t => {
    const checks = state.taskChecks[t.id] || {};
    doneChecks += Object.values(checks).filter(v => v === 'done').length;
  });
  const taskRate = possibleChecks > 0 ? Math.round((doneChecks / possibleChecks) * 100) : 0;

  const recentLogs = [...state.pointLogs].reverse().slice(0, 6);

  container.innerHTML = `
    <div class="card" style="background: linear-gradient(135deg, #fffaf5 0%, #f0f9ff 100%);">
      <div class="card-header" style="margin-bottom:10px;">
        <h3 class="card-title">💬 달팽이 선생님의 상태메시지 (학생 화면에 표시됨)</h3>
        <button type="button" class="btn btn-xs btn-outline" onclick="openTeacherSettingsModal()">🔑 비밀번호 변경</button>
      </div>
      <form id="quick-status-form" style="display:flex; gap:8px; flex-wrap:wrap;">
        <input type="text" id="quick-status-input" value="${escapeHtml(state.teacher.statusMessage || '')}" placeholder="학생들에게 전할 오늘의 한마디를 입력하세요" style="flex:1; min-width:220px;" />
        <button type="submit" class="btn btn-orange btn-sm">상태메시지 저장</button>
      </form>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">ㅎㅂ교실 학생</div>
        <div class="stat-value">${totalStudents}명</div>
        <div class="stat-sub">등록된 전체 학생 수</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">오늘의 과제 달성률</div>
        <div class="stat-value">${taskRate}%</div>
        <div class="stat-sub">오늘 과제 ${todayTasks.length}건 기준</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">달팽이 도장 누적</div>
        <div class="stat-value">${totalStamps}개</div>
        <div class="stat-sub">달팽길 코스 ${state.olleMissions.length}개 운영 중</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">1인 1역할</div>
        <div class="stat-value">${state.classRoles.filter(r => r.studentId).length} / ${state.classRoles.length}</div>
        <div class="stat-sub">배정된 역할 수</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📌 학생별 한눈에 보기</h3>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn btn-sm btn-primary" onclick="switchTeacherTab('points')">상·벌점 주기</button>
          <button type="button" class="btn btn-sm btn-orange" onclick="switchTeacherTab('olle')">달팽이 도장 찍기</button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>번호</th>
              <th>이름</th>
              <th>1인 1역할</th>
              <th>상점 / 벌점 (순점수)</th>
              <th>달팽이 도장</th>
            </tr>
          </thead>
          <tbody>
            ${[...state.students].sort((a, b) => a.number - b.number).map(stu => {
              const pts = getStudentPointsSummary(stu.id);
              const stamps = getStudentStamps(stu.id).length;
              const role = state.classRoles.find(r => r.studentId === stu.id);
              const snailRank = getSnailTitle(stamps);
              return `
                <tr>
                  <td><strong>${stu.number}</strong></td>
                  <td>
                    <div style="display:flex; align-items:center; gap:8px;">
                      ${getCharacter(stu).chosen ? getStudentCharacterSvg(stu, 34) : ''}
                      <strong>${escapeHtml(stu.name)}</strong> ${renderGenderBadge(stu.gender)}
                    </div>
                  </td>
                  <td>${role ? `<span class="badge badge-blue">${escapeHtml(role.name)}</span>` : '<span class="badge badge-gray">미배정</span>'}</td>
                  <td>
                    <span class="badge badge-green">+${pts.plus}</span>
                    <span class="badge badge-red">-${pts.minus}</span>
                    <strong style="margin-left:6px;">(${pts.net >= 0 ? '+' : ''}${pts.net})</strong>
                  </td>
                  <td>
                    <span class="badge ${snailRank.badge}">🐌 ${stamps}개</span>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🕒 최근 상·벌점 기록</h3>
      </div>
      ${recentLogs.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">아직 기록이 없습니다.</p>' : `
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>시간</th><th>학생</th><th>사유</th><th>점수</th></tr>
            </thead>
            <tbody>
              ${recentLogs.map(log => {
                const stu = state.students.find(s => s.id === log.studentId);
                return `
                  <tr>
                    <td style="color:var(--text-muted); font-size:13px;">${escapeHtml(log.createdAt)}</td>
                    <td><strong>${stu ? `${stu.number}번 ${escapeHtml(stu.name)}` : '삭제된 학생'}</strong></td>
                    <td>${escapeHtml(log.title)}</td>
                    <td><span class="badge ${log.points >= 0 ? 'badge-green' : 'badge-red'}">${log.points >= 0 ? '+' : ''}${log.points}점</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  document.getElementById('quick-status-form').addEventListener('submit', e => {
    e.preventDefault();
    state.teacher.statusMessage = document.getElementById('quick-status-input').value.trim();
    saveState(state);
    showToast('선생님 상태메시지가 저장되었습니다! 학생 화면에도 바로 반영됩니다.', 'success');
  });
}

window.switchTeacherTab = function(tabId) {
  currentTab = tabId;
  renderTeacherShell();
};

// [교사] 학생 관리
function renderTeacherStudents(container) {
  const sorted = [...state.students].sort((a, b) => a.number - b.number);
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">➕ 학생 개별 등록</h3>
        <button type="button" id="open-bulk-student-btn" class="btn btn-sm btn-outline">📋 여러 명 한 번에 등록</button>
      </div>
      <form id="add-student-form" class="form-row" style="align-items:end;">
        <div class="form-group" style="margin-bottom:0;">
          <label>번호</label>
          <input type="number" id="new-stu-num" min="1" max="60" placeholder="예: 6" required />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>이름</label>
          <input type="text" id="new-stu-name" placeholder="학생 이름" required />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>성별</label>
          <select id="new-stu-gender">
            <option value="남">남</option>
            <option value="여">여</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>초기 PIN</label>
          <input type="text" id="new-stu-pin" value="${generatePin()}" maxlength="8" required />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>특이사항 메모</label>
          <input type="text" id="new-stu-memo" placeholder="선택 입력" />
        </div>
        <button type="submit" class="btn btn-primary">학생 추가</button>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🧑‍🎓 ㅎㅂ교실 학생 명단 (${sorted.length}명)</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>번호</th>
              <th>이름</th>
              <th>성별</th>
              <th>로그인 PIN</th>
              <th>메모</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            ${sorted.map(stu => `
              <tr>
                <td><strong>${stu.number}</strong></td>
                <td><strong>${escapeHtml(stu.name)}</strong></td>
                <td>${renderGenderBadge(stu.gender)}</td>
                <td><code>${escapeHtml(stu.pin)}</code></td>
                <td style="color:var(--text-muted); font-size:13px;">${escapeHtml(stu.memo || '-')}</td>
                <td>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-xs btn-outline" onclick="openEditStudentModal('${stu.id}')">수정</button>
                    <button type="button" class="btn btn-xs btn-danger" onclick="deleteStudent('${stu.id}')">삭제</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('add-student-form').addEventListener('submit', e => {
    e.preventDefault();
    const number = Number(document.getElementById('new-stu-num').value);
    const name = document.getElementById('new-stu-name').value.trim();
    const gender = document.getElementById('new-stu-gender').value;
    const pin = document.getElementById('new-stu-pin').value.trim() || createUniquePin(name);
    const memo = document.getElementById('new-stu-memo').value.trim();

    if (state.students.some(s => Number(s.number) === number)) {
      showToast(`${number}번 학생이 이미 존재합니다.`, 'error');
      return;
    }
    if (isLoginTaken(name, pin)) {
      showToast('이름과 PIN이 모두 같은 학생이 있습니다. 다른 PIN을 입력하세요.', 'error');
      return;
    }
    state.students.push({ id: uid('stu'), number, name, gender, pin, memo });
    saveState(state);
    showToast(`${number}번 ${name}(${gender}) 학생을 등록했습니다.`, 'success');
    renderTeacherStudents(container);
  });

  document.getElementById('open-bulk-student-btn').addEventListener('click', () => {
    openModal('학생 일괄 등록', `
      <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">
        한 줄에 한 명씩 <strong>번호 이름 성별</strong> 또는 <strong>번호 이름</strong>을 입력하세요. (성별 생략 시 미지정, PIN은 학생마다 무작위 4자리로 자동 생성되며 명단에서 확인)
      </p>
      <textarea id="bulk-student-input" rows="7" placeholder="6 강하늘 남&#10;7 윤서준 남&#10;8 송유나 여"></textarea>
      <div style="margin-top:14px; display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="button" class="btn btn-primary" id="save-bulk-students-btn">일괄 등록하기</button>
      </div>
    `);
    document.getElementById('save-bulk-students-btn').addEventListener('click', () => {
      const lines = document.getElementById('bulk-student-input').value
        .split('\n')
        .map(l => l.trim())
        .filter(Boolean);
      let added = 0;
      let nextNum = state.students.reduce((m, s) => Math.max(m, Number(s.number)), 0) + 1;
      for (const line of lines) {
        const parts = line.split(/[\s,\t]+/);
        let num = nextNum;
        let gender = '미지정';
        const lastToken = parts[parts.length - 1];
        if (lastToken === '남' || lastToken === '여') {
          gender = lastToken;
          parts.pop();
        }
        let name = '';
        if (parts.length >= 2 && !Number.isNaN(Number(parts[0]))) {
          num = Number(parts[0]);
          name = parts.slice(1).join(' ');
        } else {
          name = parts.join(' ');
        }
        if (!name) continue;
        while (state.students.some(s => Number(s.number) === num)) num++;
        state.students.push({ id: uid('stu'), number: num, name, gender, pin: createUniquePin(name), memo: '' });
        nextNum = num + 1;
        added++;
      }
      saveState(state);
      closeModal();
      showToast(`${added}명의 학생을 등록했습니다.`, 'success');
      renderTeacherStudents(document.getElementById('main-content'));
    });
  });
}

window.openEditStudentModal = function(studentId) {
  const stu = state.students.find(s => s.id === studentId);
  if (!stu) return;
  openModal('학생 정보 수정', `
    <form id="edit-stu-form">
      <div class="form-group">
        <label>번호</label>
        <input type="number" id="edit-stu-num" value="${stu.number}" required />
      </div>
      <div class="form-group">
        <label>이름</label>
        <input type="text" id="edit-stu-name" value="${escapeHtml(stu.name)}" required />
      </div>
      <div class="form-group">
        <label>성별</label>
        <select id="edit-stu-gender">
          <option value="남" ${stu.gender === '남' ? 'selected' : ''}>남</option>
          <option value="여" ${stu.gender === '여' ? 'selected' : ''}>여</option>
          <option value="미지정" ${!stu.gender || stu.gender === '미지정' ? 'selected' : ''}>미지정</option>
        </select>
      </div>
      <div class="form-group">
        <label>PIN 번호</label>
        <input type="text" id="edit-stu-pin" value="${escapeHtml(stu.pin)}" required />
      </div>
      <div class="form-group">
        <label>메모</label>
        <input type="text" id="edit-stu-memo" value="${escapeHtml(stu.memo || '')}" />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="submit" class="btn btn-primary">저장</button>
      </div>
    </form>
  `);
  document.getElementById('edit-stu-form').addEventListener('submit', e => {
    e.preventDefault();
    // 창을 연 뒤 다른 탭에서 데이터가 바뀌었을 수 있으므로 다시 찾음
    const stu = state.students.find(s => s.id === studentId);
    if (!stu) {
      closeModal();
      showToast('이미 삭제된 학생입니다.', 'error');
      return;
    }
    const name = document.getElementById('edit-stu-name').value.trim();
    const pin = document.getElementById('edit-stu-pin').value.trim() || stu.pin;
    if (isLoginTaken(name, pin, studentId)) {
      showToast('이름과 PIN이 모두 같은 학생이 있습니다. 다른 PIN을 입력하세요.', 'error');
      return;
    }
    stu.number = Number(document.getElementById('edit-stu-num').value);
    stu.name = name;
    stu.gender = document.getElementById('edit-stu-gender').value;
    stu.pin = pin;
    stu.memo = document.getElementById('edit-stu-memo').value.trim();
    saveState(state);
    closeModal();
    showToast('학생 정보가 수정되었습니다.', 'success');
    renderTeacherStudents(document.getElementById('main-content'));
  });
};

window.deleteStudent = function(studentId) {
  const stu = state.students.find(s => s.id === studentId);
  if (!stu) return;
  if (!confirm(`${stu.number}번 ${stu.name} 학생을 명단에서 삭제할까요?`)) return;
  state.students = state.students.filter(s => s.id !== studentId);
  state.classRoles.forEach(r => {
    if (r.studentId === studentId) r.studentId = '';
  });
  saveState(state);
  showToast('학생이 삭제되었습니다.');
  renderTeacherStudents(document.getElementById('main-content'));
};

// [교사] 규칙 & 상·벌점
function renderTeacherPoints(container) {
  const sorted = [...state.students].sort((a, b) => a.number - b.number);
  const plusPresets = state.pointPresets.filter(p => p.type === 'plus');
  const minusPresets = state.pointPresets.filter(p => p.type === 'minus');

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">1️⃣ 대상 학생 선택 (여러 명 선택 가능)</h3>
        <div style="display:flex; gap:6px;">
          <button type="button" id="select-all-pts-btn" class="btn btn-xs btn-outline">전체 선택</button>
          <button type="button" id="clear-all-pts-btn" class="btn btn-xs btn-outline">선택 해제</button>
        </div>
      </div>
      <div class="student-chip-grid" id="point-student-chips">
        ${sorted.map(stu => {
          const sel = selectedStudentIdsForPoints.has(stu.id);
          return `<div class="student-chip ${sel ? 'selected' : ''}" data-stu-id="${stu.id}">${stu.number}번 ${escapeHtml(stu.name)}</div>`;
        }).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">2️⃣ 학급 규칙 & 상·벌점 바로 부여</h3>
        <button type="button" id="add-preset-btn" class="btn btn-xs btn-outline">+ 규칙 항목 추가</button>
      </div>

      <p style="font-size:13px; font-weight:700; color:var(--olle-green); margin-bottom:8px;">👍 상점 항목</p>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px;">
        ${plusPresets.map(p => `
          <div style="display:inline-flex; align-items:center; gap:2px;">
            <button type="button" class="btn btn-sm btn-success" onclick="applyPresetPoint('${p.id}')">${escapeHtml(p.title)} (+${p.points})</button>
            <button type="button" class="icon-btn" style="font-size:14px;" title="항목 삭제" onclick="deletePreset('${p.id}')">&times;</button>
          </div>
        `).join('')}
      </div>

      <p style="font-size:13px; font-weight:700; color:var(--danger-red); margin-bottom:8px;">⚠️ 학급 규칙 위반 / 벌점 항목</p>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:18px;">
        ${minusPresets.map(p => `
          <div style="display:inline-flex; align-items:center; gap:2px;">
            <button type="button" class="btn btn-sm btn-danger" onclick="applyPresetPoint('${p.id}')">${escapeHtml(p.title)} (${p.points})</button>
            <button type="button" class="icon-btn" style="font-size:14px;" title="항목 삭제" onclick="deletePreset('${p.id}')">&times;</button>
          </div>
        `).join('')}
      </div>

      <form id="custom-point-form" class="form-row" style="align-items:end; padding-top:14px; border-top:1px solid var(--border-color);">
        <div class="form-group" style="margin-bottom:0;">
          <label>직접 사유 입력</label>
          <input type="text" id="custom-pt-title" placeholder="예: 청소 시간 적극 참여" required />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>점수 (상점은 양수, 벌점은 음수)</label>
          <input type="number" id="custom-pt-val" value="1" required />
        </div>
        <button type="submit" class="btn btn-primary">직접 부여하기</button>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📜 전체 상·벌점 이력</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>일시</th><th>학생</th><th>사유</th><th>점수</th><th>관리</th></tr>
          </thead>
          <tbody>
            ${[...state.pointLogs].reverse().map(log => {
              const stu = state.students.find(s => s.id === log.studentId);
              return `
                <tr>
                  <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(log.createdAt)}</td>
                  <td><strong>${stu ? `${stu.number}번 ${escapeHtml(stu.name)}` : '알 수 없음'}</strong></td>
                  <td>${escapeHtml(log.title)}</td>
                  <td><span class="badge ${log.points >= 0 ? 'badge-green' : 'badge-red'}">${log.points >= 0 ? '+' : ''}${log.points}점</span></td>
                  <td><button type="button" class="btn btn-xs btn-outline" onclick="deletePointLog('${log.id}')">취소</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.querySelectorAll('#point-student-chips .student-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const id = chip.dataset.stuId;
      if (selectedStudentIdsForPoints.has(id)) selectedStudentIdsForPoints.delete(id);
      else selectedStudentIdsForPoints.add(id);
      chip.classList.toggle('selected');
    });
  });

  document.getElementById('select-all-pts-btn').addEventListener('click', () => {
    state.students.forEach(s => selectedStudentIdsForPoints.add(s.id));
    renderTeacherPoints(container);
  });

  document.getElementById('clear-all-pts-btn').addEventListener('click', () => {
    selectedStudentIdsForPoints.clear();
    renderTeacherPoints(container);
  });

  document.getElementById('custom-point-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('custom-pt-title').value.trim();
    const pts = Number(document.getElementById('custom-pt-val').value);
    if (!title || Number.isNaN(pts) || pts === 0) {
      showToast('사유와 0이 아닌 점수를 입력하세요.', 'error');
      return;
    }
    givePointsToSelected(title, pts);
  });

  document.getElementById('add-preset-btn').addEventListener('click', () => {
    openModal('학급 규칙 / 상·벌점 항목 추가', `
      <form id="new-preset-form">
        <div class="form-group">
          <label>유형</label>
          <select id="preset-type">
            <option value="plus">👍 상점</option>
            <option value="minus">⚠️ 벌점 (규칙 위반)</option>
          </select>
        </div>
        <div class="form-group">
          <label>규칙 / 사유 이름</label>
          <input type="text" id="preset-title" placeholder="예: 인사 잘하기" required />
        </div>
        <div class="form-group">
          <label>점수 (숫자만 입력)</label>
          <input type="number" id="preset-points" min="1" max="20" value="2" required />
        </div>
        <div style="display:flex; justify-content:flex-end; gap:8px;">
          <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
          <button type="submit" class="btn btn-primary">추가</button>
        </div>
      </form>
    `);
    document.getElementById('new-preset-form').addEventListener('submit', e => {
      e.preventDefault();
      const type = document.getElementById('preset-type').value;
      const title = document.getElementById('preset-title').value.trim();
      const rawPts = Math.abs(Number(document.getElementById('preset-points').value));
      const points = type === 'plus' ? rawPts : -rawPts;
      state.pointPresets.push({ id: uid('pre'), title, type, points });
      saveState(state);
      closeModal();
      showToast('규칙 항목이 추가되었습니다.', 'success');
      renderTeacherPoints(document.getElementById('main-content'));
    });
  });
}

function givePointsToSelected(title, points) {
  if (selectedStudentIdsForPoints.size === 0) {
    showToast('먼저 대상 학생을 1명 이상 선택해 주세요.', 'error');
    return;
  }
  const ts = `${todayStr()} ${nowDisplay().split(' ')[1]}`;
  for (const stuId of selectedStudentIdsForPoints) {
    state.pointLogs.push({ id: uid('log'), studentId: stuId, title, points, createdAt: ts });
  }
  saveState(state);
  showToast(`${selectedStudentIdsForPoints.size}명에게 "${title}" (${points >= 0 ? '+' : ''}${points}점) 부여 완료!`, 'success');
  renderTeacherPoints(document.getElementById('main-content'));
}

window.applyPresetPoint = function(presetId) {
  const preset = state.pointPresets.find(p => p.id === presetId);
  if (!preset) return;
  givePointsToSelected(preset.title, preset.points);
};

window.deletePreset = function(presetId) {
  state.pointPresets = state.pointPresets.filter(p => p.id !== presetId);
  saveState(state);
  renderTeacherPoints(document.getElementById('main-content'));
};

window.deletePointLog = function(logId) {
  state.pointLogs = state.pointLogs.filter(l => l.id !== logId);
  saveState(state);
  showToast('점수 기록을 취소했습니다.');
  renderTeacherPoints(document.getElementById('main-content'));
};

// [교사] 과제 체크 (줄넘기, 숙제, 준비물 등)
function renderTeacherTasks(container) {
  const tasksForDate = state.tasks.filter(t => t.date === selectedTaskDate);
  if (!tasksForDate.some(t => t.id === selectedTaskId)) {
    selectedTaskId = tasksForDate[0]?.id || '';
  }
  const activeTask = tasksForDate.find(t => t.id === selectedTaskId);
  const sortedStudents = [...state.students].sort((a, b) => a.number - b.number);

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📅 날짜별 과제 관리 (줄넘기 · 숙제 · 준비물)</h3>
        <input type="date" id="task-date-picker" value="${selectedTaskDate}" style="width:auto;" />
      </div>

      <form id="add-task-form" class="form-row" style="align-items:end; margin-bottom:16px;">
        <div class="form-group" style="margin-bottom:0;">
          <label>분류</label>
          <select id="new-task-cat">
            <option value="줄넘기">🏃 줄넘기</option>
            <option value="숙제">📚 숙제</option>
            <option value="준비물">🎒 준비물</option>
            <option value="기타">📝 기타 과제</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0; grid-column: span 2;">
          <label>과제 내용</label>
          <input type="text" id="new-task-title" placeholder="예: 아침 줄넘기 100개 / 리코더 챙기기" required />
        </div>
        <button type="submit" class="btn btn-primary">+ 과제 추가</button>
      </form>

      <div style="display:flex; flex-wrap:wrap; gap:8px;">
        ${tasksForDate.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">이 날짜에 등록된 과제가 없습니다.</p>' : tasksForDate.map(t => `
          <div style="display:inline-flex; align-items:center; gap:4px;">
            <button type="button" class="btn btn-sm ${t.id === selectedTaskId ? 'btn-orange' : 'btn-outline'}" onclick="selectTask('${t.id}')">
              [${escapeHtml(t.category)}] ${escapeHtml(t.title)}
            </button>
            <button type="button" class="icon-btn" style="font-size:14px;" onclick="deleteTask('${t.id}')" title="과제 삭제">&times;</button>
          </div>
        `).join('')}
      </div>
    </div>

    ${activeTask ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">✅ 체크리스트: [${escapeHtml(activeTask.category)}] ${escapeHtml(activeTask.title)}</h3>
          <button type="button" class="btn btn-xs btn-success" onclick="markAllTaskDone('${activeTask.id}')">모두 완료 처리</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>번호</th><th>이름</th><th>현재 상태</th><th>체크</th></tr>
            </thead>
            <tbody>
              ${sortedStudents.map(stu => {
                const status = (state.taskChecks[activeTask.id] || {})[stu.id] || 'pending';
                const badge = status === 'done'
                  ? '<span class="badge badge-green">완료</span>'
                  : status === 'missed'
                    ? '<span class="badge badge-red">미완료</span>'
                    : '<span class="badge badge-gray">미체크</span>';
                return `
                  <tr>
                    <td><strong>${stu.number}</strong></td>
                    <td><strong>${escapeHtml(stu.name)}</strong></td>
                    <td>${badge}</td>
                    <td>
                      <div style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-xs ${status === 'done' ? 'btn-success' : 'btn-outline'}" onclick="setTaskCheck('${activeTask.id}', '${stu.id}', 'done')">완료</button>
                        <button type="button" class="btn btn-xs ${status === 'missed' ? 'btn-danger' : 'btn-outline'}" onclick="setTaskCheck('${activeTask.id}', '${stu.id}', 'missed')">미완료</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}
  `;

  document.getElementById('task-date-picker').addEventListener('change', e => {
    selectedTaskDate = e.target.value || todayStr();
    renderTeacherTasks(container);
  });

  document.getElementById('add-task-form').addEventListener('submit', e => {
    e.preventDefault();
    const category = document.getElementById('new-task-cat').value;
    const title = document.getElementById('new-task-title').value.trim();
    const newTask = { id: uid('task'), date: selectedTaskDate, category, title };
    state.tasks.push(newTask);
    selectedTaskId = newTask.id;
    saveState(state);
    showToast('과제가 추가되었습니다.', 'success');
    renderTeacherTasks(container);
  });
}

window.selectTask = function(taskId) {
  selectedTaskId = taskId;
  renderTeacherTasks(document.getElementById('main-content'));
};

window.deleteTask = function(taskId) {
  state.tasks = state.tasks.filter(t => t.id !== taskId);
  delete state.taskChecks[taskId];
  saveState(state);
  renderTeacherTasks(document.getElementById('main-content'));
};

window.setTaskCheck = function(taskId, studentId, status) {
  if (!state.taskChecks[taskId]) state.taskChecks[taskId] = {};
  state.taskChecks[taskId][studentId] = status;
  saveState(state);
  renderTeacherTasks(document.getElementById('main-content'));
};

window.markAllTaskDone = function(taskId) {
  if (!state.taskChecks[taskId]) state.taskChecks[taskId] = {};
  state.students.forEach(s => {
    state.taskChecks[taskId][s.id] = 'done';
  });
  saveState(state);
  showToast('모든 학생을 완료 처리했습니다.', 'success');
  renderTeacherTasks(document.getElementById('main-content'));
};

// [교사] 1인 1역할
function renderTeacherRoles(container) {
  const sortedStudents = [...state.students].sort((a, b) => a.number - b.number);
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🧹 1인 1역할 추가</h3>
      </div>
      <form id="add-role-form" class="form-row" style="align-items:end;">
        <div class="form-group" style="margin-bottom:0;">
          <label>역할 이름</label>
          <input type="text" id="new-role-name" placeholder="예: 칠판 지우개" required />
        </div>
        <div class="form-group" style="margin-bottom:0; grid-column: span 2;">
          <label>역할 설명</label>
          <input type="text" id="new-role-desc" placeholder="해야 할 일을 적어주세요" />
        </div>
        <button type="submit" class="btn btn-primary">+ 역할 추가</button>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📋 ㅎㅂ교실 1인 1역할 배정 및 수행 체크</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>역할</th>
              <th>할 일</th>
              <th>담당 학생</th>
              <th>수행 체크 & 상·벌점 연동</th>
              <th>관리</th>
            </tr>
          </thead>
          <tbody>
            ${state.classRoles.map(role => `
              <tr>
                <td><strong>${escapeHtml(role.name)}</strong></td>
                <td style="font-size:13px; color:var(--text-muted);">${escapeHtml(role.description || '-')}</td>
                <td>
                  <select onchange="assignRoleStudent('${role.id}', this.value)" style="min-width:130px;">
                    <option value="">-- 미배정 --</option>
                    ${sortedStudents.map(stu => `
                      <option value="${stu.id}" ${role.studentId === stu.id ? 'selected' : ''}>
                        ${stu.number}번 ${escapeHtml(stu.name)}
                      </option>
                    `).join('')}
                  </select>
                </td>
                <td>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-xs ${role.status === 'done' ? 'btn-success' : 'btn-outline'}" onclick="evaluateRole('${role.id}', 'done', 0)">수행 완료</button>
                    <button type="button" class="btn btn-xs btn-primary" onclick="evaluateRole('${role.id}', 'done', 2)">완료+상점(+2)</button>
                    <button type="button" class="btn btn-xs ${role.status === 'missed' ? 'btn-danger' : 'btn-outline'}" onclick="evaluateRole('${role.id}', 'missed', -2)">미수행 벌점(-2)</button>
                  </div>
                </td>
                <td>
                  <button type="button" class="btn btn-xs btn-outline" onclick="deleteRole('${role.id}')">삭제</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('add-role-form').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('new-role-name').value.trim();
    const description = document.getElementById('new-role-desc').value.trim();
    state.classRoles.push({ id: uid('role'), name, description, studentId: '', status: 'pending' });
    saveState(state);
    showToast('새로운 1인 1역할이 추가되었습니다.', 'success');
    renderTeacherRoles(container);
  });
}

window.assignRoleStudent = function(roleId, studentId) {
  const role = state.classRoles.find(r => r.id === roleId);
  if (!role) return;
  role.studentId = studentId;
  saveState(state);
  showToast('역할 배정이 저장되었습니다.', 'success');
};

window.evaluateRole = function(roleId, status, pointDelta) {
  const role = state.classRoles.find(r => r.id === roleId);
  if (!role) return;
  if (!role.studentId) {
    showToast('먼저 담당 학생을 배정해 주세요.', 'error');
    return;
  }
  role.status = status;
  if (pointDelta !== 0) {
    const stu = state.students.find(s => s.id === role.studentId);
    const reason = pointDelta > 0
      ? `1인 1역할(${role.name}) 성실 수행`
      : `1인 1역할(${role.name}) 미수행`;
    state.pointLogs.push({
      id: uid('log'),
      studentId: role.studentId,
      title: reason,
      points: pointDelta,
      createdAt: `${todayStr()} ${nowDisplay().split(' ')[1]}`
    });
    showToast(`${stu?.name || ''} 학생에게 ${reason} (${pointDelta > 0 ? '+' : ''}${pointDelta}점) 반영!`, 'success');
  } else {
    showToast('수행 완료로 체크했습니다.', 'success');
  }
  saveState(state);
  renderTeacherRoles(document.getElementById('main-content'));
};

window.deleteRole = function(roleId) {
  state.classRoles = state.classRoles.filter(r => r.id !== roleId);
  saveState(state);
  renderTeacherRoles(document.getElementById('main-content'));
};

// [교사] 달팽길 미션 & 달팽이 3단계 도장
const OLLE_STAGES = [
  { key: 'start', short: '시작' },
  { key: 'mid', short: '중간' },
  { key: 'finish', short: '완주' }
];
let olleView = 'stamp'; // 'stamp': 미션별 도장 찍기 | 'overview': 전체 현황

window.switchOlleView = function(view) {
  olleView = view;
  renderTeacherOlle(document.getElementById('main-content'));
};

window.openMissionFromOverview = function(missionId) {
  selectedMissionIdForStamp = missionId;
  switchOlleView('stamp');
  scrollToActiveMission();
};

function renderOlleViewTabs() {
  const tab = (view, label) => `
    <button type="button" class="btn btn-sm ${olleView === view ? 'btn-primary' : 'btn-outline'}" aria-pressed="${olleView === view}" onclick="switchOlleView('${view}')">${label}</button>
  `;
  return `
    <div style="display:flex; gap:8px; margin-bottom:16px;">
      ${tab('stamp', '🐌 미션별 도장 찍기')}
      ${tab('overview', '📊 전체 현황 한눈에 보기')}
    </div>
  `;
}

// [교사] 모든 학생 × 모든 미션 도장 현황표
function renderOlleOverview(container, missions) {
  const students = [...state.students].sort((a, b) => a.number - b.number);
  const totalPossible = missions.length * OLLE_STAGES.length;
  const stampMap = new Map(
    state.studentStamps.map(s => [`${s.studentId}|${s.missionId}|${s.stage}`, s])
  );
  const getStamp = (stuId, misId, stage) => stampMap.get(`${stuId}|${misId}|${stage}`);

  container.innerHTML = `
    ${renderOlleViewTabs()}
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📊 전체 미션 도장 현황</h3>
        <div class="overview-legend">
          ${OLLE_STAGES.map(st => `<span class="stage-chip on stage-${st.key}">${st.short}</span>`).join('')} 받음
          <span class="stage-chip">시작</span> 아직
        </div>
      </div>
      ${missions.length === 0 || students.length === 0 ? `
        <p style="color:var(--text-muted); font-size:14px;">${missions.length === 0 ? '등록된 달팽길 미션이 없습니다.' : '등록된 학생이 없습니다.'}</p>
      ` : `
        <p style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">미션 제목을 누르면 도장 찍기 화면으로 이동합니다. 받은 도장에 마우스를 올리면 날짜가 보입니다.</p>
        <div class="table-wrap overview-wrap">
          <table class="overview-table">
            <thead>
              <tr>
                <th class="overview-name">학생</th>
                <th>모은 도장</th>
                ${missions.map(m => `
                  <th><button type="button" class="overview-mission-btn" onclick="openMissionFromOverview('${m.id}')">${escapeHtml(m.title)}</button></th>
                `).join('')}
              </tr>
            </thead>
            <tbody>
              ${students.map(stu => {
                let count = 0;
                const cells = missions.map(m => `
                  <td>
                    <div class="stage-chips">
                      ${OLLE_STAGES.map(st => {
                        const rec = getStamp(stu.id, m.id, st.key);
                        if (rec) count++;
                        return `<span class="stage-chip ${rec ? `on stage-${st.key}` : ''}" title="${rec ? `${escapeHtml(rec.stampedAt)} 획득` : '아직 받지 않음'}">${st.short}</span>`;
                      }).join('')}
                    </div>
                  </td>
                `).join('');
                return `
                  <tr>
                    <td class="overview-name"><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                    <td><strong>${count}</strong> / ${totalPossible}</td>
                    ${cells}
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <th class="overview-name">완주한 학생</th>
                <th></th>
                ${missions.map(m => `
                  <th>${students.filter(stu => getStamp(stu.id, m.id, 'finish')).length} / ${students.length}명</th>
                `).join('')}
              </tr>
            </tfoot>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderTeacherOlle(container) {
  const missions = [...state.olleMissions].sort((a, b) => a.order - b.order);
  if (olleView === 'overview') {
    renderOlleOverview(container, missions);
    return;
  }
  if (!missions.some(m => m.id === selectedMissionIdForStamp)) {
    selectedMissionIdForStamp = missions[0]?.id || '';
  }
  const activeMission = missions.find(m => m.id === selectedMissionIdForStamp);
  const sortedStudents = [...state.students].sort((a, b) => a.number - b.number);

  container.innerHTML = `
    ${renderOlleViewTabs()}
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🗺️ 달팽길 미션 코스 관리</h3>
        <button type="button" id="open-add-mission-btn" class="btn btn-sm btn-orange">+ 새 달팽길 미션 추가</button>
      </div>
      ${missions.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">등록된 달팽길 미션이 없습니다.</p>' : `
        <div class="table-wrap">
          <table class="mission-table">
            <thead>
              <tr><th>순서</th><th>미션</th><th>1단계: 시작</th><th>2단계: 중간</th><th>3단계: 최종 완주</th><th>관리</th></tr>
            </thead>
            <tbody>
              ${missions.map(m => {
                const isActive = m.id === selectedMissionIdForStamp;
                return `
                  <tr class="${isActive ? 'active' : ''}">
                    <td><strong>${escapeHtml(m.order)}</strong></td>
                    <td>
                      <strong>${escapeHtml(m.title)}</strong>
                      ${m.description ? `<div style="font-size:12px; color:var(--text-muted);">${escapeHtml(m.description)}</div>` : ''}
                    </td>
                    <td>${escapeHtml(m.startLabel)}</td>
                    <td>${escapeHtml(m.midLabel)}</td>
                    <td>${escapeHtml(m.finishLabel)}</td>
                    <td>
                      <div style="display:flex; gap:6px; white-space:nowrap;">
                        <button type="button" class="btn btn-xs ${isActive ? 'btn-primary' : 'btn-outline'}" onclick="selectMissionForStamp('${m.id}')">🐌 도장판</button>
                        <button type="button" class="btn btn-xs btn-outline" onclick="openMissionModal('${m.id}')">수정</button>
                        <button type="button" class="btn btn-xs btn-danger" onclick="deleteMission('${m.id}')">삭제</button>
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

    ${activeMission ? `
      <div class="olle-course-card" id="active-mission-card" style="scroll-margin-top:76px;">
        <div class="olle-course-header">
          <div>
            <span class="olle-course-badge">달팽이 3단계 스탬프 코스</span>
            <h3 style="font-size:18px; font-weight:800;">${escapeHtml(activeMission.title)}</h3>
            <p style="font-size:13px; color:var(--text-muted); margin-top:2px;">${escapeHtml(activeMission.description)}</p>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="btn btn-xs btn-outline" onclick="stampAllStudents('${activeMission.id}', 'start')">전체 시작 도장</button>
            <button type="button" class="btn btn-xs btn-outline" onclick="stampAllStudents('${activeMission.id}', 'mid')">전체 중간 도장</button>
            <button type="button" class="btn btn-xs btn-success" onclick="stampAllStudents('${activeMission.id}', 'finish')">전체 최종 도장</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>번호 / 이름</th>
                <th>1단계: 시작<br><span style="font-weight:400;">(${escapeHtml(activeMission.startLabel)})</span></th>
                <th>2단계: 중간<br><span style="font-weight:400;">(${escapeHtml(activeMission.midLabel)})</span></th>
                <th>3단계: 최종 완주<br><span style="font-weight:400;">(${escapeHtml(activeMission.finishLabel)})</span></th>
              </tr>
            </thead>
            <tbody>
              ${sortedStudents.map(stu => {
                const sStart = getStampRecord(stu.id, activeMission.id, 'start');
                const sMid = getStampRecord(stu.id, activeMission.id, 'mid');
                const sFinish = getStampRecord(stu.id, activeMission.id, 'finish');
                return `
                  <tr>
                    <td><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                    <td>${renderTeacherStampCell(stu.id, activeMission.id, 'start', sStart)}</td>
                    <td>${renderTeacherStampCell(stu.id, activeMission.id, 'mid', sMid)}</td>
                    <td>${renderTeacherStampCell(stu.id, activeMission.id, 'finish', sFinish)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '<div class="card"><p>먼저 달팽길 미션을 추가해 주세요.</p></div>'}
  `;

  document.getElementById('open-add-mission-btn').addEventListener('click', () => openMissionModal());
}

function renderTeacherStampCell(studentId, missionId, stage, record) {
  const { color, shellColor } = getStageColor(stage);
  const svg = getSnailSvg({ color, shellColor, stage, stamped: Boolean(record), size: 46 });
  if (record) {
    return `
      <div style="display:flex; align-items:center; gap:8px;">
        <div>${svg}</div>
        <div>
          <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(record.stampedAt)}</div>
          <button type="button" class="btn btn-xs btn-outline" onclick="toggleSnailStamp('${studentId}', '${missionId}', '${stage}')">취소</button>
        </div>
      </div>
    `;
  }
  return `
    <div style="display:flex; align-items:center; gap:8px;">
      <div>${svg}</div>
      <button type="button" class="btn btn-xs btn-orange" onclick="toggleSnailStamp('${studentId}', '${missionId}', '${stage}')">🐌 도장 찍기</button>
    </div>
  `;
}

// 미션 추가/수정 공용 창 (missionId가 있으면 수정)
window.openMissionModal = function(missionId = '') {
  const isEdit = Boolean(missionId);
  const nextOrder = state.olleMissions.reduce((max, m) => Math.max(max, Number(m.order) || 0), 0) + 1;
  const initial = isEdit ? state.olleMissions.find(m => m.id === missionId) : {
    order: nextOrder,
    title: `${nextOrder}코스: `,
    description: '',
    startLabel: '미션 도전 시작',
    midLabel: '절반 도달 성공',
    finishLabel: '최종 목표 완벽 달성'
  };
  if (!initial) return;

  openModal(isEdit ? '달팽길 미션 수정' : '새 달팽길 미션 추가', `
    <form id="mission-form">
      <div class="form-group">
        <label for="mis-order">순서 (작은 번호부터 표시)</label>
        <input type="number" id="mis-order" min="1" value="${escapeHtml(initial.order)}" required />
      </div>
      <div class="form-group">
        <label for="mis-title">미션 제목</label>
        <input type="text" id="mis-title" value="${escapeHtml(initial.title)}" placeholder="예: 4코스: 바른 글씨 쓰기" required />
      </div>
      <div class="form-group">
        <label for="mis-desc">미션 설명</label>
        <input type="text" id="mis-desc" value="${escapeHtml(initial.description)}" placeholder="학생들에게 보여줄 응원 한마디" />
      </div>
      <div class="form-group">
        <label for="mis-start">1단계 (시작 도장 기준)</label>
        <input type="text" id="mis-start" value="${escapeHtml(initial.startLabel)}" required />
      </div>
      <div class="form-group">
        <label for="mis-mid">2단계 (중간 도장 기준)</label>
        <input type="text" id="mis-mid" value="${escapeHtml(initial.midLabel)}" required />
      </div>
      <div class="form-group">
        <label for="mis-finish">3단계 (최종 완주 도장 기준)</label>
        <input type="text" id="mis-finish" value="${escapeHtml(initial.finishLabel)}" required />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">취소</button>
        <button type="submit" class="btn btn-orange">${isEdit ? '수정 내용 저장' : '미션 생성'}</button>
      </div>
    </form>
  `);
  document.getElementById('mission-form').addEventListener('submit', e => {
    e.preventDefault();
    const values = {
      order: Number(document.getElementById('mis-order').value),
      title: document.getElementById('mis-title').value.trim(),
      description: document.getElementById('mis-desc').value.trim(),
      startLabel: document.getElementById('mis-start').value.trim(),
      midLabel: document.getElementById('mis-mid').value.trim(),
      finishLabel: document.getElementById('mis-finish').value.trim()
    };
    if (isEdit) {
      // 미션 ID는 그대로 두어 이미 찍은 도장이 유지됨
      const target = state.olleMissions.find(m => m.id === missionId);
      if (!target) {
        closeModal();
        showToast('이미 삭제된 미션입니다.', 'error');
        return;
      }
      Object.assign(target, values);
    } else {
      const created = { id: uid('mis'), ...values };
      state.olleMissions.push(created);
      selectedMissionIdForStamp = created.id;
    }
    saveState(state);
    closeModal();
    showToast(isEdit ? '미션이 수정되었습니다.' : '새 달팽길 미션이 추가되었습니다!', 'success');
    renderTeacherOlle(document.getElementById('main-content'));
  });
};

function scrollToActiveMission() {
  document.getElementById('active-mission-card')?.scrollIntoView({ block: 'start' });
}

window.selectMissionForStamp = function(missionId) {
  selectedMissionIdForStamp = missionId;
  renderTeacherOlle(document.getElementById('main-content'));
  scrollToActiveMission();
};

window.deleteMission = function(missionId) {
  if (!confirm('이 달팽길 미션과 관련 도장 기록을 삭제할까요?')) return;
  state.olleMissions = state.olleMissions.filter(m => m.id !== missionId);
  state.studentStamps = state.studentStamps.filter(s => s.missionId !== missionId);
  saveState(state);
  renderTeacherOlle(document.getElementById('main-content'));
};

window.toggleSnailStamp = function(studentId, missionId, stage) {
  const idx = state.studentStamps.findIndex(
    s => s.studentId === studentId && s.missionId === missionId && s.stage === stage
  );
  if (idx >= 0) {
    state.studentStamps.splice(idx, 1);
    showToast('달팽이 도장을 취소했습니다.');
  } else {
    state.studentStamps.push({
      id: uid('st'),
      studentId,
      missionId,
      stage,
      stampedAt: todayStr()
    });
    const stu = state.students.find(s => s.id === studentId);
    const stageName = stage === 'finish' ? '최종 완주' : stage === 'mid' ? '중간 도달' : '시작';
    showToast(`🐌 ${stu?.name || ''} 학생에게 [${stageName}] 달팽이 도장 쾅!`, 'success');
  }
  saveState(state);
  renderTeacherOlle(document.getElementById('main-content'));
};

window.stampAllStudents = function(missionId, stage) {
  let count = 0;
  for (const stu of state.students) {
    const exists = getStampRecord(stu.id, missionId, stage);
    if (!exists) {
      state.studentStamps.push({
        id: uid('st'),
        studentId: stu.id,
        missionId,
        stage,
        stampedAt: todayStr()
      });
      count++;
    }
  }
  saveState(state);
  showToast(`미획득 학생 ${count}명에게 달팽이 도장을 찍었습니다!`, 'success');
  renderTeacherOlle(document.getElementById('main-content'));
};

// [교사] 질문 & 답변 보드 (학생 공유 화면 지원)
let selectedQuestionIdForView = '';
let qnaShareAnonymous = false;

function renderTeacherQna(container) {
  const questions = [...(state.questions || [])].reverse();
  if (!questions.some(q => q.id === selectedQuestionIdForView)) {
    selectedQuestionIdForView = questions[0]?.id || '';
  }
  const activeQ = questions.find(q => q.id === selectedQuestionIdForView);
  const answers = activeQ
    ? (state.questionAnswers || []).filter(a => a.questionId === activeQ.id)
    : [];
  const answeredStuIds = new Set(answers.map(a => a.studentId));
  const unansweredStudents = [...state.students]
    .sort((a, b) => a.number - b.number)
    .filter(s => !answeredStuIds.has(s.id));

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">💬 학생들에게 새 질문 올리기</h3>
      </div>
      <form id="add-question-form" style="display:flex; gap:10px; flex-wrap:wrap;">
        <input type="text" id="new-question-title" placeholder="예: 오늘 급식에서 제일 맛있었던 반찬은 무엇인가요?" style="flex:1; min-width:240px;" required />
        <button type="submit" class="btn btn-orange">질문 올리기</button>
      </form>

      ${questions.length > 0 ? `
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; padding-top:14px; border-top:1px solid var(--border-color);">
          ${questions.map(q => `
            <div style="display:inline-flex; align-items:center; gap:4px;">
              <button type="button" class="btn btn-sm ${q.id === selectedQuestionIdForView ? 'btn-primary' : 'btn-outline'}" onclick="selectQuestionForView('${q.id}')">
                ${q.isActive ? '🟢 ' : ''}${escapeHtml(q.title.length > 26 ? q.title.slice(0, 26) + '...' : q.title)}
              </button>
              <button type="button" class="icon-btn" style="font-size:14px;" title="질문 삭제" onclick="deleteQuestion('${q.id}')">&times;</button>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>

    ${activeQ ? `
      <div class="card">
        <div class="card-header">
          <div>
            <span class="badge ${activeQ.isActive ? 'badge-green' : 'badge-gray'}" style="margin-bottom:6px;">
              ${activeQ.isActive ? '학생 답변 받는 중' : '마감된 질문'}
            </span>
            <h3 style="font-size:18px; font-weight:800;">Q. ${escapeHtml(activeQ.title)}</h3>
            <p style="font-size:13px; color:var(--text-muted); margin-top:2px;">
              응답 현황: <strong>${answers.length} / ${state.students.length}명</strong> (${escapeHtml(activeQ.createdAt)})
            </p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-outline" onclick="toggleQuestionActive('${activeQ.id}')">
              ${activeQ.isActive ? '질문 마감하기' : '다시 답변 받기'}
            </button>
            <button type="button" class="btn btn-sm btn-primary" onclick="openQnaShareOverlay('${activeQ.id}')">
              📺 학생 공유 화면 열기
            </button>
          </div>
        </div>

        ${answers.length === 0 ? `
          <p style="color:var(--text-muted); font-size:14px; padding:12px 0;">아직 등록된 학생 답변이 없습니다.</p>
        ` : `
          <div class="answer-board-grid">
            ${renderAnswerCardsHtml(answers, false)}
          </div>
        `}

        ${unansweredStudents.length > 0 ? `
          <div style="margin-top:16px; padding-top:12px; border-top:1px solid var(--border-color); font-size:13px; color:var(--text-muted);">
            <strong>미답변 학생 (${unansweredStudents.length}명):</strong>
            ${unansweredStudents.map(s => `${s.number}번 ${escapeHtml(s.name)}`).join(', ')}
          </div>
        ` : ''}
      </div>
    ` : '<div class="card"><p style="color:var(--text-muted);">위에서 첫 질문을 올려보세요!</p></div>'}
  `;

  document.getElementById('add-question-form').addEventListener('submit', e => {
    e.preventDefault();
    const title = document.getElementById('new-question-title').value.trim();
    if (!title) return;
    const newQ = {
      id: uid('q'),
      title,
      createdAt: todayStr(),
      isActive: true
    };
    state.questions.push(newQ);
    selectedQuestionIdForView = newQ.id;
    saveState(state);
    showToast('새 질문이 등록되었습니다! 학생들이 바로 답변할 수 있습니다.', 'success');
    renderTeacherQna(container);
  });
}

function renderAnswerCardsHtml(answers, anonymous) {
  return answers.map((ans, idx) => {
    const stu = state.students.find(s => s.id === ans.studentId);
    const authorLabel = anonymous
      ? `🐌 익명 달팽이 ${idx + 1}`
      : (stu ? `${stu.number}번 ${escapeHtml(stu.name)}` : '알 수 없음');
    return `
      <div class="answer-card">
        <div class="answer-card-content">${escapeHtml(ans.content)}</div>
        <div class="answer-card-meta">
          <strong>${authorLabel}</strong>
          <span>${escapeHtml(ans.updatedAt)}</span>
        </div>
      </div>
    `;
  }).join('');
}

window.selectQuestionForView = function(questionId) {
  selectedQuestionIdForView = questionId;
  renderTeacherQna(document.getElementById('main-content'));
};

window.toggleQuestionActive = function(questionId) {
  const q = state.questions.find(item => item.id === questionId);
  if (!q) return;
  q.isActive = !q.isActive;
  saveState(state);
  renderTeacherQna(document.getElementById('main-content'));
};

window.deleteQuestion = function(questionId) {
  if (!confirm('이 질문과 학생들의 답변을 모두 삭제할까요?')) return;
  state.questions = state.questions.filter(q => q.id !== questionId);
  state.questionAnswers = state.questionAnswers.filter(a => a.questionId !== questionId);
  saveState(state);
  renderTeacherQna(document.getElementById('main-content'));
};

window.openQnaShareOverlay = function(questionId) {
  const existing = document.getElementById('qna-share-overlay');
  if (existing) existing.remove();

  const q = state.questions.find(item => item.id === questionId);
  if (!q) return;
  const answers = (state.questionAnswers || []).filter(a => a.questionId === q.id);

  const overlay = document.createElement('div');
  overlay.id = 'qna-share-overlay';
  overlay.className = 'presentation-overlay';
  overlay.innerHTML = `
    <div class="presentation-header">
      <div>
        <span class="badge badge-orange">ㅎㅂ교실 · ${escapeHtml(state.teacher.nickname)}의 질문</span>
        <div class="presentation-question">Q. ${escapeHtml(q.title)}</div>
        <div style="font-size:14px; color:var(--text-muted); margin-top:6px;">
          총 <strong>${answers.length}명</strong>의 학생이 답변했어요!
        </div>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" id="toggle-anon-share-btn" class="btn btn-outline">
          ${qnaShareAnonymous ? '👤 이름 보이기' : '🙈 익명으로 보기'}
        </button>
        <button type="button" id="close-share-overlay-btn" class="btn btn-danger">✕ 공유 화면 닫기</button>
      </div>
    </div>

    ${answers.length === 0 ? `
      <div class="card" style="text-align:center; padding:48px;">
        <p style="font-size:18px; color:var(--text-muted); font-weight:600;">아직 도착한 답변이 없어요. 잠시만 기다려 주세요! 🐌</p>
      </div>
    ` : `
      <div class="answer-board-grid">
        ${renderAnswerCardsHtml(answers, qnaShareAnonymous)}
      </div>
    `}
  `;

  document.body.appendChild(overlay);

  document.getElementById('close-share-overlay-btn').addEventListener('click', () => {
    overlay.remove();
  });

  document.getElementById('toggle-anon-share-btn').addEventListener('click', () => {
    qnaShareAnonymous = !qnaShareAnonymous;
    openQnaShareOverlay(questionId);
  });
};

// 선생님 설정 모달 (상태메시지 & 비밀번호 변경)
window.openTeacherSettingsModal = function() {
  if (session?.role !== 'teacher') return;
  openModal('달팽이 선생님 설정', `
    <form id="teacher-status-modal-form" style="margin-bottom:20px; padding-bottom:18px; border-bottom:1px solid var(--border-color);">
      <div class="form-group">
        <label>선생님 아이디</label>
        <input type="text" value="${escapeHtml(state.teacher.id)}" disabled style="background:#f1f5f9; color:var(--text-muted);" />
      </div>
      <div class="form-group">
        <label>선생님 상태메시지 (학생 화면에 표시됨)</label>
        <input type="text" id="modal-status-msg" value="${escapeHtml(state.teacher.statusMessage || '')}" placeholder="예: 오늘도 힘차게 출발해요! 🐌" />
      </div>
      <button type="submit" class="btn btn-orange btn-sm">상태메시지 저장</button>
    </form>

    <form id="teacher-pw-modal-form">
      <h4 style="font-size:14px; font-weight:700; margin-bottom:10px;">🔑 비밀번호 변경</h4>
      <div class="form-group">
        <label>현재 비밀번호</label>
        <input type="password" id="cur-teacher-pw" placeholder="현재 비밀번호 입력" required />
      </div>
      <div class="form-group">
        <label>새 비밀번호</label>
        <input type="password" id="new-teacher-pw" placeholder="새 비밀번호 입력" required />
      </div>
      <div class="form-group">
        <label>새 비밀번호 확인</label>
        <input type="password" id="confirm-teacher-pw" placeholder="새 비밀번호 다시 입력" required />
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" class="btn btn-outline" onclick="closeModal()">닫기</button>
        <button type="submit" class="btn btn-primary">비밀번호 변경</button>
      </div>
    </form>
  `);

  document.getElementById('teacher-status-modal-form').addEventListener('submit', e => {
    e.preventDefault();
    state.teacher.statusMessage = document.getElementById('modal-status-msg').value.trim();
    saveState(state);
    showToast('상태메시지가 저장되었습니다.', 'success');
    if (currentTab === 'home') {
      renderTeacherHome(document.getElementById('main-content'));
    }
  });

  document.getElementById('teacher-pw-modal-form').addEventListener('submit', e => {
    e.preventDefault();
    const cur = document.getElementById('cur-teacher-pw').value.trim();
    const next = document.getElementById('new-teacher-pw').value.trim();
    const confirmPw = document.getElementById('confirm-teacher-pw').value.trim();

    if (cur !== state.teacher.password) {
      showToast('현재 비밀번호가 일치하지 않습니다.', 'error');
      return;
    }
    if (!next || next.length < 4) {
      showToast('새 비밀번호는 4자 이상 입력해 주세요.', 'error');
      return;
    }
    if (next !== confirmPw) {
      showToast('새 비밀번호 확인이 일치하지 않습니다.', 'error');
      return;
    }

    state.teacher.password = next;
    saveState(state);
    closeModal();
    showToast('선생님 비밀번호가 변경되었습니다! 다음 로그인부터 새 비밀번호를 사용하세요.', 'success');
  });
};

// 데이터 백업/복원 모달
function openBackupModal() {
  if (session?.role !== 'teacher') return;
  openModal('데이터 백업 및 복원 (JSON)', `
    <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">
      ㅎㅂ교실 데이터는 현재 브라우저에 자동 저장됩니다. 다른 컴퓨터로 옮기거나 안전하게 보관하려면 파일로 백업하세요.
    </p>
    <div style="display:flex; flex-direction:column; gap:10px;">
      <button type="button" id="export-json-btn" class="btn btn-primary">⬇️ 백업 파일(JSON) 다운로드</button>
      <label class="btn btn-outline" style="cursor:pointer;">
        ⬆️ 백업 파일(JSON) 불러오기
        <input type="file" id="import-json-input" accept=".json" class="hidden" />
      </label>
      <button type="button" id="reset-demo-btn" class="btn btn-danger" style="margin-top:8px;">🔄 초기 샘플 데이터로 되돌리기</button>
    </div>
  `);

  document.getElementById('export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ㅎㅂ교실_백업_${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('백업 파일이 다운로드되었습니다.', 'success');
  });

  document.getElementById('import-json-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed.students || !parsed.olleMissions) {
          throw new Error('Invalid format');
        }
        saveState(parsed);
        state = loadState(); // 예전 백업 파일에 없는 항목을 채움
        closeModal();
        showToast('데이터를 성공적으로 복원했습니다!', 'success');
        renderRoot();
      } catch {
        showToast('올바른 백업 파일이 아닙니다.', 'error');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('reset-demo-btn').addEventListener('click', () => {
    if (!confirm('모든 데이터를 초기 샘플 상태로 되돌릴까요?')) return;
    state = createDefaultState();
    saveState(state);
    closeModal();
    showToast('초기 샘플 데이터로 복원되었습니다.');
    renderRoot();
  });
}

// ==========================================
// 2. 학생용 달팽길 패스포트 대시보드
// ==========================================
const STUDENT_TABS = [
  { id: 'passport', icon: '🐌', label: '나의 달팽길 도장판' },
  { id: 'mood', icon: '🌤️', label: '오늘의 마음 날씨' },
  { id: 'character', icon: '🎨', label: '내 캐릭터 꾸미기' },
  { id: 'qna', icon: '💬', label: '선생님 질문 답하기' },
  { id: 'points', icon: '⭐', label: '내 상·벌점 내역' },
  { id: 'tasks', icon: '✅', label: '오늘의 과제' },
  { id: 'assessments', icon: '📝', label: '나의 수행평가' },
  { id: 'role', icon: '🧹', label: '내 1인 1역할' }
];

function renderStudentShell() {
  if (!STUDENT_TABS.some(t => t.id === currentTab)) currentTab = 'passport';
  const student = state.students.find(s => s.id === session.studentId);
  if (!student) return;

  document.getElementById('sidebar-user-badge').textContent = `${student.number}번 ${student.name}`;
  document.getElementById('topbar-user-pill').textContent = `🎒 ${student.number}번 ${student.name}`;
  document.getElementById('teacher-settings-btn').classList.add('hidden');
  document.getElementById('backup-btn').classList.add('hidden');

  const nav = document.getElementById('sidebar-nav');
  nav.innerHTML = STUDENT_TABS.map(t => `
    <button type="button" class="nav-item ${currentTab === t.id ? 'active' : ''}" data-tab="${t.id}">
      <span>${t.icon}</span>
      <span>${t.label}</span>
    </button>
  `).join('');

  nav.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      currentTab = btn.dataset.tab;
      document.getElementById('sidebar').classList.remove('open');
      renderStudentShell();
    });
  });

  const activeMeta = STUDENT_TABS.find(t => t.id === currentTab);
  document.getElementById('page-title').textContent = activeMeta ? activeMeta.label : '';

  const main = document.getElementById('main-content');
  switch (currentTab) {
    case 'passport':
      renderStudentPassport(main, student);
      break;
    case 'mood':
      renderStudentMood(main, student);
      break;
    case 'character':
      renderStudentCharacter(main, student);
      break;
    case 'qna':
      renderStudentQna(main, student);
      break;
    case 'points':
      renderStudentPoints(main, student);
      break;
    case 'tasks':
      renderStudentTasks(main, student);
      break;
    case 'assessments':
      renderStudentAssessments(main, student);
      break;
    case 'role':
      renderStudentRole(main, student);
      break;
  }

  const msg = (state.teacher.statusMessage || '').trim();
  if (msg) {
    const banner = document.createElement('div');
    banner.className = 'card';
    banner.style.cssText = 'background: linear-gradient(135deg, #fff7ed 0%, #ffffff 100%); border-left: 5px solid var(--olle-orange); padding: 14px 18px; margin-bottom: 18px; display:flex; align-items:center; gap:12px;';
    banner.innerHTML = `
      <span style="font-size:24px; line-height:1;">🐌</span>
      <div>
        <div style="font-size:12px; font-weight:800; color:var(--olle-orange);">${escapeHtml(state.teacher.nickname)}의 상태메시지</div>
        <div style="font-size:15px; font-weight:700; color:var(--text-main); margin-top:2px;">${escapeHtml(msg)}</div>
      </div>
    `;
    main.prepend(banner);
  }
}

// [학생] 내 캐릭터 꾸미기
function renderStudentCharacter(container, student) {
  const ch = getCharacter(student);
  const rewards = getRewardMissions(state, student);
  const ownedIds = new Set(ch.owned.map(o => o.itemId));
  const allOwned = GOODS.every(g => ownedIds.has(g.id));

  let notice = '코스를 하나 완주할 때마다 원하는 굿즈를 1개 고를 수 있어요. 최종 도장에 도전해 보세요!';
  if (allOwned) {
    notice = '모든 굿즈를 다 모았어요! 정말 대단해요! 👑';
  } else if (rewards.length > 0) {
    notice = `🎁 굿즈를 ${rewards.length}개 고를 수 있어요! (완주한 코스: ${rewards.map(m => m.title).join(', ')})`;
  }

  container.innerHTML = `
    <div class="card character-hero">
      <div>${getStudentCharacterSvg(student, 150)}</div>
      <div style="flex:1; min-width:220px;">
        <h3 style="font-size:20px; font-weight:800;">${escapeHtml(student.name)}의 ${ch.base.name}</h3>
        <p style="font-size:14px; font-weight:600; margin-top:8px; word-break:keep-all;">${escapeHtml(notice)}</p>
        <p style="font-size:13px; color:var(--text-muted); margin-top:6px;">모은 굿즈 ${GOODS.filter(g => ownedIds.has(g.id)).length} / ${GOODS.length}개</p>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🙂 기본 캐릭터 고르기</h3>
        <span style="font-size:13px; color:var(--text-muted);">언제든지 바꿀 수 있어요</span>
      </div>
      <div class="character-grid">
        ${CHARACTERS.map(c => {
          const selected = ch.chosen && c.id === ch.base.id;
          return `
            <button type="button" class="character-card ${selected ? 'selected' : ''}" aria-pressed="${selected}" onclick="chooseCharacter('${c.id}')">
              ${getCharacterSvg(c, {}, 80)}
              <strong>${c.name}</strong>
              <span>${selected ? '✅ 내 캐릭터' : '고르기'}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    ${GOODS_SLOTS.map(slot => `
      <div class="card">
        <div class="card-header"><h3 class="card-title">${slot.icon} ${slot.name}</h3></div>
        <div class="character-grid">
          ${GOODS.filter(g => g.slot === slot.id).map(g => {
            const owned = ownedIds.has(g.id);
            const worn = owned && ch.equipped[slot.id] === g.id;
            const canPick = !owned && rewards.length > 0;
            const label = worn ? '✅ 착용 중 (누르면 벗기)' : owned ? '착용하기' : canPick ? '🎁 이걸로 고르기' : '🔒 코스를 완주하면 열려요';
            return `
              <button type="button" class="character-card ${worn ? 'selected' : ''} ${canPick ? 'pickable' : ''} ${!owned && !canPick ? 'locked' : ''}"
                aria-pressed="${worn}" ${!owned && !canPick ? 'disabled' : ''}
                onclick="${owned ? 'toggleGoods' : 'pickGoods'}('${g.id}')">
                ${getCharacterSvg(ch.base, { [slot.id]: g.id }, 80)}
                <strong>${g.name}</strong>
                <span>${label}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `).join('')}
  `;
}

// 로그인한 학생의 캐릭터 데이터를 저장 가능한 형태로 준비
function getMyEditableCharacter() {
  if (session?.role !== 'student') return null;
  const student = state.students.find(s => s.id === session.studentId);
  if (!student) return null;
  const { chosen, base, owned, equipped } = getCharacter(student);
  student.character = { base: chosen ? base.id : '', owned, equipped };
  return { student, character: student.character };
}

window.chooseCharacter = function(baseId) {
  const mine = getMyEditableCharacter();
  const base = CHARACTERS.find(c => c.id === baseId);
  if (!mine || !base) return;
  mine.character.base = base.id;
  saveState(state);
  showToast(`내 캐릭터는 이제 ${base.name}!`, 'success');
  renderStudentShell();
};

window.pickGoods = function(itemId) {
  const mine = getMyEditableCharacter();
  const item = GOODS.find(g => g.id === itemId);
  if (!mine || !item || mine.character.owned.some(o => o.itemId === itemId)) return;
  const reward = getRewardMissions(state, mine.student)[0];
  if (!reward) {
    showToast('코스를 완주하면 굿즈를 고를 수 있어요!', 'error');
    return;
  }
  if (!confirm(`"${item.name}"(으)로 고를까요? 한 번 고르면 다른 굿즈로 바꿀 수 없어요.`)) return;
  mine.character.owned.push({ itemId, missionId: reward.id });
  mine.character.equipped[item.slot] = itemId;
  saveState(state);
  showToast(`🎉 "${item.name}" 굿즈를 받았어요!`, 'success');
  renderStudentShell();
};

window.toggleGoods = function(itemId) {
  const mine = getMyEditableCharacter();
  const item = GOODS.find(g => g.id === itemId);
  if (!mine || !item || !mine.character.owned.some(o => o.itemId === itemId)) return;
  const { equipped } = mine.character;
  equipped[item.slot] = equipped[item.slot] === itemId ? '' : itemId;
  saveState(state);
  renderStudentShell();
};

window.openStudentCharacterTab = function() {
  currentTab = 'character';
  renderStudentShell();
  window.scrollTo(0, 0);
};

function renderCharacterInvite(student) {
  const { chosen, owned } = getCharacter(student);
  const rewardCount = getRewardMissions(state, student).length;
  let text = '';
  let button = '';
  if (!chosen) {
    text = '🙂 나만의 캐릭터를 골라보세요!';
    button = '캐릭터 고르기';
  } else if (rewardCount > 0 && owned.length < GOODS.length) {
    text = `🎁 코스 완주를 축하해요! 굿즈를 ${rewardCount}개 고를 수 있어요.`;
    button = '굿즈 고르러 가기';
  }
  if (!text) return '';
  return `
    <div class="card character-invite">
      <strong>${text}</strong>
      <button type="button" class="btn btn-sm btn-orange" onclick="openStudentCharacterTab()">${button}</button>
    </div>
  `;
}

function renderStudentPassport(container, student) {
  const myStamps = getStudentStamps(student.id);
  const totalPossible = state.olleMissions.length * 3;
  const pct = totalPossible > 0 ? Math.round((myStamps.length / totalPossible) * 100) : 0;
  const rank = getSnailTitle(myStamps.length);
  const missions = [...state.olleMissions].sort((a, b) => a.order - b.order);

  container.innerHTML = `
    ${renderMoodInvite(student)}
    ${renderCharacterInvite(student)}
    <div class="card" style="background: linear-gradient(135deg, #fffaf5 0%, #f0f9ff 100%);">
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:14px;">
        ${getCharacter(student).chosen ? `<div>${getStudentCharacterSvg(student, 84)}</div>` : ''}
        <div style="flex:1; min-width:220px;">
          <span class="badge ${rank.badge}" style="margin-bottom:8px;">${rank.title}</span>
          <h3 style="font-size:20px; font-weight:800;">${escapeHtml(student.name)}의 ㅎㅂ교실 달팽길 패스포트</h3>
          <p style="font-size:13px; color:var(--text-muted); margin-top:4px;">
            달팽이 선생님과 함께 시작 · 중간 · 최종 도장을 하나씩 모아보세요!
          </p>
        </div>
        <div style="text-align:right;">
          <div style="font-size:28px; font-weight:800; color:var(--olle-orange);">🐌 ${myStamps.length} <span style="font-size:15px; color:var(--text-muted);">/ ${totalPossible}개</span></div>
          <div style="font-size:12px; color:var(--text-muted); font-weight:600;">전체 달성률 ${pct}%</div>
        </div>
      </div>
      <div class="progress-bar-bg" style="margin-top:14px;">
        <div class="progress-bar-fill" style="width:${pct}%;"></div>
      </div>
    </div>

    ${missions.map(m => {
      const stages = [
        { key: 'start', title: '1단계 · 출발', label: m.startLabel },
        { key: 'mid', title: '2단계 · 중간 지점', label: m.midLabel },
        { key: 'finish', title: '3단계 · 최종 완주', label: m.finishLabel }
      ];
      const courseCount = stages.filter(st => getStampRecord(student.id, m.id, st.key)).length;
      return `
        <div class="olle-course-card">
          <div class="olle-course-header">
            <div>
              <span class="olle-course-badge">달팽이 도장 ${courseCount} / 3</span>
              <h3 style="font-size:18px; font-weight:800;">${escapeHtml(m.title)}</h3>
              <p style="font-size:13px; color:var(--text-muted); margin-top:2px;">${escapeHtml(m.description)}</p>
            </div>
          </div>

          <div class="olle-path">
            ${stages.map(st => {
              const rec = getStampRecord(student.id, m.id, st.key);
              const { color, shellColor } = getStageColor(st.key);
              const svg = getSnailSvg({ color, shellColor, stage: st.key, stamped: Boolean(rec), size: 74 });
              return `
                <div class="olle-stage-box stage-${st.key} ${rec ? 'stamped' : ''}">
                  <div class="stage-title">${st.title}</div>
                  <div class="snail-stamp-slot ${rec ? 'stamped' : 'empty'}">${svg}</div>
                  <div class="stage-label">${escapeHtml(st.label)}</div>
                  <div class="stamp-date">${rec ? `📅 ${escapeHtml(rec.stampedAt)} 획득` : '아직 도전 중이에요'}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('')}
  `;
}

function renderStudentPoints(container, student) {
  const pts = getStudentPointsSummary(student.id);
  const logs = [...pts.logs].reverse();
  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-label">내 상점</div>
        <div class="stat-value" style="color:var(--olle-green);">+${pts.plus}점</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">내 벌점</div>
        <div class="stat-value" style="color:var(--danger-red);">-${pts.minus}점</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">현재 순점수</div>
        <div class="stat-value" style="color:var(--jeju-blue);">${pts.net >= 0 ? '+' : ''}${pts.net}점</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">📜 나의 상·벌점 기록</h3>
      </div>
      ${logs.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">아직 기록된 상·벌점이 없습니다.</p>' : `
        <div class="table-wrap">
          <table>
            <thead><tr><th>일시</th><th>사유</th><th>점수</th></tr></thead>
            <tbody>
              ${logs.map(l => `
                <tr>
                  <td style="color:var(--text-muted); font-size:13px;">${escapeHtml(l.createdAt)}</td>
                  <td>${escapeHtml(l.title)}</td>
                  <td><span class="badge ${l.points >= 0 ? 'badge-green' : 'badge-red'}">${l.points >= 0 ? '+' : ''}${l.points}점</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;
}

function renderStudentTasks(container, student) {
  const todayTasks = state.tasks.filter(t => t.date === todayStr());
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">✅ 오늘(${todayStr()})의 과제 현황</h3>
      </div>
      ${todayTasks.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">오늘 등록된 과제가 없습니다.</p>' : `
        <div class="table-wrap">
          <table>
            <thead><tr><th>분류</th><th>과제 내용</th><th>내 결과</th></tr></thead>
            <tbody>
              ${todayTasks.map(t => {
                const status = (state.taskChecks[t.id] || {})[student.id] || 'pending';
                const badge = status === 'done'
                  ? '<span class="badge badge-green">완료! 참 잘했어요</span>'
                  : status === 'missed'
                    ? '<span class="badge badge-red">미완료</span>'
                    : '<span class="badge badge-gray">선생님 확인 전</span>';
                return `
                  <tr>
                    <td><span class="badge badge-blue">${escapeHtml(t.category)}</span></td>
                    <td><strong>${escapeHtml(t.title)}</strong></td>
                    <td>${badge}</td>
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

function renderStudentRole(container, student) {
  const myRoles = state.classRoles.filter(r => r.studentId === student.id);
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🧹 나의 1인 1역할</h3>
      </div>
      ${myRoles.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">아직 배정된 1인 1역할이 없습니다. 달팽이 선생님께 문의해 주세요!</p>' : myRoles.map(r => `
        <div style="border:1px solid var(--border-color); border-radius:12px; padding:16px; margin-bottom:12px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
          <div>
            <div style="font-size:17px; font-weight:800; color:var(--jeju-blue);">${escapeHtml(r.name)}</div>
            <div style="font-size:14px; color:var(--text-muted); margin-top:4px;">${escapeHtml(r.description || '성실하게 역할을 수행해요!')}</div>
          </div>
          <div>
            ${r.status === 'done'
              ? '<span class="badge badge-green">수행 완료 👍</span>'
              : r.status === 'missed'
                ? '<span class="badge badge-red">미수행 ⚠️</span>'
                : '<span class="badge badge-gray">진행 중</span>'}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderStudentQna(container, student) {
  const questions = [...(state.questions || [])].reverse();
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">💬 달팽이 선생님의 질문</h3>
      </div>
      ${questions.length === 0 ? '<p style="color:var(--text-muted); font-size:14px;">아직 선생님이 올린 질문이 없습니다.</p>' : questions.map(q => {
        const myAns = (state.questionAnswers || []).find(
          a => a.questionId === q.id && a.studentId === student.id
        );
        return `
          <div style="border:1px solid var(--border-color); border-radius:14px; padding:16px; margin-bottom:14px; background:${q.isActive ? '#ffffff' : '#f8fafc'};">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
              <span class="badge ${q.isActive ? 'badge-green' : 'badge-gray'}">${q.isActive ? '답변 가능' : '마감됨'}</span>
              <span style="font-size:12px; color:var(--text-muted);">${escapeHtml(q.createdAt)}</span>
            </div>
            <h4 style="font-size:16px; font-weight:800; margin-bottom:10px;">Q. ${escapeHtml(q.title)}</h4>
            ${q.isActive ? `
              <form class="student-qna-form" data-q-id="${q.id}">
                <textarea rows="3" placeholder="내 생각을 솔직하게 적어보세요!" required>${myAns ? escapeHtml(myAns.content) : ''}</textarea>
                <div style="display:flex; align-items:center; justify-content:space-between; margin-top:8px; flex-wrap:wrap; gap:8px;">
                  <span style="font-size:12px; color:var(--text-muted);">
                    ${myAns ? `✅ 마지막 제출: ${escapeHtml(myAns.updatedAt)}` : '아직 답변을 보내지 않았어요.'}
                  </span>
                  <button type="submit" class="btn btn-sm btn-primary">${myAns ? '답변 수정하기' : '답변 보내기'}</button>
                </div>
              </form>
            ` : `
              <div style="font-size:14px; color:var(--text-main); background:#fff; padding:12px; border-radius:10px; border:1px solid var(--border-color);">
                ${myAns ? escapeHtml(myAns.content) : '<span style="color:var(--text-muted);">제출한 답변이 없습니다.</span>'}
              </div>
            `}
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('.student-qna-form').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const qId = form.dataset.qId;
      const content = form.querySelector('textarea').value.trim();
      if (!content) return;

      const ts = `${todayStr()} ${nowDisplay().split(' ')[1]}`;
      const existing = state.questionAnswers.find(
        a => a.questionId === qId && a.studentId === student.id
      );
      if (existing) {
        existing.content = content;
        existing.updatedAt = ts;
      } else {
        state.questionAnswers.push({
          id: uid('qa'),
          questionId: qId,
          studentId: student.id,
          content,
          updatedAt: ts
        });
      }
      saveState(state);
      showToast('선생님께 답변을 보냈어요! 🐌', 'success');
      renderStudentShell();
    });
  });
}

document.addEventListener('DOMContentLoaded', initApp);
