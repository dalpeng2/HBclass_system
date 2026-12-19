// ㅎㅂ교실 달팽길 - LocalStorage 기반 데이터 저장소

const STORAGE_KEY = 'hb_olle_class_v1';

// 이 탭이 마지막으로 읽거나 저장한 원본 문자열 (다른 탭의 변경 감지용)
let lastSyncedRaw = null;

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nowDisplay() {
  const d = new Date();
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function createDefaultState() {
  const today = todayStr();
  return {
    className: 'ㅎㅂ교실',
    teacher: {
      id: 'dalpeng2',
      password: '1234',
      nickname: '달팽이 선생님',
      statusMessage: 'ㅎㅂ교실 친구들, 오늘도 천천히 힘차게 출발해 볼까요? 🐌'
    },
    students: [
      { id: 'stu_1', number: 1, name: '김민수', gender: '남', pin: '1234', memo: '줄넘기 연습 열심히 함' },
      { id: 'stu_2', number: 2, name: '이서연', gender: '여', pin: '1234', memo: '' },
      { id: 'stu_3', number: 3, name: '박준호', gender: '남', pin: '1234', memo: '' },
      { id: 'stu_4', number: 4, name: '최지우', gender: '여', pin: '1234', memo: '' },
      { id: 'stu_5', number: 5, name: '정하은', gender: '여', pin: '1234', memo: '' },
      { id: 'stu_6', number: 6, name: '홍길동', gender: '남', pin: '1234', memo: '테스트 학생 계정' }
    ],
    pointPresets: [
      { id: 'pre_4', title: '복도에서 뛰기', type: 'minus', points: -2 },
      { id: 'pre_5', title: '수업 중 잡담 / 딴짓', type: 'minus', points: -1 },
      { id: 'pre_6', title: '1인 1역할 미수행', type: 'minus', points: -2 },
      { id: 'pre_7', title: '준비물/과제 미지참', type: 'minus', points: -1 }
    ],
    pointLogs: [],
    penaltyChecks: {
      stu_3: { pre_4: { marks: [`${today} 09:20`, '', ''], logId: '' } }
    },
    tasks: [
      { id: 'task_1', date: today, category: '줄넘기', title: '아침 줄넘기 100개' },
      { id: 'task_2', date: today, category: '숙제', title: '수학 익힘책 24~25쪽' },
      { id: 'task_3', date: today, category: '준비물', title: '색연필 & 가위 챙기기' }
    ],
    // taskChecks: { [taskId]: { [studentId]: 'done' | 'missed' } }
    taskChecks: {
      task_1: { stu_1: 'done', stu_2: 'done' },
      task_2: { stu_1: 'done' }
    },
    classRoles: [
      { id: 'role_1', name: '칠판 지우개', description: '쉬는 시간마다 칠판 깨끗이 지우기', studentId: 'stu_1', status: 'done' },
      { id: 'role_2', name: '우유 당번', description: '아침 우유 바구니 배분 및 정리', studentId: 'stu_2', status: 'done' },
      { id: 'role_3', name: '분리수거 지킴이', description: '종이·플라스틱 분리배출 확인', studentId: 'stu_3', status: 'pending' },
      { id: 'role_4', name: '에너지 지킴이', description: '이동 수업 시 불 끄기 및 창문 닫기', studentId: 'stu_4', status: 'pending' },
      { id: 'role_5', name: '도서 정리 반장', description: '학급 문고 책꽂이 정돈하기', studentId: 'stu_5', status: 'done' }
    ],
    olleMissions: [
      {
        id: 'mis_1',
        order: 1,
        title: '1코스: 줄넘기 마스터 길',
        description: '꾸준한 연습으로 줄넘기 실력을 키워요!',
        startLabel: '도전 시작 (연습 참여)',
        midLabel: '중간 도달 (50개 연속)',
        finishLabel: '최종 완주 (100개 성공)'
      },
      {
        id: 'mis_2',
        order: 2,
        title: '2코스: ㅎㅂ교실 독서 달팽길',
        description: '달팽이처럼 천천히, 깊게 책을 읽어요.',
        startLabel: '1권 읽기 시작',
        midLabel: '3권 완독 달성',
        finishLabel: '5권 완독 & 감상문 완료'
      },
      {
        id: 'mis_3',
        order: 3,
        title: '3코스: 준비물 완벽 지킴이 길',
        description: '스스로 챙기는 멋진 습관을 길러요.',
        startLabel: '첫날 준비물 완비',
        midLabel: '3일 연속 완비',
        finishLabel: '일주일 연속 완벽 지참'
      }
    ],
    // studentStamps: [{ id, studentId, missionId, stage: 'start'|'mid'|'finish', stampedAt }]
    studentStamps: [
      { id: 'st_1', studentId: 'stu_1', missionId: 'mis_1', stage: 'start', stampedAt: today },
      { id: 'st_2', studentId: 'stu_1', missionId: 'mis_1', stage: 'mid', stampedAt: today },
      { id: 'st_3', studentId: 'stu_2', missionId: 'mis_2', stage: 'start', stampedAt: today }
    ],
    assessments: [],
    assessmentResults: {},
    moods: {},
    plays: [],
    seating: { mode: 'pair', rule: 'any', pairCols: 3, pair: [], group: [] },
    questions: [
      {
        id: 'q_1',
        title: '이번 주에 내가 가장 기대되는 일이나 목표는 무엇인가요?',
        createdAt: today,
        isActive: true
      }
    ],
    questionAnswers: [
      {
        id: 'qa_1',
        questionId: 'q_1',
        studentId: 'stu_1',
        content: '줄넘기 100개 꼭 성공해서 최종 달팽이 도장을 받고 싶어요!',
        updatedAt: `${today} 09:30`
      },
      {
        id: 'qa_2',
        questionId: 'q_1',
        studentId: 'stu_2',
        content: '친구들과 사이좋게 지내고 책을 3권 읽고 싶습니다.',
        updatedAt: `${today} 09:35`
      }
    ]
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (parsed.teacher) {
      if (parsed.teacher.id === 'teacher') {
        parsed.teacher.id = 'dalpeng2';
      }
      if (typeof parsed.teacher.statusMessage !== 'string') {
        parsed.teacher.statusMessage = 'ㅎㅂ교실 친구들, 오늘도 천천히 힘차게 출발해 볼까요? 🐌';
      }
    }
    if (!Array.isArray(parsed.questions)) parsed.questions = [];
    if (!Array.isArray(parsed.questionAnswers)) parsed.questionAnswers = [];
    if (!Array.isArray(parsed.assessments)) parsed.assessments = [];
    if (!parsed.assessmentResults) parsed.assessmentResults = {};
    if (!parsed.moods) parsed.moods = {};
    if (!Array.isArray(parsed.plays)) parsed.plays = [];
    if (!parsed.seating) parsed.seating = { mode: 'pair', rule: 'any', pairCols: 3, pair: [], group: [] };
    if (!parsed.penaltyChecks) parsed.penaltyChecks = {};
    lastSyncedRaw = raw;
    if (Array.isArray(parsed.pointLogs) && migratePenaltyChecks(parsed)) saveState(parsed);
    // 이전 버전에서 같은 내부 ID를 갖게 된 학생이 있으면 뒤쪽 학생에게 새 ID를 부여
    if (Array.isArray(parsed.students)) {
      const seenIds = new Set();
      let repaired = false;
      parsed.students.forEach(s => {
        if (seenIds.has(s.id)) {
          s.id = uid('stu');
          repaired = true;
        }
        seenIds.add(s.id);
      });
      if (repaired) saveState(parsed);
    }
    return parsed;
  } catch (e) {
    console.error('Failed to load state:', e);
    return createDefaultState();
  }
}

function saveState(state) {
  const raw = JSON.stringify(state);
  localStorage.setItem(STORAGE_KEY, raw);
  lastSyncedRaw = raw;
}

// 다른 탭이 저장한 내용이 이 탭에 아직 반영되지 않았는지 확인
function hasExternalChange() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw !== null && raw !== lastSyncedRaw;
}

