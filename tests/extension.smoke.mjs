import { createServer } from "node:http";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, expect } from "@playwright/test";

const projectRoot = resolve(import.meta.dirname, "..");
const extensionPath = join(projectRoot, "dist");
const artifactsPath = process.env.TAB_VAULT_ARTIFACTS ?? join(projectRoot, "artifacts");
const profilePath = join(
  tmpdir(),
  `tab-vault-smoke-${Date.now().toString(36)}`,
);

const server = createServer((request, response) => {
  if (request.url?.startsWith("/spa-title")) {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(`
      <title>dorado_fe</title>
      <main>Loading application</main>
      <script>
        setTimeout(() => {
          document.title = "实例运维 - Dorado";
        }, 1000);
      </script>
    `);
    return;
  }
  if (request.url?.startsWith("/delayed-title")) {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.write("<title>正在加载</title><main>Loading</main>");
    setTimeout(() => {
      response.end(
        '<script>document.title = "最终治理报告";</script><h1>Done</h1>',
      );
    }, 2_000);
    return;
  }
  const title = request.url?.includes("utm_title=generic")
    ? "飞书云文档"
    : request.url?.startsWith("/delete")
    ? "待删除页面"
    : request.url?.startsWith("/new")
      ? "数据治理工作台"
      : "治理任务校验 SQL";
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(`
    <title>${title}</title>
    <main>
      <h1>${title}</h1>
      <p>${request.url}</p>
    </main>
  `);
});

await new Promise((resolveServer) =>
  server.listen(4178, "127.0.0.1", resolveServer),
);
await mkdir(artifactsPath, { recursive: true });

async function expectVisibleIconGeometry(page, checkpoint) {
  const issues = await page.evaluate(() => {
    const tolerance = 1;
    const isVisible = (element) =>
      element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility !== "hidden";
    const issues = [];

    for (const button of document.querySelectorAll("button")) {
      if (!isVisible(button)) {
        continue;
      }
      const buttonRect = button.getBoundingClientRect();
      const icons = [...button.querySelectorAll("svg")].filter(isVisible);
      if (
        !button.closest(".navigation-rail") &&
        (button.scrollWidth > button.clientWidth + tolerance ||
          button.scrollHeight > button.clientHeight + tolerance)
      ) {
        issues.push(`${button.ariaLabel || button.className}: content overflow`);
      }
      if (
        button.matches(".icon-button, .navigation-rail button, .color-swatch") &&
        !button.getAttribute("aria-label")
      ) {
        issues.push(`${button.className}: missing accessible label`);
      }
      for (const icon of icons) {
        const iconRect = icon.getBoundingClientRect();
        if (
          iconRect.left < buttonRect.left - tolerance ||
          iconRect.right > buttonRect.right + tolerance ||
          iconRect.top < buttonRect.top - tolerance ||
          iconRect.bottom > buttonRect.bottom + tolerance
        ) {
          issues.push(`${button.ariaLabel || button.className}: icon outside`);
        }
        if (
          Math.abs(
            iconRect.top +
              iconRect.height / 2 -
              (buttonRect.top + buttonRect.height / 2),
          ) > tolerance
        ) {
          issues.push(`${button.ariaLabel || button.className}: icon vertical`);
        }
      }

      if (
        icons.length === 1 &&
        button.matches(
          ".icon-button, .navigation-rail button, .color-swatch",
        )
      ) {
        const iconRect = icons[0].getBoundingClientRect();
        if (
          Math.abs(
            iconRect.left +
              iconRect.width / 2 -
              (buttonRect.left + buttonRect.width / 2),
          ) > tolerance
        ) {
          issues.push(`${button.ariaLabel || button.className}: icon horizontal`);
        }
      }
    }

    for (const toggle of document.querySelectorAll(".toggle")) {
      if (!isVisible(toggle)) {
        continue;
      }
      const toggleTolerance = 0.01;
      const knob = toggle.querySelector(":scope > span");
      const toggleRect = toggle.getBoundingClientRect();
      const knobRect = knob?.getBoundingClientRect();
      if (
        !knobRect ||
        Math.abs(toggleRect.width - 36) > toggleTolerance ||
        Math.abs(toggleRect.height - 20) > toggleTolerance ||
        Math.abs(knobRect.width - 16) > toggleTolerance ||
        Math.abs(knobRect.height - 16) > toggleTolerance ||
        knobRect.left < toggleRect.left - toggleTolerance ||
        knobRect.right > toggleRect.right + toggleTolerance ||
        knobRect.top < toggleRect.top - toggleTolerance ||
        knobRect.bottom > toggleRect.bottom + toggleTolerance ||
        Math.abs(
          knobRect.top +
            knobRect.height / 2 -
            (toggleRect.top + toggleRect.height / 2),
        ) > toggleTolerance ||
        Math.abs(
          (toggle.getAttribute("aria-checked") === "true"
            ? toggleRect.right - knobRect.right
            : knobRect.left - toggleRect.left) - 2,
        ) > toggleTolerance
      ) {
        issues.push(`${toggle.ariaLabel || "toggle"}: invalid knob`);
      }
    }

    return issues;
  });

  expect(issues, `${checkpoint} icon geometry`).toEqual([]);
}

async function expectNoViewportDrift(page, checkpoint) {
  const offsets = await page.evaluate(() => ({
    windowX: window.scrollX,
    documentX: document.documentElement.scrollLeft,
    bodyX: document.body.scrollLeft,
  }));
  expect(offsets, `${checkpoint} viewport drift`).toEqual({
    windowX: 0,
    documentX: 0,
    bodyX: 0,
  });
}

