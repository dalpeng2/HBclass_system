// ㅎㅂ교실 달팽길 - 오늘의 마음 날씨
// state.moods: { [날짜]: { [학생 id]: { weather, note, updatedAt } } }

// 이름(name)과 설명(desc)은 바꿔도 되지만, id는 저장된 기록과 연결되므로 바꾸지 마세요.
// care: true인 날씨는 선생님 화면에서 눈에 띄게 표시됩니다.
const MOOD_WEATHERS = [
  { id: 'sunny', icon: '☀️', name: '맑음', desc: '기분이 좋아요' },
  { id: 'rainbow', icon: '🌈', name: '무지개', desc: '신나고 설레요' },
  { id: 'partly', icon: '🌤️', name: '구름 조금', desc: '편안해요' },
  { id: 'cloudy', icon: '☁️', name: '흐림', desc: '그저 그래요' },
  { id: 'fog', icon: '🌫️', name: '안개', desc: '피곤하거나 잘 모르겠어요' },
  { id: 'rain', icon: '🌧️', name: '비', desc: '슬프거나 속상해요', care: true },
  { id: 'storm', icon: '⛈️', name: '천둥번개', desc: '화가 나요', care: true },
  { id: 'wind', icon: '🌪️', name: '회오리', desc: '걱정되고 불안해요', care: true }
];
const MOOD_NOTE_MAX = 200;

let selectedMoodDate = todayStr();

function getMood(date, studentId) {
  const mood = (state.moods[date] || {})[studentId];
  const weather = mood && MOOD_WEATHERS.find(w => w.id === mood.weather);
  return weather ? { ...mood, weather } : null;
}

// 기준 날짜까지의 최근 기록 (오래된 날짜 → 최근 날짜 순)
function getRecentMoods(studentId, untilDate, limit) {
  return Object.keys(state.moods)
    .filter(date => date <= untilDate)
    .sort()
    .map(date => ({ date, mood: getMood(date, studentId) }))
    .filter(item => item.mood)
    .slice(-limit);
}

function renderMoodHistory(items) {
  return items.map(({ date, mood }) => `
    <span class="mood-day" title="${escapeHtml(date)} ${mood.weather.name}">
      <span aria-label="${mood.weather.name}">${mood.weather.icon}</span>
      <small>${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}</small>
    </span>
  `).join('');
}

