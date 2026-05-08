import { DashboardPage } from '../page-objects/DashboardPage';
import { expect, test } from '../utils/base-test';

test.describe(
  'Dashboard alert tile highlight',
  { tag: ['@dashboard', '@full-stack'] },
  () => {
    let dashboardPage: DashboardPage;

    test.beforeEach(async ({ page }) => {
      dashboardPage = new DashboardPage(page);
    });

    test(
      'scrolls to, highlights, dismisses, and re-applies the alerted tile',
      { tag: '@full-stack' },
      async ({ page }) => {
        await test.step('Create a dashboard with three tiles', async () => {
          await dashboardPage.goto();
          await dashboardPage.createNewDashboard();
          await dashboardPage.addTileWithConfig(`Tile A ${Date.now()}`);
          await dashboardPage.addTileWithConfig(`Tile B ${Date.now()}`);
          await dashboardPage.addTileWithConfig(`Tile C ${Date.now()}`);
          await expect(dashboardPage.getTiles()).toHaveCount(3);
        });

        const dashboardId = dashboardPage.getCurrentDashboardId();
        const tileIds = await dashboardPage.getRenderedTileIds();
        expect(tileIds).toHaveLength(3);
        // Pick the last tile so we can visually distinguish "scroll happened"
        // from "tile was already at top of viewport". The first two tiles are
        // wide enough that the third often starts off-screen on a small page.
        const targetTileId = tileIds[2];
        const otherTileIds = tileIds.filter(id => id !== targetTileId);

        await test.step('Navigate to the dashboard with ?highlightedTileId set', async () => {
          await dashboardPage.gotoDashboardWithHighlight(
            dashboardId,
            targetTileId,
          );
          await expect(dashboardPage.getTiles()).toHaveCount(3);
        });

        await test.step('The targeted tile is highlighted and scrolled into view', async () => {
          const targetTile = dashboardPage.getTileById(targetTileId);
          await expect(targetTile).toHaveClass(
            /dashboard-chart-highlight-persistent/,
          );
          await expect(targetTile).toBeInViewport();
          await expect(
            dashboardPage.getTileDismissHighlightButton(targetTileId),
          ).toBeVisible();
        });

        await test.step('Other tiles are not highlighted and have no dismiss button', async () => {
          for (const id of otherTileIds) {
            await expect(dashboardPage.getTileById(id)).not.toHaveClass(
              /dashboard-chart-highlight-persistent/,
            );
            await expect(
              dashboardPage.getTileDismissHighlightButton(id),
            ).toHaveCount(0);
          }
        });

        await test.step('Dismiss removes the highlight and clears the URL param', async () => {
          await dashboardPage
            .getTileDismissHighlightButton(targetTileId)
            .click();
          await expect(dashboardPage.getTileById(targetTileId)).not.toHaveClass(
            /dashboard-chart-highlight-persistent/,
          );
          await expect(
            dashboardPage.getTileDismissHighlightButton(targetTileId),
          ).toHaveCount(0);
          await expect(page).not.toHaveURL(/highlightedTileId=/);
        });

        await test.step('Re-navigating to the alert URL re-applies the highlight', async () => {
          await dashboardPage.gotoDashboardWithHighlight(
            dashboardId,
            targetTileId,
          );
          await expect(dashboardPage.getTileById(targetTileId)).toHaveClass(
            /dashboard-chart-highlight-persistent/,
          );
          await expect(
            dashboardPage.getTileDismissHighlightButton(targetTileId),
          ).toBeVisible();
        });

        await test.step('A stale tile id renders without errors and highlights nothing', async () => {
          await dashboardPage.gotoDashboardWithHighlight(
            dashboardId,
            'tile-that-does-not-exist',
          );
          await expect(dashboardPage.getTiles()).toHaveCount(3);
          for (const id of tileIds) {
            await expect(dashboardPage.getTileById(id)).not.toHaveClass(
              /dashboard-chart-highlight-persistent/,
            );
          }
        });
      },
    );

    test(
      'auto-expands a collapsed section to reveal and highlight the alerted tile',
      { tag: '@full-stack' },
      async () => {
        await test.step('Create a dashboard with two tiles', async () => {
          await dashboardPage.goto();
          await dashboardPage.createNewDashboard();
          await dashboardPage.addTileWithConfig(`Tile A ${Date.now()}`);
          await dashboardPage.addTileWithConfig(`Tile B ${Date.now()}`);
          await expect(dashboardPage.getTiles()).toHaveCount(2);
        });

        const dashboardId = dashboardPage.getCurrentDashboardId();
        const tileIds = await dashboardPage.getRenderedTileIds();
        expect(tileIds).toHaveLength(2);
        // Use the second tile so it's the one we move into the section.
        const targetTileId = tileIds[1];

        let containerId = '';
        await test.step('Add a new section and capture its id', async () => {
          const before = new Set(await dashboardPage.getRenderedContainerIds());
          await dashboardPage.addSection();
          // Wait for the new section to render — its data-testid is
          // `group-container-<id>` where <id> is fresh.
          await expect
            .poll(async () => {
              const ids = await dashboardPage.getRenderedContainerIds();
              return ids.find(id => !before.has(id)) ?? '';
            })
            .not.toBe('');
          const after = await dashboardPage.getRenderedContainerIds();
          containerId = after.find(id => !before.has(id)) ?? '';
          expect(containerId).not.toBe('');
        });

        await test.step('Move the target tile into the new section', async () => {
          // New sections are seeded with a single tab also titled "New Group",
          // so the move-menu shows a single target labeled "New Group".
          await dashboardPage.moveTileToGroupByLabel(targetTileId, 'New Group');
          await expect(dashboardPage.getTileById(targetTileId)).toBeVisible();
        });

        await test.step('Collapse the section so the target tile is hidden', async () => {
          await dashboardPage.toggleContainerCollapse(containerId);
          await expect(dashboardPage.getTileById(targetTileId)).toBeHidden();
        });

        await test.step('Navigating with ?highlightedTileId auto-expands the section and highlights the tile', async () => {
          await dashboardPage.gotoDashboardWithHighlight(
            dashboardId,
            targetTileId,
          );
          const targetTile = dashboardPage.getTileById(targetTileId);
          await expect(targetTile).toBeVisible();
          await expect(targetTile).toHaveClass(
            /dashboard-chart-highlight-persistent/,
          );
          await expect(targetTile).toBeInViewport();
          await expect(
            dashboardPage.getTileDismissHighlightButton(targetTileId),
          ).toBeVisible();
        });
      },
    );
  },
);
