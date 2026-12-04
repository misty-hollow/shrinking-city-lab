/**
 * 화면 문구. 원칙(설계안 5-12): 안내·설명 문장은 "~해요" 체, 라벨·캡션·표 머리·알림·미리보기는 명사형으로 끝낸다
 * (같은 종결이 줄줄이 이어지지 않게, 2026-10-10). 한 문장 한 정보, 느낌표·이모지 없음,
 * 내부 용어는 화면에 쓰지 않는다. 시간은 항상 "도로망 접근시간" 또는 "도로망 {n}분".
 * 날짜·출처는 여기 쓰지 않고 manifest에서 받는다(설계안 8-3).
 * 금지어 검사: src/content/forbidden.test.ts
 */

export const ko = {
  product: 'Shrinking City Lab',
  /** 작품 제목(2026-10-18 사용자 결정, 설계안 2-1 B). 무엇을 하는지는 부제가 말한다 */
  scenario: '닿는 날',
  subtitle: '공주시 보건지소 진료일 배분 시뮬레이션',
  dataAndLimits: '자료와 한계',
  /** 브라우저 탭 제목과 검색 설명(index.html과 같은 글) */
  docTitle: '닿는 날 — 공주시 보건지소 진료일 배분 시뮬레이션',
  docDescription: '실제 공주시 자료로 만든 교육용 시뮬레이션. 보건지소 10곳에 주당 진료일을 나누고 어느 마을에 진료가 닿는지 봅니다.',
  /** 언어 고르기(시작 화면 오른쪽 위·모바일 안내)의 이름. 언어 이름은 늘 그 언어로 적는다(i18n.ts LANG_NAMES) */
  language: '언어',
  /** 15일의 두 몫(결산·S6의 작은 배지) */
  badges: {
    real10: '실제 10일',
    assumed5: '가정 5일',
  },

  stage: {
    start: '시작',
    intro: '소개',
    tutorial: '튜토리얼',
    mission: (n: number) => `미션 ${n}/3`,
    finale: '세 개의 공주',
  },

  threshold: {
    label: '닿는다고 볼 시간',
    help: '도로망 접근시간 · 혼잡·대기 없음',
    option: (t: number) => `${t}분`,
    locked: '확정한 결과는 도로망 15분 기준이에요',
  },

  baseline: {
    label: '기준선',
    current: (date: string) => `현재 실제 (${date.slice(0, 7)}, 10일)`,
    last: (n: number) => `직전 확정 배분 (미션 ${n})`,
  },

  start: {
    headline: '보건지소 10곳, 진료는 지금 주 10일. 5일이 더 생긴다면 어디에 두시겠어요?',
    /** 화면에서는 사실 한 줄 → 질문(두 줄)으로 나눠 쓴다. 숫자와 단위는 한 덩어리(끊지 않는다) */
    fact: ['보건지소 10곳, 진료는 지금 ', '주 10일.'] as const,
    question: ['5일이 더 생긴다면', '어디에 두시겠어요?'] as const,
    sub: '실제 공주시 자료로 만든 교육용 게임 · 약 5분',
    begin: '시작',
    stepsLabel: '진행 순서',
    steps: ['지금의 주 10일이 어느 마을에 닿는지 보기', '실제 10일 + 가정 5일을 세 가지 목표로 나눠 보기', '세 배분을 나란히 놓고 어느 마을이 나아지고 불리해지는지 보기'] as const,
    notPolicy: '이 작품은 실제 공주시 행정을 평가하거나 정책을 추천하지 않아요.',
  },

  intro: {
    next: '다음',
    skip: '건너뛰기',
    card1: (pop: string, pct: string) => `공주시 읍·면 10곳에 약 ${pop}이 살아요. 그중 65세 이상이 ${pct}%예요.`,
    card1Small: (date: string) => `주민등록 ${date} · 실제 자료`,
    card1Scope: '공주 시내(동 지역)는 이번 게임에서 다루지 않아요.',
    card2: (open: number, list: string) =>
      `보건지소는 읍·면마다 한 곳씩 있는 공공 보건기관이에요. 지금은 그중 ${open}곳에서 의과 진료가 열려요. ${list}.`,
    /** 격주 환산(manifest의 conversion_rule)과 말풍선 칸 읽기 */
    card2Note: '격주로 열리면 주 0.5일로 셌어요. 말풍선의 불 켜진 칸 하나가 진료일 하루예요.',
    card2Small: (date: string) => `의과 순회진료 일정 ${date} · 실제 자료`,
    card3: '읍·면 보건지소 10곳의 의과 진료일을 모두 더하면 지금 주 10일이에요. 진료일 하루는 한 지소에서 일반진료가 열리는 하루를 말해요.',
    /** 진료일이 의료 공급능력 전체가 아니라는 것(설계안 4-2) */
    card3Note: '진료일은 게임에서 쓰는 단위라 의료진 수·진료 과목·시내 병원은 담지 않아요.',
    card3SmallReal: (date: string) => `10일 · 실제 자료 · ${date}`,
    card3SmallAssumption: '진료일 단위 · 게임 가정',
  },

  tutorial: {
    title: '튜토리얼 · 지금의 공주',
    step1: '마을에서 도로망 15분 안에 있는 보건지소의 진료일을 모두 더하면 그 마을에 닿는 진료일이에요(최대 주 5일). 닿는 진료일이 많을수록 창에 불이 많이 켜져요. 불 꺼진 마을에도 사람이 살아요.',
    /** 지도 조작 안내(설계안 6-19 마우스 · 6-21 W A S D). 첫 단계 카드 아래 한 줄 */
    mapControls: '끌기·W A S D 이동 · 오른쪽 끌기 회전 · 휠 확대 · R 처음 시점 · ? 조작법',
    step2: '오른쪽 위 10분 · 15분 · 20분 중 다른 시간을 눌러 보세요. 몇 분까지를 "닿는다"고 볼지가 바뀌어요.',
    step2Changed: (fromT: number, from: string, toT: number, to: string) =>
      `배분은 그대로인데 주 1일 이상 닿는 주민이 ${fromT}분 기준 ${from}에서 ${toT}분 기준 ${to}으로 바뀌었어요. 몇 분을 기준으로 삼을지도 하나의 선택이에요.`,
    step2Return: '15분으로 돌려놓으면 다음으로 넘어가요.',
    step3: '의당 말풍선 끝의 −를 누르면 진료일 하루가 아래 손으로 옮겨져요. 그다음 다른 지소 말풍선을 눌러 그 하루를 놓아 보세요.',
    step3Pool: (n: number) => `옮길 수 있는 진료일 ${n}일`,
    step3Result: (fac: string, gained: number, thinner: number) =>
      gained > 0
        ? `${fac}에 하루를 놓자 마을 ${gained}곳에 진료가 새로 닿았어요. 대신 의당 쪽 마을 ${thinner}곳은 닿는 진료일이 줄었어요.`
        : `${fac}에 하루를 놓았어요. 새로 닿은 마을은 없고 의당 쪽 마을 ${thinner}곳은 닿는 진료일이 줄었어요.`,
    /** 튜토리얼 끝 → 미션으로 잇는 한 줄(실제 10일 + 가정 5일, 목표가 바뀌면 배분도) */
    step3Next: '미션에서는 실제 10일에 가정 5일을 더한 15일을 나눠요. 미션마다 목표가 달라요.',
    next: '다음',
    skip: '건너뛰기',
    startMission: '미션 시작',
  },

  /** 미션 세 개(설계안 7-2~7-4). 이름은 정책이 아니라 목표다(8-4). */
  missions: {
    m1: {
      title: '미션 1 · 평균을 끌어올려라',
      name: '평균을 끌어올려라',
      goal: (target: string) =>
        `도로망 15분 안에서 주민 한 사람에게 닿는 진료일의 평균을 ${target} 이상으로 올려 보세요.`,
      kpiName: '평균 진료일',
      reference: '참고 배분 · 평균형',
      referenceNote: '"평균 진료일"만 놓고 보면 가장 높은 배분 가운데 하나예요.',
    },
    m2: {
      title: '미션 2 · 가장 불리한 읍·면을 끌어올려라',
      name: '가장 불리한 읍·면을 끌어올려라',
      goal: (target: string) => `가장 불리한 읍·면의 평균 진료일을 ${target} 이상으로 올려 보세요.`,
      kpiName: '가장 불리한 읍·면',
      reference: '참고 배분 · 보장형',
      referenceNote: '"가장 불리한 읍·면"만 놓고 보면 가장 높은 배분 가운데 하나예요.',
    },
    m3: {
      title: '미션 3 · 두껍게 닿게',
      name: '두껍게 닿게',
      goal: (target: string) => `도로망 15분 안에서 주 3일 이상 진료가 닿는 주민을 ${target} 이상으로 늘려 보세요.`,
      kpiName: '주 3일 이상 닿는 주민',
      reference: '참고 배분 · 두꺼운 서비스형',
      referenceNote: '"주 3일 이상 닿는 주민"만 놓고 보면 가장 높은 배분 가운데 하나예요.',
    },
  },

  briefing: {
    resource: '배분할 진료일 주 15일 = 실제 10일 + 가정 5일',
    /** 튜토리얼의 지금 배분을 이어 가지 않고 모든 지소 0일에서 시작한다(설계안 7-2 시작 조건) */
    fresh: '모든 지소를 0일로 비우고 15일을 처음부터 나눠요.',
    realBadge: (date: string) => `실제 자료 · 진료일정 ${date}`,
    assumptionBadge: '게임 가정 · 5일이 더 확보됐다면',
    assumption:
      '이 미션은 가상 정책실험이에요. 지금의 10일에 5일이 더 생겼다고 가정해요. 실제로 5일을 늘려야 한다는 뜻은 아니에요.',
    judged: '판정 기준 도로망 15분',
    kept: '확정한 배분은 마지막 「세 개의 공주」에서 나란히 다시 봐요.',
    begin: '배분 시작',
    /** 설명만이 아니라 미션 전체를 건너뛴다(결과 칸은 참고 배분으로 채워진다) */
    skip: '이 미션 건너뛰기',
  },

  pool: {
    title: '진료일 풀',
    remaining: (n: string, b: number) => `남은 진료일 ${n} / ${b}`,
    caption: '실제 10일 + 가정 5일',
    captionTutorial: '현재 실제 10일',
    empty: '모두 놓았어요. 이대로 확정하거나 더 옮겨 봐도 돼요.',
    fillFirst: '남은 진료일을 모두 놓으면 확정할 수 있어요.',
  },

  facility: {
    closed: '미운영',
    reach: (t: number, n: number, pop: string) => `${t}분 안 마을 ${n}곳 · ${pop}`,
    dec: (name: string) => `${name} 진료일 하루 빼기`,
    inc: (name: string) => `${name} 진료일 하루 더하기`,
    keysHint: '말풍선을 고른 뒤 + − 또는 → ← 키로 하루를 놓거나 빼요. ↑ ↓ 키로 옆 지소로 옮겨 가요.',
    listLabel: '보건지소 10곳',
    dockOrder: '서쪽에서 동쪽 순서',
  },

  missionCard: {
    targetLabel: (v: string) => `목표 ${v}`,
    achieved: (n: number) => `목표 달성 · 가능한 배분 중 상위 ${n}%`,
    notYet: (n: number) => `가능한 배분 중 상위 ${n}%`,
    remainingDays: (v: string) => `목표까지 주 ${v}일`,
    remainingPop: (v: string) => `목표까지 ${v}`,
    /** 아직 하루도 놓지 않았을 때(모든 지소 0일): 순위·남은 거리 대신. 지표가 낮게 보이는 까닭 */
    fromZero: '모든 지소가 0일에서 시작해요. 손의 15일을 놓아 배분을 만들어요.',
    judgedAt15: '미션 판정은 15분 기준이에요',
    confirm: '이 배분으로 확정',
    goalTag: '미션 지표',
    emdStrip: (target: string) => `읍·면 10곳의 평균 진료일 · 가로선 = 목표 ${target}`,
    belowTarget: (n: number) => (n > 0 ? `목표보다 낮은 읍·면 ${n}곳` : '모든 읍·면이 목표 이상이에요'),
    gapLine: (v: string) => `읍·면 격차 주 ${v}일`,
    thickness: (target: string) => `주민 수로 본 진료 두께 · 세로선 = 목표 ${target}`,
    thickParts: ['주 3일 이상', '주 1~2일', '닿지 않음'] as const,
    compareLast: (n: number) => `직전 확정 배분(미션 ${n})과 비교하며 보기`,
    compareLastOff: '현재 실제(10일)와 비교로 돌아가기',
  },

  kpi: {
    meanDays: '평균 진료일',
    meanDaysSub: (t: number) => `${t}분 안 · 주민 수로 평균 · 최대 5일`,
    cov1: '주 1일 이상 닿는 주민',
    cov1Sub: (n: string) => `닿지 않는 주민 ${n}`,
    cov3: '주 3일 이상 닿는 주민',
    worst: '가장 불리한 읍·면',
    gap: '읍·면 격차',
    gapValue: (v: string) => `주 ${v}일 차이`,
    gapSub: (hi: string, hv: string, lo: string, lv: string) => `가장 높은 곳 ${hi} ${hv} · 가장 낮은 곳 ${lo} ${lv}`,
    p90: '90% 접근시간',
    p90Sub: '주민 10명 중 9명은 도로망 이 시간 안에 진료가 열리는 지소에 닿아요',
    bands: ['10분 안', '10~15분', '15~20분', '20분 넘게'] as const,
    none: '운영 지소 없음',
    info: '설명',
    better: '좋아짐',
    worse: '나빠짐',
    same: '같음',
    /** 증감 범례 앞 기준선(부호 = 값의 방향, 색 = 좋아짐/나빠짐) */
    legendBase: (base: string) => `${base} 대비`,
    legendCurrent: '현재 실제(10일)',
    legendLast: (n: number) => `미션 ${n} 배분`,
    explain: {
      meanDays: (t: number) =>
        `마을마다 도로망 ${t}분 안에 있는 지소의 진료일을 요일 구분 없이 더해요. 이웃 읍·면 지소도 함께 세고, 평일 수에 맞춰 주 5일까지만 세요. 이 값을 마을 주민 수만큼 반영해 평균했어요. 진료일 단위와 5일 상한은 게임 가정이에요.`,
      cov1: (t: number) => `도로망 ${t}분 안에서 주 1일 이상 진료가 닿는 마을에 사는 주민 수예요.`,
      cov3: (t: number) => `도로망 ${t}분 안에서 주 3일 이상 진료가 닿는 마을에 사는 주민 수예요.`,
      worst: '읍·면마다 평균 진료일을 구했을 때 그 값이 가장 낮은 곳이에요. 값이 같으면 진료가 닿지 않는 주민이 더 많은 곳을 보여 줘요.',
      gap: '읍·면 평균 진료일이 가장 높은 곳과 가장 낮은 곳의 차이예요. 작을수록 고르게 닿아요.',
      p90: '마을마다 대표점에서 진료일이 하루 이상 놓인 가장 가까운 지소까지 도로망 접근시간을 구해요. 한 마을 주민은 모두 같은 시간으로 보고, 주민 수를 반영해 짧은 순으로 줄 세웠을 때 90%째에 해당하는 시간이에요. 혼잡·신호·대기 시간은 넣지 않았어요.',
    },
  },

  emdList: {
    title: '읍·면별 진료일',
    sortLow: '낮은 순',
    sortName: '이름순',
    zeroVillages: (n: number) => `주 1일 미만 마을 ${n}곳`,
  },

  controls: {
    deltaOn: '증감 보기 켬',
    deltaOff: '증감 보기 끔',
  },

  region: {
    close: '닫기',
    pop: (v: string) => `인구 ${v}`,
    pop65: (pct: string) => `65세 이상 ${pct}%`,
    pop65Badge: (date: string) => `실제 자료 · ${date}`,
    days: (v: string) => `읍·면 평균 ${v}`,
    zeroTitle: '진료가 닿지 않는 마을',
    zeroNone: '진료가 닿지 않는 마을 없음',
    /** 규모와 비율을 목록보다 먼저 */
    zeroSummary: (n: number, pop: string, pct: string) => `${n}곳 · ${pop} · 읍·면 주민의 ${pct}%`,
    /** 그중 배분으로 바꿀 수 없는 마을(기준 안에 지소가 하나도 없음) */
    unreachableNote: (n: number, t: number) => `그중 ${n}곳은 도로망 ${t}분 안에 지소가 없어 어느 배분으로도 닿지 않음`,
    zeroList: '마을 목록',
    /** 기준 안에 지소가 하나도 없는 마을 표시(배분으로 바꿀 수 없음) */
    unreachable: (t: number) => `${t}분 안에 지소 없음`,
    facility: (name: string, days: string) => `이 읍·면의 지소: ${name} · ${days}`,
    /** 자기 읍·면 지소는 0일인데 평균이 0보다 클 때(이웃 읍·면 지소가 닿음) */
    neighbor: (t: number) => `도로망 ${t}분 안에 있는 이웃 읍·면 지소의 진료일이 닿아요. 읍·면 경계와 상관없이 세요.`,
  },

  debrief: {
    achieved: (n: number) => `달성 · 가능한 배분 중 상위 ${n}%`,
    missed: (n: number) => `미달 · 가능한 배분 중 상위 ${n}%`,
    mixedEffect: '실제 10일에 가정 5일을 더한 15일로 낸 결과예요. 그래서 현재 실제(10일)와의 차이에는 5일이 늘어난 효과도 섞여 있어요.',
    gained: '얻은 것',
    gainedNone: '기준선보다 좋아진 지표는 없어요',
    lost: '잃은 것',
    lostTitle: (n: number, pop: string) => `진료가 닿지 않게 된 마을 ${n}곳 · ${pop}`,
    /** 닿기는 하지만 기준선보다 하루 이상 줄어든 마을(설계안 4-7 ±1일 규칙) */
    thinnerTitle: (n: number, pop: string) => `진료일이 하루 이상 줄어든 마을 ${n}곳 · ${pop}`,
    lostNone: '기준선보다 불리해진 마을 없음',
    more: (n: number) => `${n}곳 더 보기`,
    less: '접기',
    /** 읍·면마다 주민이 많은 마을 셋만 이름을 적고 나머지는 수로(전체는 [마을 이름 모두 보기]) */
    lostRest: (n: number) => `외 ${n}곳`,
    lostAll: '마을 이름 모두 보기',
    table: '6개 지표',
    colKpi: '지표',
    colBase: '현재 실제 (10일)',
    colMine: '내 배분 (15일)',
    colDiff: '차이',
    landscape: '배분 지형도',
    landscapeSentence: '오른쪽 위로 갈수록 두 지표가 모두 높아요. 하지만 가장 오른쪽 점과 가장 위쪽 점은 서로 다른 배분이에요.',
    landscapeX: '평균 진료일 (주)',
    landscapeY: '가장 불리한 읍·면 (주)',
    legendMine: '내 배분 (15일)',
    legendCurrent: '현재 실제 (10일)',
    legendFront: '우열 없는 배분',
    legendDensity: (n: string) => `가능한 배분 ${n}개의 분포 (15일, 칸이 진할수록 많음)`,
    legendOthers: '다른 미션 결과 (15일)',
    otherPoint: (n: number) => `미션 ${n}`,
    /** 우열 없는 배분 범례 뒤의 개수 */
    frontCount: (n: number) => `(${n}개)`,
    /** 우열 없는 배분 점의 툴팁 끝 */
    tipCov3: (pop: string) => ` · 주 3일 이상 ${pop}`,
    tableAlloc: '배분',
    tableView: '표로 보기',
    otherGoal: '다른 목표였다면',
    otherGoalLine: (kpi: string) =>
      `같은 15일로 "${kpi}"을 높이면 배분이 이렇게 달라져요. 지도의 회색 탑이 그 배분이에요. 다음 미션에서 직접 해 보세요.`,
    ghostShow: '참고 배분 보기',
    ghostHide: '참고 배분 숨기기',
    compareTitle: (n: number) => `미션 ${n} 배분과 비교 · 둘 다 15일`,
    compareLine: (n: number, better: number, worse: number) =>
      `같은 15일을 다르게 나눴어요. 미션 ${n} 배분보다 나아진 마을은 ${better}곳, 불리해진 마을은 ${worse}곳이에요.`,
    compareColPrev: (n: number) => `미션 ${n}`,
    compareColMine: '이번 배분',
    compareBetter: '나아진 읍·면',
    compareWorse: '불리해진 읍·면',
    compareNone: '없음',
    compareStage: (n: number) => `지도에서 미션 ${n} 배분과 비교`,
    compareStageOff: '지도 비교 끄기',
    limitTitle: '이 모델의 한계',
    next: '다음 미션',
    toFinale: '세 개의 공주 보기',
    again: '배분 수정하기',
    home: '처음으로',
  },

  /** S6 「세 개의 공주」(설계안 5-7, 7-5). 순위·점수·정답을 말하지 않는다. */
  finale: {
    title: '세 개의 공주',
    col: (n: number) => `미션 ${n}`,
    goalLegend: '테두리 칸 = 그 미션이 목표로 삼은 지표',
    /** S6 표 아래 묶음: 현재 실제 대비(늘어난 5일 포함) */
    changeHead: '현재 실제(10일) 대비 · 늘어난 5일 포함',
    changeCell: (pop: string, n: number) => `${pop} (${n}곳)`,
    lead: '세 배분 모두 같은 주 15일을 나눴어요. 무엇을 중요하게 봤느냐에 따라 나아진 곳과 불리해진 곳이 달라졌어요.',
    /** 세 미션에서 같은 배분을 확정했을 때(세 목표를 모두 넘는 배분도 있다) */
    leadSameAlloc: '세 미션에서 같은 배분을 확정했어요. 목표는 달랐지만 배분이 같아서 마을마다 닿는 진료일도 같아요.',
    /** 배분은 다르지만 마을마다 닿는 진료일이 모두 같을 때 */
    leadSameOutcome: '세 배분은 서로 다르지만 마을마다 닿는 진료일은 같아요.',
    basis: '세 배분 모두 실제 10일 + 가정 5일 = 15일 기준 · 가상 정책실험',
    notCurrent: '지금 실제로 운영하는 주 10일과는 다른 가상 배분이에요. 비교는 모두 도로망 15분 기준이에요.',
    reference: '참고 배분',
    /** 좁은 표 머리의 칩(화면 낭독은 reference) */
    referenceShort: '참고',
    referenceNote: '건너뛴 미션 자리에는 그 미션 지표만 놓고 볼 때 가장 높은 배분 하나(참고 배분)를 넣었어요.',
    achieved: (n: number) => `달성 · 상위 ${n}%`,
    missed: (n: number) => `미달 · 상위 ${n}%`,
    goalTag: '이 미션의 목표',
    /** 좁은 열의 태그(화면 낭독은 goalTag) */
    goalShort: '목표',
    factMean: '평균 진료일',
    factWorst: '가장 불리한 읍·면',
    factCov3: '주 3일 이상 닿는 주민',
    factZero: (n: number, pop: string) => `닿지 않는 마을 ${n}곳 · ${pop}`,
    factP90: (v: string) => `90% 접근시간 ${v}`,
    thinEmds: (list: string) => `주 1일 미만 읍·면 ${list}`,
    thickEmds: (list: string) => `주 3일 이상 읍·면 ${list}`,
    noneEmds: '없음',
    allocStrip: '보건지소별 진료일',
    open: (title: string) => `${title} 배분을 지도에서 크게 보기`,
    openHint: '눌러서 지도에서 크게 보기',
    back: '세 개로 돌아가기',
    focusTitle: (title: string) => `${title} · 주 15일 배분`,
    base: '지도 증감 기준',
    baseCurrent: '현재 실제 (10일)',
    baseMission: (n: number) => `미션 ${n} (15일)`,
    mapLabel: (title: string, zero: number, worst: string) =>
      `${title} 배분의 위에서 본 지도. 닿지 않는 마을 ${zero}곳, 가장 불리한 읍·면 ${worst}.`,
    tableTitle: '6개 지표 · 도로망 15분',
    allocTitle: '보건지소별 진료일',
    allocTotal: '합계',
    allocTotalValue: '주 15일 = 실제 10일 + 가정 5일',
    emdTitle: '읍·면별 평균 진료일',
    emdLegend: '증감 = 바로 왼쪽 미션 배분 대비 · 점선 칸 = 그 배분에서 가장 불리한 읍·면',
    meanLine: (a: string, b: string, c: string, similar: boolean) =>
      similar ? `평균 진료일은 ${a} · ${b} · ${c}로 비슷하지만,` : `평균 진료일은 ${a} · ${b} · ${c}이에요.`,
    zeroLine: (a: number, b: number, c: number) => `진료가 닿지 않는 마을은 ${a} · ${b} · ${c}곳이에요.`,
    /** 기준 안에 지소가 하나도 없는 마을(배분과 상관없음). 이 수는 데이터와 기준에서 계산한다 */
    unreachableLine: (n: number, pop: string, t: number) =>
      `그중 ${n}곳(${pop})은 도로망 ${t}분 안에 보건지소가 하나도 없어서 어느 지소에 진료일을 두어도 닿지 않아요.`,
    overlapLine: (union: number, all: number) =>
      all > 0
        ? `세 배분 중 하나에서라도 배분 때문에 닿지 않는 마을은 ${union}곳이에요. 그중 ${all}곳은 세 배분 모두에서 닿지 않고 나머지는 배분에 따라 달라져요.`
        : `세 배분 중 하나에서라도 배분 때문에 닿지 않는 마을은 ${union}곳이에요. 세 배분 모두에서 닿지 않는 곳은 없어서 모두 배분에 따라 달라져요.`,
    sameZero: '배분 때문에 닿지 않는 마을은 세 배분에서 같은 곳이에요.',
    noAllocZero: '배분 때문에 닿지 않는 마을은 세 배분 모두 없어요.',
    sameAllocLine: '세 미션에서 같은 배분을 확정해서 세 배분의 결과가 같아요.',
    noZero: '세 배분 모두 닿지 않는 마을이 없어요.',
    zeroTitle: '배분 때문에 0일이 된 마을',
    zeroNone: '없어요',
    unreachableTitle: (t: number) => `어느 배분으로도 닿지 않는 마을 · 도로망 ${t}분 안에 보건지소 없음`,
    closing: '같은 15일이라도 어느 지표를 끝까지 높이느냐에 따라 배분이 달라져요. 평균 하나만 보면 어느 마을에 진료가 닿지 않는지 가려질 수 있어요.',
    home: '처음으로',
  },

  legend: {
    title: '읽는 법',
    collapse: '읽는 법 닫기',
    expand: '읽는 법',
    villageFull: '창이 모두 켜진 마을 = 주 3~5일',
    villageHalf: '벽마다 창 하나에 불 = 주 1~2일',
    villageEmpty: '창이 어두운 마을 = 진료가 닿지 않음 · 주민은 있음',
    villageNeutral: '집 한 채 ≈ 주민 50명',
    house: '집 한 채 ≈ 주민 50명 · 실제 집의 수나 자리가 아니에요',
    tower: '말풍선의 불 켜진 칸 하나 = 진료일 하루(탑의 등칸도 같아요) · 격주는 반 칸',
    route: '길의 빛 = 도로망으로 닿는 길(가리키면 보여요) · 실제 의료진·차량의 움직임이 아니에요',
    ghost: '옆의 흐린 탑 = 비교하는 배분',
    better: '좋아짐',
    worse: '나빠짐',
    deltaOf: '기준선 대비',
    worst: '흰 점선 = 가장 불리한 읍·면',
    cityCore: '회색 종이 = 공주 시내(이번 모델 밖)',
    landscape: '논·밭·숲·나무·지붕 색은 풍경을 그린 것일 뿐 자료가 아니에요.',
  },

  /** 조작법(설계안 6-22): 왼쪽 아래 [조작법] 단추 또는 ? 키. [키, 하는 일] — 라벨이라 명사형 */
  help: {
    open: '조작법',
    close: '조작법 닫기',
    title: '조작법',
    mapTitle: '지도',
    map: [
      ['왼쪽 끌기 · W A S D', '지도 옮기기'],
      ['오른쪽 끌기', '돌리기 · 기울이기'],
      ['휠', '확대 · 축소'],
      ['R', '처음 시점으로'],
    ],
    allocTitle: '진료일',
    alloc: [
      ['말풍선 누르기', '하루 놓기'],
      ['− · 오른쪽 클릭', '하루 빼기'],
      ['Tab 뒤 + − 또는 → ←', '키보드로 놓기 · 빼기'],
      ['↑ ↓', '옆 지소로'],
      ['Ctrl Z', '되돌리기'],
    ],
    otherTitle: '그 밖',
    other: [
      ['Esc', '미리보기 취소 · 판 닫기'],
      ['?', '조작법 열기 · 닫기'],
    ],
  } as {
    open: string
    close: string
    title: string
    mapTitle: string
    map: readonly (readonly [string, string])[]
    allocTitle: string
    alloc: readonly (readonly [string, string])[]
    otherTitle: string
    other: readonly (readonly [string, string])[]
  },

  /** 세계가 먼저(설계안 6-17): 말풍선·손·미리보기·아이콘 */
  world: {
    markersLabel: '보건지소 10곳 · 서쪽에서 동쪽 순서',
    markerAria: (name: string, emd: string, days: string) => `${name} ${emd}, ${days}.`,
    handLabel: (left: number, budget: number) => `남은 진료일 ${left} / ${budget}`,
    handCount: (n: number) => `×${n}`,
    handCaption: '남은 진료일',
    handTutorial: '옮길 진료일',
    handTutorialEmpty: '의당에서 하루를 가져와요',
    handTutorialDone: '하루를 옮겼어요',
    handEmpty: '모두 놓았어요',
    handReal: (n: number) => `실제 ${n}`,
    handAssumed: (n: number) => `가정 ${n}`,
    preview: {
      blockedEmpty: '손에 남은 진료일이 없어요. 다른 지소 말풍선의 −를 눌러 하루를 가져오세요.',
      blockedMax: '한 지소는 주 5일까지',
      blockedNone: '뺄 진료일 없음',
      blockedTutorial: '튜토리얼에서는 의당에서 하루를 가져와 다른 지소에 놓아요',
      newly: (n: number) => `새로 닿는 마을 ${n}곳`,
      thicker: (n: number) => `주 3일 이상이 되는 마을 ${n}곳`,
      more: (n: number) => `진료일이 늘어나는 마을 ${n}곳`,
      lost: (n: number) => `닿지 않게 되는 마을 ${n}곳`,
      thinner: (n: number) => `주 3일 아래로 내려가는 마을 ${n}곳`,
      less: (n: number) => `진료일이 줄어드는 마을 ${n}곳`,
      same: '달라지는 마을 없음',
      days: (fac: string, a: string, b: string) => `${fac} 주 ${a} → ${b}`,
      /** 점선 판 머리(놓기 전이라는 표시) */
      headInc: (fac: string) => `${fac}에 1일 놓으면`,
      headDec: (fac: string) => `${fac}에서 1일 빼면`,
      hintInc: '클릭해서 놓기 · Esc 취소',
      hintDec: '클릭해서 빼기 · Esc 취소',
      hintUndo: '누르면 되돌려요 · Ctrl Z',
      /** HUD 목표 지표 옆(말풍선 판과 함께 뜬다) */
      hud: (v: string) => `→ ${v}`,
      /** 화면에는 화살표만, 화면 낭독기에는 이 말이 앞에 붙는다 */
      hudLabel: '미리보기',
    },
    undo: '되돌리기',
    undoHint: '마지막 조작을 거꾸로',
    topOn: '위에서 보기',
    topOff: '비스듬히 보기',
    details: '지표 자세히 · 읍·면 10곳',
    detailsTitle: '지표 자세히',
    detailsClose: '지표 자세히 닫기',
    finishHint: (n: number) => `남은 ${n}일을 모두 놓으면 확정할 수 있어요`,
    /** 미리보기 미션 지표 줄 끝(기준을 10·20분으로 바꿔 둔 채 놓을 때) */
    judgedAt15Tail: ' · 15분 판정',
    appreciateSkip: '누르면 결과를 봐요',
    lostPin: (name: string, pop: string) => `${name} ${pop} · 닿지 않게 됨`,
    lostMore: (n: number) => `외 ${n}곳`,
    debriefDetails: '결과 자세히 · 배분 지형도',
    debriefDetailsClose: '결과 자세히 닫기',
    /** 목표치는 상위 10% 경계를 내림한 값이라 목표를 넘어도 '상위 n%'가 10보다 클 수 있다(설계안 7-7) */
    debriefKpiTitle: '목표는 가능한 배분 중 상위 10% 경계를 내림한 값이에요. 그래서 목표를 넘고도 상위 10% 밖일 수 있어요.',
    /** 결과 글의 6개 지표(작게): 내 배분과 현재 실제 대비 차이. 현재 실제 값은 [결과 자세히]의 표에 있다 */
    debriefKpis: '6개 지표 · 현재 실제(10일) 대비',
    debriefCols: ['지표', '내 배분', '차이'] as const,
    /** 판정 아래 미션 지표 한 줄의 목표 */
    goalTarget: (t: string) => `· 목표 ${t}`,
    /** 판정(크게) = 목표에 닿았는가. 순위는 이 미션 지표 기준이라 미션 지표 줄 끝에 작게(세 결과가 모두 「상위 1%」로 크게 보이면 셋 다 좋은 배분처럼 읽힌다) */
    verdict: (achieved: boolean) => (achieved ? '목표 달성' : '목표 미달'),
    rank: (n: number) => `· 가능한 배분 중 상위 ${n}%`,
    /** 두 칸의 머리. 기준선은 현재 실제(10일)라 늘어난 5일의 효과가 섞인다(아래 mixedEffect) */
    changeTitle: '현재 실제(10일)와 비교',
    betterLabel: '나아진 주민',
    worseLabel: '불리해진 주민',
    sideTotal: (pop: string, n: number) => `${pop} · 마을 ${n}곳`,
    sideVillages: (n: number) => `마을 ${n}곳`,
    sideNone: '없음',
    /** 0곳인 갈래는 적지 않는다 */
    betterParts: (newly: number, more: number) =>
      [newly > 0 ? `새로 닿음 ${newly}곳` : '', more > 0 ? `하루 이상 늘어남 ${more}곳` : ''].filter(Boolean).join(' · '),
    worseParts: (lost: number, thinner: number) =>
      [lost > 0 ? `닿지 않게 됨 ${lost}곳` : '', thinner > 0 ? `하루 이상 줄어듦 ${thinner}곳` : ''].filter(Boolean).join(' · '),
    /** 주민이 많이 바뀐 읍·면 순으로 몇 곳 */
    sideWhere: (list: string) => `주로 ${list}`,
    lostLabel: '닿지 않게 된 마을',
    lostDetail: (list: string, more: number) => (more > 0 ? `${list} 외 ${more}곳` : list),
    lostOnMap: '지도의 빨간 표지',
    /** 결과 글의 지도 표지 한 줄: ▲▼(현재 실제 대비일 때만)과 빨간 표지(닿지 않게 된 마을이 있을 때만). 둘 다 없으면 빈 줄 */
    mapKey: (glyphs: boolean, lost: boolean) =>
      [glyphs ? '지도의 ▲ ▼ = 하루 이상 늘거나 줄어든 마을' : '', lost ? '빨간 표지 = 닿지 않게 된 큰 마을(3곳까지)' : ''].filter(Boolean).join(' · '),
    /** 증감 기준이 현재 실제일 때만(앞 미션 비교를 켜 두면 지도의 ▲▼ 기준이 다르다) */
    mapGlyphs: '지도의 ▲ ▼ 표지 = 하루 이상 늘거나 줄어든 마을',
    /** 미션 2·3: 같은 15일끼리 비교 = 배분만의 차이 */
    prevLine: (n: number, better: number, worse: number) =>
      `같은 15일을 나눈 미션 ${n} 배분과 비교하면 하루 이상 나아진 마을은 ${better}곳, 불리해진 마을은 ${worse}곳이에요. 둘 다 15일이라 이 차이에는 늘어난 5일이 섞이지 않아요.`,
    finaleTabs: '보기 고르기 · 겹쳐 보기와 미션 배분',
    finaleLead: '세 개의 공주 · 같은 15일, 세 가지 목표',
    finaleBoard: '세 배분 나란히 보기',
    /** 나란히 보기 → 같은 세계의 겹쳐 보기·미션별 보기(처음 들어와도 「돌아가기」가 아니다) */
    finaleBoardClose: '지도에서 보기',
    finaleTableTitle: '6개 지표 · 도로망 15분',
    /** S6 겹쳐 보기(설계안 6-19): 세 배분을 한 땅에. 새 판정이 아니라 「주 1일 이상 = 닿음」과 「기준 안 지소 없음」의 조합 */
    overlapTab: '겹쳐 보기',
    overlapTabSub: '세 배분을 한 지도에',
    overlapBasis: '도로망 15분 · 주 1일 이상 = 닿음. 모델로 계산한 결과예요. 실제로 진료를 이용하는지와는 달라요.',
    overlapCats: [
      { title: '세 배분 모두 닿음', sub: '불 켜진 집 · 창 불빛 = 셋 중 가장 낮은 단계' },
      { title: '배분에 따라 갈림', sub: '세 칸 = 미션 1·2·3, 켜진 칸 = 그 배분에서 닿음' },
      { title: '세 배분 모두 닿지 않음', sub: '어두운 집 · 기준 안 지소에 진료일을 두면 닿을 수 있음' },
      { title: '15분 안에 지소 없음', sub: '어두운 집 · 배분과 상관없음' },
    ] as const,
    overlapCount: (n: number) => `${n}곳`,
    overlapCatsAria: '마을 갈래 · 누르면 지도에서 그 마을을 강조',
    overlapHint: '갈래를 누르면 지도에서 그 마을이 청록으로 보여요',
    overlapTotal: (n: number, pop: string) => `합계 ${n}곳 · ${pop}`,
    overlapAria: '세 배분 겹쳐 보기 · 마을 갈래와 보건지소별 진료일',
    overlapFacilities: '보건지소별 진료일',
    overlapKpis: '6개 지표 표',
  },

  hud: {
    kpiTitle: '6개 지표',
    emdOpen: '지표 자세히',
    emdClose: '지표 자세히 닫기',
    goalReached: '목표 달성',
  },

  toast: {
    gain: (fac: string, n: number, pop: string) => `${fac} +1일 · 새로 닿은 마을 ${n}곳 · 주민 ${pop}`,
    thicker: (fac: string, n: number) => `${fac} +1일 · 진료일이 늘어난 마을 ${n}곳`,
    loss: (fac: string, n: number, pop: string) => `${fac} −1일 · 닿지 않게 된 마을 ${n}곳 · 주민 ${pop}`,
    thinner: (fac: string, n: number) => `${fac} −1일 · 진료일이 줄어든 마을 ${n}곳`,
    none: (fac: string, delta: string) => `${fac} ${delta} · 달라진 마을 없음`,
    tGain: (from: number, to: number, n: number, pop: string) => `기준 ${from}분 → ${to}분 · 새로 닿은 마을 ${n}곳 · 주민 ${pop}`,
    tLoss: (from: number, to: number, n: number, pop: string) => `기준 ${from}분 → ${to}분 · 닿지 않게 된 마을 ${n}곳 · 주민 ${pop}`,
    tSame: (from: number, to: number) => `기준 ${from}분 → ${to}분 · 닿는 마을 그대로`,
  },

  sound: {
    label: '소리',
    on: '소리 켬',
    off: '소리 끔',
  },

  panelLabel: '배분 패널',

  camera: {
    group: '카메라 시점',
    overview: '전체',
    north: '북쪽으로',
    top: '위에서 보기',
  },

  dataChip: (pop: string, sched: string, road: string) => `자료 기준 ${pop} · 일정 ${sched} · 도로망 ${road}`,

  live: (fac: string, days: string, mean: string, zero: string) =>
    `${fac} ${days}. 평균 진료일 ${mean}. 닿지 않는 주민 ${zero}.`,
  liveThreshold: (t: number, mean: string, zero: string) =>
    `기준 ${t}분. 평균 진료일 ${mean}. 닿지 않는 주민 ${zero}.`,

  village: {
    tooltipPop: (emd: string, pop: string) => `${emd} · 인구 ${pop}`,
    tooltipDays: (v: string) => `닿는 진료일 ${v}`,
    /** S6 겹쳐 보기: 세 배분의 닿는 진료일 */
    tooltipOverlap: (a: string, b: string, c: string) => `미션 1 ${a} · 미션 2 ${b} · 미션 3 ${c}`,
    tooltipNone: (t: number) => `도로망 ${t}분 안에 지소가 없어요`,
    worstTag: '가장 불리',
    emdThickShare: (pct: number) => `3일 이상 ${pct}%`,
    cityCore: '공주 시내 · 범위 밖',
  },

  /**
   * 결과 이미지(S6): 세 미션의 배분과 결과를 한 장으로. 브라우저 안에서 그려 저장·복사·공유하고 어디에도 보내지 않는다.
   * 이미지 안의 문장은 S6의 문장(finale.*)을 그대로 다시 쓴다. 여기에는 이미지에만 있는 말만 둔다.
   */
  share: {
    open: '결과 이미지로 저장',
    title: '결과 이미지',
    lead: '세 미션의 배분과 결과를 한 장에 담았어요. 과제로 내거나 친구의 결과와 나란히 놓고 비교해 보세요.',
    nameLabel: '이름 또는 모둠(선택)',
    namePlaceholder: '예: 2학년 3반 4모둠',
    nameNote: '적은 이름은 이미지에만 들어가요. 어디로도 보내지 않아요.',
    save: 'PNG로 저장',
    copy: '이미지 복사',
    share: '공유',
    close: '닫기',
    preparing: '이미지를 만들고 있어요',
    saved: '이미지를 저장했어요.',
    copied: '이미지를 복사했어요. 붙여 넣을 곳에서 Ctrl V를 눌러 주세요.',
    failed: '이 브라우저에서는 할 수 없어요. PNG로 저장해 주세요.',
    previewAlt: '결과 이미지 미리보기',
    /** 파일 이름 앞부분(뒤에 날짜가 붙는다) */
    fileName: '닿는날_결과',
    /** 이미지 오른쪽 위: 이름이 없으면 날짜만 */
    played: (date: string) => `${date} 플레이`,
    /** 미션 열의 배분 줄 머리 */
    allocHead: '보건지소별 진료일 · 서쪽에서 동쪽',
    zeroHead: '닿지 않는 마을',
    /** 이미지의 읽는 법: 지도 위 보건지소 명판 */
    legendPlate: '명판의 켜진 점 하나 = 진료일 하루',
    /** 이미지 아래 출처 한 줄 앞 */
    madeWith: '실제 공주시 자료로 만든 교육용 게임',
    /** 이미지의 배지 줄 끝: 세 지표·닿지 않는 마을이 모두 도로망 15분 기준임을 밝힌다(이미지만 보는 사람을 위해) */
    basis15: '지표는 모두 도로망 15분 기준',
    /** 이미지를 그리지 못했을 때(저장도 할 수 없다) */
    renderFailed: '이 브라우저에서는 결과 이미지를 만들 수 없어요.',
  },

  noWebgl: '이 브라우저에서는 3D 지도를 그릴 수 없어요. 지소 목록의 −·+ 단추와 지표로 계속 플레이할 수 있어요.',
  loading: '공주 지형 모형을 준비하고 있어요',
  loadError: '자료를 불러오지 못했어요. 페이지를 새로고침해 주세요.',
  crashed: '화면을 그리다 문제가 생겼어요. 페이지를 새로고침해 주세요.',
  /** 휴대폰 안내(<768, 가로로 돌린 휴대폰 포함, 설계안 5-10 · 6-32). 플레이는 열지 않고 지금 실제 모습과 할 일을 보여 준다 */
  mobile: {
    body: '플레이는 노트북·데스크톱이나 태블릿 가로 화면에서 할 수 있어요.',
    why: '3D 지도와 지표 6개를 한 화면에서 함께 봐야 해서, 휴대폰에서는 지금 모습만 보여 드려요.',
    mapTitle: '지금 실제 주 10일이 닿는 모습',
    mapLabel: (zero: number, pop: string) => `지금 실제 배분의 위에서 본 지도. 도로망 15분 안에 보건지소 의과 진료일이 닿지 않는 마을 ${zero}곳, 주민 ${pop}.`,
    fact: (zero: number, pop: string) => `지금은 마을 ${zero}곳, 주민 ${pop}에게 도로망 15분 안에서 보건지소 의과 진료일이 닿지 않아요.`,
    factSmall: (date: string) => `진료 일정 ${date} · 실제 자료 · 도로망 15분은 계산값`,
    stepsTitle: '게임에서는 이렇게 해요',
    share: '링크 보내기',
    copy: '주소 복사',
    copied: '주소를 복사했어요. 노트북이나 데스크톱에서 열어 보세요.',
    copyFailed: '복사하지 못했어요. 아래 주소를 직접 옮겨 적어 주세요.',
  },

  /** 세로로 세운 태블릿·좁고 긴 창(폭 768~1099, 세로가 더 김). 닫고 그대로 볼 수도 있다 */
  rotate: {
    title: '가로 화면에서 플레이해 주세요',
    body: '이 게임은 가로로 넓은 화면에 맞춰져 있어요. 태블릿을 가로로 돌리거나 창을 넓혀 주세요.',
    dismiss: '이대로 보기',
  },

  dataPage: {
    title: '자료와 한계',
    close: '닫기',
    whatTitle: '이 작품이 하는 일과 하지 않는 일',
    what: '실제 공주시 자료를 단순하게 다듬어 만든 교육용 시뮬레이션이에요. 공공서비스를 나눌 때 어느 지역이 얻고 어느 지역이 잃는지 직접 나눠 보며 살펴봐요.',
    whatNot: '실제 공주시 행정 평가, 최적 정책 추천 도구, 의료정책 의사결정 시스템이 아니에요.',
    /** 다루는 범위(보건지소 의과 순회진료만) */
    scope: '읍·면 보건지소 10곳의 의과 일반진료 일정만 다뤄요. 보건진료소, 치과·한의과 진료, 방문 보건 사업은 넣지 않았어요.',
    sourcesTitle: '자료 출처와 기준일',
    /** 출처 표의 항목 이름 */
    items: {
      population: '법정리 인구, 읍·면 65세 이상',
      schedule: '보건지소 의과 순회진료 일정',
      facilities: '보건지소 10곳 위치',
      roads: '도로망',
      matrix: '도로망 접근시간 161×10',
      boundaries: '읍·면 경계',
      terrain: '지형',
    },
    /** 자료 판본 표 */
    repro: {
      version: '판본',
      engine: '경로 엔진',
      digest: '이미지 digest',
      osm: 'OSM',
      code: '생성 코드',
      osmLine: (ts: string, bbox: string) => `최신 객체 ${ts} · 추출 범위 ${bbox}`,
    },
    scheduleAttribution: (publisher: string, date: string, status: string) => `${publisher} 「진료안내」 순회근무 현황(${date} 기준) — ${status}`,
    colItem: '항목',
    colSource: '출처',
    colDate: '기준일',
    colClass: '분류',
    methodTitle: '계산 방식',
    method: [
      '마을(법정리)마다 대표점에서 보건지소 10곳까지 자동차 도로망 최단 접근시간을 미리 계산해 두었어요. 혼잡·신호·주차·대기 시간은 넣지 않았어요.',
      '출발점은 마을 대표점에서 가장 가까운, 직접 들어갈 수 있는 일반 도로예요. 고속도로 본선·램프, 자동차 전용 구간, 터널에서는 출발하지 않아요. 출발한 뒤의 경로에는 고속도로도 써요.',
      '마을에서 기준 시간(10·15·20분) 안에 있는 지소의 주당 진료일을 더해요. 이웃 읍·면의 지소도 기준 시간 안이면 함께 세요.',
      '진료일은 요일을 나누지 않고 더해요. 두 지소가 같은 요일에 열어도 이틀로 세요. 그래서 한 주 평일 수에 맞춰, 한 주민에게 닿는 진료일은 주 5일까지만 세요.',
      '기준 시간은 경계를 딱 잘라 써요. 15분 기준에서는 15.1분 걸리는 마을도 닿지 않는 것으로 세요. 기준을 10분이나 20분으로 바꾸면 경계에 따라 결과가 어떻게 달라지는지 볼 수 있어요.',
      '평균 진료일은 마을 값을 주민 수만큼 반영해 평균한 값이에요. 읍·면 값도 그 읍·면 안의 마을만 모아 같은 방법으로 구해요.',
      '90% 접근시간은 마을 대표점에서 진료일이 하루 이상 놓인 가장 가까운 지소까지의 도로망 접근시간으로 구해요. 한 마을 주민은 모두 같은 시간으로 보고, 주민 수를 반영해 짧은 순으로 줄 세웠을 때 90%째에 해당하는 시간이에요.',
      '미션 목표치는 가능한 모든 배분(15일, 15분) 중 상위 10% 경계값을 진료일은 0.1일, 주민은 100명 단위로 내린 값이에요. 그래서 목표를 넘는 배분은 10%보다 많을 수 있어요. 사람이 임의로 정한 값이 아니에요.',
    ],
    assumptionsTitle: '게임 가정',
    limitsTitle: '한계',
    reproTitle: '자료 판본',
    creditsTitle: '만든 곳',
    credits: '공주대학교 캡스톤 디자인 프로젝트 · 2026',
    fonts: '글꼴: Pretendard(OFL-1.1) · Hahmlet(OFL-1.1) · Inter(OFL-1.1, 베트남어 화면). 효과음은 브라우저에서 합성한 소리예요.',
    displayTitle: '화면 표현',
    display: [
      '집 한 채는 주민 약 50명을 뜻하는 기호예요. 실제 건물의 위치나 수가 아니에요.',
      '길을 따라 흐르는 빛은 도로망 접근성의 변화를 보여 주는 표현이에요. 실제 의료진이나 차량의 움직임이 아니에요.',
      '빛이 마을에 닿는 순서는 도로망 접근시간 순서예요. 지표 숫자는 빛을 따라 오르지만 계산은 조작하는 순간 끝나요.',
      '논·밭·숲·나무와 지붕 색은 고도와 경사로 만든 풍경 표현이에요. 토지이용 자료가 아니에요.',
      '땅의 높낮이는 실제 지형 자료이고, 산세가 잘 보이도록 높이만 실제보다 1.9배 키웠어요.',
      '소리는 조작을 거드는 효과음이에요. 소리 없이도 모든 정보를 화면에서 볼 수 있어요.',
    ],
    attributionTitle: '데이터 출처 표기',
    visitNotice: (date: string) =>
      `진료 일정은 ${date} 기준 공주시보건소 진료안내 페이지를 옮긴 것이에요. 운영 여부는 수시로 바뀌니, 방문 전에 해당 보건(지)소에 꼭 확인해 주세요.`,
    populationCheck: (date: string) =>
      `인구 값은 공주시 인구현황 파일(${date} 기준)로 계산했어요. 같은 기준일의 행정안전부 공개 자료와 값이 모두 같아요.`,
  },

  classes: {
    REAL_DATA: '실제 자료',
    DERIVED: '계산값',
    SIMULATION_ASSUMPTION: '게임 가정',
  },

  /** v2 「다섯 번의 저녁」 독립 교육용 게임 문구 */
  v2: {
    title: {
      eyebrow: '공주시 읍·면 10곳 · 실제 자료 기반 공간 전략 게임',
      headline: ['해 질 녘 공주,', '열흘의 불빛을', '어디에 놓을까요?'] as const,
      sub: '보건지소 10곳의 실제 주 10일 의과 순회진료에서 출발해, 다섯 번의 저녁을 거치며 배분의 갈등을 직접 만져 보는 게임이에요.',
      play: '첫 저녁 시작하기',
      jumpLab: '바로 실험실 열기',
      continueSaved: '이어서 하기',
      newRunNote: '첫 저녁부터 다시 시작하면 지난 판의 확정 기록은 비워져요.',
      meta: '약 10~15분 · 데스크톱·태블릿 · 실제 공주시 자료',
    },
    chapters: {
      navAria: '진행 단계',
      prologue: '서막',
      act1: '1막 · 열흘',
      act2: '2막 · 열닷새',
      act3: '3막 · 경계선',
      act4: '4막 · 세 공주',
      act5: '5막 · 실험실',
    },
    prologue: {
      eyebrow: '서막 · 지금의 공주',
      question: '불빛 하나를 옮기면 공주의 저녁은 어떻게 바뀔까요?',
      guideDrag: '의당(주 5일)의 불씨를 반포(미운영)로 끌어 옮기거나, 의당에서 1일을 빼 반포에 놓아 보세요.',
      guideDone: (gained: number, gainedPop: string, thinner: number) =>
        `반포에 불이 켜지자 마을 ${gained}곳(${gainedPop})에 진료가 새로 닿았어요. 대신 의당 쪽 마을 ${thinner}곳은 닿는 날이 줄었어요.`,
      skip: '1막으로 바로 가기',
      next: '1막 · 지금의 열흘 시작',
    },
    act1: {
      eyebrow: '1막 · 지금의 열흘',
      title: '추가 없이, 지금의 10일만으로',
      question: '가정 없이 실제 10일만 옮겨서 닿지 않는 주민을 1,500명 이하로 줄여 보세요.',
      integerNote: '격주 진료(신풍 2.5일 · 탄천 1.5일)는 1막부터 하루 단위(2일 · 2일)로 맞췄어요. 합계는 그대로 10일이고, 비교 기준선은 실제 일정 그대로예요.',
      goalLabel: '닿지 않는 주민 1,500명 이하',
      tensionLabel: '현재 닿지 않는 주민',
      statusRemaining: (n: string) => `목표까지 ${n} 더 줄이기`,
      statusAchieved: (zero: string) => `목표 달성 · 닿지 않는 주민 ${zero}`,
      physicalFloorHint: '도로망 15분 안에 지소가 없는 마을 8곳(865명)은 어떤 10일 배분으로도 닿지 않아요.',
      confirm: '1막 배분 확정',
      debriefTitle: '지금의 10일로 본 공주의 한계',
      debriefBody: (zero: string, mean: string, cov3: string) =>
        `이 배분에서 닿지 않는 주민은 ${zero}, 평균 진료일은 ${mean}, 주 3일 이상 닿는 주민은 ${cov3}이에요. 넓게 펴면 얇아지고, 모으면 어둠이 남아요.`,
      debriefVsReal: (zero: string, base: string, trend: string) =>
        trend === 'less'
          ? `지금 실제 일정(${base})보다 닿지 않는 주민이 줄어 ${zero}이 됐어요.`
          : trend === 'more'
            ? `지금 실제 일정(${base})보다 닿지 않는 주민이 늘어 ${zero}이 됐어요.`
            : `닿지 않는 주민은 지금 실제 일정과 같은 ${zero}이에요.`,
      debriefBridge: '이제 실제 10일에 가정 5일을 더해 15일이 된다면 어떤 선택이 열리는지, 방금 만든 배분 위에서 이어서 실험해 봐요.',
      toAct2: '2막 · 다섯 날 더하기',
    },
    act2: {
      eyebrow: (n: number) => `2막 ${n}/3 · 다섯 날이 더해진다면`,
      carryHint: '방금 배분 위에서 불빛을 직접 옮겨 보세요. 처음부터 놓고 싶으면 아래 [모두 비우기]를 누르면 돼요.',
      addedNotice: '실제 10일 배분 위에 가정 5일이 손에 놓였어요. 어디에 더할지 직접 놓아 보세요.',
      m1Question: '15일로 주민 평균 진료일을 주 2.8일 이상으로 끌어올려 보세요.',
      m2Question: '가장 불리한 읍·면의 평균 진료일을 주 1.0일 이상으로 끌어올려 보세요.',
      m2Stretch: (v: string) => `심화 눈금 주 1.5일 · 현재 ${v}`,
      m2StretchDone: '심화 눈금 주 1.5일도 넘겼어요',
      m3Question: '주 3일 이상 닿는 주민을 24,900명 이상으로 늘려 보세요.',
      clearAll: '모두 비우기',
      restoreReal: '실제 10일로',
      confirm: (n: number) => (n < 3 ? `2-${n} 배분 확정` : '세 번째 배분 확정'),
      debriefNext: (n: number) => `2-${n}으로 이어서 옮기기`,
      debriefToAct3: '3막 · 경계선 움직여 보기',
      debriefTitle: (name: string) => `${name} · 배분 기록`,
      debriefCarryNote: '다음 단계에서는 이 배분을 그대로 두고 불빛을 옮기며 기준이 바뀔 때 어떤 마을이 얻고 잃는지 보게 돼요.',
      debriefLastNote: '세 배분을 모두 기록했어요. 3막에서는 배분을 그대로 두고, 닿는다고 보는 시간 기준(10 · 15 · 20분)만 바꿔 지도가 어떻게 달라지는지 살펴봐요.',
      debriefComparePrev: (prevN: number, better: number, worse: number) =>
        `직전 2-${prevN} 배분과 같은 15일이지만, 마을 ${better}곳은 하루 이상 늘고 ${worse}곳은 줄었어요.`,
    },
    act3: {
      eyebrow: '3막 · 경계선이 움직일 때',
      title: '10분 · 15분 · 20분',
      question: '배분은 그대로 두고, 닿는다고 보는 시간 기준만 움직여 보세요.',
      sub: '몇 분을 기준으로 삼느냐에 따라 같은 공주도 전혀 다른 지도가 돼요. 10분과 20분을 모두 눌러 본 뒤 다음 장으로 넘어가요.',
      sourceLabel: '살펴볼 배분',
      sourceM1: '2-1 평균형',
      sourceM2: '2-2 보장형',
      sourceM3: '2-3 두꺼운형',
      sourceCurrent: '현재 실제 10일',
      referenceNote: '아직 직접 확정하지 않은 갈래라 미리 계산된 참고 배분을 보여 주고 있어요.',
      referenceTag: '참고 배분',
      diffNote: (z10: string, z15: string, z20: string) =>
        `같은 배분인데 닿지 않는 주민이 10분 ${z10} · 15분 ${z15} · 20분 ${z20}으로 달라져요.`,
      blindspot20: '15분 기준에서 닿지 않던 8개 마을(15.1~19.0분)도 20분 기준에서는 도로망으로 모두 이어져요.',
      triedHint: '10분과 20분을 눌러 변화를 확인해 보세요.',
      next: '4막 · 세 개의 공주 보기',
    },
    act4: {
      eyebrow: '4막 · 세 개의 공주',
      tabs: {
        board: '나란히 보기',
        overlap: '겹쳐 보기',
        table: '지표 비교',
        landscape: '배분 지형도',
        compromise: '0.3%의 타협',
      },
      overlapReset: '전체 보기',
      overlapSelected: (title: string, count: number, pop: string) => `${title} · ${count}곳 (${pop}) 강조 중`,
      landscapeAxes: {
        meanWorst: '평균 ↔ 최하위 읍·면',
        meanCov3: '평균 ↔ 주 3일 이상 주민',
        worstCov3: '최하위 읍·면 ↔ 주 3일 이상 주민',
      },
      landscapeFrontPlain: '한쪽을 높이려면 다른 쪽을 내려놓아야 하는 경계선 위의 배분들이에요.',
      compromise: {
        title: '0.3%의 타협 도전',
        sub: '가능한 15일 배분 831,204개 가운데 세 목표(평균 2.8일 · 최하위 1.0일 · 주 3일+ 24,900명)를 동시에 넘는 배분은 2,680개(0.32%)뿐이에요. 직접 찾아볼까요?',
        checkMean: '평균 진료일 ≥ 주 2.8일',
        checkWorst: '가장 불리한 읍·면 ≥ 주 1.0일',
        checkCov3: '주 3일 이상 주민 ≥ 24,900명',
        foundTitle: '0.32%의 타협 배분을 찾았어요',
        foundBody: '세 기준을 모두 넘겼지만, 어떤 마을은 여전히 닿지 않거나 이전 배분보다 줄어들었어요. 타협에도 각자의 대가가 남아요.',
        saveCompromise: '이 타협 배분 기록하기',
        loadFrom: '출발 배분 불러오기',
        startChallenge: '0.3%의 타협 도전하기',
        wholeDaysHint: '15일을 하루 단위로 모두 놓았을 때만 기록할 수 있어요.',
      },
      toLab: '5막 · 공주 실험실 열기',
    },
    act5: {
      eyebrow: '5막 · 공주 실험실',
      title: '자유 실험실 · 공유 코드 비교',
      budgetLabel: '진료일 총량',
      budgetUnit: (n: number) => `주 ${n}일`,
      budgetNote: (n: number) => (n === 10 ? '실제 10일 규모' : n > 10 ? `실제 10일 + 가정 ${n - 10}일` : `가정 ${n}일`),
      numericPreview: '계산 예측(숫자 미리보기)',
      numericPreviewHint: '지소를 가리키면 놓기 전 변화를 숫자로 미리 보여 줘요',
      ghostLabel: '참고 배분 겹쳐 보기',
      ghostNone: '끔',
      ghostCurrent: '현재 실제 10일',
      ghostM1: '평균형 참고(15일)',
      ghostM2: '보장형 참고(15일)',
      ghostM3: '두꺼운형 참고(15일)',
      slotsTitle: '내 실험 슬롯',
      slotSave: (k: string) => `${k} 저장`,
      slotLoad: (k: string) => `${k} 불러오기`,
      slotLoadWith: (k: string, b: number) => `${k} 불러오기 (주 ${b}일)`,
      budgetDec: '진료일 총량 하루 줄이기',
      budgetInc: '진료일 총량 하루 늘리기',
      overNote: (n: string) => `총량보다 ${n} 더 놓여 있어요. 지소에서 덜어 총량을 맞추면 배분 코드를 다시 만들 수 있어요.`,
      compareBasis: (t: number) => `두 배분 모두 지금 기준 ${t}분으로 비교해요`,
      slotEmpty: '비어 있음',
      shareTitle: '공유 코드로 나란히 비교',
      shareHelp: '개인정보 없이 10개 지소의 진료일 숫자만 코드에 담겨요. 친구나 모둠의 코드를 붙여 넣으면 내 배분과 3D 지도에서 1:1로 겹쳐 볼 수 있어요.',
      myCode: '내 배분 코드',
      copyCode: '코드 복사',
      copyLink: '링크 복사',
      copied: '복사했어요',
      copyFailed: '복사하지 못했어요. 직접 선택해 복사해 주세요:',
      comparePlaceholder: '예: GJ15-1202203302',
      compareApply: '겹쳐 비교',
      compareClear: '비교 끄기',
      compareInvalid: '코드 형식을 확인해 주세요 (예: GJ15-1202203302)',
      compareSummary: (code: string, better: number, worse: number, same: number) =>
        `${code} 대비 · 내 배분이 더 높은 마을 ${better}곳 · 낮은 마을 ${worse}곳 · 같은 마을 ${same}곳`,
    },
    tray: {
      dragHint: '불씨를 지소로 끌어 놓거나 지소를 눌러 조절해요',
      emptyHint: '모두 놓았어요 · 지소에서 다른 지소로 바로 끌거나 −로 덜어 옮겨요',
      dropToRemove: '여기에 놓아 진료일 하루 덜어내기',
      realLeft: (n: number) => `실제 ${n}일`,
      assumedLeft: (n: number) => `가정 ${n}일`,
      remaining: (n: string, b: number) => `남은 불빛 ${n}/${b}일`,
      over: (n: string) => `총량보다 ${n} 많이 놓였어요`,
      overHint: '지소를 눌러 −로 덜거나, 지소의 불빛을 이 칸으로 끌어 덜어 주세요',
      blockedEmpty: '손에 남은 불빛이 없어요. 다른 지소를 눌러 −로 하루를 덜거나, 지소에서 지소로 불빛을 바로 끌어 옮겨 보세요.',
    },
    hud: {
      drawerOpen: '지표 · 읍·면',
      drawerClose: '지표 닫기',
      notes: '관찰 노트',
      notesCount: (n: number, total: number) => `관찰 노트 ${n}/${total}`,
      numericToggle: '숫자 예측',
      resetView: '처음 시점',
      flatTitle: '지소별 진료일 조절',
    },
    villageCard: {
      title: '마을 경로 점검',
      close: '닫기',
      pop: (emd: string, p: string) => `${emd} · 주민 ${p}`,
      access: (v: string) => `닿는 진료일 ${v}`,
      withinTitle: (t: number) => `도로망 ${t}분 안 보건지소`,
      noneWithin: (t: number) => `도로망 ${t}분 안에 닿는 보건지소가 없어요.`,
      nearestLabel: '가장 가까운 지소',
      excessLine: (fac: string, mins: string, t: number, over: string) =>
        `${fac} · 도로망 ${mins}분 (${t}분 기준 +${over}분 초과)`,
      overlapTitle: '세 배분에서 이 마을에 닿는 진료일 · 15분 기준',
      overlapCat: (title: string) => `갈래 · ${title}`,
      structuralNote: (t: number) =>
        `지도의 산호빛 점선 구간만큼 ${t}분 기준을 넘어서기 때문에, 어떤 배분으로도 이 기준에서는 닿지 않아요.`,
    },
    notes: {
      title: '공주 관찰 노트',
      subtitle: '별점이나 등급 대신, 직접 조작하며 발견한 실제 공주시 공간의 사실을 기록해요.',
      locked: '아직 발견하지 못한 관찰이에요',
      unlockedToast: (title: string) => `관찰 노트 기록 · ${title}`,
      items: {
        banpo_island: {
          title: '산 너머의 섬, 반포면',
          hint: '반포 지소에 불빛을 켜거나 반포면을 살펴보세요.',
          body: '반포면은 주변 9개 지소 어디에서도 15분 안에 닿는 마을이 없어 이웃 지소 도움(0.0일)을 전혀 받지 못해요. 반포 지소가 미운영이면 반포면 전체가 어둠에 남아요.',
        },
        eight_blindspots: {
          title: '15분 지도가 닿지 않는 8개 마을',
          hint: '15분 기준에서 닿지 않는 주민을 바닥까지 줄이거나, 어두운 외곽 마을을 눌러 보세요.',
          body: '회학리(15.1분)·운암리(15.2분)·평정리(15.5분)·세동리(15.7분)·탑곡리(15.8분)·월가리(16.0분)·동해리(17.3분)·연종리(19.0분), 총 865명은 15분 기준에서 어느 배분으로도 닿지 않아요.',
        },
        equal_paradox: {
          title: '똑같이 나눠도 평균은 낮아진다',
          hint: '10일을 모든 지소에 고르게 1일씩 나눠 보세요.',
          body: '10개 지소에 똑같이 1일씩 나누면 닿지 않는 주민은 최소(865명)가 되지만, 주민 평균 진료일은 주 1.97일로 지금 실제 10일(주 2.08일)보다 오히려 낮아져요.',
        },
        neighbor_spillover: {
          title: '면 경계를 넘는 진료의 빛',
          hint: '어느 지소를 0일로 두었는데도 그 읍·면에 불빛이 남는 배분을 만들어 보세요.',
          body: '주민은 행정 경계가 아니라 도로를 따라 움직여요. 사곡이나 신풍 지소가 0일이어도 이웃 지소들이 15분 안에 닿아 면 평균 주 1.5일 이상이 유지되기도 해요.',
        },
        threshold_cliff: {
          title: '10분의 절벽, 20분의 온기',
          hint: '3막이나 실험실에서 10분·15분·20분 기준을 모두 바꿔 보세요.',
          body: '배분을 하나도 바꾸지 않아도 기준을 10분으로 좁히면 수천 명이 단절되고, 20분으로 넓히면 15분 사각지대 8개 마을까지 모두 이어져요. 기준 설정 자체가 가치 판단이에요.',
        },
        compromise_03: {
          title: '0.3%의 좁은 문',
          hint: '4막에서 세 목표를 동시에 넘는 15일 배분을 찾아보세요.',
          body: '15일로 만들 수 있는 831,204개 배분 중 평균·최소 보장·두꺼운 진료 세 기준을 함께 넘는 배분은 2,680개(0.32%)뿐이에요.',
        },
        twenty_day_limit: {
          title: '20일이 되어도 남는 어둠',
          hint: '실험실에서 총 진료일을 20일로 늘려 모두 배치해 보세요.',
          body: '진료일을 지금의 두 배인 주 20일로 늘리면 평균과 최소 보장의 갈등은 크게 풀리지만, 도로망 15분 밖 8개 마을(865명)의 어둠은 여전히 남아요.',
        },
      },
    },
  },
} as const

