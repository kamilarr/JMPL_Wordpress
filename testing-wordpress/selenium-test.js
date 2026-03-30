const { Builder, By, until, Key } = require('selenium-webdriver');

const CONFIG = {
  baseUrl: 'http://localhost/wordpress',
  username: 'admin',
  password: 'adminWordpress@123!!',
};

const SELECTORS = {
  title: By.css('.editor-post-title__input, .wp-block-post-title, h1[aria-label="Add title"]'),
  publishToggle: By.css('.editor-post-publish-panel__toggle, .editor-post-publish-button__button'),
  publishConfirm: By.css('.editor-post-publish-panel__header button.editor-post-publish-button, .editor-post-publish-button'),
  successNotice: By.css('.components-snackbar, .post-publish-panel__postpublish-buttons'),
  userMenu: By.id('wp-admin-bar-my-account'),
  logoutLink: By.id('wp-admin-bar-logout')
};

let results = [];
let totalStart = Date.now();

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function handleIframe(driver) {
  await sleep(1500);
  const iframes = await driver.findElements(By.css('iframe[name="editor-canvas"]'));
  if (iframes.length > 0) {
    await driver.switchTo().frame(iframes[0]);
    return true;
  }
  return false;
}

async function runTask(tcId, name, taskFn) {
  const start = Date.now();
  try {
    await taskFn();
    const duration = ((Date.now() - start) / 1000).toFixed(2);
    results.push({ tcId, name, status: 'PASS', duration: `${duration}s` });
  } catch (e) {
    const duration = ((Date.now() - start) / 1000).toFixed(2);
    results.push({ tcId, name, status: 'FAIL', duration: `${duration}s`, error: e.message.substring(0, 50) });
    throw e; // menghentikan eksekusi jika langkah krusial gagal
  }
}

(async function run() {
  const driver = await new Builder().forBrowser('chrome').build();
  
  try {
    console.log('\nEXECUTING TEST SUITE...');

    // 1. LOGIN
    await runTask('TC-01', 'Authentication', async () => {
      await driver.get(`${CONFIG.baseUrl}/wp-login.php`);
      await driver.findElement(By.id('user_login')).sendKeys(CONFIG.username);
      await driver.findElement(By.id('user_pass')).sendKeys(CONFIG.password);
      await driver.findElement(By.id('wp-submit')).click();
      await driver.wait(until.elementLocated(By.id('wpadminbar')), 10000);
    });

    // 2. CREATE
    await runTask('TC-02', 'Create Post', async () => {
      await driver.get(`${CONFIG.baseUrl}/wp-admin/post-new.php`);
      await driver.wait(until.elementLocated(By.css('.interface-interface-skeleton')), 15000);
      const isIframe = await handleIframe(driver);
      const titleEl = await driver.wait(until.elementLocated(SELECTORS.title), 10000);
      await driver.executeScript("arguments[0].innerText = 'Performance Test Post'", titleEl);
      await titleEl.sendKeys(Key.SPACE, Key.BACK_SPACE);
      if (isIframe) await driver.switchTo().defaultContent();
      await driver.findElement(SELECTORS.publishToggle).click();
      const confirmBtn = await driver.wait(until.elementLocated(SELECTORS.publishConfirm), 10000);
      await confirmBtn.click();
      await driver.wait(until.elementLocated(SELECTORS.successNotice), 10000);
    });

    // 3. UPDATE
    await runTask('TC-03', 'Update Post', async () => {
      await driver.get(`${CONFIG.baseUrl}/wp-admin/edit.php`);
      const row = await driver.wait(until.elementLocated(By.xpath("//a[text()='Performance Test Post']")), 10000);
      await driver.actions().move({origin: row}).perform();
      await driver.findElement(By.css('.edit a')).click();
      await driver.wait(until.elementLocated(By.css('.interface-interface-skeleton')), 15000);
      const isIframeUpd = await handleIframe(driver);
      const titleUpd = await driver.wait(until.elementLocated(SELECTORS.title), 10000);
      await titleUpd.sendKeys(' - UPDATED');
      if (isIframeUpd) await driver.switchTo().defaultContent();
      await driver.findElement(By.css('.editor-post-publish-button')).click();
      await driver.wait(until.elementLocated(By.css('.components-snackbar')), 10000);
    });

    // 4. DELETE
    await runTask('TC-04', 'Delete Post', async () => {
      await driver.get(`${CONFIG.baseUrl}/wp-admin/edit.php`);
      const updRow = await driver.wait(until.elementLocated(By.xpath("//a[contains(text(), 'UPDATED')]")), 10000);
      await driver.actions().move({origin: updRow}).perform();
      await driver.findElement(By.css('.submitdelete')).click();
      await driver.wait(until.elementLocated(By.id('message')), 10000);
    });

    // 5. LOGOUT
    await runTask('TC-05', 'System Logout', async () => {
      await driver.get(`${CONFIG.baseUrl}/wp-admin/`);
      const userMenu = await driver.wait(until.elementLocated(SELECTORS.userMenu), 10000);
      await driver.actions().move({origin: userMenu}).perform();
      const logoutBtn = await driver.wait(until.elementLocated(SELECTORS.logoutLink), 5000);
      await logoutBtn.click();
      await driver.wait(until.elementLocated(By.id('login')), 10000);
    });

  } catch (e) {
    // Error ditangani oleh runTask
  } finally {
    const totalDuration = ((Date.now() - totalStart) / 1000).toFixed(2);
    
    console.log('\n' + '='.repeat(65));
    console.log('ID     | TASK                 | STATUS | TIME   | REMARK');
    console.log('-'.repeat(65));
    
    results.forEach(r => {
      const remark = r.error ? r.error : '-';
      console.log(
        `${r.tcId.padEnd(6)} | ` +
        `${r.name.padEnd(20)} | ` +
        `${r.status.padEnd(6)} | ` +
        `${r.duration.padEnd(6)} | ` +
        `${remark}`
      );
    });

    console.log('-'.repeat(65));
    console.log(`TOTAL EXECUTION TIME: ${totalDuration}s`);
    console.log('='.repeat(65) + '\n');
    
    await driver.quit();
  }
})();
