// Only read operations may reach FB. The profile lives on the local gateway.
export const matchPaths = Object.freeze({
  list: '/api/v1/match/getList',
  detail: '/api/v1/match/getMatchDetail',
  results: '/api/v1/match/matchResultPage',
  stats: '/api/v1/match/statistical',
  days: '/api/v1/match/matchCount',
  leagues: '/api/v1/match/getOnSaleLeagues',
  search: '/api/v1/match/queryMatchByRecommend',
  merchant: '/api/v1/merchant/detail',
  recommendations: '/api/v1/match/recommendMatchList',
  banners: '/api/v1/match/getBannerMatchList',
  headlines: '/api/v1/bulletin/listTop',
  notices: '/api/v1/bulletin/listPage',
  markets: '/api/v1/match/listMarketGroup',
  tips: '/api/v1/match/tips',
  balance: '/api/v1/user/base',
  theme: '/api/v1/sport/theme',
  dictionary: '/api/language/static/list',
  orders: '/api/v1/order/new/bet/list',
  profile: '/api/local/preferences',
})
export const streamPath = '/api/live'

export const marketTags = Object.freeze({
  p:'Popular', h:'Handicap & Over/Under', s:'Goals', f:'Half', c:'Corners',
  cs:'Correct Score', b:'Bookings', i:'Specials', q:'Quarter', set:'Sets',
  j:'Frames', t:'Intervals', ps:'Penalty Shootout', o:'Other',
})
