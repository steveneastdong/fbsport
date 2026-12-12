// 公告与活动 Banner（本地模拟，接入后台时替换）
import { outrightsEndedBetween, outrightResult } from './outright.js'

export const NOTICE_TYPES = [
  { key: 'all', label: 'All' },
  { key: 'system', label: 'System' },
  { key: 'match', label: 'Matches' },
  { key: 'promo', label: 'Promotions' },
]

const H = 3600000
// at：相对今天 0 点的偏移
const STATIC = [
  {
    id: 'n-maint',
    type: 'system',
    important: true,
    popup: true,
    title: { en: 'System maintenance', zh: '系统维护公告', vi: 'Bảo trì hệ thống' },
    at: -14 * H,
    content: {
      en: 'To give you a better betting experience, we run routine maintenance every Wednesday 04:00-06:00. Betting is paused during maintenance. Confirmed bets are not affected and will settle automatically afterwards. Thank you for your understanding!',
      zh: '为了给您更好的投注体验，我们将于每周三 04:00-06:00 进行例行维护，维护期间暂停投注。已确认的注单不受影响，维护结束后将自动结算。感谢您的理解与支持！',
      vi: 'Để mang lại trải nghiệm cược tốt hơn, chúng tôi bảo trì định kỳ vào thứ Tư hằng tuần từ 04:00-06:00. Việc đặt cược tạm dừng trong thời gian bảo trì. Vé Cược đã xác nhận không bị ảnh hưởng và sẽ tự động thanh toán sau đó. Cảm ơn bạn đã thông cảm!',
    },
  },
  {
    id: 'n-reserve',
    type: 'system',
    title: { en: 'Reserve Bet is now live', zh: '预约投注功能上线', vi: 'Đã có Đặt hẹn đặt cược' },
    at: -30 * H,
    content: {
      en: 'Tap "+Reserve" in the Bet Slip to set target odds. The bet is placed automatically once the odds are reached. Pre-match reservations that are still pending at kick-off expire and the stake is refunded. View or cancel reservations under My Bets - Reserve Bet.',
      zh: '在投注单中点击“+预约”即可设置目标赔率，赔率达到后将自动下注。早盘预约若在开赛时仍未成交将失效，本金全额退回。可在注单历史 - 预约投注中查看或取消预约。',
      vi: 'Nhấn "+Hẹn Đặt" trong vé cược để đặt tỷ lệ mục tiêu. Cược sẽ tự động được đặt khi đạt tỷ lệ. Hẹn Đặt Cược trước trận chưa khớp đến giờ bóng lăn sẽ hết hạn và hoàn lại tiền cược. Xem hoặc hủy tại Vé Cược - Đặt hẹn đặt cược.',
    },
  },
  {
    id: 'n-cashout',
    type: 'system',
    title: { en: 'Cash Out rules', zh: '提前结算规则', vi: 'Quy tắc Rút tiền sớm' },
    at: -52 * H,
    content: {
      en: 'Open bets can be cashed out. The value is calculated from your bet odds and the current live odds. Cash Out is paused while markets are suspended (e.g. after a goal). You can choose whether to accept value changes automatically under Settings - Cash-out changes.',
      zh: '未结算的注单可以提前结算，金额根据您的投注赔率与当前滚球赔率计算。盘口封盘期间（如进球后）暂停提前结算。您可在设置 - 提前结算变动中选择是否自动接受金额变化。',
      vi: 'Vé Cược chưa thanh toán có thể rút tiền sớm. Giá trị được tính từ tỷ lệ bạn đặt và tỷ lệ trực tiếp hiện tại. Rút tiền sớm tạm dừng khi kèo bị khóa (ví dụ sau bàn thắng). Bạn có thể chọn tự động chấp nhận thay đổi giá trị trong Cài đặt - Thay đổi rút tiền sớm.',
    },
  },
  {
    id: 'n-vr',
    type: 'match',
    title: { en: 'Virtual Sports: always on', zh: 'VR体育全天开赛', vi: 'Thể thao ảo: hoạt động 24/7' },
    at: -76 * H,
    content: {
      en: 'Virtual Football runs every 3 minutes, Virtual Horse Racing every 2 minutes and Virtual Greyhounds every 90 seconds, 24/7. Results are published live and bets settle instantly.',
      zh: '虚拟足球每 3 分钟一场，虚拟赛马每 2 分钟一场，虚拟赛狗每 90 秒一场，全天 24 小时不间断。赛果实时公布，注单即时结算。',
      vi: 'Bóng đá ảo diễn ra mỗi 3 phút, đua ngựa ảo mỗi 2 phút và đua chó ảo mỗi 90 giây, 24/7. Kết quả công bố trực tiếp và vé cược được thanh toán ngay.',
    },
  },
  {
    id: 'n-hcp',
    type: 'match',
    title: { en: 'In-Play Asian Handicap rules', zh: '滚球让球盘规则', vi: 'Quy tắc kèo chấp châu Á trực tiếp' },
    at: -100 * H,
    content: {
      en: 'In-play Asian Handicap on football only counts goals scored after your bet; the score at the time of the bet is ignored. Over/Under is settled on total full-time goals. Contact live support if you have any questions.',
      zh: '足球滚球让球盘仅计算投注之后的进球，下注时的比分不计入。大/小盘按全场总进球结算。如有疑问，请联系在线客服。',
      vi: 'Kèo chấp châu Á trực tiếp môn bóng đá chỉ tính các bàn thắng sau thời điểm đặt cược; tỷ số lúc đặt cược không được tính. Tài/Xỉu thanh toán theo tổng bàn thắng cả trận. Nếu có thắc mắc, vui lòng liên hệ hỗ trợ trực tuyến.',
    },
  },
  {
    id: 'n-es',
    type: 'promo',
    title: { en: 'Esports Outrights now open', zh: '电竞冠军盘开放', vi: 'Mở kèo vô địch Esports' },
    at: -6 * H,
    content: {
      en: 'Outrights are open for Dota 2, League of Legends, CS2, Honor of Kings and Valorant, with Winner and Reach the Final markets. Bets settle automatically when the season closes.',
      zh: '刀塔 2、英雄联盟、CS2、王者荣耀、无畏契约现已开放冠军盘，包含冠军和晋级决赛玩法。赛季结束后注单自动结算。',
      vi: 'Đã mở kèo vô địch cho Dota 2, Liên Minh Huyền Thoại, CS2, Vương Giả Vinh Diệu và Valorant, gồm kèo Vô địch và Vào chung kết. Vé Cược tự động thanh toán khi mùa giải kết thúc.',
    },
  },
]

