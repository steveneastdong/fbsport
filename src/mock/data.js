// 本地模拟数据：赛事、联赛、盘口。接入真实接口时替换本文件即可。

export const SPORTS = [
  { id: 1, name: 'Football', icon: 'football' },
  { id: 2, name: 'Basketball', icon: 'basketball' },
  { id: 3, name: 'Tennis', icon: 'tennis' },
  { id: 4, name: 'eFootball', icon: 'esport' },
  { id: 5, name: 'eBasketball', icon: 'esport' },
  { id: 6, name: 'Volleyball', icon: 'volleyball' },
  { id: 7, name: 'Table Tennis', icon: 'tabletennis' },
  { id: 8, name: 'Badminton', icon: 'badminton' },
  // 以下按参考站菜单顺序排列
  { id: 16, name: 'Cricket', icon: 'cricket' },
  { id: 17, name: 'eCricket', icon: 'esport' },
  { id: 32, name: 'Prediction', icon: 'prediction' },
  { id: 14, name: 'Chinese 8-Ball', icon: 'pool' },
  { id: 13, name: 'Snooker', icon: 'snooker' },
  { id: 15, name: 'Baseball', icon: 'baseball' },
  { id: 11, name: 'Handball', icon: 'handball' },
  { id: 12, name: 'Ice Hockey', icon: 'hockey' },
  { id: 18, name: 'American Football', icon: 'amfootball' },
  { id: 19, name: 'Rugby', icon: 'rugby' },
  { id: 10, name: 'Futsal', icon: 'football' },
  { id: 29, name: 'MMA', icon: 'mma' },
  { id: 30, name: 'Boxing', icon: 'boxing' },
  { id: 9, name: 'Beach Volleyball', icon: 'volleyball' },
  { id: 20, name: 'Water Polo', icon: 'waterpolo' },
  { id: 31, name: 'Darts', icon: 'darts' },
  { id: 23, name: 'Formula 1', icon: 'racing' },
  { id: 24, name: 'Motorbikes', icon: 'moto' },
  { id: 25, name: 'Cycling', icon: 'cycling' },
  { id: 22, name: 'Golf', icon: 'golf' },
  { id: 26, name: 'Motor Sport', icon: 'racing' },
  { id: 27, name: 'Olympics', icon: 'olympics' },
  { id: 28, name: 'Asian Games', icon: 'medal' },
  { id: 21, name: 'Floorball', icon: 'floorball' },
  { id: 33, name: 'Specials', icon: 'specials' },
]

