# Changelog

All notable changes to Tab Vault are documented in this file.

## [0.0.38] - 2026-12-31

### Added

- Added memory guard with a configurable loaded-tab threshold and a manual
  "Release memory now" action. Safe background tabs are discarded oldest-first;
  active, pinned, audible, loading, protected, and browser-internal tabs are
  skipped.

### Performance

- Stopped writing a `TAB_CAPTURED` event for every tab update and periodic
  snapshot.
- Built session snapshots from existing tab instances and resources instead of
  recapturing every tab on each maintenance cycle.
- Coalesced background change broadcasts to avoid full side-panel state reloads
  during bursts of tab events.
- Debounced search indexing while typing.
- Pruned legacy `TAB_CAPTURED` events after startup and during maintenance to
  reclaim IndexedDB space.

## [0.0.37] - 2026-12-10

### Added

- Archived resources can update the saved address used for future opens while
  preserving names, pins, groups, notes, visits, and historical snapshots.

### Safety

- Address editing is disabled while any open, sleeping, or deep-sleeping
  instance exists.
- Invalid protocols and addresses already owned by another normalized resource
  are rejected without closing the editor.

### Tests

- Added browser coverage for open-resource protection, archived address edits,
  invalid and duplicate rejection, metadata preservation, and immutable
  snapshot URLs.

## [0.0.36] - 2026-11-19

### Changed

- Reworked the packaged product introduction to emphasize the pinned workspace
  and zero-load sleeping snapshot restoration as signature features.
- Expanded the complete toolkit overview to cover permanent groups and rules,
  full-vault search, four-level sleep, duplicate cleanup, safe archive,
  reviewed storage cleanup, JSON backup, and local-first privacy.
- Added result-oriented introduction copy for all ten supported languages.

### Tests

- Added browser assertions for two signature features and eight complete
  toolkit capabilities.
- Added 390px overflow coverage for every supported language in light and dark
  appearance.

## [0.0.35] - 2026-11-19

### Added

- Added a dedicated pinned-resources view as the default side-panel entry.
- Resources can be pinned from every resource view and manually reordered by
  dragging inside the pinned view.
- Pinned resources are excluded from storage-cleanup candidates.

### Changed

- Inspecting a session snapshot opens a read-only restore list without creating
  windows, tabs, placeholders, or website requests.
- Restoring a snapshot rebuilds every saved window and tab as an inert sleeping
  tab, preserving order, pinned state, and native groups without loading any
  original website.
- Selecting a restored tab opens the local confirmation page; its original URL
  loads only after explicit confirmation.
- Pin status remains visible in other resource views without changing their
  existing sort order. Global search also retains its normal sorting controls.

### Tests

- Added browser coverage for the default pinned view, manual pin ordering, and
  unchanged ordering in other views.
- Added browser coverage proving that snapshot inspection creates zero tabs,
  full restore recreates every tab without website requests, and one selected
  tab loads only after confirmation.
- Added backup-schema and cleanup-protection coverage for pinned resources.

## [0.0.34] - 2026-11-10

### Fixed

- Automatically captured names now use a two-stage lifecycle: while a real
  page remains open the saved name is provisional and follows later stable
  title changes; the last valid candidate freezes when the final real tab
  closes, or immediately before archive and Level 4 deep sleep.
- Known application shell titles no longer qualify as saved page names:
  `Docs` on Feishu/Lark document domains, `dorado_fe`, and standard loading
  labels remain transient until the real page title arrives.
- Existing automatically captured shell titles are removed by an idempotent
  saved-title migration; custom names are never changed.
- A domain remains a display fallback only and is no longer persisted as a
  saved title during concurrent migration startup.

### Tests

- Added a browser lifecycle regression covering provisional capture, stable
  candidate replacement, archive freeze, restore, and post-freeze title
  changes.
- Added domain-scoped title validation and an upgrade regression that clears
  an existing Feishu `Docs` saved title.

## [0.0.33] - 2026-11-04

### Changed

- Level 4 deep-sleep tabs again use the website favicon from Chrome's local
  favicon cache, with the gray sleep indicator retained as a fallback.
- Confirmation pages render a dimmed website favicon so the page remains
  recognizable without loading the original website.
- Existing parked tabs with the uniform gray icon upgrade once to the new
  website-favicon format during recovery reconciliation.
- Restored the Chrome `favicon` permission required for local-cache access.

### Tests

- Restored browser coverage for embedded website favicons and dimmed
  confirmation-page favicons.

## [0.0.32] - 2026-11-04

### Fixed

