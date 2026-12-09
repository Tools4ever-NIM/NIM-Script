import http from 'node:http'
import { CookieJar } from 'tough-cookie'
import nimSettings from '../config.json'

interface NimProxyOptions {
  host: string,
  port: number,
  protocol: string
}

interface NimConnectionOptions {
  serviceHost: string,
  serviceUser: string,
  servicePassword: string,
  baseUrl: string,
  proxy?: NimProxyOptions
}

export class HttpError extends Error {
  constructor (readonly status: number, readonly statusText: string, readonly data: unknown) {
    super(`Request failed with status ${status} ${statusText}`)
    this.name = 'HttpError'
  }
}

export class NimHost {
  readonly #jar = new CookieJar()
  readonly #hostPort: string
  readonly #baseUrl: string
  readonly #authorization: string

  constructor ({ serviceHost, baseUrl, serviceUser, servicePassword, proxy }: NimConnectionOptions) {
    this.#hostPort = serviceHost
    this.#baseUrl = baseUrl
    this.#authorization = `Basic ${Buffer.from(`${serviceUser}:${servicePassword}`).toString('base64')}`
    if (proxy !== undefined) {
      const proxyUrl = `${proxy.protocol}://${proxy.host}:${proxy.port}`
      http.setGlobalProxyFromEnv({ ...process.env, HTTP_PROXY: proxyUrl, HTTPS_PROXY: proxyUrl })
    }
  }

  public async post<T> (httpRequest: string, body: unknown): Promise<T> {
    const urlString = new URL(this.#baseUrl + httpRequest, this.#hostPort).toString()

    const headers: Record<string, string> = {
      'Authorization': this.#authorization,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    }
    const cookie = await this.#jar.getCookieString(urlString)
    if (cookie !== '') {
      headers.Cookie = cookie
    }

    const response = await fetch(urlString, { method: 'POST', headers, body: JSON.stringify(body) })

    await Promise.all(response.headers.getSetCookie().map(async setCookie => await this.#jar.setCookie(setCookie, urlString)))

    const text = await response.text()
    let data: unknown = text
    if (text !== '') {
      try { data = JSON.parse(text) } catch { /* not JSON, keep raw text */ }
    }

    if (!response.ok) {
      throw new HttpError(response.status, response.statusText, data)
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the shape of the response is up to the caller, as it was with axios
    return data as T
  }
}

export const nimHost: NimHost = new NimHost({ ...nimSettings, baseUrl: '/api/v1/script' })
