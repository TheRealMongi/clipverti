async page => {
  const app = 'https://resumable-fixture.clipverti.test';
  const r2 = `https://${'1'.repeat(32)}.r2.cloudflarestorage.com`;
  const root = '/media/dlaminimongi/Storage/devs/clipverti/.cache/task-3.3-browser';
  const results = [];
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await page.context().browser().newContext({ viewport, serviceWorkers: 'block' });
    let owner = 'owner-a', allowSecond = false, starts = [], puts = [], unexpected = [], errors = [];
    const project = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    try {
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (request.method() === 'GET' && url.origin === app && url.pathname === '/')
          return route.fulfill({ path: `${root}/index.html`, contentType: 'text/html' });
        if (request.method() === 'GET' && url.origin === app && url.pathname === '/assets/index-_T2W-rWD.js')
          return route.fulfill({ path: `${root}/assets/index-_T2W-rWD.js`, contentType: 'application/javascript' });
        if (url.origin === app && url.pathname === '/api/auth/session' && request.method() === 'GET')
          return route.fulfill({ json: { user: { id: owner } } });
        if (url.origin === app && url.pathname === '/api/uploads' && request.method() === 'POST') {
          const input = request.postDataJSON();
          starts.push(input.requestId);
          return route.fulfill({ json: {
            uploadId: project, requestId: input.requestId, sizeBytes: input.sizeBytes,
            partSizeBytes: 16777216, maxBytes: 5000000000,
            expiresAt: Date.now() + 86400000, urlExpiresAt: Date.now() + 900000,
            headers: { 'Content-Type': 'application/octet-stream' },
            parts: [1, 2].map((partNumber) => ({
              partNumber, offset: (partNumber - 1) * 16777216,
              sizeBytes: partNumber === 1 ? 16777216 : 32,
              url: `${r2}/synthetic-private-media/users/${owner}/projects/${project}/source?uploadId=synthetic&partNumber=${partNumber}&X-Amz-Expires=900`
            }))
          } });
        }
        if (url.origin === r2 && request.method() === 'PUT') {
          const part = Number(url.searchParams.get('partNumber'));
          puts.push({ part, bytes: request.postDataBuffer()?.length, cookie: !!request.headers().cookie });
          if (part === 2 && !allowSecond) return route.abort('connectionreset');
          return route.fulfill({ status: 200, headers: {
            'Access-Control-Allow-Origin': app, 'Access-Control-Expose-Headers': 'ETag',
            ETag: `"${String(part).repeat(32)}"`
          }, body: '' });
        }
        if (url.origin === r2 && request.method() === 'OPTIONS')
          return route.fulfill({ status: 204, headers: {
            'Access-Control-Allow-Origin': app, 'Access-Control-Allow-Methods': 'PUT',
            'Access-Control-Allow-Headers': 'Content-Type'
          } });
        unexpected.push({ origin: url.origin, path: url.pathname, method: request.method() });
        return route.abort();
      });
      const p = await context.newPage();
      p.on('pageerror', e => errors.push(e.message));
      await p.goto(app, { waitUntil: 'load' });
      await p.waitForFunction(() => !!window.fixture);
      const features = await p.evaluate(() => ({ secure: isSecureContext, indexedDB: !!indexedDB, crypto: !!crypto.subtle, locks: !!navigator.locks }));
      await p.evaluate(() => window.fixture.start());
      await p.waitForFunction(() => window.fixture.events.some(e => e.phase === 'retrying'), { timeout: 15000 });
      const before = await p.evaluate(() => window.fixture.rows());
      const requestId = before[0].requestId;
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => !!window.fixture);
      const after = await p.evaluate(() => window.fixture.rows());
      const initBefore = starts.length, putsBefore = puts.length;
      owner = 'owner-b';
      const otherPending = await p.evaluate(() => window.fixture.pending());
      await p.evaluate(id => window.fixture.resume(id), requestId);
      await p.waitForFunction(() => window.fixture.outcome() !== null);
      const crossOwner = await p.evaluate(() => window.fixture.outcome());
      owner = 'owner-a';
      await p.evaluate(id => window.fixture.resume(id, true), requestId);
      await p.waitForFunction(() => window.fixture.outcome() !== null);
      const mismatch = await p.evaluate(() => window.fixture.outcome());
      const noWritesForRejectedResume = starts.length === initBefore && puts.length === putsBefore;
      allowSecond = true;
      const resumePutStart = puts.length;
      await p.evaluate(id => window.fixture.resume(id), requestId);
      await p.waitForFunction(() => window.fixture.outcome() !== null, { timeout: 15000 });
      const outcome = await p.evaluate(() => window.fixture.outcome());
      const finalRows = await p.evaluate(() => window.fixture.rows());
      const result = {
        viewport, features, acknowledgedBeforeReload: before[0].completed.length,
        acknowledgedAfterReload: after[0].completed.length,
        ownerIsolation: otherPending.length === 0 && crossOwner.kind === 'file',
        changedFileRejected: mismatch.kind === 'file', noWritesForRejectedResume,
        resumeParts: puts.slice(resumePutStart).map(v => v.part),
        firstPartSentOnce: puts.filter(v => v.part === 1).length === 1,
        sameInitializationIdentity: new Set(starts).size === 1,
        exactPartSizes: puts.every(v => v.bytes === (v.part === 1 ? 16777216 : 32)),
        noStorageCookies: puts.every(v => !v.cookie),
        finalState: outcome.state, finalAckCount: finalRows[0].completed.length,
        checkpointHasNoURLsOrBlobs: !JSON.stringify(finalRows).includes('https://') && finalRows[0].completed.every(v => /^[a-f0-9]{64}$/.test(v.sha256)),
        unexpectedRequests: unexpected, pageErrors: errors
      };
      result.passed = Object.values(features).every(Boolean) && result.acknowledgedBeforeReload === 1 && result.acknowledgedAfterReload === 1 && result.ownerIsolation && result.changedFileRejected && result.noWritesForRejectedResume && JSON.stringify(result.resumeParts) === '[2]' && result.firstPartSentOnce && result.sameInitializationIdentity && result.exactPartSizes && result.noStorageCookies && result.finalState === 'parts_uploaded' && result.finalAckCount === 2 && result.checkpointHasNoURLsOrBlobs && unexpected.length === 0 && errors.length === 0;
      results.push(result);
      if (!result.passed) break;
    } finally { await context.close(); }
  }
  return { passed: results.length === 2 && results.every(r => r.passed), realCloudRequests: 0, syntheticBytesPerFile: 16777248, results };
}