- Saved page names no longer freeze the first shell title emitted at
  `status=complete`. The title must remain unchanged for a short stability
  window after loading before it can become the saved title.
- Archiving a still-initializing SPA waits briefly for its final title; on
  timeout, Tab Vault keeps the save pending instead of persisting a temporary
  title such as `dorado_fe`.

### Tests

- Added browser coverage for a completed SPA that replaces `dorado_fe` with
  “实例运维 - Dorado” one second later and is archived immediately.

## [0.0.31] - 2026-10-30

### Changed

- Level 4 deep-sleep tabs now use one consistent gray sleep indicator instead
  of mixing website favicons with the fallback sleep icon.
- Removed the Chrome `favicon` permission because deep-sleep display no longer
  reads the browser's website favicon cache.

### Tests

- Added coverage for the shared sleep icon across parked and confirmation tabs.

## [0.0.30] - 2026-10-30

### Fixed

- Guarded Level 4 parking now preserves a recognizable tab title and the
  website favicon instead of exposing an `about:blank` label with a generic
  icon.
- Parked replacements retain the original window, index, and native Chrome tab
  group while still running no page scripts or original-site workers.
- Existing blank parked tabs from v0.0.29 are upgraded to the display-preserving
  format during recovery reconciliation.

### Tests

- Added browser coverage for parked titles, embedded cached favicons, native
  group retention, and tab-index retention.

## [0.0.29] - 2026-10-30

### Fixed

- Level 4 deep-sleep tabs no longer load the original website when selected
  accidentally. Ordinary background pages are parked on an inert blank page;
  activation opens the local restore confirmation, and the website loads only
  after explicit confirmation.
- Parked tabs retain their original URL in session snapshots and remain
  restorable from both the confirmation page and side-panel unfreeze actions.

### Changed

- Bumped the deep-sleep safety notice version so existing users see the new
  activation guarantee once.

### Tests

- Added browser request-count coverage proving accidental activation does not
  request the original website.
- Added snapshot and explicit side-panel restore coverage for parked tabs.

## [0.0.28] - 2026-10-29

### Added

- Added a compact “Close extra tabs” action wherever duplicate resources are
  visible.
- Added confirmation and result messaging across all 10 supported UI
  languages.

### Changed

- Exact URL duplicates are closed first without conflating functional query
  parameters such as document IDs, filters, or pagination.
- Tabs that differ only by known tracking parameters such as `utm_*` or `spm`
  require a second explicit confirmation before closing.
- Cleanup always keeps at least one tab per resource, prefers active, pinned,
  audible, Chrome-grouped, loaded, and recently used tabs, and skips protected
  resources.

### Tests

- Added unit coverage for exact URL normalization and duplicate-retention
  priority.
- Added browser coverage for exact duplicates, tracking-only variants, Chrome
  tab-group retention, and the compact 380 px side-panel layout.

## [0.0.27] - 2026-10-29

### Changed

- Saved page titles now wait for a completed navigation and a non-empty title;
  saves requested during loading are finalized automatically when the stable
  title arrives.
- Search indexing is created only while a query is active, and overlapping
  side-panel state refreshes are coalesced.
- The main state response now sends lightweight snapshot summaries while
  backup, cleanup, and restore flows continue to read full snapshots directly.
- Consecutive URL, title, and loading-state events for the same tab are
  coalesced into fewer database writes and one state broadcast without dropping
  trailing updates.

### Tests

- Expanded the performance fixture to 2,000 resources and 100 large snapshots.
- Added browser regression coverage for delayed and rapidly changing titles.

## [0.0.26] - 2026-10-29

### Changed

- Deep-sleep placeholder tabs now retain the original website favicon instead
  of using the Tab Vault extension icon.
- The original favicon is rendered with reduced saturation and opacity so the
  website remains recognizable while the sleeping state stays visually clear.
- Added Chrome's local `favicon` permission without adding host permissions or
  remote requests.

## [0.0.25] - 2026-10-29

### Added

- Added “Fully sleep this page” to the page, extension-action, and supported
  tab context menus.
- Added a dedicated single-tab deep-sleep command with restore regression
  coverage.

### Fixed

- Ordinary background tabs now use Chrome's native discard instead of one
  extension placeholder per tab, preventing deep-sleep placeholders from
  accumulating in the extension renderer.
- Active, pinned, audible, and loading tabs retain the explicit local
  placeholder and confirmation-based restore flow.
- Existing inactive placeholders migrate to native discard one at a time after
  upgrade, avoiding a simultaneous page-reload memory spike.

## [0.0.24] - 2026-10-22

### Changed

