/**
 * Typed wrapper around the public Sleeper API (https://docs.sleeper.com).
 *
 * {@link SleeperClient} covers the endpoints that stand on their own — users,
 * players, drafts, and league state. {@link SleeperLeague} is scoped to a
 * single league id, so its methods do not take one:
 *
 * ```ts
 * const league = sleeper.league('289646328504385536')
 * const [rosters, matchups] = await Promise.all([
 *   league.getRosters(),
 *   league.getMatchups(3),
 * ])
 * ```
 *
 * The API is read-only and requires no authentication. Sleeper asks that you
 * stay under 1000 calls per minute or your IP may be blocked.
 */

export const SLEEPER_API_BASE_URL = 'https://api.sleeper.app/v1'
export const SLEEPER_CDN_BASE_URL = 'https://sleepercdn.com'

export type Sport = 'nfl' | 'nba' | 'lcs'
export type Season = string | number
export type SeasonType = 'pre' | 'regular' | 'post'
export type LeagueStatus =
  | 'pre_draft'
  | 'drafting'
  | 'in_season'
  | 'complete'
export type TrendingType = 'add' | 'drop'
export type DraftStatus = 'pre_draft' | 'drafting' | 'paused' | 'complete'
export type TransactionType = 'trade' | 'free_agent' | 'waiver'
export type TransactionStatus = 'complete' | 'failed'

export interface SleeperUser {
  user_id: string
  username: string | null
  display_name: string
  avatar: string | null
}

/** A user as returned by the users-in-league endpoint. */
export interface LeagueUser extends SleeperUser {
  league_id?: string
  is_owner?: boolean
  is_bot?: boolean
  metadata: {
    team_name?: string
    avatar?: string
    [key: string]: string | undefined
  } | null
}

export interface League {
  league_id: string
  name: string
  status: LeagueStatus
  sport: Sport
  season: string
  season_type: SeasonType
  total_rosters: number
  roster_positions: string[]
  scoring_settings: Record<string, number>
  settings: Record<string, number | string | null>
  draft_id: string | null
  previous_league_id: string | null
  avatar: string | null
  company_id?: string | null
  bracket_id?: string | number | null
  loser_bracket_id?: string | number | null
  metadata?: Record<string, string> | null
}

export interface RosterSettings {
  wins: number
  losses: number
  ties: number
  fpts: number
  fpts_decimal?: number
  fpts_against?: number
  fpts_against_decimal?: number
  ppts?: number
  ppts_decimal?: number
  total_moves: number
  waiver_position?: number
  waiver_budget_used?: number
  [key: string]: number | undefined
}

export interface Roster {
  roster_id: number
  league_id: string
  /** `null` for orphan teams that have no manager. */
  owner_id: string | null
  co_owners?: string[] | null
  players: string[] | null
  starters: string[] | null
  reserve: string[] | null
  taxi?: string[] | null
  settings: RosterSettings
  metadata?: Record<string, string> | null
}

export interface Matchup {
  roster_id: number
  /** `null` until Sleeper has paired the teams for the week. */
  matchup_id: number | null
  points: number
  custom_points: number | null
  starters: string[] | null
  starters_points?: number[] | null
  players: string[] | null
  players_points?: Record<string, number> | null
}

export interface BracketMatchup {
  /** Round number. */
  r: number
  /** Matchup id, unique within the bracket. */
  m: number
  /** Roster id of team 1, if already known. */
  t1: number | null
  /** Roster id of team 2, if already known. */
  t2: number | null
  /** Roster id of the winner, `null` until played. */
  w: number | null
  /** Roster id of the loser, `null` until played. */
  l: number | null
  /** Where team 1 comes from: winner (`w`) or loser (`l`) of a prior matchup. */
  t1_from?: { w?: number; l?: number } | null
  t2_from?: { w?: number; l?: number } | null
  /** Placement this matchup decides, e.g. `1` for the championship. */
  p?: number | null
}

export interface TransactionDraftPick {
  season: string
  round: number
  roster_id: number
  previous_owner_id: number
  owner_id: number
}

export interface WaiverBudgetTransfer {
  sender: number
  receiver: number
  amount: number
}

export interface Transaction {
  transaction_id: string
  type: TransactionType
  status: TransactionStatus
  /** Week the transaction belongs to. */
  leg: number
  created: number
  status_updated: number
  creator: string
  roster_ids: number[]
  consenter_ids: number[] | null
  /** Map of player_id to the roster_id that acquired them. */
  adds: Record<string, number> | null
  /** Map of player_id to the roster_id that dropped them. */
  drops: Record<string, number> | null
  draft_picks: TransactionDraftPick[]
  waiver_budget: WaiverBudgetTransfer[]
  settings: { waiver_bid?: number; seq?: number } | null
  metadata: { notes?: string } | null
}

