// 模拟数据（mock/*.js）里的展示文案：盘口、节次、选项、VR、冠军盘等
const HORSES = { Gale: '疾风', 'Red Hare': '赤兔', 'Moon Chaser': '逐月', 'Snow Tread': '踏雪', Swallow: '飞燕', Thunder: '惊雷', 'Gold Saddle': '金鞍', Galaxy: '银河', Meteor: '流星', Blaze: '烈焰', 'Blue Steed': '青骢', 'Black Dapple': '乌骓' }
const DOGS = { Lightning: '闪电', Whirlwind: '旋风', Panther: '黑豹', 'Silver Fox': '银狐', Rocket: '火箭', Tiger: '猛虎', Dart: '飞镖', Bean: '豆豆', Dash: '飞奔', Lucky: '幸运' }
// 赛马 / 赛狗选项：'#3 Gale' / '#3 Gale Place'（单词名不进 names.js，避免误替换其它文案）
const runners = {}
for (const [en, zh] of Object.entries({ ...HORSES, ...DOGS })) {
  runners[`#{0} ${en}`] = `#{0} ${zh}`
  runners[`#{0} ${en} Place`] = `#{0} ${zh} 位置`
}

export default {
  ...runners,
  // 体育项目
  Football: '足球',
  Basketball: '篮球',
  Tennis: '网球',
  eFootball: '电竞足球',
  eBasketball: '电竞篮球',
  Horses: '赛马',
  Greyhounds: '赛狗',
  // 电竞项目
  'Dota 2': '刀塔 2',
  'League of Legends': '英雄联盟',
  'Counter-Strike 2': '反恐精英 2',
  'Honor of Kings': '王者荣耀',
  Valorant: '无畏契约',
  DOTA2: '刀塔 2',
  LOL: '英雄联盟',
  LoL: '英雄联盟',
  CS2: '反恐精英 2',
  KOG: '王者荣耀',
  HoK: '王者荣耀',
  VAL: '无畏契约',
  // 盘口
  Handicap: '让球',
  'Over/Under': '大/小',
  '1X2': '独赢',
  'Odd/Even': '单/双',
  '1st Half Handicap': '上半场让球',
  '1st Half O/U': '上半场大/小',
  'Correct Score': '波胆',
  'Both Teams to Score': '双方进球',
  'Game Handicap': '局数让分',
  'Total Games O/U': '总局数大/小',
  'Total Points O/U': '总分大/小',
  Moneyline: '独赢',
  'Total Games Odd/Even': '总局数单/双',
  'Total Points Odd/Even': '总分单/双',
  'Match Winner': '比赛获胜',
  'Map Handicap': '地图让分',
  'Game {0} Winner': '第{0}局获胜',
  'Map {0} Winner': '第{0}图获胜',
  'Game {0} Total Kills': '第{0}局总击杀',
  'Map {0} Total Rounds': '第{0}图总回合',
  'Game {0} First Blood': '第{0}局首杀',
  'Map {0} Pistol Round': '第{0}图手枪局',
  // 选项
  'Over {0}': '大 {0}',
  'Under {0}': '小 {0}',
  Draw: '和',
  Odd: '单',
  Even: '双',
  Yes: '是',
  No: '否',
  // 节次 / 时钟
  '1st Half': '上半场',
  '2nd Half': '下半场',
  'Half-time': '中场休息',
  'Q{0}': '第{0}节',
  'End of Q{0}': '第{0}节结束',
  'Set {0}': '第{0}盘',
  'Game {0}': '第{0}局',
  'Map {0}': '第{0}图',
  'Games {0}{1}': '局分 {0}{1}',
  HT: '半场',
  FT: '全场',
  Now: '当前',
  'Kills {0}': '击杀 {0}',
  'Rounds {0}': '回合 {0}',
  // VR
  'Round {0}': '第{0}轮',
  'Race {0}': '第{0}场',
  Win: '独赢',
  Place: '位置',
  'Winner Odd/Even': '冠军单/双',
  'Winner Over/Under': '冠军大/小',
  'Winner Odd': '冠军单',
  'Winner Even': '冠军双',
  'Winner High ({0}{1})': '冠军大号 ({0}{1})',
  'Winner Low ({0}{1})': '冠军小号 ({0}{1})',
  // 冠军盘
  Winner: '冠军',
  'Top 4': '前四名',
  'Top {0}': '前{0}名',
  Relegation: '降级',
  'Reach the Final': '晋级决赛',
  // 公告分类
  All: '全部',
  System: '系统',
  Matches: '赛事',
  Promotions: '活动',
  // 冠军公告
  '[Result] {league} winner: {team}': '【赛果】{league}冠军：{team}',
  '{league} season has closed. Final standings: {ranking}. Outright bets have been settled automatically; see My Bets for details.': '{league}赛季已结束，最终排名：{ranking}。冠军盘注单已自动结算，详情请见注单历史。',
}
