// Help Center content: Sports Rules + Betting Guides. Rules match the platform's actual settlement logic (see stores/app.js, mock/engine.js).

export const RULE_GROUPS = [
  { key: 'general', label: 'General' },
  { key: 'market', label: 'Markets' },
  { key: 'sport', label: 'Sports' },
  { key: 'feature', label: 'Features' },
]

// Each section: title, group, blocks (p paragraph / ul list / table / note)
export const RULES = [
  {
    id: 'basic',
    group: 'general',
    title: 'Betting Basics',
    blocks: [
      { p: 'All bets are governed by the bet confirmed by the system. Once confirmed, a bet cannot be cancelled or changed (except by Cash Out).' },
      {
        ul: [
          'Stake limit per bet: 10 – 50,000. The same limit applies to parlays.',
          'A bet slip can hold up to 10 selections at once. Only one selection per match is allowed; picking another replaces the previous one.',
          'If odds change while you bet, the result follows "Settings - Odds Preference": Automatically accept better odds / Automatically accept any odds / Don\'t Accept Any Odds Change. If the change is not accepted, you must confirm again.',
          'You cannot bet while a market is suspended (shown with a lock icon).',
        ],
      },
    ],
  },
  {
    id: 'settle',
    group: 'general',
    title: 'Settlement & Payout',
    blocks: [
      { p: 'Bets are settled automatically once the match has ended and the result is confirmed. The payout is credited directly to your balance and includes your stake.' },
      {
        table: {
          head: ['Result', 'Payout'],
          rows: [
            ['Won', 'Stake × Odds'],
            ['Half Won', 'Stake × (1 + Odds) ÷ 2'],
            ['Push', 'Stake refunded'],
            ['Half Lost', 'Stake ÷ 2'],
            ['Lost', '0'],
            ['Void', 'Stake refunded'],
          ],
        },
      },
      { note: 'Bets on events that no longer exist or whose result cannot be determined are treated as "Void" and the stake is refunded.' },
    ],
  },
  {
    id: 'live',
    group: 'general',
    title: 'In-Play Betting',
    blocks: [
      { p: 'During a match (in-play), odds and lines change in real time with the score and match time.' },
      {
        ul: [
          'In football, tennis and esports, markets are briefly suspended (about 8 seconds) after the score changes. Betting and Cash Out are paused during suspension.',
          '1st Half markets close when the first half ends; all markets close when the match ends.',
          'In-play bets use the odds and line at the moment the system confirms the bet.',
        ],
      },
    ],
  },
  {
    id: 'hcp',
    group: 'market',
    title: 'Handicap (Asian)',
    blocks: [
      { p: 'A number of goals is added to or subtracted from one side before the result is decided. A negative line means giving goals; a positive line means receiving goals.' },
      {
        ul: [
          'Whole-number lines (e.g. -1): if the match is level after the handicap, it is a Push and your stake is refunded.',
          'Half lines (e.g. -0.5): no Push is possible, only Won or Lost.',
          'Quarter lines (e.g. -0/0.5, -0.5/1): your stake is split in two and each half is settled on one of the two lines, so you can get Half Won or Half Lost.',
          'Football in-play handicap: only goals scored after your bet count; the score at the time of betting is ignored. Example: at 1-0 you bet Home -0.5 and the final score is 2-1. The score since your bet is 1-1, so the bet loses.',
          'Basketball handicap, tennis set / game handicap and esports map handicap: settled on the full-match final score (total sets or games / maps).',
        ],
      },
      { tool: 'hcp', p: 'Use the calculator below to try different scores.' },
    ],
  },
  {
    id: 'ou',
    group: 'market',
    title: 'Over / Under',
    blocks: [
      { p: 'The total for the match (goals, points, games, kills / rounds) is compared with the line.' },
      {
        ul: [
          'If the total is above the line, Over wins; if below, Under wins; if it equals a whole-number line, it is a Push.',
          'Quarter lines (e.g. 2.5/3) are also split in two and settled separately.',
          'Over / Under (including in-play) uses the full-match total, so goals scored before your bet also count.',
        ],
      },
    ],
  },
  {
    id: 'win',
    group: 'market',
    title: '1X2 / Match Winner',
    blocks: [
      { ul: ['Football 1X2 includes a "Draw" option and is settled on the 90-minute result (including stoppage time), excluding extra time and penalties.', 'Basketball, tennis and esports are two-way markets, settled on the final winner.'] },
    ],
  },
  {
    id: 'other',
    group: 'market',
    title: 'Correct Score / Odd-Even / Both Teams to Score',
    blocks: [
      {
        ul: [
          'Correct Score: predict the exact full-time score. The bet wins only if the score matches exactly.',
          'In the standard football score grid, Other covers scores with either team above four. High Odds Correct Score uses the exact score shown. Reverse Correct Score wins when the final score differs from the chosen one.',
          'For exact team goals, 3+ includes three. The three-way handicap applies the displayed home adjustment before deciding the result. The 1X2 and both teams to score combination requires both conditions.',
          'Odd / Even: whether the full-match total (goals, points, games) is odd or even. 0 counts as Even.',
          'Both Teams to Score: "Yes" if both teams score, otherwise "No".',
        ],
      },
    ],
  },
  {
    id: 'half',
    group: 'market',
    title: '1st Half Markets',
    blocks: [{ p: '1st Half Handicap and 1st Half O/U are settled on the first-half score only. They are settled as soon as the first half ends, regardless of the second-half result.' }],
  },
  {
    id: 'parlay',
    group: 'market',
    title: 'Parlay',
    blocks: [
      { p: 'Combine selections from 2 or more different matches into one bet. The odds are multiplied together.' },
      {
        ul: [
          'Selections from the same match cannot be combined.',
          'A parlay is settled once every leg has a result. If any leg loses, the whole bet loses.',
          'If a leg is a Push or Void, that leg counts as odds of 1; Half Won and Half Lost legs use the corresponding factor.',
          'Example: stake 100, A @1.90 Won, B @2.00 Half Won, payout = 100 × 1.90 × (1 + 2.00) ÷ 2 = 285.',
          'System bets: with 3 or more selections you can also bet every 2-Fold, 3-Fold… combination, or all of them at once (e.g. 3 selections = 3 × 2-Fold + 1 × 3-Fold = "3-Leg System (4 bets)"). The stake you enter is per bet; each combination is settled on its own, so you can still get a return when one selection loses.',
        ],
      },
    ],
  },
  {
    id: 'football',
    group: 'sport',
    title: 'Football',
    blocks: [{ ul: ['Settled on the 90-minute result (including stoppage time), excluding extra time and penalty shootouts.', 'eFootball (12-minute matches) follows the same rules and is settled on its full match time.', 'Corners and Bookings markets count the whole 90 minutes (1st Half Corners O/U counts the first half only). Each yellow or red card counts as one booking; a second yellow that leads to a red counts as two.', 'Double Chance wins if either of the two chosen results happens; Draw No Bet is refunded if the match is drawn.', 'Half-time/Full-time: both the half-time result and the full-time result must be correct.', 'First Goal / Goal N: settled as soon as that goal is scored; if no further goal is scored, "No Goal" wins. A new market opens after each goal.', 'Total Goals bands (0-1 / 2-3 / 4-6 / 7+) and Home / Away Team Goals O/U are settled on the 90-minute score.'] }],
  },
  {
    id: 'basketball',
    group: 'sport',
    title: 'Basketball',
    blocks: [{ ul: ['All markets include overtime.', 'NBA and CBA are played in 4 quarters; eBasketball is 4 × 5 minutes.'] }],
  },
  {
    id: 'tennis',
    group: 'sport',
    title: 'Tennis',
    blocks: [{ ul: ['Best of 3 sets: the first player to win 2 sets wins the match.', 'Set Handicap (the main handicap) is settled on the final set score, e.g. -1.5 wins only if the player wins 2-0.', 'Game Handicap and Total Games are calculated on the games of all sets in the match.', 'Bets on matches that are not completed (e.g. a retirement) are void, except Moneyline.'] }],
  },
  {
    id: 'volleyball',
    group: 'sport',
    title: 'Volleyball',
    blocks: [{ ul: ['Best of 5 sets: the first team to win 3 sets wins the match. Sets 1–4 are played to 25 points and the deciding 5th set to 15; a set must be won by 2 points.', 'Handicap, Total Points and Odd/Even are calculated on the points of all sets in the match.', 'Winner is settled on the set score. Bets on matches that are not completed are void, except markets already decided.'] }],
  },
  {
    id: 'tabletennis',
    group: 'sport',
    title: 'Table Tennis',
    blocks: [{ ul: ['Best of 5 games: the first player to win 3 games wins the match. Each game is played to 11 points and must be won by 2 points.', 'Handicap, Total Points and Odd/Even are calculated on the points of all games in the match.', 'Winner is settled on the game score. Bets on matches that are not completed (e.g. a retirement) are void, except markets already decided.'] }],
  },
  {
    id: 'badminton',
    group: 'sport',
    title: 'Badminton',
    blocks: [{ ul: ['Best of 3 games: the first player to win 2 games wins the match. Each game is played to 21 points and must be won by 2 points; at 29-29 the player who scores the 30th point wins the game.', 'Handicap, Total Points and Odd/Even are calculated on the points of all games in the match.', 'Winner is settled on the game score. Bets on matches that are not completed (e.g. a retirement) are void, except markets already decided.'] }],
  },
  {
    id: 'beachvolleyball',
    group: 'sport',
    title: 'Beach Volleyball',
    blocks: [{ ul: ['Best of 3 sets: the first team to win 2 sets wins the match. Sets 1–2 are played to 21 points and the deciding 3rd set to 15; a set must be won by 2 points.', 'Handicap, Total Points and Odd/Even are calculated on the points of all sets in the match. Winner is settled on the set score.'] }],
  },
  {
    id: 'futsal',
    group: 'sport',
    title: 'Futsal',
    blocks: [{ ul: ['Two halves of 20 minutes. 1X2, Handicap and Over/Under are settled on the result at the end of regular time (extra time and penalties are not included).', '1st Half markets are settled on the half-time score.'] }],
  },
  {
    id: 'handball',
    group: 'sport',
    title: 'Handball',
    blocks: [{ ul: ['Two halves of 30 minutes. 1X2 (a draw is possible), Handicap and Over/Under are settled on the result at the end of regular time; extra time and penalty throws are not included.'] }],
  },
  {
    id: 'icehockey',
    group: 'sport',
    title: 'Ice Hockey',
    blocks: [{ ul: ['Three periods of 20 minutes. 1X2, Handicap and Over/Under are settled on the result at the end of regular time (60 minutes); overtime and shootouts are not included.'] }],
  },
  {
    id: 'snooker',
    group: 'sport',
    title: 'Snooker',
    blocks: [{ ul: ['Matches are played over a set number of frames, e.g. best of 9 (first to 5 frames).', 'Frame Handicap, Total Frames and Odd/Even are settled on the final frame score. If a match is not completed, bets are void, except markets already decided.'] }],
  },
  {
    id: 'chinese8ball',
    group: 'sport',
    title: 'Chinese 8-Ball',
    blocks: [{ ul: ['Matches are played over a set number of frames, e.g. best of 11 (first to 6 frames).', 'Frame Handicap, Total Frames and Odd/Even are settled on the final frame score. If a match is not completed, bets are void, except markets already decided.'] }],
  },
  {
    id: 'baseball',
    group: 'sport',
    title: 'Baseball',
    blocks: [{ ul: ['Nine innings; if the score is level after 9 innings, extra innings are played until there is a winner. All markets include extra innings.', 'Handicap (run line), Total Runs and Odd/Even are settled on the final score. If the match is suspended before the result is official, bets are void.'] }],
  },
  {
    id: 'cricket',
    group: 'sport',
    title: 'Cricket',
    blocks: [{ ul: ['T20 format: each team bats one innings of up to 20 overs; an innings ends early when 10 wickets fall, and the chasing team\'s innings ends once it passes the target.', 'Winner, Handicap, Total Runs and Odd/Even are settled on the total runs of both innings. A tie is decided by a Super Over.'] }],
  },
  {
    id: 'ecricket',
    group: 'sport',
    title: 'eCricket',
    blocks: [{ ul: ['Simulated T10 matches: each team bats one innings of up to 10 overs. Markets and settlement follow the Cricket rules.'] }],
  },
  {
    id: 'americanfootball',
    group: 'sport',
    title: 'American Football',
    blocks: [{ ul: ['Four quarters of 15 minutes. Handicap, Total Points, Moneyline and Odd/Even include overtime.'] }],
  },
  {
    id: 'rugby',
    group: 'sport',
    title: 'Rugby',
    blocks: [{ ul: ['Two halves of 40 minutes. 1X2 (a draw is possible), Handicap and Total Points are settled on the result at the end of regular time; extra time is not included.'] }],
  },
  {
    id: 'waterpolo',
    group: 'sport',
    title: 'Water Polo',
    blocks: [{ ul: ['Four quarters of 8 minutes. 1X2 (a draw is possible), Handicap and Over/Under are settled on the result at the end of regular time; penalty shootouts are not included.'] }],
  },
  {
    id: 'golf',
    group: 'sport',
    title: 'Golf',
    blocks: [{ ul: ['Head-to-head matchups over 18 holes (par 72): the player with fewer strokes wins. 1X2 includes the tie.', 'Stroke Handicap, Total Strokes and Odd/Even are settled on both players\' 18-hole totals. If either player withdraws or is disqualified, bets are void.'] }],
  },
  {
    id: 'floorball',
    group: 'sport',
    title: 'Floorball',
    blocks: [{ ul: ['Three periods of 20 minutes. 1X2, Handicap and Over/Under are settled on the result at the end of regular time; overtime and penalty shootouts are not included.'] }],
  },
  {
    id: 'prediction',
    group: 'sport',
    title: 'Prediction',
    blocks: [{ ul: ['Yes / No events (e.g. crypto prices, weather). Prices move with the live probability; each event is settled on the official result at its closing time.'] }],
  },
  {
    id: 'mma',
    group: 'sport',
    title: 'MMA',
    blocks: [{ ul: ['Three rounds of 5 minutes. Winner is settled on the official result, including KO/TKO, submission and decision.', 'Total Rounds: e.g. Over 2.5 wins if the fight lasts beyond 2 minutes 30 seconds of round 3. Go the Distance: Yes wins if the fight goes to the judges\' decision.'] }],
  },
  {
    id: 'boxing',
    group: 'sport',
    title: 'Boxing',
    blocks: [{ ul: ['Twelve rounds of 3 minutes. 1X2 includes the draw (on the judges\' scorecards).', 'Total Rounds and Go the Distance are settled the same way as in MMA.'] }],
  },
  {
    id: 'darts',
    group: 'sport',
    title: 'Darts',
    blocks: [{ ul: ['Matches are played over a set number of legs, e.g. first to 6 legs. Leg Handicap, Total Legs and Odd/Even are settled on the final leg score.'] }],
  },
  {
    id: 'racing',
    group: 'sport',
    title: 'Formula 1 / Motorbikes / Cycling / Motor Sport',
    blocks: [{ ul: ['Head-to-head matchups: the rider or driver who finishes in the better (lower) position wins.', 'Position Handicap is settled on the difference in finishing positions; Total Positions is the sum of both finishing positions. If either does not start, bets are void.'] }],
  },
  {
    id: 'multisport',
    group: 'sport',
    title: 'Olympics / Asian Games',
    blocks: [{ ul: ['Matches follow the rules of the sport concerned (basketball including overtime; football on the result at the end of regular time).'] }],
  },
  {
    id: 'specials',
    group: 'sport',
    title: 'Specials',
    blocks: [{ ul: ['Yes / No events about the day\'s fixtures (e.g. hat-tricks, red cards). Settled on the official match records once all relevant matches have finished.'] }],
  },
  {
    id: 'esports',
    group: 'sport',
    title: 'Esports',
    blocks: [
      {
        ul: [
          'Match Winner and Map Handicap are settled on the final series score (BO3 / BO5).',
          'Game 1 / Map 1 markets (winner, total kills / rounds, First Blood / Pistol Round) are settled as soon as Game 1 ends.',
          'If a match is replayed for any reason, the replay result applies.',
        ],
      },
    ],
  },
  {
    id: 'vr',
    group: 'sport',
    title: 'Virtual Sports',
    blocks: [
      {
        ul: [
          'Virtual Football runs in 3-minute rounds. You can bet before kick-off; markets are suspended once the match starts, and bets are settled as soon as the match ends.',
          'Virtual Horse Racing (every 2 minutes) and Virtual Greyhounds (every 90 seconds): Win is 1st place, Place is the top two.',
          'Virtual results are generated randomly by the system and are unrelated to real events.',
        ],
      },
    ],
  },
  {
    id: 'outright',
    group: 'sport',
    title: 'Outrights',
    blocks: [
      {
        ul: [
          'Outright betting closes at the end of the season, and bets are settled on the final standings.',
          'Winner: 1st place. Top 4: final top four. Relegation: the bottom teams (bottom 3 in leagues with 8 or more teams, otherwise the bottom 1). Reach the Final: final top two.',
          'In this demo environment, a season lasts 1 – 2 hours, and the next season starts right after the previous one closes.',
        ],
      },
    ],
  },
  {
    id: 'cashout',
    group: 'feature',
    title: 'Cash Out',
    blocks: [
      { p: 'Before the match ends, you can cash out an open bet at its current value. The value is credited to your balance immediately and the bet no longer takes part in later settlement.' },
      {
        ul: [
          'Value = Stake × Bet odds ÷ Current odds × 95%, capped at 98% of the To Win amount.',
          'In a parlay, legs that have already won are factored in by their result. Bets that have already lost cannot be cashed out.',
          'Cash Out is paused while markets are suspended. If the value changes before you confirm, "Settings - Cashout Preference" decides whether the new value is accepted automatically.',
          'Virtual Sports events that have started cannot be cashed out.',
        ],
      },
    ],
  },
  {
    id: 'reserve',
    group: 'feature',
    title: 'Reserve Bet',
    blocks: [
      { p: 'Set a target odds higher than the current odds. When the odds reach your target, the system places the bet automatically at the target odds.' },
      {
        ul: [
          'Singles only. Parlays, Virtual Sports and Outrights are not supported.',
          'Your stake is frozen when you reserve.',
          'A reservation expires and is fully refunded if: it is not filled within 30 minutes, or a pre-match reservation is still not filled when the match starts.',
          'An unfilled reservation can be cancelled at any time in "Bet history - Reservation", and your stake is refunded.',
        ],
      },
    ],
  },
  {
    id: 'oddsfmt',
    group: 'feature',
    title: 'Odds Formats',
    blocks: [
      { p: 'You can change how odds are displayed in "Settings - Odds Type". Settlement always uses Decimal odds.' },
      {
        table: {
          head: ['Format', 'Meaning'],
          rows: [
            ['Decimal', 'Payout = Stake × Odds (stake included)'],
            ['Hong Kong', 'Net win = Stake × Odds (stake not included)'],
            ['Malay', 'Positive: same as Hong Kong; negative: the amount you must stake to win 1'],
            ['Indonesian', '≥1: same as Hong Kong; negative: the amount you must stake to win 1'],
            ['American', '+150: bet 100 to win 150; -200: bet 200 to win 100'],
          ],
        },
      },
      { tool: 'odds' },
    ],
  },
]