- Replaced delayed browser-native icon titles with an 80 ms in-app tooltip.
- The tooltip uses one shared overlay for all icon buttons, stays inside the
  side-panel viewport, is not clipped by resource rows, and appears
  immediately for keyboard focus.
- Updated browser tests to locate icon controls by accessible name and verify
  tooltip timing, dismissal, and removal of native title duplication.
- Expanded permanent-group identifiers from 20 to 24 colors with aqua,
  yellow, brown, and lavender options across all 10 UI languages.
- Updated the Vitest lock to 5.0.5 to clear the current development-tool
  security advisories.

## [0.0.23] - 2026-10-21

### Added

- Added a manual storage-cleanup workflow for old, ungrouped resources.
- Cleanup supports 30, 60, 90, 180, and 365-day inactivity windows.
- Candidates must be closed, ungrouped, unprotected, unmodified, without
  notes, outside manual snapshots, and unrelated to pending deep-sleep
  recovery.
- Users must scan, select records, and pass a second permanent-deletion
  confirmation. No scheduled or automatic resource deletion was added.
- Eligibility is checked again when deletion is submitted, so records whose
  status changed are skipped.
- Added cleanup regression coverage and localized the complete workflow in all
  10 UI languages.

### Changed

- Refined the side panel with a quieter cool-gray workspace, compact white
  resource surfaces, lighter group color treatment, and a neutral graphite
  dark theme.
- Added viewport-drift protection for the overlay navigation.
- Reserved stable scrollbar gutters for resource and group lists so expanding
  or collapsing groups does not shift row widths.
- Updated the Vite build tool lock to 8.3.5 to clear the current security
  audit.

## [0.0.21] - 2026-10-20

### Added

- Added explicit single-page and batch unfreeze actions for native sleeping and
  deep-sleeping tabs.
- Unfreeze reuses the existing tab and preserves its window, index, pinned
  state, and native Chrome tab group.
- Mixed selections only unfreeze sleeping items; open and archived resources
  are skipped without creating duplicate tabs.
- Added concurrency protection so repeated clicks cannot restore the same
  deep-sleeping tab more than once.
- Updated all 10 UI languages and added dedicated unfreeze regression coverage.

### Fixed

- Clarified that Chrome's own toolbar side-panel button can directly collapse
  and reopen the panel; no in-extension pseudo-collapse is required.
- Updated the build dependency `source-map-js` to 1.2.2 to resolve
  GHSA-68fv-2mgg-jv7q.

## [0.0.20] - 2026-10-08

### Fixed

- Added an immutable saved-page title so later tab refreshes, restores, and
  temporary site titles no longer replace the name captured when a page was
  saved.
- Display names now consistently prefer a manual name, then the saved title,
  then the latest live page title.
- Saving to a permanent group, creating a snapshot, sleeping, deep sleeping,
  archiving, or closing a tab now preserves the current title.
- Added a one-time migration that reconstructs existing saved titles from
  historical capture events, permanent-group timestamps, recovery records, and
  session snapshots.
- Updated search, title rules, backups, and all 10 UI languages for saved-title
  support.

## [0.0.19] - 2026-09-29

### Changed

- Removed the dark rounded-square background from the extension logo.
- Rebuilt the 16px, 32px, 48px, and 128px icons as a transparent open-page
  mark using slate, soft white, and teal.
- Removed rectangular image shadows from the side-panel header and deep-sleep
  confirmation page.
- Regenerated Chrome Web Store screenshots and promotional artwork with the new
  transparent icon.

## [0.0.18] - 2026-09-29

### Changed

- Selecting a deep-sleeping tab now keeps the local placeholder open instead of
  restoring the original page automatically.
- Focusing a deep-sleeping resource from the side panel follows the same
  confirmation flow.
- The original page is restored only after the user clicks the confirmation
  button on the placeholder page.
- Updated all 10 UI languages and Chrome Web Store materials to describe the
  explicit restore behavior.
- Added browser regression coverage for selection without restoration and
  confirmation-based restoration.

## [0.0.17] - 2026-09-29

### Fixed

- Removed an inherited settings-row margin that shifted the automatic-sleep
  switch knob down and outside its track.
- Rebuilt the switch with fixed 36x20px track and 16px knob geometry, preserving
  a consistent 2px inset in both states.
- Reset native padding on navigation-rail and color-swatch buttons.
- Extended browser checks across 14 interface states for icon alignment,
  clipping, accessible labels, and button content overflow.
- Added exact switch geometry checks for both states across all 10 languages in
  light and dark modes.