export interface TradedPick {
  season: string
  round: number
  /** Roster the pick originally belonged to. */
  roster_id: number
  previous_owner_id: number
  owner_id: number
}

export interface SportState {
  week: number
  display_week: number
  leg: number
  season: string
  season_type: SeasonType
  season_start_date: string
  previous_season: string
  league_season: string
  league_create_season: string
}

export interface Draft {
  draft_id: string
  league_id: string | null
  status: DraftStatus
  type: 'snake' | 'linear' | 'auction'
  sport: Sport
  season: string
  season_type: SeasonType
  settings: Record<string, number>
  metadata: {
    scoring_type?: string
    name?: string
    description?: string
    [key: string]: string | undefined
  }
  /** Map of user_id to draft slot. */
  draft_order: Record<string, number> | null
  /** Map of draft slot to roster_id. */
  slot_to_roster_id: Record<string, number> | null
  start_time: number | null
  created: number
  last_picked: number | null
  last_message_id: string | null
  last_message_time: number | null
  creators: string[] | null
}

export interface DraftPick {
  draft_id: string
  player_id: string
  picked_by: string
  roster_id: string | null
  round: number
  draft_slot: number
  pick_no: number
  is_keeper: boolean | null
  metadata: Record<string, string>
}

export interface Player {
  player_id: string
  first_name: string
  last_name: string
  full_name?: string
  position: string | null
  fantasy_positions: string[] | null
  team: string | null
  status: string | null
  injury_status: string | null
  injury_start_date: string | null
  injury_body_part?: string | null
  injury_notes?: string | null
  practice_participation: string | null
  number: number | null
  age: number | null
  height: string | null
  weight: string | null
  college: string | null
  years_exp: number | null
  birth_country: string | null
  depth_chart_position: string | number | null
  depth_chart_order: number | null
  search_rank: number | null
  search_full_name: string | null
  search_first_name: string | null
  search_last_name: string | null
  hashtag: string | null
  sport: Sport
  active?: boolean
  news_updated?: number | null
  espn_id?: number | string | null
  yahoo_id?: number | string | null
  rotowire_id?: number | string | null
  rotoworld_id?: number | string | null
  sportradar_id?: string | null
  fantasy_data_id?: number | null
  stats_id?: number | string | null
  [key: string]: unknown
}

/** The all-players endpoint returns a map keyed by player_id. */
export type PlayerMap = Record<string, Player>

export interface TrendingPlayer {
  player_id: string
  /** Number of adds or drops in the lookback window. */
  count: number
}

/** Thrown when Sleeper responds with a non-2xx status. */
export class SleeperApiError extends Error {
  readonly status: number
  readonly url: string
  readonly body: string

  constructor(status: number, url: string, body: string) {
    super(`Sleeper API request failed: ${status} ${url}`)
    this.name = 'SleeperApiError'
    this.status = status
    this.url = url
    this.body = body
  }

  /** True when the request was rejected for exceeding the rate limit. */
  get isRateLimited(): boolean {
    return this.status === 429
  }
}

export interface SleeperClientOptions {
  /** Override the API root, e.g. to point at a proxy. */
  baseUrl?: string
  /** Custom fetch implementation. Defaults to the global `fetch`. */
  fetch?: typeof globalThis.fetch
  /**
   * Per-request timeout in milliseconds. Defaults to 15000.
   * Pass `0` to disable.
   */
  timeoutMs?: number
  /**
   * How many times to retry 429 and 5xx responses. Defaults to 2.
   * Retries honor `Retry-After` when present, otherwise back off exponentially.
   */
  retries?: number
}

export interface RequestOptions {
  signal?: AbortSignal
}

export interface SportOptions extends RequestOptions {
  /** Defaults to `nfl`. */
  sport?: Sport
}

export interface AllPlayersOptions extends SportOptions {
  position?: string
  active?: boolean
}

export interface TrendingPlayersOptions extends SportOptions {
  /** Window to look back over. Sleeper defaults to 24. */
  lookbackHours?: number
  /** Maximum players to return. Sleeper defaults to 25. */
  limit?: number
}

type QueryParams = Record<string, string | number | boolean | undefined>

const DEFAULT_TIMEOUT_MS = 15000
const DEFAULT_RETRIES = 2
const RETRY_BASE_DELAY_MS = 500

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Parses `Retry-After`, which may be seconds or an HTTP date. */
function parseRetryAfter(header: string | null): number | null {
  if (!header) return null
  const seconds = Number(header)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(header)
  if (Number.isNaN(date)) return null
  return Math.max(0, date - Date.now())
}

/**
 * Shared transport: URL building, timeouts, and retries. Held by both
 * {@link SleeperClient} and {@link SleeperLeague} so the two behave alike.
 */
