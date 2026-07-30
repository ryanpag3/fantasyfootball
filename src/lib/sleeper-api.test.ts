import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  avatarThumbUrl,
  avatarUrl,
  playerHeadshotUrl,
  SLEEPER_API_BASE_URL,
  SleeperApiError,
  SleeperClient,
  SleeperLeague,
  teamLogoUrl,
} from './sleeper-api.ts'

interface MockResponse {
  status: number
  body?: unknown
  headers?: Record<string, string>
}

/** Builds a fetch stub that replies with `body` for every call. */
function mockFetch(body: unknown, init: ResponseInit = {}) {
  return vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
      ...init,
    }),
  )
}

/** Builds a fetch stub that replies with each response in turn, repeating the last. */
function mockFetchSequence(...responses: MockResponse[]) {
  let call = 0
  return vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => {
    const next = responses[Math.min(call++, responses.length - 1)]
    return new Response(JSON.stringify(next.body ?? null), {
      status: next.status,
      headers: { 'content-type': 'application/json', ...next.headers },
    })
  })
}

type FetchMock = ReturnType<typeof mockFetch> | ReturnType<typeof mockFetchSequence>

function urlOf(fetchMock: FetchMock, call = 0): URL {
  return new URL(fetchMock.mock.calls[call][0] as string)
}

function initOf(fetchMock: FetchMock, call = 0): RequestInit {
  return fetchMock.mock.calls[call][1] ?? {}
}

/**
 * A fetch stub that never settles until its signal aborts, then rejects with
 * the abort reason the way the real fetch does.
 */
function hangingFetch(): typeof globalThis.fetch {
  return vi.fn(
    (_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason as Error)
        })
      }),
  )
}

function clientWith(fetchMock: typeof globalThis.fetch, retries = 0) {
  return new SleeperClient({ fetch: fetchMock, retries })
}

function leagueWith(fetchMock: typeof globalThis.fetch, leagueId = '456') {
  return new SleeperLeague(leagueId, { fetch: fetchMock, retries: 0 })
}

describe('request construction', () => {
  it('builds the documented path for each client endpoint', async () => {
    const cases: Array<[string, (c: SleeperClient) => Promise<unknown>]> = [
      ['/user/sleeperbot', (c) => c.getUser('sleeperbot')],
      ['/user/123/leagues/nfl/2024', (c) => c.getLeaguesForUser('123', 2024)],
      ['/state/nfl', (c) => c.getState()],
      ['/user/123/drafts/nfl/2024', (c) => c.getDraftsForUser('123', 2024)],
      ['/draft/789', (c) => c.getDraft('789')],
      ['/draft/789/picks', (c) => c.getDraftPicks('789')],
      ['/draft/789/traded_picks', (c) => c.getDraftTradedPicks('789')],
      ['/players/nfl', (c) => c.getAllPlayers()],
      ['/players/nfl/trending/add', (c) => c.getTrendingPlayers('add')],
    ]

    for (const [expectedPath, call] of cases) {
      const fetchMock = mockFetch([])
      await call(clientWith(fetchMock))
      expect(urlOf(fetchMock).pathname).toBe(`/v1${expectedPath}`)
    }
  })

  it('builds the documented path for each league endpoint', async () => {
    const cases: Array<[string, (l: SleeperLeague) => Promise<unknown>]> = [
      ['/league/456', (l) => l.get()],
      ['/league/456/rosters', (l) => l.getRosters()],
      ['/league/456/users', (l) => l.getUsers()],
      ['/league/456/matchups/3', (l) => l.getMatchups(3)],
      ['/league/456/winners_bracket', (l) => l.getWinnersBracket()],
      ['/league/456/losers_bracket', (l) => l.getLosersBracket()],
      ['/league/456/transactions/3', (l) => l.getTransactions(3)],
      ['/league/456/traded_picks', (l) => l.getTradedPicks()],
      ['/league/456/drafts', (l) => l.getDrafts()],
    ]

    for (const [expectedPath, call] of cases) {
      const fetchMock = mockFetch([])
      await call(leagueWith(fetchMock))
      expect(urlOf(fetchMock).pathname).toBe(`/v1${expectedPath}`)
    }
  })

  it('issues GET requests against the documented base URL', async () => {
    const fetchMock = mockFetch(null)
    await clientWith(fetchMock).getState()

    expect(urlOf(fetchMock).toString()).toBe(`${SLEEPER_API_BASE_URL}/state/nfl`)
    expect(initOf(fetchMock).method).toBe('GET')
  })

  it('defaults sport to nfl but honors an override', async () => {
    const fetchMock = mockFetch(null)
    const client = clientWith(fetchMock)

    await client.getState({ sport: 'nba' })
    await client.getTrendingPlayers('drop', { sport: 'nba' })
    await client.getLeaguesForUser('123', 2024, { sport: 'nba' })
    await client.getAllPlayers({ sport: 'nba' })

    expect(urlOf(fetchMock, 0).pathname).toBe('/v1/state/nba')
    expect(urlOf(fetchMock, 1).pathname).toBe('/v1/players/nba/trending/drop')
    expect(urlOf(fetchMock, 2).pathname).toBe('/v1/user/123/leagues/nba/2024')
    expect(urlOf(fetchMock, 3).pathname).toBe('/v1/players/nba')
  })

  it('percent-encodes path segments so odd usernames cannot escape the path', async () => {
    const fetchMock = mockFetch(null)
    await clientWith(fetchMock).getUser('foo/bar baz')

    expect(urlOf(fetchMock).pathname).toBe('/v1/user/foo%2Fbar%20baz')
  })

  it('strips trailing slashes from a custom base URL', async () => {
    const fetchMock = mockFetch(null)
    const client = new SleeperClient({
      fetch: fetchMock,
      baseUrl: 'https://proxy.example.com/api/',
    })
    await client.getState()

    expect(fetchMock.mock.calls[0][0]).toBe('https://proxy.example.com/api/state/nfl')
  })
})