## [0.0.16] - 2026-09-29

### Fixed

- Reset native button padding so top toolbar icons are geometrically centered
  instead of shifted 1.5px to the right.
- Centered the automatic-sleep toggle knob and removed its 1px vertical
  overflow.
- Added a missing browser-panel icon and standardized the settings actions on
  dedicated 16px icon slots with 14px Lucide icons.
- Replaced the generic privacy shield with the clearer shield-check icon.
- Added automated size, alignment, boundary, and overlap checks for all visible
  icon buttons in the localized settings flow.

## [0.0.15] - 2026-09-29

### Fixed

- Changed narrow settings rows to a stacked layout so action labels no longer
  wrap or collide with descriptions.
- Gave the settings dialog its own responsive height and removed the overlaying
  sticky footer behavior that could cover the product-introduction action in
  longer locales.
- Added overflow, button wrapping, footer overlap, and packaged-about-page
  assertions at a 390px side-panel width.
- Verified all 10 supported UI languages in both light and dark modes.

## [0.0.14] - 2026-09-29

### Added

- Packaged `about.html` product introduction page that works offline inside the
  installed extension.
- Explicit Settings entry for opening the product introduction.
- Official website button in the packaged introduction page, targeting
  `https://tidr.dev/xxx`.

### Changed

- Removed the external GitHub Pages deployment and its `gh-pages` branch.
- Removed `homepage_url` from the Manifest so the extension introduction is no
  longer coupled to an external or unresolved URL.
- Clarified that Chrome Web Store listing content is prepared separately and
  has not yet been submitted or published.

## [0.0.13] - 2026-09-29

### Fixed

- Deployed the product introduction page to GitHub Pages instead of treating a
  local file preview as a public page.
- Replaced the unresolved `https://tidr.dev/xxx` homepage with the live
  `https://thezmemo.github.io/tab-vault-extension/xxx/` URL in the extension,
  product page metadata, documentation, and Chrome Web Store materials.
- Kept `https://tidr.dev/xxx` documented only as a future custom-domain target.

## [0.0.12] - 2026-09-29

### Changed

- Adopted the selected open-and-collapse page mark: two neutral page surfaces
  with one teal fold indicator on a dark rounded-square field.
- Synchronized the approved mark across extension icons, the side panel,
  product page, product screenshot, and Chrome Web Store artwork.
- Pointed the Chrome Web Store homepage field to the provisional product page
  at `https://tidr.dev/xxx`.

## [0.0.11] - 2026-09-29

### Changed

- Adopted the selected TV monogram: a white `T` and teal `V` sharing one
  centerline on a dark rounded-square field.
- Synchronized the approved mark across extension icons, the side panel,
  product page, product screenshot, and Chrome Web Store artwork.

## [0.0.10] - 2026-09-29

### Changed

- Simplified the extension mark to a browser-tab window and keyhole using a
  monochrome base with one teal accent.
- Rebuilt the product introduction page around one concise message, one real
  product screenshot, three capabilities, privacy, and a single download path.
- Removed decorative color layers, stat-heavy sections, simulated interface
  controls, and scroll-dependent content visibility.

## [0.0.9] - 2026-09-29

### Added

- Self-contained responsive product introduction page for the provisional
  `https://tidr.dev/xxx` address, with light/dark themes and a live interface
  preview.
- Automated desktop and mobile landing-page checks for overflow, first-viewport
  composition, links, and preview interaction.

### Changed

- Redesigned the extension mark as stacked browser tabs with a vault dial,
  improving product identity while retaining 16px legibility.
- Updated the extension homepage and Chrome Web Store artwork to use the new
  brand and current Level 4 deep-sleep behavior.

## [0.0.8] - 2026-09-29

### Fixed

- Deep-sleep reconstruction is now serialized, so overlapping refresh requests
  cannot create multiple placeholder tabs for the same recovery record.
- Refresh now removes inactive placeholder duplicates left by earlier recovery
  races while preserving intentional duplicate tabs with independent recovery
  records.

## [0.0.7] - 2026-09-29

### Fixed

- Automatic deep-sleep recovery now restores Chrome tab groups, including
  group membership, title, color, and collapsed state.
- Legacy recovery prefers the newest snapshot that still contains group
  metadata, avoiding snapshots created after the group had already vanished.

## [0.0.6] - 2026-09-29

### Fixed

- Deep-sleep recovery metadata is now persisted independently from extension
  placeholder tabs, so reloading or upgrading the extension can rebuild tabs
  that Chrome closes during the reload.