export const LEAGUES = {
  1: [
    { name: 'Premier League', color: '#3d195b', teams: ['Man City', 'Fulham', 'Arsenal', 'Chelsea', 'Liverpool', 'Tottenham', 'Newcastle', 'Aston Villa', 'Brighton', 'West Ham'] },
    { name: 'LaLiga', color: '#ee3524', teams: ['Villarreal', 'Rayo Vallecano', 'Athletic Club', 'Espanyol', 'Real Sociedad', 'Getafe', 'Sevilla', 'Valencia'] },
    { name: 'Bundesliga', color: '#d20515', teams: ['Dortmund', 'Augsburg', 'Köln', 'Leipzig', 'Leverkusen', 'Frankfurt', 'Freiburg', 'Wolfsburg'] },
    { name: 'Serie A', color: '#008fd7', teams: ['Inter', 'AC Milan', 'Juventus', 'Napoli', 'Roma', 'Lazio', 'Atalanta', 'Bologna'] },
    { name: 'A-League', color: '#ff6b00', teams: ['Sydney FC', 'Melbourne Victory', 'Central Coast Mariners', 'Adelaide United', 'Perth Glory', 'Brisbane Roar'] },
  ],
  2: [
    { name: 'NBA', color: '#1d428a', teams: ['Lakers', 'Warriors', 'Celtics', 'Nuggets', 'Bucks', 'Suns', 'Mavericks', 'Knicks'] },
    { name: 'CBA', color: '#e60012', teams: ['Guangdong Tigers', 'Liaoning Flying Leopards', 'Zhejiang Lions', 'Xinjiang Flying Tigers', 'Beijing Ducks', 'Shanghai Sharks'] },
  ],
  3: [
    { name: 'ATP Challenger', color: '#0b6e4f', teams: ['Alcaide', 'Schaub', 'Rodriguez', 'Muller', 'Sato', 'Perez'] },
  ],
  4: [
    { name: 'eFootball · 12 min', color: '#6c3cff', teams: ['Real Madrid (Kray)', 'Barcelona (Glum)', 'Bayern (Lion)', 'PSG (Ace)', 'Milan (Odin)', 'Liverpool (Bolt)'] },
  ],
  5: [
    { name: 'eBasketball · 4×5 min', color: '#ff3c7e', teams: ['Lakers (Mamba)', 'Warriors (Splash)', 'Heat (Heat)', 'Nets (Nets)'] },
  ],
  6: [
    { name: 'Volleyball Nations League', color: '#f5a623', teams: ['Brazil', 'Poland', 'Italy', 'Japan', 'France', 'Serbia', 'USA', 'Slovenia'] },
  ],
  7: [
    { name: 'Table Tennis Challenger', color: '#1f8f5f', teams: ['Zhou', 'Lindqvist', 'Park', 'Tanaka', 'Weber', 'Silva', 'Novak', 'Kim'] },
  ],
  8: [
    { name: 'BWF World Tour', color: '#2d6cdf', teams: ['Axelsen', 'Li', 'Christie', 'Naraoka', 'Lee', 'Popov', 'Shi', 'Prannoy'] },
  ],
  9: [
    { name: 'Beach Pro Tour', color: '#f2b134', teams: ['Mol/Sørum', 'Åhman/Hellvig', 'Partain/Benesh', 'André/George', 'Ehlers/Wickler', 'Perušič/Schweiner', 'Boermans/de Groot', 'Herrera/Gavira'] },
  ],
  10: [
    { name: 'Futsal Champions League', color: '#0f9d58', teams: ['Barça Futsal', 'Sporting CP', 'Palma Futsal', 'Benfica', 'Kairat', 'Anderlecht', 'Movistar Inter', 'Lokomotiv Kharkiv'] },
  ],
  11: [
    { name: 'EHF Champions League', color: '#003a70', teams: ['Barça Handball', 'Veszprém', 'Kiel', 'Magdeburg', 'Aalborg', 'PSG Handball', 'Füchse Berlin', 'Kielce'] },
  ],
  12: [
    { name: 'NHL', color: '#111111', teams: ['Oilers', 'Panthers', 'Rangers', 'Stars', 'Avalanche', 'Bruins', 'Maple Leafs', 'Golden Knights'] },
  ],
  13: [
    { name: 'World Snooker Tour', color: '#14532d', teams: ["O'Sullivan", 'Trump', 'Robertson', 'Selby', 'Wilson', 'Higgins', 'Zhao Xintong', 'Ding Junhui'] },
  ],
  15: [
    { name: 'MLB', color: '#041e42', teams: ['Dodgers', 'Yankees', 'Braves', 'Astros', 'Phillies', 'Orioles', 'Padres', 'Mariners'] },
  ],
  16: [
    { name: 'Indian Premier League', color: '#1d3c8f', teams: ['Mumbai Indians', 'Chennai Super Kings', 'Royal Challengers Bengaluru', 'Kolkata Knight Riders', 'Rajasthan Royals', 'Delhi Capitals', 'Sunrisers Hyderabad', 'Gujarat Titans'] },
  ],
  17: [
    { name: 'eCricket · T10', color: '#ff7a1a', teams: ['India (Virat)', 'Australia (Smith)', 'England (Root)', 'Pakistan (Babar)'] },
  ],
  18: [
    { name: 'NFL', color: '#013369', teams: ['Chiefs', 'Eagles', 'Ravens', 'Lions', '49ers', 'Bills', 'Packers', 'Cowboys'] },
  ],
  19: [
    { name: 'Rugby Championship', color: '#0b6e4f', teams: ['New Zealand', 'South Africa', 'Ireland', 'England', 'Wales', 'Scotland', 'Argentina', 'Australia'] },
  ],
  20: [
    { name: 'Water Polo Euro League', color: '#0284c7', teams: ['Pro Recco', 'Ferencváros', 'Olympiacos', 'Novi Beograd', 'Barceloneta', 'Jadran Split', 'Szolnok', 'Hannover'] },
  ],
  21: [
    { name: 'Floorball Champions Cup', color: '#be123c', teams: ['Storvreta', 'Pixbo', 'Classic', 'Happee', 'Mladá Boleslav', 'Wiler-Ersigen', 'Växjö', 'Nokian KrP'] },
  ],
  22: [
    { name: 'PGA Tour Matchups', color: '#166534', teams: ['Scheffler', 'McIlroy', 'Schauffele', 'Rahm', 'Morikawa', 'Åberg', 'Fleetwood', 'Matsuyama'] },
  ],
  23: [
    { name: 'F1 Grand Prix · Head to Head', color: '#e10600', teams: ['Verstappen', 'Norris', 'Leclerc', 'Piastri', 'Hamilton', 'Russell', 'Sainz', 'Alonso'] },
  ],
  24: [
    { name: 'MotoGP · Head to Head', color: '#111827', teams: ['Bagnaia', 'Martín', 'Márquez', 'Bastianini', 'Binder', 'Acosta', 'Viñales', 'Quartararo'] },
  ],
  25: [
    { name: 'Grand Tour Stage · Head to Head', color: '#facc15', teams: ['Pogačar', 'Vingegaard', 'Evenepoel', 'Roglič', 'van Aert', 'van der Poel', 'Ayuso', 'Almeida'] },
  ],
  26: [
    { name: 'IndyCar · Head to Head', color: '#1e3a8a', teams: ['Palou', 'Newgarden', 'Dixon', "O'Ward", 'Power', 'Herta', 'McLaughlin', 'Rosenqvist'] },
  ],
  27: [
    { name: 'Olympic Basketball', color: '#0081c8', teams: ['USA', 'Serbia', 'France', 'Germany', 'Canada', 'Greece', 'Spain', 'Australia'] },
  ],
  28: [
    { name: 'Asian Games Football', color: '#c8102e', teams: ['China', 'Japan', 'South Korea', 'Iran', 'Saudi Arabia', 'Uzbekistan', 'Thailand', 'Vietnam'] },
  ],
  29: [
    { name: 'UFC Fight Night', color: '#d20a0a', teams: ['Makhachev', 'Topuria', 'Pereira', 'Du Plessis', 'Adesanya', 'Holloway', 'Poirier', 'Aspinall'] },
  ],
  30: [
    { name: 'World Boxing Title Fights', color: '#b45309', teams: ['Usyk', 'Fury', 'Joshua', 'Canelo', 'Crawford', 'Inoue', 'Bivol', 'Beterbiev'] },
  ],
  31: [
    { name: 'Premier League Darts', color: '#15803d', teams: ['Littler', 'Humphries', 'van Gerwen', 'Price', 'Smith', 'Aspinall', 'Wright', 'Cross'] },
  ],
  32: [
    {
      name: 'Crypto & Weather Predictions',
      color: '#7c3aed',
      teams: [],
      pairs: [['BTC ≥ $100K', 'BTC < $100K'], ['ETH ≥ $4K', 'ETH < $4K'], ['SOL ≥ $200', 'SOL < $200'], ['Shanghai: Rain', 'Shanghai: No Rain'], ['London: Rain', 'London: No Rain'], ['Hanoi: Above 30°C', 'Hanoi: 30°C or Below']],
    },
  ],
  33: [
    {
      name: 'Football Specials',
      color: '#0f766e',
      teams: [],
      pairs: [['Hat-trick Scored Today', 'No Hat-trick Today'], ['Red Card in the Derby', 'No Red Card in the Derby'], ['Penalty Missed Today', 'No Penalty Missed Today'], ['Goal in the First 10 Minutes', 'No Goal in the First 10 Minutes']],
    },
  ],
  14: [
    { name: 'Chinese 8-Ball Masters', color: '#7c2d12', teams: ['Zheng Yubo', 'Shi Hantong', 'Chu Bingjie', 'Liu Haitao', 'Yang Fan', 'Gareth Potts', 'Darren Appleton', 'Kong Dejing'] },
  ],
}