// 最近截止的冠军盘赛季 → 自动生成赛事公告
function championNotices(now) {
  return outrightsEndedBetween(now - 3 * H, now)
    .slice(0, 4)
    .map((s) => {
      const r = outrightResult(s.id)
      return {
        id: `n-champ-${s.id}`,
        type: 'match',
        title: { key: '[Result] {league} winner: {team}', params: { league: s.league, team: r.ranking[0] } },
        time: s.deadline,
        content: {
          key: '{league} season has closed. Final standings: {ranking}. Outright bets have been settled automatically; see My Bets for details.',
          params: { league: s.league, ranking: r.ranking.map((t, i) => `${i + 1}. ${t}`).join('  ') },
        },
      }
    })
}

export function getNotices(now = Date.now()) {
  const day = new Date(now)
  day.setHours(0, 0, 0, 0)
  const base = day.getTime()
  const list = [...STATIC.map((n) => ({ ...n, time: base + n.at })), ...championNotices(now)]
  return list.sort((a, b) => (b.important ? 1 : 0) - (a.important ? 1 : 0) || b.time - a.time)
}

// 活动 Banner：只介绍平台已有的功能，不承诺任何奖励
export const PROMOS = [
  {
    id: 'vr',
    tag: { en: 'Always on', zh: '全天开赛', vi: 'Luôn mở' },
    title: { en: 'Virtual Sports', zh: 'VR体育', vi: 'Thể thao ảo' },
    sub: { en: 'Football · Horses · Greyhounds, every 90 sec', zh: '足球 · 赛马 · 赛狗，最快每 90 秒一场', vi: 'Bóng đá · Đua ngựa · Đua chó, mỗi 90 giây' },
    icon: 'horse',
    bg: 'linear-gradient(120deg, #0f9b8e 0%, #1d5fd6 100%)',
    cta: { en: 'Try Now', zh: '立即体验', vi: 'Thử ngay' },
    link: { name: 'virtual' },
    period: { en: 'Ongoing', zh: '长期有效', vi: 'Liên tục' },
    content: {
      en: ['Virtual Football runs every 3 minutes with Handicap, Over/Under, 1X2 and Correct Score markets.', 'Virtual Horse Racing runs every 2 minutes and Virtual Greyhounds every 90 seconds, with Win and Place markets.', 'Bets settle instantly when the race or match ends. See Results for outcomes.'],
      zh: ['虚拟足球每 3 分钟一场，提供让球、大/小、独赢和波胆玩法。', '虚拟赛马每 2 分钟一场，虚拟赛狗每 90 秒一场，提供独赢和位置玩法。', '比赛结束后注单即时结算，可在赛果页查看结果。'],
      vi: ['Bóng đá ảo diễn ra mỗi 3 phút với các kèo Chấp, Tài/Xỉu, 1X2 và Tỷ số chính xác.', 'Đua ngựa ảo mỗi 2 phút và đua chó ảo mỗi 90 giây, với kèo Thắng và Top 2.', 'Vé Cược thanh toán ngay khi cuộc đua hoặc trận đấu kết thúc. Xem kết quả tại mục Kết quả.'],
    },
  },
  {
    id: 'esports',
    tag: { en: 'Outrights', zh: '冠军盘', vi: 'Kèo vô địch' },
    title: { en: 'Esports Outrights', zh: '电竞冠军盘', vi: 'Kèo vô địch Esports' },
    sub: { en: 'DOTA2 · LOL · CS2 · KOG · VAL', zh: '刀塔 2 · 英雄联盟 · CS2 · 王者荣耀 · 无畏契约', vi: 'DOTA2 · LMHT · CS2 · VGVD · VAL' },
    icon: 'trophy',
    bg: 'linear-gradient(120deg, #3b1d8f 0%, #b5179e 100%)',
    cta: { en: 'View Outrights', zh: '查看冠军盘', vi: 'Xem kèo vô địch' },
    link: { name: 'esports', query: { tab: 'outright' } },
    period: { en: 'Rolling seasons', zh: '赛季滚动开放', vi: 'Mùa giải liên tục' },
    content: {
      en: ['Outrights are open for all five esports titles.', 'Odds move live during the season and you can cash out at any time.', 'Bets settle automatically on the final standings when the season closes. Results are posted under Results - Outrights.'],
      zh: ['五大电竞项目均已开放冠军盘。', '赛季期间赔率实时变动，可随时提前结算。', '赛季结束后按最终排名自动结算，结果可在赛果 - 冠军盘中查看。'],
      vi: ['Đã mở kèo vô địch cho cả năm tựa game Esports.', 'Tỷ lệ thay đổi trực tiếp trong mùa giải và bạn có thể rút tiền sớm bất cứ lúc nào.', 'Vé Cược tự động thanh toán theo xếp hạng cuối khi mùa giải kết thúc. Kết quả tại Kết quả - Kèo vô địch.'],
    },
  },
  {
    id: 'reserve',
    tag: { en: 'New', zh: '新功能', vi: 'Mới' },
    title: { en: 'Reserve Bet', zh: '预约投注', vi: 'Đặt hẹn đặt cược' },
    sub: { en: 'Set target odds, auto-placed when reached', zh: '设定目标赔率，达到后自动下注', vi: 'Đặt tỷ lệ mục tiêu, tự động cược khi đạt' },
    icon: 'timer',
    bg: 'linear-gradient(120deg, #ff7a18 0%, #f0396a 100%)',
    cta: { en: 'Bet Now', zh: '立即投注', vi: 'Cược ngay' },
    link: { name: 'home', query: { tab: 'today' } },
    period: { en: 'Ongoing', zh: '长期有效', vi: 'Liên tục' },
    content: {
      en: ['Tap "+Reserve" in the Bet Slip and set target odds above the current price.', 'Your stake is held first and the bet is placed automatically once the target odds are reached.', 'If it is not filled within 30 minutes, is still pending at kick-off (pre-match), or you cancel it, the stake is refunded in full.'],
      zh: ['在投注单中点击“+预约”，并设置高于当前赔率的目标赔率。', '本金将先行冻结，目标赔率达到后自动下注。', '若 30 分钟内未成交、早盘开赛时仍未成交或您主动取消，本金将全额退回。'],
      vi: ['Nhấn "+Hẹn Đặt" trong vé cược và đặt tỷ lệ mục tiêu cao hơn tỷ lệ hiện tại.', 'Tiền cược được giữ trước và cược tự động đặt khi đạt tỷ lệ mục tiêu.', 'Nếu không khớp trong 30 phút, còn chờ lúc bóng lăn (trước trận) hoặc bạn hủy, tiền cược sẽ được hoàn lại đầy đủ.'],
    },
  },
  {
    id: 'cashout',
    tag: { en: 'Lock In', zh: '落袋为安', vi: 'Chốt lời' },
    title: { en: 'Cash Out', zh: '提前结算', vi: 'Rút tiền sớm' },
    sub: { en: 'Lock in profit before the match ends', zh: '比赛结束前锁定盈利', vi: 'Chốt lời trước khi trận đấu kết thúc' },
    icon: 'records',
    bg: 'linear-gradient(120deg, #1f8f4e 0%, #0b6b8a 100%)',
    cta: { en: 'View Bets', zh: '查看注单', vi: 'Xem vé cược' },
    link: { name: 'records' },
    period: { en: 'Ongoing', zh: '长期有效', vi: 'Liên tục' },
    content: {
      en: ['See the Cash Out value of any open bet at any time.', 'Value = Stake × bet odds / current odds (minus a small fee).', 'Winning legs in a parlay are counted at their result. Cash Out is paused while markets are suspended.'],
      zh: ['可随时查看任意未结算注单的提前结算金额。', '金额 = 本金 × 投注赔率 / 当前赔率（扣除少量手续费）。', '串关中已赢的投注项按结果计算。盘口封盘期间暂停提前结算。'],
      vi: ['Xem giá trị Rút tiền sớm của mọi vé cược chưa thanh toán bất cứ lúc nào.', 'Giá trị = Tiền cược × tỷ lệ đặt / tỷ lệ hiện tại (trừ một khoản phí nhỏ).', 'Các lựa chọn đã thắng trong cược xâu được tính theo kết quả. Rút tiền sớm tạm dừng khi kèo bị khóa.'],
    },
  },
]
