/**
 * 무대 색(설계안 6-16 v0.4 「불빛이 닿는 골짜기」). 밝은 것은 하나뿐 — 진료의 빛.
 *
 * 데이터 채널은 셋이다: 빛(창·번짐·길의 빛 = 진료가 닿는다), 등칸 수(진료일), ▲▼ 깃발(기준선 대비 증감).
 * 땅·나무·지붕 색은 풍경 표현이며 데이터가 아니다. 풍경은 빛보다 밝거나 채도가 높을 수 없다.
 */

export const PALETTE = {
  // 빛 — 데이터(해질녘 푸른 어스름 위에서 가장 선명하게 빛난다)
  windowOn: '#FFE08A',
  glow: '#FFAD3B',
  chamberOn: '#FFD772',
  windowOff: '#1E2733',
  chamberOff: '#1C2530',
  // 땅 — 풍경 표현, 자료 아님. 해질녘 푸른 기운을 머금은 차분한 세이지·솔숲·강빛.
  paddy: '#8E9467',
  paddyGreen: '#7E8E62',
  field: '#7A8868',
  forest: '#416342',
  forestDeep: '#264035',
  water: '#4E7A8F',
  sand: '#A49F8C',
  lane: '#A9A18A',
  road: '#BDB59F',
  roadEdge: '#5D5647',
  villageGround: '#988F79',
  topsoil: '#3D3125',
  soil: '#5E4633',
  soilBand: '#755B41',
  soilDeep: '#493627',
  // 건물 — 집은 채도를 낮춘 무작위 지붕, 지소는 범주 색
  wall: '#DDD4C3',
  door: '#5A4535',
  roofs: ['#627280', '#8F5340', '#A86947', '#626E4D', '#7E766C'] as const,
  clinicWall: '#ECE8DF',
  clinicRoof: '#25564C',
  forecourt: '#BEB6A5',
  mastFrame: '#252B33',
  // 변화와 조작
  /** 세계의 ▲▼ 깃발: 채도를 낮춘 파랑 / 갈색-주황(설계안 6-18 후속). 화면 UI의 증감색은 app.css 토큰 */
  better: '#6A9CE0',
  worse: '#D4735B',
  select: '#7FE6D7',
  ghost: '#A9BBC8',
  lost: '#8FB8E0',
  /** 미리보기·사건 표시 테두리: 얻음(따뜻한 흰빛) · 잃음(산호빛) */
  markGain: '#FFF4DA',
  markLoss: '#F28B72',
  /** 기준 시간 초과 도로 구간(마을 경로 점검기) */
  excessRoute: '#F08A6A',
  worstLine: '#E3ECF4',
  /** S6 세 칸 기호의 꺼진 칸(슬레이트) */
  markOff: '#45505B',
  // 조명(해질녘 골짜기 — 서남서 낮은 노을 고도 19° + 푸른 하늘 어스름)
  sun: '#FFB973',
  sky: '#6682B2',
  ground: '#43382E',
  haze: '#263042',
} as const

/** 해가 있는 쪽(월드: x 동, y 위, z 남). 방위 247.5°(서남서), 고도 19°(해질녘). */
export const SUN_DIR = (() => {
  const az = (247.5 * Math.PI) / 180
  const el = (19 * Math.PI) / 180
  const east = Math.sin(az) * Math.cos(el)
  const north = Math.cos(az) * Math.cos(el)
  const up = Math.sin(el)
  return [east, up, -north] as const
})()

export const LIGHT = {
  sun: 0.78,
  sky: 0.54,
  bounce: 0.14,
} as const