describe('league scoping', () => {
  it('reuses the constructor league id across every call', async () => {
    const fetchMock = mockFetch([])
    const league = leagueWith(fetchMock, '289646328504385536')

    await league.getRosters()
    await league.getMatchups(3)
    await league.getTransactions(3)
    await league.getDrafts()

    for (const call of fetchMock.mock.calls) {
      expect(new URL(call[0] as string).pathname).toContain('/league/289646328504385536/')
    }
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('exposes the bound league id', () => {
    expect(leagueWith(mockFetch([]), 'abc').leagueId).toBe('abc')
  })

  it('keeps two league instances independent', async () => {
    const fetchMock = mockFetch([])
    const client = clientWith(fetchMock)

    await client.league('111').getRosters()
    await client.league('222').getRosters()

    expect(urlOf(fetchMock, 0).pathname).toBe('/v1/league/111/rosters')
    expect(urlOf(fetchMock, 1).pathname).toBe('/v1/league/222/rosters')
  })

  it('percent-encodes the league id', async () => {
    const fetchMock = mockFetch([])
    await leagueWith(fetchMock, 'a/b').getRosters()

    expect(urlOf(fetchMock).pathname).toBe('/v1/league/a%2Fb/rosters')
  })

  it('inherits the client transport settings via client.league()', async () => {
    const fetchMock = mockFetch([])
    const client = new SleeperClient({
      fetch: fetchMock,
      baseUrl: 'https://proxy.example.com/api',
      timeoutMs: 0,
    })

    await client.league('456').getRosters()

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://proxy.example.com/api/league/456/rosters',
    )
    expect(initOf(fetchMock).signal).toBeUndefined()
  })

  it('inherits the client retry settings via client.league()', async () => {
    vi.useFakeTimers()
    const fetchMock = mockFetchSequence({ status: 500 }, { status: 200, body: [] })
    const client = new SleeperClient({ fetch: fetchMock, retries: 1 })
    const pending = client.league('456').getRosters()

    await vi.runAllTimersAsync()

    await expect(pending).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('forwards request options on league calls', async () => {
    const fetchMock = mockFetch([])
    const controller = new AbortController()

    await leagueWith(fetchMock).getMatchups(3, { signal: controller.signal })

    const { signal } = initOf(fetchMock)
    expect(signal).toBeInstanceOf(AbortSignal)
    controller.abort()
    expect(signal?.aborted).toBe(true)
  })
})

describe('query parameters', () => {
  it('sends position and active for getAllPlayers', async () => {
    const fetchMock = mockFetch({})
    await clientWith(fetchMock).getAllPlayers({ position: 'RB', active: true })

    const { searchParams } = urlOf(fetchMock)
    expect(searchParams.get('position')).toBe('RB')
    expect(searchParams.get('active')).toBe('true')
  })

  it('maps trending options to Sleeper snake_case params', async () => {
    const fetchMock = mockFetch([])
    await clientWith(fetchMock).getTrendingPlayers('add', {
      lookbackHours: 48,
      limit: 5,
    })

    const { searchParams } = urlOf(fetchMock)
    expect(searchParams.get('lookback_hours')).toBe('48')
    expect(searchParams.get('limit')).toBe('5')
  })

  it('omits unset params rather than sending "undefined"', async () => {
    const fetchMock = mockFetch([])
    await clientWith(fetchMock).getTrendingPlayers('add', { limit: 5 })

    const { searchParams } = urlOf(fetchMock)
    expect(searchParams.has('lookback_hours')).toBe(false)
    expect(searchParams.get('limit')).toBe('5')
  })

  it('does not leak the request options into the query string', async () => {
    const fetchMock = mockFetch([])
    const controller = new AbortController()
    await clientWith(fetchMock).getTrendingPlayers('add', {
      signal: controller.signal,
      limit: 5,
    })

    const { searchParams } = urlOf(fetchMock)
    expect(searchParams.has('signal')).toBe(false)
    expect(searchParams.has('sport')).toBe(false)
  })
})

describe('responses', () => {
  it('returns the parsed JSON body', async () => {
    const rosters = [{ roster_id: 1, owner_id: 'abc', settings: { wins: 5 } }]
    const fetchMock = mockFetch(rosters)

    await expect(leagueWith(fetchMock).getRosters()).resolves.toEqual(rosters)
  })

  it('passes through a null body for a user that does not exist', async () => {
    const fetchMock = mockFetch(null)

    await expect(clientWith(fetchMock).getUser('nobody')).resolves.toBeNull()
  })
})

describe('error handling', () => {
  it('throws SleeperApiError carrying status, url, and body', async () => {
    const fetchMock = mockFetchSequence({ status: 404, body: { error: 'not found' } })
    const error = await leagueWith(fetchMock, '000')
      .get()
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(SleeperApiError)
    expect(error).toMatchObject({
      name: 'SleeperApiError',
      status: 404,
      url: `${SLEEPER_API_BASE_URL}/league/000`,
    })
    expect((error as SleeperApiError).body).toContain('not found')
  })

  it('flags rate-limited responses via isRateLimited', () => {
    expect(new SleeperApiError(429, 'u', '').isRateLimited).toBe(true)
    expect(new SleeperApiError(500, 'u', '').isRateLimited).toBe(false)
  })

  it('does not retry 4xx responses other than 429', async () => {
    const fetchMock = mockFetchSequence({ status: 400 })

    await expect(clientWith(fetchMock, 3).getState()).rejects.toBeInstanceOf(SleeperApiError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('retries', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('retries 429 and resolves once the request succeeds', async () => {
    const fetchMock = mockFetchSequence(
      { status: 429 },
      { status: 200, body: { week: 3 } },
    )
    const pending = clientWith(fetchMock, 2).getState()

    await vi.runAllTimersAsync()

    await expect(pending).resolves.toEqual({ week: 3 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries 5xx responses', async () => {
    const fetchMock = mockFetchSequence(
      { status: 503 },
      { status: 200, body: { week: 1 } },
    )
    const pending = clientWith(fetchMock, 2).getState()

    await vi.runAllTimersAsync()

    await expect(pending).resolves.toEqual({ week: 1 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gives up after the configured number of retries', async () => {
    const fetchMock = mockFetchSequence({ status: 500 })
    const pending = clientWith(fetchMock, 2)
      .getState()
      .catch((e: unknown) => e)

    await vi.runAllTimersAsync()

    expect(await pending).toBeInstanceOf(SleeperApiError)
    // One initial attempt plus two retries.
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not retry when retries is 0', async () => {
    const fetchMock = mockFetchSequence({ status: 429 })
    const pending = clientWith(fetchMock, 0)
      .getState()
      .catch((e: unknown) => e)

    await vi.runAllTimersAsync()

    expect(await pending).toBeInstanceOf(SleeperApiError)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('backs off exponentially when no Retry-After is present', async () => {
    const fetchMock = mockFetchSequence({ status: 500 })
    const pending = clientWith(fetchMock, 2)
      .getState()
      .catch(() => undefined)

    await vi.advanceTimersByTimeAsync(499)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    // Second backoff is double the first.
    await vi.advanceTimersByTimeAsync(999)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(3)

    await pending
  })

  it('waits the number of seconds given by a Retry-After header', async () => {
    const fetchMock = mockFetchSequence(
      { status: 429, headers: { 'retry-after': '5' } },
      { status: 200, body: { week: 2 } },
    )
    const pending = clientWith(fetchMock, 1).getState()

    await vi.advanceTimersByTimeAsync(4999)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await expect(pending).resolves.toEqual({ week: 2 })
  })

  it('waits until the date given by an HTTP-date Retry-After', async () => {
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const fetchMock = mockFetchSequence(
      { status: 429, headers: { 'retry-after': 'Thu, 01 Jan 2026 00:00:03 GMT' } },
      { status: 200, body: { week: 2 } },
    )
    const pending = clientWith(fetchMock, 1).getState()

    await vi.advanceTimersByTimeAsync(2999)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await expect(pending).resolves.toEqual({ week: 2 })
  })

  it('falls back to exponential backoff for an unparseable Retry-After', async () => {
    const fetchMock = mockFetchSequence(
      { status: 429, headers: { 'retry-after': 'soon' } },
      { status: 200, body: { week: 2 } },
    )
    const pending = clientWith(fetchMock, 1).getState()

    await vi.advanceTimersByTimeAsync(499)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await expect(pending).resolves.toEqual({ week: 2 })
  })

  it('stops retrying when the caller aborts mid-backoff', async () => {
    const fetchMock = mockFetchSequence({ status: 500 })
    const controller = new AbortController()
    const pending = clientWith(fetchMock, 5)
      .getState({ signal: controller.signal })
      .catch((e: unknown) => e)

    await vi.advanceTimersByTimeAsync(500)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    controller.abort()
    await vi.runAllTimersAsync()

    expect(await pending).not.toBeInstanceOf(SleeperApiError)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe('cancellation and timeouts', () => {
  it('forwards an abort signal to fetch', async () => {
    const fetchMock = mockFetch(null)
    const controller = new AbortController()
    await clientWith(fetchMock).getState({ signal: controller.signal })

    const { signal } = initOf(fetchMock)
    expect(signal).toBeInstanceOf(AbortSignal)

    controller.abort()
    expect(signal?.aborted).toBe(true)
  })

  it('rejects when the caller aborts an in-flight request', async () => {
    const controller = new AbortController()
    const pending = clientWith(hangingFetch()).getState({
      signal: controller.signal,
    })

    controller.abort()

    await expect(pending).rejects.toThrow(/abort/i)
  })

  it('aborts a request that exceeds the timeout', async () => {
    vi.useFakeTimers()
    const client = new SleeperClient({ fetch: hangingFetch(), timeoutMs: 1000 })
    const pending = client.getState().catch((e: unknown) => e)

    await vi.advanceTimersByTimeAsync(1000)

    const error = await pending
    expect(error).toBeInstanceOf(DOMException)
    expect((error as DOMException).name).toBe('TimeoutError')
    vi.useRealTimers()
  })

  it('does not attach a timeout signal when timeoutMs is 0', async () => {
    const fetchMock = mockFetch(null)
    const client = new SleeperClient({ fetch: fetchMock, timeoutMs: 0 })
    await client.getState()

    expect(initOf(fetchMock).signal).toBeUndefined()
  })
})

describe('CDN url helpers', () => {
  it('builds avatar, headshot, and team logo urls', () => {
    expect(avatarUrl('abc123')).toBe('https://sleepercdn.com/avatars/abc123')
    expect(avatarThumbUrl('abc123')).toBe('https://sleepercdn.com/avatars/thumbs/abc123')
    expect(playerHeadshotUrl('3086')).toBe(
      'https://sleepercdn.com/content/nfl/players/3086.jpg',
    )
  })

  it('lowercases the team abbreviation for logo urls', () => {
    expect(teamLogoUrl('KC')).toBe('https://sleepercdn.com/images/team_logos/nfl/kc.png')
  })

  it('passes a custom-uploaded avatar URL through unchanged', () => {
    const uploaded = 'https://sleepercdn.com/uploads/647bf06148b649a510074c9cc2c85437.jpg'
    expect(avatarUrl(uploaded)).toBe(uploaded)
    expect(avatarThumbUrl(uploaded)).toBe(uploaded)
  })
})