let context;
try {
  context = await chromium.launchPersistentContext(profilePath, {
    channel: "chromium",
    headless: true,
    locale: "zh-CN",
    viewport: { width: 480, height: 780 },
    env: {
      ...process.env,
      HOME: profilePath,
    },
    args: [
      "--disable-breakpad",
      "--disable-crashpad",
      "--disable-crash-reporter",
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  let serviceWorker = context
    .serviceWorkers()
    .find((worker) => worker.url().startsWith("chrome-extension://"));
  serviceWorker ??= await context.waitForEvent("serviceworker", {
    predicate: (worker) => worker.url().startsWith("chrome-extension://"),
    timeout: 15_000,
  });
  const extensionId = new URL(serviceWorker.url()).host;

  const sourcePage = await context.newPage();
  await sourcePage.goto(
    "http://127.0.0.1:4178/report?id=42&utm_source=smoke",
  );
  await expect(sourcePage).toHaveTitle("治理任务校验 SQL");
  const exactDuplicatePage = await context.newPage();
  await exactDuplicatePage.goto(sourcePage.url());
  const duplicatePage = await context.newPage();
  await duplicatePage.goto(
    "http://127.0.0.1:4178/report?id=42&utm_source=duplicate",
  );
  const sourceTabId = await serviceWorker.evaluate(async (url) => {
    const tabs = await chrome.tabs.query({});
    return tabs.find((tab) => tab.url === url)?.id;
  }, sourcePage.url());
  if (sourceTabId === undefined) {
    throw new Error("Source tab not found for duplicate cleanup");
  }
  await serviceWorker.evaluate(
    async (tabId) => chrome.tabs.group({ tabIds: [tabId] }),
    sourceTabId,
  );

  const panel = await context.newPage();
  const runtimeErrors = [];
  panel.on("pageerror", (error) => runtimeErrors.push(error.message));
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  await expect(panel.getByText("标签资产库", { exact: true })).toBeVisible();
  await expect(panel.locator(".resource-row")).toHaveCount(0);
  await expect(
    panel.locator(
      '.navigation-rail button.is-active[aria-label="置顶"]',
    ),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "pinned-empty.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "empty pinned view");

  await panel.getByLabel("搜索资源").fill("任务校验");
  await expect(panel.getByText("治理任务校验 SQL", { exact: true })).toBeVisible(
    { timeout: 10_000 },
  );
  await expect(panel.locator(".resource-row")).toHaveCount(1);
  await expect(panel.getByText("重复 3", { exact: true })).toBeVisible();
  await expect(panel.getByLabel("资源排序")).toBeVisible();
  await panel.setViewportSize({ width: 380, height: 780 });
  await expectVisibleIconGeometry(panel, "duplicate cleanup");
  await panel.screenshot({
    path: join(artifactsPath, "duplicate-cleanup.png"),
    fullPage: true,
  });
  await panel.setViewportSize({ width: 480, height: 780 });
  panel.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("跟踪参数");
    await dialog.accept();
  });
  await panel
    .getByRole("button", { name: "关闭多余标签", exact: true })
    .click();
  await expect.poll(() => exactDuplicatePage.isClosed()).toBe(true);
  await expect.poll(() => duplicatePage.isClosed()).toBe(true);
  expect(sourcePage.isClosed()).toBe(false);
  await expect(panel.getByText("重复 3", { exact: true })).toHaveCount(0);
  await expect(panel.getByText("已关闭 2 个多余标签")).toBeVisible();
  await panel
    .getByRole("button", { name: "清除搜索", exact: true })
    .click();
  await expect(panel.locator(".resource-row")).toHaveCount(0);
  await panel
    .locator(".navigation-rail")
    .getByLabel("永久分组", { exact: true })
    .click();
  await expect(panel.locator(".group-overview")).toBeVisible();
  await expect(
    panel.locator(".group-overview").getByText("暂无永久分组", { exact: true }),
  ).toBeVisible();

  await panel
    .locator(".navigation-rail")
    .getByLabel("全部资源", { exact: true })
    .click();
  await expect(panel.locator(".resource-row")).toHaveCount(1);
  await panel
    .getByRole("button", { name: "置顶资源", exact: true })
    .click();
  await expect(
    panel.getByRole("button", { name: "取消置顶", exact: true }),
  ).toBeVisible();
  await panel.reload();
  await expect(
    panel.locator('.navigation-rail button.is-active[aria-label="置顶"]'),
  ).toBeVisible();
  await expect(panel.locator(".resource-row.is-pinned")).toHaveCount(1);
  await expect(panel.getByText("治理任务校验 SQL", { exact: true })).toBeVisible();
  await panel
    .locator(".navigation-rail")
    .getByLabel("永久分组", { exact: true })
    .click();
  await expect(panel.locator(".group-overview")).toBeVisible();

  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "新建永久分组", exact: true })
    .click();
  await expect(panel.locator(".color-swatch")).toHaveCount(24);
  for (const colorName of ["水绿色", "黄色", "棕色", "淡紫色"]) {
    await expect(panel.getByLabel(`选择${colorName}`)).toBeVisible();
  }
  await panel.screenshot({
    path: join(artifactsPath, "color-picker.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "color picker");
  await panel.getByLabel("分组名称").fill("数据治理");
  await panel.getByLabel("选择橙色").click();
  await panel.getByRole("button", { name: "创建分组" }).click();
  await panel
    .getByRole("button", { name: "展开导航", exact: true })
    .click();
  await panel
    .locator(".navigation")
    .getByRole("button", { name: "编辑 数据治理", exact: true })
    .click();
  await panel.getByLabel("分组名称").fill("治理资料");
  await panel.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    panel.locator(".group-overview").getByText("治理资料", { exact: true }),
  ).toBeVisible();

  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "新建永久分组", exact: true })
    .click();
  await panel.getByLabel("分组名称").fill("待处理");
  await panel.getByLabel("选择深蓝色").click();
  await panel.getByRole("button", { name: "创建分组" }).click();
  await expect(
    panel.locator(".group-overview").getByText("待处理", { exact: true }),
  ).toBeVisible();

  await panel.getByRole("button", { name: /规则中心/ }).click();
  await panel.getByRole("button", { name: "新建规则" }).click();
  await panel.getByLabel("规则名称").fill("本地治理页面");
  await panel.getByLabel("加入分组").selectOption({ label: "治理资料" });
  await panel.getByLabel("域名").fill("127.0.0.1");
  await panel.getByRole("button", { name: "保存规则" }).click();
  await expect(panel.getByText("本地治理页面", { exact: true })).toBeVisible();
  await panel
    .locator(".modal")
    .getByRole("button", { name: "关闭", exact: true })
    .click();
  await panel
    .getByRole("button", { name: "收起导航", exact: true })
    .click();
  await panel.waitForTimeout(220);
  await expectNoViewportDrift(panel, "collapsed navigation");

  const newPage = await context.newPage();
  await newPage.goto("http://127.0.0.1:4178/new?id=99");
  await expect(newPage).toHaveTitle("数据治理工作台");
  await expect(
    panel.locator("main").getByText("数据治理工作台", { exact: true }),
  ).toBeVisible({ timeout: 10_000 });
  await panel
    .locator(".navigation-rail")
    .getByLabel("全部资源", { exact: true })
    .click();
  await expect(panel.locator(".resource-row").first()).toContainText(
    "数据治理工作台",
  );
  const unpinnedRecentRow = panel
    .locator(".resource-row")
    .filter({ hasText: "数据治理工作台" });
  await expect(unpinnedRecentRow).not.toHaveClass(/is-pinned/);
  await unpinnedRecentRow
    .getByRole("button", { name: "置顶资源", exact: true })
    .click();
  await panel
    .locator(".navigation-rail")
    .getByLabel("置顶", { exact: true })
    .click();
  await expect(panel.locator(".resource-row.is-pinned")).toHaveCount(2);
  const firstPinnedRow = panel.locator(".resource-row.is-pinned").filter({
    hasText: "治理任务校验 SQL",
  });
  const secondPinnedRow = panel.locator(".resource-row.is-pinned").filter({
    hasText: "数据治理工作台",
  });
  await expect(firstPinnedRow).toHaveAttribute("draggable", "true");
  await secondPinnedRow.dragTo(firstPinnedRow);
  await expect(panel.locator(".resource-row.is-pinned").first()).toContainText(
    "数据治理工作台",
  );
  await panel
    .locator(".navigation-rail")
    .getByLabel("永久分组", { exact: true })
    .click();
  await panel.screenshot({
    path: join(artifactsPath, "group-overview.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "group overview");
  const governanceRailButton = panel
    .locator(".navigation-rail")
    .getByRole("button", { name: "治理资料", exact: true });
  await governanceRailButton.hover();
  await expect(governanceRailButton.locator(".rail-tooltip")).toBeVisible();
  await expect(governanceRailButton.locator(".rail-tooltip")).toHaveText(
    "治理资料",
  );
  await panel.screenshot({
    path: join(artifactsPath, "sidepanel-rail-tooltip.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "navigation rail tooltip");
  await governanceRailButton.click();
  await expect(governanceRailButton).toHaveAttribute("aria-current", "page");
  await expect(panel.locator(".resource-row")).toHaveCount(2);
  await panel
    .locator(".navigation-rail")
    .getByLabel("永久分组", { exact: true })
    .click();
  await expect(panel.locator(".group-overview")).toBeVisible();

  const groupOverview = panel.locator(".group-overview");
  const governanceHoverGroup = groupOverview
    .locator(".collection-accordion")
    .filter({ hasText: "治理资料" });
  await governanceHoverGroup.locator(".collection-accordion-header").hover();
  await panel.waitForTimeout(160);
  const hoverTransform = await governanceHoverGroup
    .locator(".collection-accordion-header")
    .evaluate((element) => getComputedStyle(element).transform);
  expect(hoverTransform).not.toBe("none");
  await panel.screenshot({
    path: join(artifactsPath, "group-hover-feedback.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "group hover state");
  const groupOverviewList = groupOverview.locator(".group-overview-list");
  await expect(groupOverviewList).toHaveCSS("scrollbar-gutter", "stable");
  await panel.setViewportSize({ width: 480, height: 280 });
  if (
    !(await governanceHoverGroup.getAttribute("class"))?.includes(
      "is-expanded",
    )
  ) {
    await governanceHoverGroup
      .locator(".collection-accordion-toggle")
      .click();
  }
  await panel.waitForTimeout(180);
  expect(
    await groupOverviewList.evaluate(
      (list) => list.scrollHeight > list.clientHeight,
    ),
  ).toBe(true);
  const expandedGroupWidth = (
    await governanceHoverGroup
      .locator(".collection-accordion-header")
      .boundingBox()
  )?.width;
  await governanceHoverGroup
    .locator(".collection-accordion-toggle")
    .click();
  await panel.waitForTimeout(180);
  expect(
    await groupOverviewList.evaluate(
      (list) => list.scrollHeight > list.clientHeight,
    ),
  ).toBe(false);
  const collapsedGroupWidth = (
    await governanceHoverGroup
      .locator(".collection-accordion-header")
      .boundingBox()
  )?.width;
  expect(Math.abs((expandedGroupWidth ?? 0) - (collapsedGroupWidth ?? 0))).toBe(
    0,
  );
  await governanceHoverGroup
    .locator(".collection-accordion-toggle")
    .click();
  await panel.waitForTimeout(180);
  await panel.setViewportSize({ width: 480, height: 780 });
  await groupOverview.getByLabel("分组排序").selectOption("count");
  await expect(
    groupOverview.locator(".collection-accordion").first(),
  ).toContainText("治理资料");
  await groupOverview.getByLabel("分组排序").selectOption("manual");
  const governanceGroup = groupOverview
    .locator(".collection-accordion")
    .filter({ hasText: "治理资料" });
  const pendingGroup = groupOverview
    .locator(".collection-accordion")
    .filter({ hasText: "待处理" });
  await expect(pendingGroup).toHaveAttribute("draggable", "true");
  await pendingGroup.dragTo(governanceGroup);
  await expect(
    groupOverview.locator(".collection-accordion").first(),
  ).toContainText("待处理");

  const governanceNewResource = governanceGroup
    .locator(".collection-resource-row")
    .filter({ hasText: "数据治理工作台" });
  await governanceNewResource
    .getByRole("button", { name: "移动或移除页面", exact: true })
    .click();
  await panel.getByRole("button", { name: "移动到待处理" }).click();
  await pendingGroup.locator(".collection-accordion-toggle").click();
  const pendingResource = pendingGroup
    .locator(".collection-resource-row")
    .filter({ hasText: "数据治理工作台" });
  await expect(pendingResource).toBeVisible();
  await pendingResource
    .getByRole("button", { name: "移动或移除页面", exact: true })
    .click();
  await panel.getByRole("button", { name: "从待处理移除" }).click();

  await groupOverview
    .locator(".collection-accordion")
    .filter({ hasText: "治理资料" })
    .getByRole("button", { name: "查看全部" })
    .click();
  await expect(panel.locator(".resource-row")).toHaveCount(1);

  const resourceRow = panel
    .locator(".resource-row")
    .filter({ hasText: "治理任务校验 SQL" });
  await expect(resourceRow.getByText("治理资料", { exact: true })).toBeVisible();
  const compactResourceBox = await resourceRow.boundingBox();
  expect(compactResourceBox?.height).toBeLessThanOrEqual(80);
  const manageResourceButton = resourceRow.getByRole("button", {
    name: "移动或移除页面",
    exact: true,
  });
  expect(await manageResourceButton.getAttribute("title")).toBeNull();
  const quickTooltipStartedAt = Date.now();
  await manageResourceButton.hover();
  await expect(
    panel.locator(".quick-tooltip").filter({
      hasText: "移动或移除页面",
    }),
  ).toBeVisible({ timeout: 1_000 });
  const quickTooltipElapsedMs = Date.now() - quickTooltipStartedAt;
  expect(quickTooltipElapsedMs).toBeLessThan(300);
  await panel.screenshot({
    path: join(artifactsPath, "quick-icon-tooltip.png"),
    fullPage: true,
  });
  await panel.locator(".list-header").hover();
  await expect(panel.locator(".quick-tooltip")).toBeHidden();

  await resourceRow
    .getByRole("button", { name: "归档并关闭", exact: true })
    .click();
  await expect(resourceRow.getByText("已归档", { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect(resourceRow.locator(".status-virtual")).toHaveAttribute(
    "title",
    "浏览器标签已关闭，记录保留在资产库中，可重新打开",
  );
  await resourceRow
    .getByRole("button", { name: "打开页面", exact: true })
    .click();
  await expect(resourceRow.getByText("已打开", { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  await expect
    .poll(
      () =>
        context
          .pages()
          .find((page) => page.url().includes("/report?id=42"))
          ?.url() ?? "",
    )
    .toContain("/report?id=42");
  const refreshedPage = context
    .pages()
    .find((page) => page.url().includes("/report?id=42"));
  if (!refreshedPage) {
    throw new Error("Restored report tab not found");
  }
  await refreshedPage.goto(
    "http://127.0.0.1:4178/report?id=42&utm_title=generic",
  );
  await expect(refreshedPage).toHaveTitle("飞书云文档");
  await panel.evaluate(async () => {
    await chrome.runtime.sendMessage({ type: "REFRESH_TABS" });
  });
  await expect
    .poll(() =>
      panel.evaluate(async () => {
        const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
        const resource = response.data.resources.find((item) =>
          item.originalUrl.includes("/report?id=42"),
        );
        return {
          latestTitle: resource?.title,
          savedTitle: resource?.savedTitle,
        };
      }),
    )
    .toEqual({
      latestTitle: "飞书云文档",
      savedTitle: "治理任务校验 SQL",
    });
  await expect(
    resourceRow.getByText("治理任务校验 SQL", { exact: true }),
  ).toBeVisible();
  await expect(
    resourceRow.getByText("飞书云文档", { exact: true }),
  ).toHaveCount(0);

  await resourceRow
    .getByRole("button", { name: "编辑已保存页面", exact: true })
    .click();
  await expect(panel.getByLabel("保存地址")).toBeDisabled();
  await expect(
    panel.getByText(
      "修改地址前需先归档或关闭该页面的全部实例。",
      { exact: true },
    ),
  ).toBeVisible();
  await panel.getByLabel("页面名称").fill("治理 SQL · 自定义");
  await panel.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    panel.locator("main").getByText("治理 SQL · 自定义", { exact: true }),
  ).toBeVisible();
  await refreshedPage?.reload();
  await expect(
    panel.locator("main").getByText("治理 SQL · 自定义", { exact: true }),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "compact-resource-card.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "compact resource card");

  await panel
    .locator(".navigation-rail")
    .getByLabel("永久分组", { exact: true })
    .click();
  await panel.getByLabel("搜索资源").fill("自定义");
  await expect(panel.locator(".resource-row")).toHaveCount(1);
  await expect(
    panel.locator(".resource-row").getByText("治理 SQL · 自定义", {
      exact: true,
    }),
  ).toBeVisible();
  await panel.getByLabel("搜索资源").fill("127.0.0.1");
  await expect(panel.locator(".resource-row")).toHaveCount(2);
  await expect(panel.locator(".resource-row").first()).toContainText(
    "治理 SQL · 自定义",
  );
  await panel
    .getByRole("button", { name: "清除搜索", exact: true })
    .click();
  await expect(panel.locator(".group-overview")).toBeVisible();

  await panel
    .getByRole("button", { name: "保存当前快照", exact: true })
    .click();
  await expect(panel.getByText("当前会话已保存", { exact: true })).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "sidepanel-smoke.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "side panel default");

  const extraGroupNames = Array.from(
    { length: 6 },
    (_, index) => `补充分组 ${index + 1}`,
  );
  await panel.evaluate(async (groupNames) => {
    for (const name of groupNames) {
      const response = await chrome.runtime.sendMessage({
        type: "CREATE_COLLECTION",
        name,
        color: "gray",
      });
      if (!response?.ok) {
        throw new Error(response?.error || `Unable to create ${name}`);
      }
    }
  }, extraGroupNames);
  const moreGroupsButton = panel
    .locator(".navigation-rail")
    .getByRole("button", { name: "还有 1 个分组", exact: true });
  await expect(moreGroupsButton).toBeVisible();
  await moreGroupsButton.click();
  await expect(panel.locator(".navigation")).toHaveClass(/is-open/);
  await expect(panel.locator(".navigation")).toContainText("补充分组 6");
  await panel
    .getByRole("button", { name: "收起导航", exact: true })
    .click();

  await panel.setViewportSize({ width: 760, height: 780 });
  await expect(panel.locator(".navigation-rail")).toBeVisible();
  const compactRailBox = await panel.locator(".navigation-rail").boundingBox();
  expect(compactRailBox?.width).toBe(42);
  await panel.screenshot({
    path: join(artifactsPath, "sidepanel-rail.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "compact navigation rail");
  const collapsedContentBox = await panel.locator(".content").boundingBox();
  await panel
    .getByRole("button", { name: "展开导航", exact: true })
    .click();
  await expect(panel.locator(".navigation")).toBeVisible();
  await panel.waitForTimeout(200);
  const expandedContentBox = await panel.locator(".content").boundingBox();
  expect(expandedContentBox?.width).toBe(collapsedContentBox?.width);
  const hasHorizontalOverflow = await panel.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
  await panel.screenshot({
    path: join(artifactsPath, "sidepanel-wide.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "expanded navigation");

  const browserPanelSide = await panel.evaluate(async () => {
    if (!chrome.sidePanel.getLayout) {
      return "right";
    }
    return (await chrome.sidePanel.getLayout()).side;
  });
  await panel
    .getByRole("button", { name: "设置", exact: true })
    .click();
  await expect(panel.getByText("图标导航轨道位置")).toHaveCount(0);
  await expect(panel.getByText("浏览器侧边栏", { exact: true })).toBeVisible();
  await expect(panel.getByText("隐私与数据", { exact: true })).toBeVisible();
  await expect(
    panel.getByText(
      "标签 URL、标题、访问时间和分组仅保存在当前浏览器中，不会对外传输。",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "查看隐私政策" }),
  ).toBeVisible();
  await expect(
    panel.getByText("关于标签资产库", { exact: true }),
  ).toBeVisible();
  const aboutPagePromise = context.waitForEvent("page");
  await panel.getByRole("button", { name: "查看产品介绍" }).click();
  const aboutPage = await aboutPagePromise;
  await aboutPage.waitForLoadState();
  expect(aboutPage.url()).toBe(
    `chrome-extension://${extensionId}/about.html`,
  );
  await expect(
    aboutPage.getByRole("heading", { name: "标签资产库" }),
  ).toBeVisible();
  await expect(aboutPage.locator(".spotlight-card")).toHaveCount(2);
  await expect(aboutPage.locator(".capability-row")).toHaveCount(8);
  await expect(
    aboutPage.locator(".spotlight-card").filter({ hasText: "置顶" }),
  ).toBeVisible();
  await expect(
    aboutPage.locator(".spotlight-card").filter({ hasText: "恢复中心" }),
  ).toBeVisible();
  await expect(aboutPage.getByRole("link", { name: "访问官网" })).toHaveAttribute(
    "href",
    "https://tidr.dev/xxx",
  );
  expect(
    await aboutPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  await aboutPage.screenshot({
    path: join(artifactsPath, "about-page.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(aboutPage, "packaged about page");
  await aboutPage.close();
  await panel
    .getByRole("button", { name: "关闭", exact: true })
    .press("Escape");
  await expect(panel.locator(".modal")).toHaveCount(0);
  await panel
    .getByRole("button", { name: "收起导航", exact: true })
    .click();
  await expect(panel.locator(".navigation")).not.toHaveClass(/is-open/);
  await panel.waitForTimeout(220);
  await panel.setViewportSize({ width: 380, height: 780 });
  const compactRailAtBrowserSide = await panel
    .locator(".navigation-rail")
    .boundingBox();
  expect(compactRailAtBrowserSide?.width).toBe(42);
  if (browserPanelSide === "right") {
    expect(compactRailAtBrowserSide?.x).toBeGreaterThan(330);
  } else {
    expect(compactRailAtBrowserSide?.x).toBeLessThan(1);
  }
  const compactHasHorizontalOverflow = await panel.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(compactHasHorizontalOverflow).toBe(false);
  await panel.screenshot({
    path: join(artifactsPath, "sidepanel-compact-browser-side.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "browser-side compact panel");

  await serviceWorker.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (
        tab.id !== undefined &&
        (tab.url?.startsWith("http://") || tab.url?.startsWith("https://"))
      ) {
        await chrome.tabs.update(tab.id, { pinned: true });
      }
    }
  });
  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "批量休眠标签", exact: true })
    .click();
  await expect(panel.getByText("选择休眠级别", { exact: true })).toBeVisible();
  await expect(panel.getByText("第 1 级 · 推荐", { exact: true })).toBeVisible();
  await expect(
    panel.getByText("第 2 级 · 扩大范围", { exact: true }),
  ).toBeVisible();
  await expect(panel.getByText("第 3 级 · 增强", { exact: true })).toBeVisible();
  await expect(
    panel.getByText("第 4 级 · 深度休眠", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "休眠当前窗口其他标签" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "休眠所有窗口可休眠标签" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "强力休眠所有后台标签" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "深度休眠所有可操作网页标签" }),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "batch-sleep-dialog.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "batch sleep dialog");
  await panel
    .getByRole("button", { name: "休眠当前窗口其他标签" })
    .click();
  await expect(
    panel.getByText("当前窗口没有可休眠标签，可尝试第 2 级处理所有窗口。", {
      exact: true,
    }),
  ).toBeVisible({ timeout: 10_000 });
  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "批量休眠标签", exact: true })
    .click();
  await panel
    .getByRole("button", { name: "休眠所有窗口可休眠标签" })
    .click();
  await expect(
    panel.getByText("安全级别没有可休眠标签，可尝试第 3 级扩大覆盖。", {
      exact: true,
    }),
  ).toBeVisible();
  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "批量休眠标签", exact: true })
    .click();
  await panel
    .getByRole("button", { name: "强力休眠所有后台标签" })
    .click();
  await expect(panel.getByText("没有可休眠的标签", { exact: true })).toBeVisible();

  const singleDeepSleepPage = await context.newPage();
  await singleDeepSleepPage.goto(
    "http://127.0.0.1:4178/single-deep-sleep?id=100",
  );
  const singleDeepSleepOriginalUrl = singleDeepSleepPage.url();
  const singleDeepSleepTabId = await serviceWorker.evaluate(
    async (originalUrl) => {
      const tab = (await chrome.tabs.query({})).find(
        (candidate) => candidate.url === originalUrl,
      );
      if (tab?.id === undefined) {
        throw new Error("Single deep-sleep fixture tab not found");
      }
      await chrome.tabs.update(tab.id, { pinned: true });
      return tab.id;
    },
    singleDeepSleepOriginalUrl,
  );
  const singleDeepSleepResponse = await panel.evaluate(
    async (tabId) =>
      chrome.runtime.sendMessage({ type: "DEEP_SLEEP_TAB", tabId }),
    singleDeepSleepTabId,
  );
  expect(singleDeepSleepResponse.ok).toBe(true);
  expect(singleDeepSleepResponse.data).toBe(true);
  await expect
    .poll(() => singleDeepSleepPage.url())
    .toContain(`chrome-extension://${extensionId}/suspended.html`);
  await singleDeepSleepPage
    .getByRole("button", { name: "确认恢复" })
    .click();
  await expect
    .poll(() => singleDeepSleepPage.url(), { timeout: 10_000 })
    .toBe(singleDeepSleepOriginalUrl);
  await panel.bringToFront();

  const deepSleepPage = await context.newPage();
  await deepSleepPage.addInitScript(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
  });
  await deepSleepPage.goto("http://127.0.0.1:4178/deep-sleep?id=101");
  await expect(deepSleepPage).toHaveTitle("治理任务校验 SQL");
  const deepSleepOriginalUrl = deepSleepPage.url();
  await panel.bringToFront();
  const deepSleepTabId = await serviceWorker.evaluate(async (originalUrl) => {
    const tab = (await chrome.tabs.query({})).find(
      (candidate) => candidate.url === originalUrl,
    );
    if (tab?.id === undefined) {
      throw new Error("Deep-sleep fixture tab not found");
    }
    await chrome.tabs.update(tab.id, { pinned: true });
    return tab.id;
  }, deepSleepOriginalUrl);
  await serviceWorker.evaluate(async () => {
    const tabs = await chrome.tabs.query({});
    await Promise.all(
      tabs
        .filter(
          (tab) =>
            tab.id !== undefined && /^https?:/.test(tab.url ?? ""),
        )
        .map((tab) => chrome.tabs.update(tab.id, { pinned: true })),
    );
  });
  await panel.bringToFront();
  await panel
    .locator(".top-actions")
    .getByRole("button", { name: "批量休眠标签", exact: true })
    .click();
  await panel
    .getByRole("button", { name: "深度休眠所有可操作网页标签" })
    .click();
  await expect(
    panel.getByText("深度休眠前确认", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText(
      "活动页面会立即被替换；音频、加载任务、未提交表单和网页应用临时状态都会中断。",
      { exact: true },
    ),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "deep-sleep-warning.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "deep sleep warning");
  await panel
    .getByRole("button", { name: "确认并开始深度休眠" })
    .click();
  await expect(
    panel.getByText(/已深度休眠 \d+ 个标签；选中标签只会打开确认页/),
  ).toBeVisible({ timeout: 10_000 });
  await expect
    .poll(() => deepSleepPage.url())
    .toContain(`chrome-extension://${extensionId}/suspended.html`);
  await expect
    .poll(() =>
      deepSleepPage.locator("#page-favicon").getAttribute("data-source-url"),
    )
    .toContain(
      `/_favicon/?pageUrl=${encodeURIComponent(deepSleepOriginalUrl)}&size=32`,
    );
  await expect
    .poll(() =>
      deepSleepPage.locator("#page-favicon").getAttribute("data-dimmed"),
    )
    .toBe("true");
  await deepSleepPage.screenshot({
    path: join(artifactsPath, "deep-sleep-placeholder.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(deepSleepPage, "deep sleep placeholder");
  const deepSleepState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  const deepSleepInstance = deepSleepState.instances.find(
    (instance) =>
      instance.browserTabId === deepSleepTabId && instance.deepSleeping,
  );
  expect(deepSleepInstance).toBeTruthy();
  expect(deepSleepState.settings.deepSleepWarningAccepted).toBe(true);
  expect(deepSleepState.settings.deepSleepWarningVersion).toBe(3);

  const countCaptureEvents = () =>
    panel.evaluate(
      (eventType) =>
        new Promise((resolve, reject) => {
          const request = indexedDB.open("tab-vault");
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const query = request.result
              .transaction("events", "readonly")
              .objectStore("events")
              .index("type")
              .count(eventType);
            query.onsuccess = () => resolve(query.result);
            query.onerror = () => reject(query.error);
          };
        }),
      "TAB_CAPTURED",
    );
  const captureEventsBeforeSnapshot = await countCaptureEvents();
  await panel
    .getByRole("button", { name: "保存当前快照", exact: true })
    .click();
  await expect(panel.getByText("当前会话已保存", { exact: true })).toBeVisible();
  expect(await countCaptureEvents()).toBe(captureEventsBeforeSnapshot);
  const snapshotState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  expect(snapshotState.snapshots[0].tabs).toBeUndefined();
  expect(snapshotState.snapshots[0].tabCount).toBeGreaterThan(0);
  const storedSnapshot = await panel.evaluate(
    (snapshotId) =>
      new Promise((resolveSnapshot, rejectSnapshot) => {
        const request = indexedDB.open("tab-vault");
        request.onerror = () => rejectSnapshot(request.error);
        request.onsuccess = () => {
          const query = request.result
            .transaction("snapshots", "readonly")
            .objectStore("snapshots")
            .get(snapshotId);
          query.onerror = () => rejectSnapshot(query.error);
          query.onsuccess = () => resolveSnapshot(query.result);
        };
      }),
    snapshotState.snapshots[0].id,
  );
  expect(
    storedSnapshot.tabs.some(
      (tab) => tab.url === deepSleepOriginalUrl,
    ),
  ).toBe(true);
  const snapshotRestoreTarget = storedSnapshot.tabs.find((tab) =>
    tab.url.includes("/report?id=42"),
  );
  expect(snapshotRestoreTarget).toBeTruthy();
  const restoreTargetInstance = await panel.evaluate(
    async (resourceId) => {
      const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
      return response.data.instances.find(
        (instance) => instance.resourceId === resourceId,
      );
    },
    snapshotRestoreTarget.resourceId,
  );
  expect(restoreTargetInstance).toBeTruthy();
  await serviceWorker.evaluate(
    async (tabId) => chrome.tabs.remove(tabId),
    restoreTargetInstance.browserTabId,
  );
  await expect
    .poll(() =>
      panel.evaluate(async (resourceId) => {
        const response = await chrome.runtime.sendMessage({
          type: "GET_STATE",
        });
        return response.data.instances.some(
          (instance) => instance.resourceId === resourceId,
        );
      }, snapshotRestoreTarget.resourceId),
    )
    .toBe(false);
  const tabIdsBeforeSnapshotInspection = await serviceWorker.evaluate(
    async () =>
      (await chrome.tabs.query({}))
        .map((tab) => tab.id)
        .filter((tabId) => tabId !== undefined)
        .sort((left, right) => left - right),
  );
  await panel.bringToFront();
  await panel
    .getByRole("button", { name: "展开导航", exact: true })
    .click();
  await panel.getByRole("button", { name: /恢复中心/ }).click();
  await panel
    .getByRole("button", { name: "查看恢复清单", exact: true })
    .first()
    .click();
  await expect(
    panel.getByText(
      "恢复全部只会创建轻量休眠标签，不加载原网页；选择恢复后的标签，再确认才会加载页面。",
      { exact: true },
    ),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "snapshot-restore-list.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "snapshot restore list");
  const tabIdsAfterSnapshotInspection = await serviceWorker.evaluate(
    async () =>
      (await chrome.tabs.query({}))
        .map((tab) => tab.id)
        .filter((tabId) => tabId !== undefined)
        .sort((left, right) => left - right),
  );
  expect(tabIdsAfterSnapshotInspection).toEqual(
    tabIdsBeforeSnapshotInspection,
  );
  const originalRequestsDuringSnapshotRestore = [];
  const recordSnapshotRestoreRequest = (request) => {
    if (/^https?:/.test(request.url())) {
      originalRequestsDuringSnapshotRestore.push(request.url());
    }
  };
  context.on("request", recordSnapshotRestoreRequest);
  await panel
    .getByRole("button", {
      name: "全部恢复为休眠标签",
      exact: true,
    })
    .click();
  await expect(
    panel.getByText("快照已恢复为休眠标签", { exact: true }),
  ).toBeVisible({ timeout: 30_000 });
  context.off("request", recordSnapshotRestoreRequest);
  expect(originalRequestsDuringSnapshotRestore).toEqual([]);
  const getRestoredSnapshotTabs = async () => {
    const tabs = await serviceWorker.evaluate(async () =>
      (await chrome.tabs.query({})).flatMap((tab) =>
        tab.id === undefined
          ? []
          : [
              {
                id: tab.id,
                url: tab.pendingUrl ?? tab.url ?? "",
                windowId: tab.windowId,
                pinned: tab.pinned,
              },
            ],
      ),
    );
    return tabs.filter(
      (tab) => !tabIdsBeforeSnapshotInspection.includes(tab.id),
    );
  };
  await expect
    .poll(async () => (await getRestoredSnapshotTabs()).length, {
      timeout: 30_000,
    })
    .toBe(storedSnapshot.tabs.length);
  const restoredSnapshotTabs = await getRestoredSnapshotTabs();
  expect(
    restoredSnapshotTabs.every(
      (tab) =>
        tab.url.startsWith("data:text/html") ||
        tab.url.startsWith(
          `chrome-extension://${extensionId}/suspended.html`,
        ),
    ),
  ).toBe(true);
  expect(
    new Set(restoredSnapshotTabs.map((tab) => tab.windowId)).size,
  ).toBe(new Set(storedSnapshot.tabs.map((tab) => tab.windowKey)).size);
  expect(restoredSnapshotTabs.filter((tab) => tab.pinned).length).toBe(
    storedSnapshot.tabs.filter((tab) => tab.pinned).length,
  );
  const restoredSnapshotState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  const restoredTabIds = new Set(
    restoredSnapshotTabs.map((tab) => tab.id),
  );
  expect(
    restoredSnapshotState.instances.filter((instance) =>
      restoredTabIds.has(instance.browserTabId),
    ),
  ).toHaveLength(storedSnapshot.tabs.length);
  expect(
    restoredSnapshotState.instances
      .filter((instance) => restoredTabIds.has(instance.browserTabId))
      .every((instance) => instance.deepSleeping),
  ).toBe(true);
  const restoredTargetInstance = restoredSnapshotState.instances.find(
    (instance) =>
      restoredTabIds.has(instance.browserTabId) &&
      instance.resourceId === snapshotRestoreTarget.resourceId,
  );
  expect(restoredTargetInstance).toBeTruthy();
  await serviceWorker.evaluate(async (tabId) => {
    const tab = await chrome.tabs.get(tabId);
    await chrome.windows.update(tab.windowId, { focused: true });
    await chrome.tabs.update(tabId, { active: true });
  }, restoredTargetInstance.browserTabId);
  await expect
    .poll(
      () =>
        serviceWorker.evaluate(
          async (tabId) =>
            (await chrome.tabs.get(tabId)).pendingUrl ??
            (await chrome.tabs.get(tabId)).url ??
            "",
          restoredTargetInstance.browserTabId,
        ),
      { timeout: 10_000 },
    )
    .toContain(`chrome-extension://${extensionId}/suspended.html`);
  const restoredTargetUrl = await serviceWorker.evaluate(
    async (tabId) => {
      const tab = await chrome.tabs.get(tabId);
      return tab.pendingUrl ?? tab.url ?? "";
    },
    restoredTargetInstance.browserTabId,
  );
  await expect
    .poll(
      () =>
        context.pages().some((page) => page.url() === restoredTargetUrl),
      { timeout: 10_000 },
    )
    .toBe(true);
  const restoredTargetPage = context
    .pages()
    .find((page) => page.url() === restoredTargetUrl);
  if (!restoredTargetPage) {
    throw new Error("Restored snapshot confirmation page not found");
  }
  await restoredTargetPage
    .getByRole("button", { name: "确认恢复", exact: true })
    .click();
  await expect
    .poll(
      () =>
        serviceWorker.evaluate(
          async (tabId) =>
            (await chrome.tabs.get(tabId)).pendingUrl ??
            (await chrome.tabs.get(tabId)).url ??
            "",
          restoredTargetInstance.browserTabId,
        ),
      { timeout: 10_000 },
    )
    .toBe(snapshotRestoreTarget.url);
  await serviceWorker.evaluate(
    async (tabIds) => chrome.tabs.remove(tabIds),
    restoredSnapshotTabs.map((tab) => tab.id),
  );
  await expect
    .poll(() =>
      serviceWorker.evaluate(
        async (tabIds) => {
          const existing = new Set(
            (await chrome.tabs.query({})).flatMap((tab) =>
              tab.id === undefined ? [] : [tab.id],
            ),
          );
          return tabIds.some((tabId) => existing.has(tabId));
        },
        restoredSnapshotTabs.map((tab) => tab.id),
      ),
    )
    .toBe(false);
  await expect
    .poll(
      () =>
        panel.evaluate(
          (tabIds) =>
            new Promise((resolveRecoveries, rejectRecoveries) => {
              const request = indexedDB.open("tab-vault");
              request.onerror = () => rejectRecoveries(request.error);
              request.onsuccess = () => {
                const query = request.result
                  .transaction("deepSleepRecoveries", "readonly")
                  .objectStore("deepSleepRecoveries")
                  .getAll();
                query.onerror = () => rejectRecoveries(query.error);
                query.onsuccess = () =>
                  resolveRecoveries(
                    query.result.filter((recovery) =>
                      tabIds.includes(recovery.browserTabId),
                    ).length,
                  );
              };
            }),
          restoredSnapshotTabs.map((tab) => tab.id),
        ),
      { timeout: 10_000 },
    )
    .toBe(0);
  await panel.bringToFront();
  await panel
    .getByRole("button", { name: "收起导航", exact: true })
    .click();

  const focusResponse = await panel.evaluate(async (resourceId) => {
    return chrome.runtime.sendMessage({ type: "FOCUS_RESOURCE", resourceId });
  }, deepSleepInstance.resourceId);
  expect(focusResponse.ok).toBe(true);
  await deepSleepPage.waitForTimeout(300);
  await expect
    .poll(() => deepSleepPage.url())
    .toContain(`chrome-extension://${extensionId}/suspended.html`);
  await expect(
    deepSleepPage.getByRole("button", { name: "确认恢复" }),
  ).toBeVisible();
  const selectedDeepSleepState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  expect(
    selectedDeepSleepState.instances.some(
      (instance) =>
        instance.browserTabId === deepSleepInstance.browserTabId &&
        instance.deepSleeping,
    ),
  ).toBe(true);
  await deepSleepPage.getByRole("button", { name: "确认恢复" }).click();
  await expect
    .poll(() => deepSleepPage.url(), { timeout: 10_000 })
    .toBe(deepSleepOriginalUrl);
  await expect(deepSleepPage).toHaveTitle("治理任务校验 SQL");
  await panel.bringToFront();
  const restoredDeepSleepState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  expect(
    restoredDeepSleepState.instances.some(
      (instance) =>
        instance.browserTabId === deepSleepInstance.browserTabId &&
        instance.deepSleeping,
    ),
  ).toBe(false);
  const restoredRecoveryCount = await panel.evaluate(
    (resourceId) =>
      new Promise((resolveRecovery, rejectRecovery) => {
        const request = indexedDB.open("tab-vault");
        request.onerror = () => rejectRecovery(request.error);
        request.onsuccess = () => {
          const recoveries = request.result
            .transaction("deepSleepRecoveries", "readonly")
            .objectStore("deepSleepRecoveries")
            .index("resourceId")
            .getAll(resourceId);
          recoveries.onerror = () => rejectRecovery(recoveries.error);
          recoveries.onsuccess = () =>
            resolveRecovery(recoveries.result.length);
        };
      }),
    deepSleepInstance.resourceId,
  );
  expect(restoredRecoveryCount).toBe(0);

  const activeDeepSleepPage = await context.newPage();
  await activeDeepSleepPage.goto(
    "http://127.0.0.1:4178/active-deep-sleep?id=102",
  );
  const activeDeepSleepUrl = activeDeepSleepPage.url();
  const activeDeepSleepResponse = await panel.evaluate(async () =>
    chrome.runtime.sendMessage({ type: "DEEP_SLEEP_ELIGIBLE_TABS" }),
  );
  expect(activeDeepSleepResponse.ok).toBe(true);
  expect(activeDeepSleepResponse.data).toBeGreaterThan(0);
  await expect
    .poll(() => activeDeepSleepPage.url())
    .toContain(`chrome-extension://${extensionId}/suspended.html`);
  await expect(
    activeDeepSleepPage.getByRole("button", { name: "确认恢复" }),
  ).toBeVisible();
  await activeDeepSleepPage.getByRole("button", { name: "确认恢复" }).click();
  await expect
    .poll(() => activeDeepSleepPage.url(), { timeout: 10_000 })
    .toBe(activeDeepSleepUrl);
  await panel.bringToFront();
  await panel
    .locator(".navigation-rail")
    .getByLabel("全部资源", { exact: true })
    .click();

  const deletionPage = await context.newPage();
  await deletionPage.goto("http://127.0.0.1:4178/delete?id=100");
  const deletionOriginalUrl = deletionPage.url();
  await expect(deletionPage).toHaveTitle("待删除页面");
  await panel.getByLabel("搜索资源").fill("待删除页面");
  const deletionRow = panel
    .locator(".resource-row")
    .filter({ hasText: "待删除页面" });
  await expect(deletionRow).toBeVisible({ timeout: 10_000 });
  await panel
    .getByRole("button", { name: "保存当前快照", exact: true })
    .click();
  const deletionResourceId = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data.resources.find(
      (resource) => resource.title === "待删除页面",
    ).id;
  });
  await deletionRow
    .getByRole("button", { name: "归档并关闭", exact: true })
    .click();
  await expect(deletionRow.getByText("已归档", { exact: true })).toBeVisible({
    timeout: 10_000,
  });
  const deletionResourceBeforeEdit = await panel.evaluate(
    async (resourceId) => {
      const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
      return response.data.resources.find(
        (resource) => resource.id === resourceId,
      );
    },
    deletionResourceId,
  );
  await deletionRow
    .getByRole("button", { name: "编辑已保存页面", exact: true })
    .click();
  const savedAddressInput = panel.getByLabel("保存地址");
  await expect(savedAddressInput).toBeEnabled();
  await expect(
    panel.getByText(
      "仅影响以后打开；已有快照继续保留原地址。",
      { exact: true },
    ),
  ).toBeVisible();
  await panel.screenshot({
    path: join(artifactsPath, "saved-page-editor.png"),
    fullPage: true,
  });
  await expectVisibleIconGeometry(panel, "saved page editor");
  await savedAddressInput.fill("chrome://settings");
  await panel.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    panel.getByText(
      "请输入完整的 HTTP、HTTPS 或文件地址",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(panel.locator(".modal")).toBeVisible();
  await savedAddressInput.fill("http://127.0.0.1:4178/report?id=42");
  await panel.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    panel.getByText("已有其他保存页面使用该地址", { exact: true }),
  ).toBeVisible();
  await expect(panel.locator(".modal")).toBeVisible();
  const editedSavedUrl = "http://127.0.0.1:4178/edited?id=100";
  await savedAddressInput.fill(editedSavedUrl);
  await panel.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    panel.getByText("已保存页面已更新", { exact: true }),
  ).toBeVisible();
  await expect(panel.locator(".modal")).toHaveCount(0);
  const deletionResourceAfterEdit = await panel.evaluate(
    async (resourceId) => {
      const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
      return response.data.resources.find(
        (resource) => resource.id === resourceId,
      );
    },
    deletionResourceId,
  );
  expect(deletionResourceAfterEdit).toMatchObject({
    id: deletionResourceBeforeEdit.id,
    originalUrl: editedSavedUrl,
    normalizedUrl: editedSavedUrl,
    domain: deletionResourceBeforeEdit.domain,
    title: deletionResourceBeforeEdit.title,
    visitCount: deletionResourceBeforeEdit.visitCount,
    protected: deletionResourceBeforeEdit.protected,
  });
  const snapshotsAfterAddressEdit = await panel.evaluate(
    () =>
      new Promise((resolveSnapshots, rejectSnapshots) => {
        const request = indexedDB.open("tab-vault");
        request.onerror = () => rejectSnapshots(request.error);
        request.onsuccess = () => {
          const query = request.result
            .transaction("snapshots", "readonly")
            .objectStore("snapshots")
            .getAll();
          query.onerror = () => rejectSnapshots(query.error);
          query.onsuccess = () => resolveSnapshots(query.result);
        };
      }),
  );
  expect(
    snapshotsAfterAddressEdit.some((snapshot) =>
      snapshot.tabs.some(
        (tab) =>
          tab.resourceId === deletionResourceId &&
          tab.url === deletionOriginalUrl,
      ),
    ),
  ).toBe(true);
  expect(
    snapshotsAfterAddressEdit.some((snapshot) =>
      snapshot.tabs.some(
        (tab) =>
          tab.resourceId === deletionResourceId &&
          tab.url === editedSavedUrl,
      ),
    ),
  ).toBe(false);
  panel.once("dialog", (dialog) => dialog.accept());
  await deletionRow
    .getByRole("button", { name: "永久删除", exact: true })
    .click();
  await expect(deletionRow).toHaveCount(0);
  const deletionState = await panel.evaluate(async () => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data;
  });
  expect(
    deletionState.resources.some(
      (resource) => resource.id === deletionResourceId,
    ),
  ).toBe(false);
  const storedSnapshotsAfterDeletion = await panel.evaluate(
    () =>
      new Promise((resolveSnapshots, rejectSnapshots) => {
        const request = indexedDB.open("tab-vault");
        request.onerror = () => rejectSnapshots(request.error);
        request.onsuccess = () => {
          const query = request.result
            .transaction("snapshots", "readonly")
            .objectStore("snapshots")
            .getAll();
          query.onerror = () => rejectSnapshots(query.error);
          query.onsuccess = () => resolveSnapshots(query.result);
        };
      }),
  );
  expect(
    storedSnapshotsAfterDeletion.some((snapshot) =>
      snapshot.tabs.some((tab) => tab.resourceId === deletionResourceId),
    ),
  ).toBe(false);

  const spaTitlePage = await context.newPage();
  const spaTitleUrl = "http://127.0.0.1:4178/spa-title?id=106";
  await spaTitlePage.goto(spaTitleUrl);
  await expect(spaTitlePage).toHaveTitle("dorado_fe");
  const spaTitleResourceId = await panel.evaluate(async (url) => {
    const response = await chrome.runtime.sendMessage({
      type: "REFRESH_TABS",
    });
    return response.data.resources.find(
      (resource) => resource.originalUrl === url,
    ).id;
  }, spaTitleUrl);
  const archiveSpaTitleResponse = await panel.evaluate(
    async (resourceId) =>
      chrome.runtime.sendMessage({
        type: "ARCHIVE_RESOURCES",
        resourceIds: [resourceId],
      }),
    spaTitleResourceId,
  );
  expect(archiveSpaTitleResponse.ok).toBe(true);
  await expect.poll(() => spaTitlePage.isClosed()).toBe(true);
  const archivedSpaTitle = await panel.evaluate(async (resourceId) => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data.resources.find(
      (resource) => resource.id === resourceId,
    );
  }, spaTitleResourceId);
  expect(archivedSpaTitle).toMatchObject({
    title: "实例运维 - Dorado",
    stableTitle: "实例运维 - Dorado",
    savedTitle: "实例运维 - Dorado",
  });

  const delayedTitlePage = await context.newPage();
  const delayedTitleUrl = "http://127.0.0.1:4178/delayed-title?id=105";
  const delayedNavigation = delayedTitlePage.goto(delayedTitleUrl);
  await expect(delayedTitlePage).toHaveTitle("正在加载");
  await expect
    .poll(() =>
      panel.evaluate(async (url) => {
        const response = await chrome.runtime.sendMessage({
          type: "REFRESH_TABS",
        });
        return (
          response.data.resources.find(
            (resource) => resource.originalUrl === url,
          )?.id ?? ""
        );
      }, delayedTitleUrl),
    )
    .not.toBe("");
  const delayedTitleTarget = await panel.evaluate(async (url) => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return {
      resourceId: response.data.resources.find(
        (resource) => resource.originalUrl === url,
      ).id,
      collectionId: response.data.collections.find(
        (collection) => collection.name === "治理资料",
      ).id,
    };
  }, delayedTitleUrl);
  const addDelayedTitleResponse = await panel.evaluate(
    async ({ collectionId, resourceId }) =>
      chrome.runtime.sendMessage({
        type: "ADD_TO_COLLECTION",
        collectionId,
        resourceIds: [resourceId],
      }),
    delayedTitleTarget,
  );
  expect(addDelayedTitleResponse.ok).toBe(true);
  const pendingTitleState = await panel.evaluate(async (resourceId) => {
    const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
    return response.data.resources.find(
      (resource) => resource.id === resourceId,
    );
  }, delayedTitleTarget.resourceId);
  expect(pendingTitleState.savedTitle).toBeUndefined();
  expect(pendingTitleState.savedTitleAt).toEqual(expect.any(Number));
  await delayedNavigation;
  await expect(delayedTitlePage).toHaveTitle("最终治理报告");
  await expect
    .poll(() =>
      panel.evaluate(async (resourceId) => {
        const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
        const resource = response.data.resources.find(
          (resource) => resource.id === resourceId,
        );
        return {
          title: resource?.title,
          stableTitle: resource?.stableTitle,
          savedTitle: resource?.savedTitle,
          savedTitleAt: resource?.savedTitleAt,
          savedTitleProvisional: resource?.savedTitleProvisional,
        };
      }, delayedTitleTarget.resourceId),
    )
    .toMatchObject({
      title: "最终治理报告",
      stableTitle: "最终治理报告",
      savedTitle: "最终治理报告",
      savedTitleProvisional: true,
    });
  await delayedTitlePage.evaluate(() => {
    document.title = "治理报告处理中";
    document.title = "治理报告已完成";
  });
  await expect
    .poll(() =>
      panel.evaluate(async (resourceId) => {
        const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
        const resource = response.data.resources.find(
          (resource) => resource.id === resourceId,
        );
        return {
          title: resource?.title,
          stableTitle: resource?.stableTitle,
          savedTitle: resource?.savedTitle,
          savedTitleProvisional: resource?.savedTitleProvisional,
        };
      }, delayedTitleTarget.resourceId),
    )
    .toEqual({
      title: "治理报告已完成",
      stableTitle: "治理报告已完成",
      savedTitle: "治理报告已完成",
      savedTitleProvisional: true,
    });
  const freezeCandidateResponse = await panel.evaluate(
    async (resourceId) =>
      chrome.runtime.sendMessage({
        type: "ARCHIVE_RESOURCES",
        resourceIds: [resourceId],
      }),
    delayedTitleTarget.resourceId,
  );
  expect(freezeCandidateResponse.ok).toBe(true);
  await expect.poll(() => delayedTitlePage.isClosed()).toBe(true);
  await expect
    .poll(() =>
      panel.evaluate(async (resourceId) => {
        const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
        const resource = response.data.resources.find(
          (item) => item.id === resourceId,
        );
        return {
          savedTitle: resource?.savedTitle,
          savedTitleProvisional: resource?.savedTitleProvisional,
        };
      }, delayedTitleTarget.resourceId),
    )
    .toEqual({
      savedTitle: "治理报告已完成",
      savedTitleProvisional: false,
    });

  const [restoredFrozenTitlePage] = await Promise.all([
    context.waitForEvent("page"),
    panel.evaluate(
      async (resourceId) =>
        chrome.runtime.sendMessage({
          type: "RESTORE_RESOURCES",
          resourceIds: [resourceId],
        }),
      delayedTitleTarget.resourceId,
    ),
  ]);
  await restoredFrozenTitlePage.waitForLoadState("load");
  await expect(restoredFrozenTitlePage).toHaveTitle("最终治理报告");
  await restoredFrozenTitlePage.evaluate(() => {
    document.title = "冻结后的页面变化";
  });
  await expect
    .poll(() =>
      panel.evaluate(async (resourceId) => {
        const response = await chrome.runtime.sendMessage({ type: "GET_STATE" });
        const resource = response.data.resources.find(
          (item) => item.id === resourceId,
        );
        return {
          title: resource?.title,
          savedTitle: resource?.savedTitle,
          savedTitleProvisional: resource?.savedTitleProvisional,
        };
      }, delayedTitleTarget.resourceId),
    )
    .toEqual({
      title: "冻结后的页面变化",
      savedTitle: "治理报告已完成",
      savedTitleProvisional: false,
    });

  const highLimitResponse = await panel.evaluate(async () =>
    chrome.runtime.sendMessage({ type: "RELEASE_MEMORY", limit: 9999 }),
  );
  expect(highLimitResponse.ok).toBe(true);
  expect(highLimitResponse.data.limit).toBe(1000);
  expect(highLimitResponse.data.discarded).toBe(0);
  expect(highLimitResponse.data.loadedTabs).toBeGreaterThanOrEqual(0);

  if (runtimeErrors.length > 0) {
    throw new Error(`Side panel errors: ${runtimeErrors.join("; ")}`);
  }

  console.log(
    JSON.stringify(
      {
        extensionId,
        captured: true,
        deduplicated: true,
        duplicateCleanup: true,
        groupedDuplicateRetained: true,
        duplicateCleanupScreenshot: "artifacts/duplicate-cleanup.png",
        pinnedViewDefault: true,
        pinnedManualSort: true,
        pinnedDoesNotOverrideOtherViewSort: true,
        collection: true,
        collectionEdited: true,
        customTitlePersisted: true,
        savedTitlePersisted: true,
        provisionalTitleUpdatedAndFrozen: true,
        spaTitleWaitedForStableValue: true,
        collectionColorCount: 24,
        collectionSort: true,
        collectionMoveAndRemove: true,
        compactResourceCards: true,
        fastIconTooltips: true,
        quickTooltipElapsedMs,
        archiveMeaningExposed: true,
        compactResourceScreenshot: "artifacts/compact-resource-card.png",
        batchSleepCurrentWindow: true,
        batchSleepAllWindowsAvailable: true,
        batchSleepForceAllAvailable: true,
        batchSleepDeepAvailable: true,
        batchSleepProgressiveLevels: true,
        singlePageDeepSleep: true,
        batchSleepScreenshot: "artifacts/batch-sleep-dialog.png",
        deepSleepWarningScreenshot: "artifacts/deep-sleep-warning.png",
        deepSleepPlaceholderScreenshot:
          "artifacts/deep-sleep-placeholder.png",
        deepSleepPlaceholder: true,
        deepSleepSnapshotOriginalUrl: true,
        deepSleepRequiresConfirmation: true,
        deepSleepWakeCleanup: true,
        deepSleepActiveTab: true,
        deepSleepWarningPersisted: true,
        memoryGuardRelease: true,
        groupOverviewDefault: true,
        groupOverviewSearch: true,
        searchCustomTitle: true,
        searchChineseSubstring: true,
        searchPermanentFirst: true,
        additionalGroupsAccessible: true,
        collectionRailDirectOpen: true,
        groupHoverFeedback: true,
        modalEscapeClose: true,
        privacyDisclosure: true,
        packagedAboutPage: true,
        aboutHighlightsPinnedAndSleepingRestore: true,
        aboutCompleteToolkit: true,
        locale: "zh-CN",
        navigationFollowsBrowser: true,
        compactRail: true,
        compactWidth: 380,
        railTooltips: true,
        automaticRule: true,
        contextMenusPermission: await serviceWorker.evaluate(() =>
          chrome.runtime.getManifest().permissions?.includes("contextMenus"),
        ),
        archiveRestore: true,
        openResourceAddressProtected: true,
        archivedResourceAddressEditable: true,
        invalidAndDuplicateAddressRejected: true,
        addressEditPreservesMetadataAndSnapshots: true,
        savedPageEditorScreenshot: "artifacts/saved-page-editor.png",
        permanentDelete: true,
        snapshot: true,
        snapshotInspectionLoadsNoTabs: true,
        snapshotRestoresAllTabsSleeping: true,
        snapshotRestoreLoadsNoWebsites: true,
        snapshotTabRequiresConfirmation: true,
        snapshotRestoreListScreenshot: "artifacts/snapshot-restore-list.png",
        groupOverviewScreenshot: "artifacts/group-overview.png",
        screenshot: "artifacts/sidepanel-smoke.png",
      },
      null,
      2,
    ),
  );
} finally {
  await context?.close();
  await new Promise((resolveServer) => server.close(resolveServer));
  await rm(profilePath, { recursive: true, force: true });
}
