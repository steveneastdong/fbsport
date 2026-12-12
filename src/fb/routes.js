// Only these read operations may be forwarded with the server's FB session.
export const matchPaths = Object.freeze({
  list: '/api/v1/match/getList',
  detail: '/api/v1/match/getMatchDetail',
  results: '/api/v1/match/matchResultPage',
})