// 무작위 4자리 PIN (흔한 1234는 제외)
function generatePin() {
  let pin;
  do {
    pin = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  } while (pin === '1234');
  return pin;
}

// 달팽이 SVG 도장/로고 렌더러
function getSnailSvg({ color = '#f97316', shellColor = '#fb923c', stage = 'start', stamped = true, size = 64 } = {}) {
  const opacity = stamped ? '1' : '0.35';
  const strokeColor = stamped ? color : '#94a3b8';
  const fillShell = stamped ? shellColor : '#e2e8f0';
  const ringText = stage === 'finish' ? '완주!' : stage === 'mid' ? '중간' : '시작';
  const crown = stage === 'finish' && stamped
    ? `<path d="M26 14 L30 9 L34 13 L38 9 L42 14 Z" fill="#eab308" stroke="#ca8a04" stroke-width="1"/>`
    : '';

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 68 68" fill="none" xmlns="http://www.w3.org/2000/svg" style="opacity:${opacity}">
      <circle cx="34" cy="34" r="31" stroke="${strokeColor}" stroke-width="2.5" stroke-dasharray="${stamped ? 'none' : '4 3'}" fill="${stamped ? '#fffaf5' : '#f8fafc'}"/>
      ${crown}
      <!-- 달팽이 몸통 -->
      <path d="M16 46 C16 42, 22 41, 28 41 L46 41 C51 41, 54 37, 53 33 C52 31, 49 32, 48 35 C47 37, 45 38, 42 38 L22 38 C17 38, 14 42, 16 46 Z" fill="${stamped ? '#fed7aa' : '#e2e8f0'}" stroke="${strokeColor}" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- 더듬이 -->
      <line x1="50" y1="32" x2="53" y2="26" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="52" y1="33" x2="56" y2="28" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="53" cy="25.5" r="1.5" fill="${strokeColor}"/>
      <circle cx="56.5" cy="27.5" r="1.5" fill="${strokeColor}"/>
      <!-- 달팽이 껍질 (나선) -->
      <circle cx="31" cy="31" r="11" fill="${fillShell}" stroke="${strokeColor}" stroke-width="2"/>
      <path d="M31 31 m-6 0 a 6 6 0 1 0 12 0 a 4.5 4.5 0 1 0 -9 0 a 2.5 2.5 0 1 0 5 0" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <!-- 도장 하단 라벨 -->
      <text x="34" y="57" text-anchor="middle" font-size="9" font-weight="800" fill="${strokeColor}" font-family="Noto Sans KR, sans-serif">${stamped ? ringText : '미획득'}</text>
    </svg>
  `;
}

function getSnailTitle(stampCount) {
  if (stampCount >= 15) return { title: '👑 달팽길 왕달팽이', badge: 'badge-green' };
  if (stampCount >= 9) return { title: '🌿 달팽길 탐험가', badge: 'badge-orange' };
  if (stampCount >= 4) return { title: '🐚 씩씩한 꼬마 달팽이', badge: 'badge-blue' };
  return { title: '🌱 출발선 아기 달팽이', badge: 'badge-gray' };
}