- A one-time migration reconstructs deep-sleep records created by v0.0.2 through
  v0.0.5 from their local event journal and restores missing placeholders.
- Normal wake and manual tab-close flows clean up their recovery records to
  avoid reopening intentionally closed pages in later sessions.

## [0.0.5] - 2026-09-29

### Added

- Redesigned Tab Vault logo with a tab-stack and vault-mark silhouette that
  remains legible at 16, 32, 48, and 128 pixels.
- Complete in-product and manifest localization for Traditional Chinese,
  Japanese, Korean, Spanish, French, German, Brazilian Portuguese, and Russian.
- Region-aware locale fallback and automated interpolation-placeholder checks
  across all ten supported UI languages.

### Changed

- The side-panel brand mark and Chrome Web Store assets now use the new logo.
- Locale smoke tests cover Japanese, Korean, and Traditional Chinese layouts.

## [0.0.4] - 2026-09-28

### Changed

- Level 4 now deep-sleeps every browser-operable web or local-file tab,
  including active, pinned, audible, loading, and natively discarded tabs.
- Active tabs remain on the local placeholder until manually restored or
  selected again, preventing immediate self-restoration.
- The Level 4 warning is shown again to existing users and now explicitly
  describes interruption of active pages, audio, and loading work.
- User-protected resources and browser-internal pages remain excluded.

## [0.0.3] - 2026-09-28

### Fixed

- Level 4 deep sleep now accepts tabs that Levels 1-3 already unloaded with
  Chrome's native discard mechanism.
- Deep sleep keeps the same active, pinned, audible, loading, protected, and
  browser-internal page safeguards while upgrading native sleeping tabs.

## [0.0.2] - 2026-09-28

### Added

- Fourth-level deep sleep that replaces eligible background pages with a
  lightweight packaged placeholder after persisting the original resource.
- Redundant recovery data in IndexedDB and the placeholder URL fragment.
- Automatic restoration when a deep-sleeping tab is activated, plus explicit
  wake actions from the side panel and placeholder page.
- A first-use warning that explains unsaved form and in-page runtime state
  cannot be preserved.
- Dedicated deep-sleep state visuals and snapshot handling that always stores
  the original page URL.
- Unit and Chromium smoke coverage for payload validation, placeholder
  replacement, original-URL snapshots, and activation recovery.

## [0.0.1] - 2026-09-28

### Added

- Initial public release of the local-first Tab Vault extension.
- Automatic capture, normalized URL deduplication, local search, permanent
  groups, deterministic grouping rules, and session snapshots.
- Three progressive sleep levels for the current window, all windows, and
  broader manual coverage.
- Clear sleeping-state visuals and a dedicated wake action.
- Safe archiving, individual and batch restoration, and browser tab-group
  restoration.
- Permanent deletion for archived resources, including related group,
  event, and snapshot records.
- Validated JSON backup imports with a 50 MB file limit.
- In-product privacy disclosure, bilingual privacy policy, Chrome Web Store
  submission notes, and compliant promotional assets.
- Automated Chrome Web Store package validation.

### Changed

- Reduced production permissions to `alarms`, `contextMenus`, `sidePanel`,
  `tabGroups`, `tabs`, and `unlimitedStorage`.
- Disabled Incognito operation and added an explicit extension-page CSP.
- Normalized persisted settings and limited local event retention.
- Added confirmation before restoring snapshots containing more than 20 tabs.
- Aligned design and README documentation with the implemented v0.0.1 scope.

### Fixed

- Batch sleep now reports the actual number of discarded tabs.
- Selected-tab sleep uses the same safety checks as batch sleep.
- All-resources rendering is progressive, reducing a 2,000-item view switch
  from about 489 ms to about 30–38 ms in the automated performance fixture.
- Persistence failures no longer remove live tab-instance records.
- Imported resource IDs and deduplication keys are reconciled safely.

[0.0.26]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.26
[0.0.25]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.25
[0.0.24]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.24
[0.0.23]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.23
[0.0.21]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.21
[0.0.20]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.20
[0.0.19]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.19
[0.0.18]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.18
[0.0.17]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.17
[0.0.16]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.16
[0.0.15]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.15
[0.0.14]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.14
[0.0.13]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.13
[0.0.12]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.12
[0.0.11]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.11
[0.0.10]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.10
[0.0.9]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.9
[0.0.8]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.8
[0.0.7]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.7
[0.0.6]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.6
[0.0.5]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.5
[0.0.4]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.4
[0.0.3]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.3
[0.0.2]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.2
[0.0.1]: https://github.com/theZmemo/tab-vault-extension/releases/tag/v0.0.1
