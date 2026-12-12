// 电竞项目与联赛配置（比赛由 engine.js、冠军盘由 outright.js 生成）

export const ES_GAMES = [
  { id: 101, name: 'Dota 2', short: 'DOTA2', label: 'Dota 2', color: '#c23c2a', mapWord: 'Game {n}', bo: 3 },
  { id: 102, name: 'League of Legends', short: 'LOL', label: 'LoL', color: '#c89b3c', mapWord: 'Game {n}', bo: 5 },
  { id: 103, name: 'Counter-Strike 2', short: 'CS2', label: 'CS2', color: '#f0a500', mapWord: 'Map {n}', bo: 3 },
  { id: 104, name: 'Honor of Kings', short: 'KOG', label: 'HoK', color: '#e2b04a', mapWord: 'Game {n}', bo: 5 },
  { id: 105, name: 'Valorant', short: 'VAL', label: 'Valorant', color: '#ff4655', mapWord: 'Map {n}', bo: 3 },
  { id: 106, name: 'Mobile Legends', short: 'MLBB', color: '#1485cc', mapWord: 'Game {n}', bo: 5 },
  { id: 107, name: 'Arena of Valor', short: 'AoV', color: '#cd792f', mapWord: 'Game {n}', bo: 5 },
  { id: 108, name: 'Wild Rift', short: 'WR', color: '#0e9f9a', mapWord: 'Game {n}', bo: 3 },
  { id: 109, name: 'Overwatch', short: 'OW', color: '#ca8413', mapWord: 'Map {n}', bo: 5 },
  { id: 110, name: 'Rocket League', short: 'RL', color: '#3054de', mapWord: 'Game {n}', bo: 5 },
]

export const ES_LEAGUES = {
  101: [{ name: 'The International', teams: ['Team Spirit', 'Gaimin Gladiators', 'Team Liquid', 'Xtreme Gaming', 'Tundra', 'BetBoom'] }],
  102: [
    { name: 'LCK 2026 Spring', teams: ['T1', 'Gen.G', 'HLE', 'KT Rolster', 'DK', 'FearX'] },
    { name: 'LPL 2026 Spring', teams: ['BLG', 'JDG', 'TES', 'WBG', 'LNG', 'NIP'] },
  ],
  103: [{ name: 'ESL Pro League', teams: ['Vitality', 'NAVI', 'FaZe', 'MOUZ', 'Spirit', 'G2'] }],
  104: [{ name: 'KPL Spring', teams: ['AG Super Play', 'eStar', 'Wolves', 'TTG', 'Hero', 'KSG'] }],
  105: [{ name: 'VCT Champions Tour', teams: ['Sentinels', 'Fnatic', 'Paper Rex', 'EDG', 'Team Heretics', 'GIANTX'] }],
  106: [{ name: 'MLBB Island Cup', teams: ['Pearl', 'Bay', 'Lagoon', 'Reef', 'Coral', 'Cove'] }],
  107: [{ name: 'AoV City Cup', teams: ['Apex', 'Gate', 'Cliff', 'Summit', 'Peak', 'Slope'] }],
  108: [{ name: 'Wild Rift Open', teams: ['Gale', 'Storm', 'Flash', 'Breeze', 'Bolt', 'Frost'] }],
  109: [{ name: 'Overwatch Star Cup', teams: ['Nova', 'Comet', 'Star', 'Moon', 'Sun', 'Orbit'] }],
  110: [{ name: 'Rocket League Open', teams: ['Nitro', 'Shift', 'Rush', 'Turbo', 'Drift', 'Jet'] }],
}