/** 한국어 문구의 모양(글자 값은 넓힌다). 영어·베트남어 문구도 이 모양을 그대로 따른다(content/en.ts · vi.ts). */
export type Copy = Widen<typeof ko>

type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends (...args: infer A) => infer R
      ? (...args: A) => Widen<R>
      : T extends object
        ? { readonly [K in keyof T]: Widen<T[K]> }
        : T

/** 4-9절 한계 9문장. 순서가 곧 번호다. */
export const LIMITS_KO = [
  '교육용 단순화 모델이에요. 실제 정책 권고가 아니에요.',
  '시간은 도로망 자동차 접근시간이에요. 실제 개인의 이동시간·교통혼잡·대기시간은 반영하지 않아요.',
  '진료일은 게임용 단위예요. 진료 과목·의료진·장비 같은 실제 의료서비스 전체를 나타내지 않아요.',
  '마을 주민 전체가 마을 대표점 한 곳에 있다고 봤어요.',
  '공주 시내(동 지역)의 보건소·병원, 민간 의원, 다른 시군의 시설은 모델에 없어요.',
  '65세 이상 인구는 읍·면 비율로만 보여 줘요. 지표와 미션은 나이를 따로 가중하지 않고 모든 주민을 똑같이 세요.',
  '실제 운영에는 이 모델이 표현하지 않는 인력·전문과·행정 제약이 있어요.',
  '진료일을 어디에 두어도 실제로 그렇게 운영할 수 있는지는 이 모델이 말하지 않아요.',
  '미션의 진료일 15일 중 5일은 "추가로 확보됐다면"이라는 가정이에요. 실제로 5일을 늘려야 한다는 뜻이 아니에요.',
] as const

/**
 * 금지어가 부정문으로 들어가야 하는, 설계안이 문장을 고정한 문구(5-1, 4-9, 5-4, 2-7).
 * 금지어 검사는 이 문장들만 예외로 본다.
 */
export const APPROVED_NEGATIONS = [
  ko.start.notPolicy,
  ko.briefing.assumption,
  ko.dataPage.whatNot,
  LIMITS_KO[1],
  LIMITS_KO[8],
] as const

/**
 * 지금 화면 언어의 문구. 언어를 바꾸면(content/i18n.ts의 setLang) 이 바인딩이 그 언어의 문구로 바뀐다.
 * 화면은 그릴 때마다 `copy.…`를 읽으므로 모듈 맨 위에서 값을 붙잡아 두지 않는다.
 */
export let copy: Copy = ko
export let LIMITS: readonly string[] = LIMITS_KO

/** i18n.ts만 부른다 */
export function applyCopy(next: Copy, limits: readonly string[]): void {
  copy = next
  LIMITS = limits
}