// 可复现的伪随机数（mulberry32，种子先打散，相邻种子之间无相关性）
export function rng(seed) {
  let s = Math.floor(Math.abs(seed)) % 4294967296 >>> 0
  s = Math.imul(s ^ (s >>> 16), 0x45d9f3b) >>> 0
  s = Math.imul(s ^ (s >>> 16), 0x45d9f3b) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// 确定性洗牌（Fisher–Yates）。不要用 sort(() => rand() - 0.5)：
// V8 对不一致比较函数的调用次数在解释执行和 JIT 优化后不同，同一种子会洗出不同结果
export function shuffle(arr, rand) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const round2 = (n) => Math.round(n * 100) / 100

// 由主胜概率生成一对欧赔（带抽水）
export function pairOdds(p, margin = 0.055) {
  p = Math.min(0.92, Math.max(0.08, p))
  const a = 1 / (p * (1 + margin))
  const b = 1 / ((1 - p) * (1 + margin))
  return [round2(Math.max(1.01, a)), round2(Math.max(1.01, b))]
}

function fmtLine(v) {
  // 0.25 盘拆成 0/0.5 形式
  const abs = Math.abs(v)
  const frac = abs % 1
  if (Math.abs(frac - 0.25) < 0.001 || Math.abs(frac - 0.75) < 0.001) {
    const lo = abs - 0.25
    const hi = abs + 0.25
    return `${lo}/${hi}`
  }
  return `${abs}`
}

export function hcpLabel(v) {
  if (v === 0) return '0'
  return (v < 0 ? '-' : '+') + fmtLine(v)
}
export function ouLabel(v) {
  return fmtLine(v)
}

export function selectionLabel(match, market, line, s) {
  const team = s.name === 'home' ? match.home : s.name === 'away' ? match.away : null
  if (market.id === 'threeWay') return `${team || 'Draw'} ${hcpLabel(s.name === 'away' ? -s.line : s.line)}`
  if (market.id === 'winBoth') return s.name.split('/').map(v => v[0].toUpperCase() + v.slice(1)).join(' & ')
  if (market.group === 'hcp') return `${team} ${hcpLabel(s.line)}`
  if (market.group === 'ou') return `${s.name === 'over' ? 'Over' : 'Under'} ${ouLabel(s.line)}`
  if (s.name === 'draw') return 'Draw'
  if (team) return team
  const map = { odd: 'Odd', even: 'Even', yes: 'Yes', no: 'No', none: 'No Goal', '1X': 'Home or Draw', 12: 'Home or Away', X2: 'Draw or Away' }
  if (/^(home|draw|away)\/(home|draw|away)$/.test(s.name)) return s.name.replace(/\b\w/g, (c) => c.toUpperCase()) // 半全场：Home/Draw
  if (market.id === 'tg') return `${s.name} Goals`
  return map[s.name] || s.name
}

// 预置的历史注单（已结算）
export function seedSettledRecords() {
  const rows = [
    ['Arsenal -0.5', 'Handicap', 'Arsenal vs Chelsea', 'Premier League', 1.92, 100, 'win'],
    ['Over 2.5/3', 'Over/Under', 'Inter vs Roma', 'Serie A', 1.85, 200, 'lose'],
    ['Lakers', 'Moneyline', 'Lakers vs Warriors', 'NBA', 1.74, 50, 'win'],
    ['Under 215.5', 'Over/Under', 'Celtics vs Bucks', 'NBA', 1.9, 80, 'half_win'],
    ['Draw', '1X2', 'Dortmund vs Leipzig', 'Bundesliga', 3.6, 50, 'lose'],
  ]
  const now = Date.now()
  return rows.map((r, i) => {
    const [selection, market, matchName, league, odds, stake, result] = r
    const payout = result === 'win' ? stake * odds : result === 'half_win' ? stake + (stake * (odds - 1)) / 2 : 0
    return {
      id: String(187000000000000000 + i * 97131 + 12345),
      type: 'single',
      legs: [{ selection, market, matchName, league, odds, startTime: now - (i + 2) * 86400000 }],
      odds,
      stake,
      potential: round2(stake * odds),
      status: 'settled',
      result,
      payout: round2(payout),
      createdAt: now - (i + 2) * 86400000 - 7200000,
    }
  })
}