class SleeperHttp {
  readonly baseUrl: string
  readonly #fetch: typeof globalThis.fetch
  readonly #timeoutMs: number
  readonly #retries: number

  constructor(options: SleeperClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? SLEEPER_API_BASE_URL).replace(/\/+$/, '')
    // Bind so a passed-in `globalThis.fetch` keeps its receiver.
    this.#fetch = (options.fetch ?? globalThis.fetch).bind(globalThis)
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    this.#retries = Math.max(0, options.retries ?? DEFAULT_RETRIES)
  }

  #buildUrl(path: string, query?: QueryParams): string {
    const url = new URL(`${this.baseUrl}${path}`)
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value))
    }
    return url.toString()
  }

  async get<T>(
    path: string,
    options: RequestOptions = {},
    query?: QueryParams,
  ): Promise<T> {
    const url = this.#buildUrl(path, query)

    for (let attempt = 0; ; attempt++) {
      const timeout =
        this.#timeoutMs > 0 ? AbortSignal.timeout(this.#timeoutMs) : undefined
      const signals = [options.signal, timeout].filter(
        (signal) => signal !== undefined,
      )
      const signal = signals.length > 0 ? AbortSignal.any(signals) : undefined

      const response = await this.#fetch(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
        signal,
      })

      if (response.ok) return (await response.json()) as T

      const retriable = response.status === 429 || response.status >= 500
      if (!retriable || attempt >= this.#retries) {
        throw new SleeperApiError(
          response.status,
          url,
          await response.text().catch(() => ''),
        )
      }

      const delay =
        parseRetryAfter(response.headers.get('retry-after')) ??
        RETRY_BASE_DELAY_MS * 2 ** attempt
      await sleep(delay)
      options.signal?.throwIfAborted()
    }
  }
}

/**
 * Entry point for the endpoints that are not tied to one league.
 *
 * For league-scoped calls use {@link SleeperClient.league} to get a
 * {@link SleeperLeague} bound to a league id.
 */
export class SleeperClient {
  readonly #http: SleeperHttp
  readonly #options: SleeperClientOptions

  constructor(options: SleeperClientOptions = {}) {
    this.#options = options
    this.#http = new SleeperHttp(options)
  }

  get baseUrl(): string {
    return this.#http.baseUrl
  }

  /**
   * Binds a league id so the league endpoints no longer need one. The
   * returned instance reuses this client's fetch, timeout, and retry
   * settings.
   */
  league(leagueId: string): SleeperLeague {
    return new SleeperLeague(leagueId, this.#options)
  }

  // --- Users -------------------------------------------------------------

  /**
   * Looks up a user by username or user_id. Sleeper returns `null` for a
   * username that does not exist.
   */
  getUser(usernameOrId: string, options?: RequestOptions): Promise<SleeperUser | null> {
    return this.#http.get<SleeperUser | null>(
      `/user/${encodeURIComponent(usernameOrId)}`,
      options,
    )
  }

  /** Every league a user belongs to in a given season. */
  getLeaguesForUser(
    userId: string,
    season: Season,
    options: SportOptions = {},
  ): Promise<League[]> {
    const { sport = 'nfl', ...request } = options
    return this.#http.get<League[]>(
      `/user/${encodeURIComponent(userId)}/leagues/${sport}/${encodeURIComponent(season)}`,
      request,
    )
  }

  // --- State -------------------------------------------------------------

  /** Current week, season, and season type for a sport. */
  getState(options: SportOptions = {}): Promise<SportState> {
    const { sport = 'nfl', ...request } = options
    return this.#http.get<SportState>(`/state/${sport}`, request)
  }

  // --- Drafts ------------------------------------------------------------

  getDraftsForUser(
    userId: string,
    season: Season,
    options: SportOptions = {},
  ): Promise<Draft[]> {
    const { sport = 'nfl', ...request } = options
    return this.#http.get<Draft[]>(
      `/user/${encodeURIComponent(userId)}/drafts/${sport}/${encodeURIComponent(season)}`,
      request,
    )
  }

  getDraft(draftId: string, options?: RequestOptions): Promise<Draft | null> {
    return this.#http.get<Draft | null>(`/draft/${encodeURIComponent(draftId)}`, options)
  }

  getDraftPicks(draftId: string, options?: RequestOptions): Promise<DraftPick[]> {
    return this.#http.get<DraftPick[]>(
      `/draft/${encodeURIComponent(draftId)}/picks`,
      options,
    )
  }

  getDraftTradedPicks(draftId: string, options?: RequestOptions): Promise<TradedPick[]> {
    return this.#http.get<TradedPick[]>(
      `/draft/${encodeURIComponent(draftId)}/traded_picks`,
      options,
    )
  }

  // --- Players -----------------------------------------------------------

  /**
   * The full player map, keyed by player_id.
   *
   * This response is roughly 5MB. Sleeper asks that you call it at most once
   * per day and cache the result yourself.
   */
  getAllPlayers(options: AllPlayersOptions = {}): Promise<PlayerMap> {
    const { sport = 'nfl', position, active, ...request } = options
    return this.#http.get<PlayerMap>(`/players/${sport}`, request, { position, active })
  }

  /** Most added or dropped players across all of Sleeper. */
  getTrendingPlayers(
    type: TrendingType,
    options: TrendingPlayersOptions = {},
  ): Promise<TrendingPlayer[]> {
    const { sport = 'nfl', lookbackHours, limit, ...request } = options
    return this.#http.get<TrendingPlayer[]>(
      `/players/${sport}/trending/${type}`,
      request,
      { lookback_hours: lookbackHours, limit },
    )
  }
}

