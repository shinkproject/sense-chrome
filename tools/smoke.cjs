// Runs a packaged extension in a fresh Chromium profile. All requests are mocked.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict'),
  path = require('node:path')
async function main() {
  const ext = path.resolve('dist/sense-' + require('../manifest.json').version_name + '-mv3')
  const ctx = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROMIUM || undefined,
    headless: false,
    args: [
      '--disable-extensions-except=' + ext,
      '--load-extension=' + ext,
      '--disable-background-networking',
    ],
  })
  try {
    const worker =
      ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }))
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    const errors = [],
      traffic = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(/^https?:/, async (route) => {
      const req = route.request(),
        url = req.url()
      traffic.push(url)
      if (!url.startsWith('https://127.0.0.1:19421/')) return route.abort()
      const probe = url.endsWith('/proxy/')
      const body = probe
        ? '{"version":{"number":"9.0.0"}}'
        : '{"hits":{"hits":[{"_source":{"城市":"西安 🐼","value":0.110000000000000000001}}]}}'
      await route.fulfill({ body, contentType: 'application/json' })
    })
    await page.goto(new URL('/index.html', worker.url()).href)
    await page.waitForFunction(() => document.querySelector('#source').textContent.includes('Elastic'))
    await page.click('#docs')
    await page.fill('#lookup', 'date_histogram')
    await page.waitForFunction(
      () => document.querySelector('#matches b').textContent === 'date_histogram',
    )
    await page.click('#done')
    await page.click('#settings')
    await page.fill('#url', 'https://127.0.0.1:19421/proxy')
    await page.click('#config .primary')
    assert.deepEqual(traffic, [])
    await page.click('#run')
    await page.waitForFunction(() => document.querySelector('#status').textContent.startsWith('200'))
    await page.click('#grid')
    assert.match(await page.textContent('table'), /西安 🐼.*0\.110000000000000000001/)
    assert.deepEqual(traffic, [
      'https://127.0.0.1:19421/proxy/',
      'https://127.0.0.1:19421/proxy/_search',
    ])
    assert.deepEqual(errors, [])
    console.log('Offline extension smoke passed')
  } finally {
    await ctx.close()
  }
}
main()
