# Jellyfin Watch Recommendations

A Jellyfin plugin that creates personalized movie and series recommendations from each user's viewing history and favorites.

## Features

- Calculates recommendations separately for each Jellyfin user using watched or started movies and series, plus favorites, as preference history.
- Recommends unwatched titles using viewing history, favorites, and ratings when available.
- Lets administrators tune similarity, rating, recency, in-library preference, and the boosts for recently watched and favorited titles from the plugin settings page.
- Refreshes each user's recommendations on a schedule.
- Optionally adds off-library movie and series candidates from Seerr when Jellyfin Enhanced (JE) is installed, Seerr is enabled and configured in JE, and the Jellyfin user is linked and eligible.
- Uses JE in the web client for off-library posters and request actions. If JE or its Seerr integration is unavailable, recommendations continue with titles from the Jellyfin library.

## Requirements

- Jellyfin Server 12.0 or later.
- **Recommended**: [Jellyfin Enhanced](https://github.com/n00bcodr/Jellyfin-Enhanced) in combination with [Seerr](https://github.com/seerr-team/seerr); it is used for Seerr candidates and JE-powered posters/request actions for off-library titles.
- **Recommended**: [KefinTweaks](https://github.com/ranaldsgift/KefinTweaks); can be used to add a recommendations row to the home screen.
- **Recommended**: [JavaScript Injector](https://github.com/n00bcodr/Jellyfin-JavaScript-Injector); required for certain features and installations.
- **Optional**: [Plugin Pages](https://github.com/IAmParadox27/jellyfin-plugin-pages); to add a recommendations page to the web client.
- **Optional**: [Custom Tabs](https://github.com/IAmParadox27/jellyfin-plugin-custom-tabs); to add the recommendations page as a Jellyfin tab.

## Install from a plugin repository

After the corresponding workflow has published a build, add one of these manifest URLs in Jellyfin under **Dashboard → Plugins → Repositories**, then install **Watch Recommendations** and restart Jellyfin if requested:

- Stable releases: `https://raw.githubusercontent.com/NoudH/Jellyfin-WatchRecommendations/master/manifest.json`
- Development releases (the `Dev` branch): `https://raw.githubusercontent.com/NoudH/Jellyfin-WatchRecommendations/Dev/manifest-dev.json`

## Use

The **Rebuild Watch Recommendations** task runs every 24 hours by default. In Jellyfin's **Dashboard → Scheduled Tasks**, change how often it runs or start it manually. A failed refresh keeps the previous list.

Adjust the ranking percentages, favorite boost, and how quickly recent viewing affects similarity from **Dashboard → Plugins → Watch Recommendations**. Changes apply on the next scheduled rebuild.

The signed-in user's recommendations are available at `GET /WatchRecommendations/recommendations`.

### Add a Recommended page to Jellyfin's menu

The page can be added to Jellyfin's user menu with [Plugin Pages](https://github.com/IAmParadox27/jellyfin-plugin-pages). This integration is optional; the plugin continues to work without it. The plugin will automatically register a **Recommended** page when **Plugin Pages** is installed.

### Add a Custom Tabs tab

Install [Custom Tabs](https://github.com/IAmParadox27/jellyfin-plugin-custom-tabs). In **Dashboard → Plugins → Custom Tabs**, create a tab named **Recommended** and use this as its HTML content:

```html
<div id="watch-recommendations-custom-tab" class="sections">
  <div class="content-primary">
    <p class="fieldDescription">Loading recommendations…</p>
  </div>
</div>
<script src="https://cdn.jsdelivr.net/gh/NoudH/Jellyfin-WatchRecommendations@latest/Jellyfin.Plugin.WatchRecommendations/Integrations/CustomTabsRecommendations.js"></script>
```

Save the tab and refresh Jellyfin. For development builds, replace `@latest` with `@Dev`. Custom Tabs and its dependency are version-specific; install releases compatible with your Jellyfin server.

### KefinTweaks home-screen row

To show only titles already in your library, add a KefinTweaks query with type **Custom Endpoint** and path `/WatchRecommendations/recommendations/items`. Set a limit in the query options.

#### Include external Seerr titles

To show library and off-library titles together in a **Recommended** row, install KefinTweaks and the JavaScript Injector plugin, then add this script in the Injector:

```javascript
window.WATCH_RECOMMENDATIONS_ROW_ORDER = 15; // Positive integer; lower values appear earlier (default: 1000)

const script = document.createElement('script');
script.src = 'https://cdn.jsdelivr.net/gh/NoudH/Jellyfin-WatchRecommendations@latest/Jellyfin.Plugin.WatchRecommendations/Integrations/KefinTweaksRecommendations.js';
script.async = true;
document.head.appendChild(script);
```

Change `WATCH_RECOMMENDATIONS_ROW_ORDER` to set the row's position alongside other home-screen rows; it must be a positive integer. Default is `1000`.

For builds from `Dev`, replace `@latest` with `@Dev`. The row shows up to 20 top-ranked titles, using normal Jellyfin cards for library titles and JE's Seerr cards for off-library titles, including JE's poster and request controls. If JE is unavailable, only library titles appear. Disable the custom endpoint row above to avoid duplicates.

## Build and test

From the repository root, with the .NET 10 SDK installed:

```powershell
dotnet test Jellyfin-WatchRecommendations.sln
dotnet build Jellyfin.Plugin.WatchRecommendations\Jellyfin.Plugin.WatchRecommendations.csproj --configuration Release
```

Run the frontend integration tests with Node.js:

```powershell
node --test Jellyfin.Plugin.WatchRecommendations.Tests\KefinTweaksRecommendations.test.cjs Jellyfin.Plugin.WatchRecommendations.Tests\ConfigurationPage.test.cjs
```

The plugin assembly is produced under `Jellyfin.Plugin.WatchRecommendations\bin\Release\net10.0\`.

## Releases

Pushing a three-part SemVer tag such as `v1.2.3` runs the stable build and test workflow, creates a GitHub Release, and updates `manifest.json`. The plugin assembly and manifest use Jellyfin-compatible four-part versions by appending `.0` (for example, `1.2.3.0`). To get the latest development build, use the `manifest-dev.json` from the Dev branch instead.