// ---------- 학생 화면 ----------
function renderStudentMood(container, student) {
  const today = todayStr();
  const mine = getMood(today, student.id);
  const history = getRecentMoods(student.id, today, 10);

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🌤️ 오늘 나의 마음 날씨는 어떤가요?</h3>
        ${mine ? `<span class="badge badge-green">오늘 기록했어요 ${mine.weather.icon}</span>` : ''}
      </div>
      <p style="font-size:13px; color:var(--text-muted); margin-bottom:14px;">좋은 날씨, 나쁜 날씨는 없어요. 지금 내 마음과 가장 비슷한 날씨를 골라보세요.</p>
      <form id="mood-form">
        <div class="mood-grid" role="radiogroup" aria-label="마음 날씨">
          ${MOOD_WEATHERS.map(w => `
            <label class="mood-option">
              <input type="radio" name="mood-weather" value="${w.id}" ${mine?.weather.id === w.id ? 'checked' : ''} />
              <span class="mood-face">
                <span class="mood-icon">${w.icon}</span>
                <strong>${w.name}</strong>
                <small>${w.desc}</small>
              </span>
            </label>
          `).join('')}
        </div>
        <div class="form-group" style="margin-top:16px;">
          <label for="mood-note">선생님께 하고 싶은 말 (쓰고 싶을 때만)</label>
          <textarea id="mood-note" rows="3" maxlength="${MOOD_NOTE_MAX}" placeholder="왜 그런 마음이 들었는지 적어도 좋아요.">${escapeHtml(mine?.note || '')}</textarea>
          <span style="font-size:12px; color:var(--text-muted);">🐌 선생님이 읽어요. 친구들의 화면에는 나오지 않아요.</span>
        </div>
        <button type="submit" class="btn btn-primary">${mine ? '다시 저장하기' : '마음 날씨 저장하기'}</button>
      </form>
    </div>

    ${history.length > 0 ? `
      <div class="card">
        <div class="card-header"><h3 class="card-title">📅 나의 마음 날씨 기록</h3></div>
        <div class="mood-history">${renderMoodHistory(history)}</div>
      </div>
    ` : ''}
  `;

  document.getElementById('mood-form').addEventListener('submit', e => {
    e.preventDefault();
    const weather = MOOD_WEATHERS.find(w => w.id === e.target.querySelector('input[name="mood-weather"]:checked')?.value);
    if (!weather) {
      showToast('마음 날씨를 하나 골라주세요.', 'error');
      return;
    }
    if (session?.role !== 'student' || !state.students.some(s => s.id === session.studentId)) return;
    const date = todayStr();
    if (!state.moods[date]) state.moods[date] = {};
    state.moods[date][session.studentId] = {
      weather: weather.id,
      note: document.getElementById('mood-note').value.trim(),
      updatedAt: `${date} ${nowDisplay().split(' ')[1]}`
    };
    saveState(state);
    showToast(`오늘의 마음 날씨를 기록했어요 ${weather.icon}`, 'success');
    renderStudentShell();
  });
}

window.openStudentMoodTab = function() {
  currentTab = 'mood';
  renderStudentShell();
  window.scrollTo(0, 0);
};

// 도장판 위쪽 안내 (오늘 기록하지 않았을 때만)
function renderMoodInvite(student) {
  if (getMood(todayStr(), student.id)) return '';
  return `
    <div class="card mood-invite">
      <strong>🌤️ 오늘 나의 마음 날씨는 어떤가요?</strong>
      <button type="button" class="btn btn-sm btn-primary" onclick="openStudentMoodTab()">마음 날씨 표시하기</button>
    </div>
  `;
}

// ---------- 선생님 화면 ----------
function renderTeacherMood(container) {
  const students = [...state.students].sort((a, b) => a.number - b.number);
  const rows = students.map(stu => ({ stu, mood: getMood(selectedMoodDate, stu.id) }));
  const recorded = rows.filter(r => r.mood);
  const missing = rows.filter(r => !r.mood);

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">🌤️ 우리 반 마음 날씨</h3>
        <input type="date" id="mood-date-picker" value="${selectedMoodDate}" max="${todayStr()}" aria-label="날짜 선택" style="width:auto;" />
      </div>
      <p style="font-size:13px; color:var(--text-muted); margin-bottom:12px;">🔒 학생의 속마음이 담긴 화면입니다. 교실 TV나 프로젝터에 띄우지 않도록 주의해 주세요.</p>
      <p style="font-size:14px; font-weight:700; margin-bottom:10px;">${recorded.length} / ${students.length}명이 기록했어요</p>
      <div style="display:flex; flex-wrap:wrap; gap:8px;">
        ${MOOD_WEATHERS.map(w => {
          const count = recorded.filter(r => r.mood.weather.id === w.id).length;
          return count === 0 ? '' : `<span class="badge ${w.care ? 'badge-orange' : 'badge-blue'}" style="font-size:14px; padding:6px 12px;">${w.icon} ${w.name} ${count}명</span>`;
        }).join('')}
      </div>
    </div>

    ${recorded.length > 0 ? `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">💌 학생별 마음 날씨</h3>
          <span style="font-size:13px; color:var(--text-muted);">주황색 줄은 비 · 천둥번개 · 회오리를 고른 학생이에요</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>학생</th><th>마음 날씨</th><th>선생님께 하고 싶은 말</th><th>최근 기록</th><th>시간</th></tr></thead>
            <tbody>
              ${recorded.map(({ stu, mood }) => `
                <tr class="${mood.weather.care ? 'mood-care' : ''}">
                  <td style="white-space:nowrap;"><strong>${stu.number}번 ${escapeHtml(stu.name)}</strong></td>
                  <td style="white-space:nowrap;">
                    <span style="font-size:22px; vertical-align:middle;">${mood.weather.icon}</span>
                    <strong>${mood.weather.name}</strong>
                    <div style="font-size:12px; color:var(--text-muted);">${mood.weather.desc}</div>
                  </td>
                  <td style="min-width:180px; white-space:pre-wrap; word-break:break-word;">${mood.note ? escapeHtml(mood.note) : '<span style="color:var(--text-muted);">-</span>'}</td>
                  <td><div class="mood-history compact">${renderMoodHistory(getRecentMoods(stu.id, selectedMoodDate, 5))}</div></td>
                  <td style="font-size:13px; color:var(--text-muted); white-space:nowrap;">${escapeHtml(String(mood.updatedAt || '').split(' ')[1] || '')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}

    ${missing.length > 0 ? `
      <div class="card">
        <div class="card-header"><h3 class="card-title">아직 기록하지 않은 학생 (${missing.length}명)</h3></div>
        <p style="font-size:14px; color:var(--text-muted);">${missing.map(({ stu }) => `${stu.number}번 ${escapeHtml(stu.name)}`).join(', ')}</p>
      </div>
    ` : ''}
  `;

  document.getElementById('mood-date-picker').addEventListener('change', e => {
    selectedMoodDate = e.target.value || todayStr();
    renderTeacherMood(container);
  });
}