// Betting guides: step by step, each ending with a "Try it" entry
export const GUIDES = [
  {
    id: 'single',
    icon: 'football',
    title: 'How to Bet on Singles',
    sub: 'Place your first bet in 3 steps',
    steps: [
      { t: 'Pick a match', d: 'On the home page, choose "Live / Today / Early" and find the match you want. Tap a match card to open its details and see all markets.' },
      { t: 'Tap the odds', d: 'Tap an odds button. The selection is added to the bet slip at the bottom of the page and the button turns selected. Tap it again to remove it.' },
      { t: 'Enter stake and confirm', d: 'Expand the bet slip and enter your stake with the number pad (10 – 50,000). The Possible Win amount appears below. Tap "BET" to finish.' },
      { t: 'Check your bet', d: 'Tap the bet icon at the top right to open "Bet history". Open bets are settled automatically after the match ends.' },
    ],
    link: { name: 'home', query: { tab: 'today' } },
  },
  {
    id: 'parlay',
    icon: 'all',
    title: 'How to Bet on Parlays',
    sub: 'Combine matches, odds multiply',
    steps: [
      { t: 'Pick several matches', d: 'Choose one selection from each of several matches (only one per match). The "Parlay" tab on the home page lists only pre-match games that can be parlayed.' },
      { t: 'Switch to Parlay', d: 'With 2 or more selections in the bet slip, tap "Parlay" at the top. It shows "N-Fold" and the combined odds.' },
      { t: 'Enter stake and bet', d: 'Enter a single stake. All selections must win to get a payout (a Push leg counts as 1). With 3 or more selections, tap "System bets" to also bet combinations, so one losing selection does not lose everything.' },
    ],
    link: { name: 'home', query: { tab: 'parlay' } },
  },
  {
    id: 'handicap',
    icon: 'swap',
    title: 'Understanding Handicap and Over/Under',
    sub: 'Push, Half Won and Half Lost in Asian lines',
    steps: [
      { t: 'Read the line', d: '"Home -0.5" means Home gives half a goal, so Home must win. "Away +0.5" means Away receives half a goal, so a draw or a win both count as a win.' },
      { t: 'Quarter lines', d: '"-0/0.5" = half your stake on 0, half on -0.5. If Home wins, you win everything. If it is a draw, the 0 line is a Push and the -0.5 line loses, so the result is Half Lost.' },
      { t: 'Over / Under', d: '"Over 2.5" wins if there are 3 or more goals. On "Over 2.5/3" with exactly 3 goals, the 2.5 line wins and the 3 line is a Push, so the result is Half Won.' },
      { t: 'Try it yourself', d: 'Use the handicap calculator below: enter a score and a line to see the settlement result instantly.' },
    ],
    tool: 'hcp',
    link: { name: 'help', query: { tab: 'rules', sec: 'hcp' } },
    linkText: 'View Handicap Rules',
  },
  {
    id: 'cashout',
    icon: 'records',
    title: 'How to Cash Out',
    sub: 'Lock in profit before the match ends',
    steps: [
      { t: 'Open your open bets', d: 'Go to "Bet history - Open bets". Bets that can be cashed out show "Cashout ¥amount" at the bottom.' },
      { t: 'Confirm the amount', d: 'Tap the button to enter the confirm state, then tap "Confirm" to cash out at the current value. The value changes with live odds.' },
      { t: 'Get paid', d: 'The amount is credited to your balance immediately and the bet shows "Cashed Out".' },
    ],
    link: { name: 'records' },
  },
  {
    id: 'reserve',
    icon: 'timer',
    title: 'How to Reserve a Bet',
    sub: 'Set target odds, filled automatically',
    steps: [
      { t: 'Add to the bet slip', d: 'Pick a pre-match or in-play selection (not Virtual Sports or Outrights), then tap "+Book" next to the stake box in the bet slip.' },
      { t: 'Set target odds', d: 'Use "− / +" to adjust the target odds. They must be higher than the current odds. The button changes to "Reserve".' },
      { t: 'Wait for the fill', d: 'Your stake is frozen first. When the odds reach your target, the bet is filled automatically and you are notified. In "Bet history - Reservation" you can see the time left or cancel.' },
    ],
    link: { name: 'home', query: { tab: 'early' } },
  },
  {
    id: 'vr',
    icon: 'horse',
    title: 'How Virtual Sports Work',
    sub: 'Rounds of 90 seconds, instant results',
    steps: [
      { t: 'Choose a sport', d: 'Use the title dropdown at the top to switch to "Virtual Sports", then pick Virtual Football, Horse Racing or Greyhounds.' },
      { t: 'Bet during the countdown', d: 'You can bet until the start countdown ends; markets are suspended once the race starts. In Horse Racing / Greyhounds you can bet on Win (1st place) or Place (top two).' },
      { t: 'Watch the race', d: 'The animation plays live and bets are settled right after it ends. Past results are in "Results" on the Virtual page.' },
    ],
    link: { name: 'virtual' },
  },
]

import * as zh from './help.zh'
import * as vi from './help.vi'

// 按语言选择：pick(HELP) → { RULE_GROUPS, RULES, GUIDES }
export const HELP = { en: { RULE_GROUPS, RULES, GUIDES }, zh, vi }