/**
 * The league endpoints, bound to a single league id.
 *
 * Construct one directly, or call {@link SleeperClient.league} to inherit an
 * existing client's settings.
 */
export class SleeperLeague {
  readonly leagueId: string
  readonly #http: SleeperHttp
  readonly #path: string

  constructor(leagueId: string, options: SleeperClientOptions = {}) {
    this.leagueId = leagueId
    this.#http = new SleeperHttp(options)
    this.#path = `/league/${encodeURIComponent(leagueId)}`
  }

  /** The league itself: settings, scoring, and roster positions. */
  get(options?: RequestOptions): Promise<League | null> {
    return this.#http.get<League | null>(this.#path, options)
  }

  getRosters(options?: RequestOptions): Promise<Roster[]> {
    return this.#http.get<Roster[]>(`${this.#path}/rosters`, options)
  }

  /** The managers in the league, including team names. */
  getUsers(options?: RequestOptions): Promise<LeagueUser[]> {
    return this.#http.get<LeagueUser[]>(`${this.#path}/users`, options)
  }

  /** Scores for a single week. Teams share a `matchup_id` when paired. */
  getMatchups(week: number, options?: RequestOptions): Promise<Matchup[]> {
    return this.#http.get<Matchup[]>(`${this.#path}/matchups/${week}`, options)
  }

  getWinnersBracket(options?: RequestOptions): Promise<BracketMatchup[]> {
    return this.#http.get<BracketMatchup[]>(`${this.#path}/winners_bracket`, options)
  }

  getLosersBracket(options?: RequestOptions): Promise<BracketMatchup[]> {
    return this.#http.get<BracketMatchup[]>(`${this.#path}/losers_bracket`, options)
  }

  /** Transactions for a given week (Sleeper calls this the "round"). */
  getTransactions(week: number, options?: RequestOptions): Promise<Transaction[]> {
    return this.#http.get<Transaction[]>(`${this.#path}/transactions/${week}`, options)
  }

  getTradedPicks(options?: RequestOptions): Promise<TradedPick[]> {
    return this.#http.get<TradedPick[]>(`${this.#path}/traded_picks`, options)
  }

  /** Drafts for this league, newest first. */
  getDrafts(options?: RequestOptions): Promise<Draft[]> {
    return this.#http.get<Draft[]>(`${this.#path}/drafts`, options)
  }
}

/**
 * Avatar image URL for a user or league avatar id.
 *
 * Sleeper avatars are usually a bare hash (`efaefa889ae24046a53265a3c71b8b64`),
 * but a custom-uploaded avatar (e.g. a per-league `metadata.avatar`) comes
 * back as a full URL already. Passing either form through works.
 */
export function avatarUrl(avatarId: string): string {
  if (isAbsoluteUrl(avatarId)) return avatarId
  return `${SLEEPER_CDN_BASE_URL}/avatars/${avatarId}`
}

/** Smaller avatar image, suitable for lists. See {@link avatarUrl} for accepted formats. */
export function avatarThumbUrl(avatarId: string): string {
  if (isAbsoluteUrl(avatarId)) return avatarId
  return `${SLEEPER_CDN_BASE_URL}/avatars/thumbs/${avatarId}`
}

function isAbsoluteUrl(value: string): boolean {
  return /^https?:\/\//.test(value)
}

/** Headshot for a player. Team defenses use {@link teamLogoUrl} instead. */
export function playerHeadshotUrl(playerId: string): string {
  return `${SLEEPER_CDN_BASE_URL}/content/nfl/players/${playerId}.jpg`
}

/** Team logo by team abbreviation, e.g. `KC`. */
export function teamLogoUrl(team: string): string {
  return `${SLEEPER_CDN_BASE_URL}/images/team_logos/nfl/${team.toLowerCase()}.png`
}

/** Shared client using the default options. */
export const sleeper = new SleeperClient()
