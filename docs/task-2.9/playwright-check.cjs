async page => {
  const results = [];
  for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto('file:///media/dlaminimongi/Storage/devs/clipverti/docs/task-2.9/token-preview.html?theme=' + theme);
    await page.waitForFunction(() => document.getElementById('receipt').textContent.startsWith('{'));
    const result = JSON.parse(await page.locator('#receipt').textContent());
    if (!result.passed || result.width !== width || result.theme !== theme) throw Error('Token rendering failed: ' + JSON.stringify(result));
    await page.screenshot({ path: '/media/dlaminimongi/Storage/devs/clipverti/docs/task-2.9/' + width + '-' + theme + '.png', fullPage: true });
    results.push(result);
  }
  return { passed: true, runner: 'Playwright CLI', results, scope: 'Local compiled CSS/token preview; no authenticated or hosted actions' };
}
