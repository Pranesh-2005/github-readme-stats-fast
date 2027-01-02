<h2 align="center">GitHub Readme Stats Fast</h2>
<p align="center">
  A faster version of <a href="https://github.com/anuraghazra/github-readme-stats"><b>anuraghazra</b></a>'s GitHub Readme Stats, with an extra Streak Card!
</p>
<p align="center">Get dynamically generated GitHub stats on your READMEs!</p>

> [!TIP]
> **GitHub stats card not loading?** `github-readme-stats.vercel.app` may answer `503 DEPLOYMENT_PAUSED`. Add `-fast` to the host and keep the rest of your URL:
> ```diff
> - https://github-readme-stats.vercel.app/api?username=YOUR_USERNAME
> + https://github-readme-stats-fast.vercel.app/api?username=YOUR_USERNAME
> ```

> [!NOTE]\
> This is a version of [GitHub Readme Stats](https://github.com/anuraghazra/github-readme-stats) with an extra Streak Card and SVG caching.

![Stats, streak, top languages and pin cards loading](https://raw.githubusercontent.com/Pranesh-2005/github-readme-stats-fast/main/assets/demo.gif)

## Add GitHub stats to your profile

Paste this into your profile `README.md` and replace `YOUR_USERNAME`:

```md
[![GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=YOUR_USERNAME&show_icons=true)](https://github.com/Pranesh-2005/github-readme-stats-fast)
[![GitHub streak](https://github-readme-stats-fast.vercel.app/api/streak?username=YOUR_USERNAME)](https://github.com/Pranesh-2005/github-readme-stats-fast)
[![Top languages](https://github-readme-stats-fast.vercel.app/api/top-langs?username=YOUR_USERNAME&layout=compact)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

<p align="center">
  <b>Used by 10,000+ developers</b> (counted since Nov 2026), about 3,000 every day.<br/>
  <a href="https://readme-stats-blog.praneshmadhan646.workers.dev">How it is built</a> · <a href="https://readme-stats-blog.praneshmadhan646.workers.dev/add-github-stats">Setup guide</a>
</p>

<p align="center">
  <b>⭐ If these cards are on your profile, please star this repo.</b><br/>
  It is free and runs on free servers; stars help more people find it.<br/>
  If your card is on your profile, a small tip on <a href="https://razorpay.me/@praneshjs">Razorpay</a> (UPI or card) helps keep it running.<br/>
  Switched to <code>-fast</code> and it fixed your profile? Tell others: a post or a blog line helps people with the same broken card find it.
</p>

<p align="center">
  <a href="https://vercel.com?utm_source=github_readme_stats_team&utm_campaign=oss">
    <img src="./powered-by-vercel.svg"/>
  </a>
  <a href="https://razorpay.me/@praneshjs">
    <img src="https://img.shields.io/badge/Support-Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white" alt="Support via Razorpay"/>
  </a>
</p>

<p align="center">
  <b>New: <a href="https://github.com/Pranesh-2005/commit-horoscope">commit-horoscope</a></b>, your commits have a birth chart.
  <a href="https://pranesh-2005.github.io/commit-horoscope/">Try it with your username</a>.<br/>
  <a href="https://github.com/Pranesh-2005/commit-horoscope">
    <img src="https://raw.githubusercontent.com/Pranesh-2005/Pranesh-2005/main/horoscope.svg" width="495" alt="Commit horoscope card: coding sign and a chart of commit hours"/>
  </a>
</p>

<p align="center">
  <a href="#all-demos">View Demo</a>
</p>

<details>
<summary>Table of contents (Click to show)</summary>

- [GitHub Stats Card](#github-stats-card)
    - [Hiding individual stats](#hiding-individual-stats)
    - [Showing additional individual stats](#showing-additional-individual-stats)
    - [Showing icons](#showing-icons)
    - [Themes](#themes)
    - [Customization](#customization)
- [GitHub Streak Card](#github-streak-card)
    - [Usage](#streak-card-usage)
    - [Options](#streak-card-options)
    - [Demo](#streak-card-demo)
    - [How streaks are calculated](#how-streaks-are-calculated)
- [GitHub Extra Pins](#github-extra-pins)
    - [Usage](#usage)
    - [Options](#options)
    - [Demo](#demo)
- [GitHub Gist Pins](#github-gist-pins)
    - [Usage](#usage-1)
    - [Options](#options-1)
    - [Demo](#demo-1)
- [Top Languages Card](#top-languages-card)
    - [Usage](#usage-2)
    - [Options](#options-2)
    - [Language stats algorithm](#language-stats-algorithm)
    - [Exclude individual repositories](#exclude-individual-repositories)
    - [Hide individual languages](#hide-individual-languages)
    - [Show more languages](#show-more-languages)
    - [Compact Language Card Layout](#compact-language-card-layout)
    - [Donut Chart Language Card Layout](#donut-chart-language-card-layout)
    - [Donut Vertical Chart Language Card Layout](#donut-vertical-chart-language-card-layout)
    - [Pie Chart Language Card Layout](#pie-chart-language-card-layout)
    - [Hide Progress Bars](#hide-progress-bars)
    - [Demo](#demo-2)
- [WakaTime Stats Card](#wakatime-stats-card)
    - [Options](#options-3)
    - [Demo](#demo-3)
- [All Demos](#all-demos)
  - [Quick Tip (Align The Cards)](#quick-tip-align-the-cards)
    - [Stats and top languages cards](#stats-and-top-languages-cards)
    - [Pinning repositories](#pinning-repositories)
- [Deploy on your own](#deploy-on-your-own)
  - [On Vercel](#on-vercel)
    - [:film\_projector: Check Out Step By Step Video Tutorial By @codeSTACKr](#film_projector-check-out-step-by-step-video-tutorial-by-codestackr)
  - [On other platforms](#on-other-platforms)
  - [Keep your fork up to date](#keep-your-fork-up-to-date)
- [:sparkling\_heart: Support the project](#sparkling_heart-support-the-project)
</details>

# GitHub Stats Card

Copy and paste this into your markdown, and that's it. Simple!

Change the `?username=` value to your GitHub username.

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005)](https://github.com/pranesh-2005/github-readme-stats-fast)
```

> [!WARNING]\
> By default, the stats card only shows statistics like stars, commits, and pull requests from public repositories. To show private statistics on the stats card, you should [deploy your own instance](#deploy-on-your-own) using your own GitHub API token.

> [!WARNING]\
> I’m using Vercel’s free tier for deployment. Due to limited CPU resources, the cards are cached for a certain period. The exact cache timings are provided below—please refer to them accordingly.

| Card Name | Example API URL | Cache Duration | Stale-While-Revalidate |
| --- | --- | --- | --- |
| User Stats Card | `api?username=Pranesh-2005` | 1 day | 1 day |
| Top Languages Card | `api/top-langs?username=Pranesh-2005` | 1 day | 1 day |
| Streak Card | `api/streak?username=Pranesh-2005` | 1 hour | 1 hour |
| WakaTime Card | `api/wakatime?username=PraneshJs` | 1 day | 1 day |
| Repo Pin Card | `api/pin?username=Pranesh-2005&repo=github-readme-stats-fast` | 7 days | 7 days |
| Gist Card | `api/gist?id=1345eef09799d4e6ac4c9cce08805875` | 7 days | 7 days |

> [!NOTE]\
> The same duration is used for the browser cache (`max-age`) and the CDN cache (`s-maxage`). Once the cache duration expires, the card is still served instantly from cache for the `stale-while-revalidate` window above, while a fresh copy is fetched in the background—so a card can be up to twice the listed duration old before the new version is served.

> [!NOTE]\
> Available ranks are S (top 1%), A+ (12.5%), A (25%), A- (37.5%), B+ (50%), B (62.5%), B- (75%), C+ (87.5%) and C (everyone). This ranking scheme is based on the [Japanese academic grading](https://wikipedia.org/wiki/Academic_grading_in_Japan) system. The global percentile is calculated as a weighted sum of percentiles for each statistic (number of commits, pull requests, reviews, issues, stars, and followers), based on the cumulative distribution function of the [exponential](https://wikipedia.org/wiki/exponential_distribution) and the [log-normal](https://wikipedia.org/wiki/Log-normal_distribution) distributions. The implementation can be investigated at [src/calculateRank.js](https://github.com/pranesh-2005/github-readme-stats-fast/blob/main/src/calculateRank.js). The circle around the rank shows 100 minus the global percentile.

### Hiding individual stats

You can pass a query parameter `&hide=` to hide any specific stats with comma-separated values.

> Options: `&hide=stars,commits,prs,issues,contribs`

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=pranesh-2005&hide=contribs,prs)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Showing additional individual stats

You can pass a query parameter `&show=` to show any specific additional stats with comma-separated values.

> Options: `&show=reviews,discussions_started,discussions_answered,prs_merged,prs_merged_percentage`

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=pranesh-2005&show=reviews,discussions_started,discussions_answered,prs_merged,prs_merged_percentage)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Showing icons

To enable icons, you can pass `&show_icons=true` in the query param, like so:

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Themes

With inbuilt themes, you can customize the look of the card without doing any [manual customization](#customization).

Use `&theme=THEME_NAME` parameter like so :

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&theme=radical)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

#### All inbuilt themes

GitHub Readme Stats comes with several built-in themes (e.g. `dark`, `radical`, `merko`, `gruvbox`, `tokyonight`, `onedark`, `cobalt`, `synthwave`, `highcontrast`, `dracula`).

<img src="https://res.cloudinary.com/anuraghazra/image/upload/v1595174536/grs-themes_l4ynja.png" alt="GitHub Readme Stats Themes" width="600px"/>

You can look at a preview for [all available themes](themes/README.md) or check out the [theme config file](themes/index.js). Please note that we paused the addition of new themes to decrease maintenance efforts; all pull requests related to new themes will be closed.

#### Responsive Card Theme

[![Pranesh's GitHub stats-Dark](.github/cards/stats-show-icons-dark.svg#gh-dark-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#responsive-card-theme#gh-dark-mode-only)
[![Pranesh's GitHub stats-Light](.github/cards/stats-show-icons-default.svg#gh-light-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#responsive-card-theme#gh-light-mode-only)

Since GitHub will re-upload the cards and serve them from their [CDN](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls), we cannot infer the browser/GitHub theme on the server side. There are, however, four methods you can use to create dynamic themes on the client side.

##### Use the transparent theme

We have included a `transparent` theme that has a transparent background. This theme is optimized to look good on GitHub's dark and light default themes. You can enable this theme using the `&theme=transparent` parameter like so:

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&theme=transparent)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

<details>
<summary>:eyes: Show example</summary>

![Pranesh's GitHub stats](.github/cards/stats-show-icons-transparent.svg)

</details>

##### Add transparent alpha channel to a theme's bg\_color

You can use the `bg_color` parameter to make any of [the available themes](themes/README.md) transparent. This is done by setting the `bg_color` to a color with a transparent alpha channel (e.g. `bg_color=00000000`):

```md
[![Pranesh's GitHub stats](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&bg_color=00000000)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

<details>
<summary>:eyes: Show example</summary>

![Pranesh's GitHub stats](.github/cards/stats-show-icons-bg-color-00000000.svg)

</details>

##### Use GitHub's theme context tag

You can use [GitHub's theme context](https://github.blog/changelog/2021-11-24-specify-theme-context-for-images-in-markdown/) tags to switch the theme based on the user's GitHub theme automatically. This is done by appending `#gh-dark-mode-only` or `#gh-light-mode-only` to the end of an image URL. This tag will define whether the image specified in the markdown is only shown to viewers using a light or a dark GitHub theme:

```md
[![Pranesh's GitHub stats-Dark](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&theme=dark#gh-dark-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#gh-dark-mode-only)
[![Pranesh's GitHub stats-Light](https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&theme=default#gh-light-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#gh-light-mode-only)
```

<details>
<summary>:eyes: Show example</summary>

[![Pranesh's GitHub stats-Dark](.github/cards/stats-show-icons-dark.svg#gh-dark-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#gh-dark-mode-only)
[![Pranesh's GitHub stats-Light](.github/cards/stats-show-icons-default.svg#gh-light-mode-only)](https://github.com/Pranesh-2005/github-readme-stats-fast#gh-light-mode-only)

</details>

##### Use GitHub's new media feature

You can use [GitHub's new media feature](https://github.blog/changelog/2022-05-19-specify-theme-context-for-images-in-markdown-beta/) in HTML to specify whether to display images for light or dark themes. This is done using the HTML `<picture>` element in combination with the `prefers-color-scheme` media feature.

```html
<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
<picture>
  <source
    srcset="https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true&theme=dark"
    media="(prefers-color-scheme: dark)"
  />
  <source
    srcset="https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true"
    media="(prefers-color-scheme: light), (prefers-color-scheme: no-preference)"
  />
  <img src="https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005&show_icons=true" />
</picture>
</a>
```

<details>
<summary>:eyes: Show example</summary>

<picture>
  <source
    srcset=".github/cards/stats-show-icons-dark.svg"
    media="(prefers-color-scheme: dark)"
  />
  <source
    srcset=".github/cards/stats-show-icons.svg"
    media="(prefers-color-scheme: light), (prefers-color-scheme: no-preference)"
  />
  <img src=".github/cards/stats-show-icons.svg" />
</picture>

</details>

### Customization

You can customize the appearance of all your cards however you wish with URL parameters.

#### Common Options

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `title_color` | Card's title color. | string (hex color) | `2f80ed` |
| `text_color` | Body text color. | string (hex color) | `434d58` |
| `icon_color` | Icon color, if the card has icons. | string (hex color) | `4c71f2` |
| `border_color` | Card's border color. Does not apply when `hide_border` is enabled. | string (hex color) | `e4e2e2` |
| `bg_color` | Card's background color. | string (hex color or a gradient in the form of *angle,start,end*) | `fffefe` |
| `hide_border` | Hides the card's border. | boolean | `false` |
| `theme` | Name of the theme, choose from [all available themes](themes/README.md). | enum | `default` |
| `cache_seconds` | Sets the stats card cache duration in seconds (min: 43200, max: 172800). The other card endpoints use fixed durations listed above. | integer | `86400` |
| `locale` | Sets the language of the card. See the [full list of available locales](#available-locales). | enum | `en` |
| `border_radius` | Corner rounding on the card. | number | `4.5` |

##### Gradient in bg\_color

You can provide multiple comma-separated values in the bg\_color option to render a gradient with the following format:

    &bg_color=DEG,COLOR1,COLOR2,COLOR3...COLOR10

##### Available locales

Here is a list of all available locales:

<table>
<tr><td>

| Code | Locale |
| --- | --- |
| `cn` | Chinese |
| `zh-tw` | Chinese (Taiwan) |
| `ar` | Arabic |
| `cs` | Czech |
| `de` | German |
| `en` | English |
| `bn` | Bengali |
| `es` | Spanish |
| `fr` | French |
| `hu` | Hungarian |
| `it` | Italian |

</td><td>

| Code | Locale |
| --- | --- |
| `ja` | Japanese |
| `kr` | Korean |
| `nl` | Dutch |
| `pt-pt` | Portuguese (Portugal) |
| `pt-br` | Portuguese (Brazil) |
| `np` | Nepali |
| `el` | Greek |
| `ru` | Russian |
| `uk-ua` | Ukrainian |
| `id` | Indonesian |
| `ml` | Malayalam |

</td><td>

| Code | Locale |
| --- | --- |
| `my` | Malay |
| `sk` | Slovak |
| `tr` | Turkish |
| `pl` | Polish |
| `uz` | Uzbek |
| `vi` | Vietnamese |
| `se` | Swedish |
| `az` | Azerbaijani |
| `sr` | Serbian (Cyrillic) |
| `sr-latn` | Serbian (Latin) |

</td></tr>
</table>

If we don't support your language, please consider contributing! You can find more information about how to do it in our [contributing guidelines](CONTRIBUTING.md#translations-contribution).

#### Stats Card Exclusive Options

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `hide` | Hides the [specified items](#hiding-individual-stats) from stats. | string (comma-separated values) | `null` |
| `hide_title` | Hides the title of your stats card. | boolean | `false` |
| `card_width` | Sets the card's width manually. | number | `500px  (approx.)` |
| `hide_rank` | Hides the rank and automatically resizes the card width. | boolean | `false` |
| `rank_icon` | Shows alternative rank icon (i.e. `github`, `percentile` or `default`). | enum | `default` |
| `show_icons` | Shows icons near all stats. | boolean | `false` |
| `include_all_commits` | Count all commits instead of commits from the past year. | boolean | `false` |
| `line_height` | Sets the line height between text. | integer | `25` |
| `exclude_repo` | Excludes specified repositories. | string (comma-separated values) | `null` |
| `custom_title` | Sets a custom title for the card. | string | `<username> GitHub Stats` |
| `text_bold` | Uses bold text. | boolean | `true` |
| `disable_animations` | Disables all animations in the card. | boolean | `false` |
| `ring_color` | Color of the rank circle. | string (hex color) | `2f80ed` |
| `number_format` | Switches between two available formats for displaying the card values: `short` (e.g. `6.6k`) and `long` (e.g. `6626`). | enum | `short` |
| `show` | Shows [additional items](#showing-additional-individual-stats) on stats card (i.e. `reviews`, `discussions_started`, `discussions_answered`, `prs_merged` or `prs_merged_percentage`). | string (comma-separated values) | `null` |

> [!NOTE]\
> When hide\_rank=`true`, the minimum card width is 270 px + the title length and padding.

***
# GitHub Streak Card

The GitHub Streak Card displays your current and longest contribution streaks on GitHub.

## Streak card usage

Change the `?username=` value to your GitHub username.

```md
[![GitHub Streak](https://github-readme-stats-fast.vercel.app/api/streak?username=pranesh-2005)](https://github.com/pranesh-2005/github-readme-stats-fast)
```

## Streak card options

You can customize the streak card with the options below.

| Name   | Description                | Type   | Default value |
|--------|----------------------------|--------|--------------|
| `theme` | Name of the card theme. Choose from [all available themes](#themes). | enum | `default` |
| `border_radius` | Corner rounding on the card. | number | `4.5` |
| `disable_animations` | Disables all animations in the card. | boolean | `false` |
| `ring_color` | Color of the ring, the fire icon and the "Current Streak" label. | string (hex color) | the theme's `icon_color`, or `orange` on the default theme |
| `icon_color` | Accent color used when `ring_color` is not set. | string (hex color) | the theme's `icon_color` |
| `exclude_days` | Comma-separated three-letter English weekday names to exclude from streak calculations (e.g. `Sat,Sun`). | string (comma-separated values) | `null` |
| `git_domain` | Reads from a [Gitea or Forgejo server](#cards-for-other-git-servers) instead of GitHub, e.g. `codeberg.org`. | string | `null` |
| `locale` | Sets the language of the card labels and dates. See the [full list of available locales](#available-locales). | enum | `en` |

Named themes use their own `icon_color` for the ring, fire icon and "Current Streak" label; the `default` theme keeps orange.

**Example with theme:**

```md
[![GitHub Streak](https://github-readme-stats-fast.vercel.app/api/streak?username=pranesh-2005&theme=radical)](https://github.com/pranesh-2005/github-readme-stats-fast)
```

## Streak card demo

![GitHub Streak](.github/cards/streak.svg)

## How streaks are calculated

- **Data source:** the card reads your GitHub contribution calendar (per-day contribution counts) for every year GitHub lists you as having contributed, so streaks and the total cover your whole history, not just the last year.
- **What counts as a day:** any day with at least one contribution. A day with zero contributions ends a streak.
- **Current streak:** counted backwards from today. If you have not contributed yet today, the streak still counts as long as you contributed yesterday; it only resets to 0 once a full day has passed with no contributions.
- **Longest streak:** the longest run of consecutive contribution days in your whole history.
- **Days are in UTC by default:** "today" and "yesterday" are UTC calendar days unless you add `&timezone=` with an IANA time zone name, such as `&timezone=Asia/Kolkata` or `&timezone=America/Los_Angeles`. With it, the current streak follows your own day, so it no longer drops to 0 in your evening before your day is over. An unknown name shows an error card. Each year's calendar is still fetched from 1 January 00:00 UTC to 31 December 23:59 UTC, so a commit made close to midnight may still land on a different day than you expect.
- **Excluding days of the week:** add `&exclude_days=Sat,Sun` (comma-separated three-letter English weekday names: `Sun`, `Mon`, `Tue`, `Wed`, `Thu`, `Fri`, `Sat`) to skip specific weekdays. Excluded days neither extend nor break a streak, while contributions made on excluded days still count toward your total contributions. An unknown day name shows an error card.
- **Updates are not instant:** the streak card is cached for 1 hour (`cache_seconds` is not supported for this card), and after that a stale copy can still be served while a fresh one is fetched in the background (see the [cache durations](#github-stats-card) table above). A new contribution usually shows up within an hour, but can take up to about two hours.

***

# GitHub Extra Pins

GitHub extra pins allow you to pin more than 6 repositories on your GitHub profile README.

Yay! You are no longer limited to 6 pinned repositories.

### Usage

Copy-paste this code into your README and change the links.

Endpoint: `api/pin?username=Pranesh-2005&repo=github-readme-stats-fast`

```md
[![Readme Card](https://github-readme-stats-fast.vercel.app/api/pin?username=Pranesh-2005&repo=github-readme-stats-fast)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Options

You can customize the appearance and behavior of the pinned repository card using the [common options](#common-options) and exclusive options listed in the table below.

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `show_owner` | Shows the repo's owner name. | boolean | `false` |
| `description_lines_count` | Manually set the number of lines for the description. Specified value will be clamped between 1 and 3. If this parameter is not specified, the number of lines will be automatically adjusted according to the actual length of the description. | number | `null` |
| `git_domain` | Reads from a [Gitea or Forgejo server](#cards-for-other-git-servers) instead of GitHub, e.g. `codeberg.org`. | string | `null` |

### Demo

![Readme Card](.github/cards/pin-github-readme-stats.svg)

Use the `show_owner` query option to include the repo's owner username.

![Readme Card](.github/cards/pin-github-readme-stats-show-owner.svg)

# GitHub Gist Pins

GitHub gist pins allow you to pin gists on your GitHub profile README.

### Usage

Copy-paste this code into your README and change the links.

Endpoint: `api/gist?id=1345eef09799d4e6ac4c9cce08805875`

```md
[![Gist Card](https://github-readme-stats-fast.vercel.app/api/gist?id=1345eef09799d4e6ac4c9cce08805875)](https://gist.github.com/pranesh-2005/1345eef09799d4e6ac4c9cce08805875/)
```

### Options

You can customize the appearance and behavior of the gist card using the [common options](#common-options) and exclusive options listed in the table below.

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `show_owner` | Shows the gist's owner name. | boolean | `false` |

### Demo

![Gist Card](.github/cards/gist.svg)

Use the `show_owner` query option to include the gist's owner username.

![Gist Card](.github/cards/gist-show-owner.svg)

# Top Languages Card

The top languages card shows a GitHub user's most frequently used languages.

> [!WARNING]\
> By default, the language card shows language results only from public repositories. To include languages used in private repositories, you should [deploy your own instance](#deploy-on-your-own) using your own GitHub API token.

> [!NOTE]\
> Top Languages does not indicate the user's skill level or anything like that; it's a GitHub metric to determine which languages have the most code on GitHub.

> [!WARNING]\
> This card shows language usage only inside your own non-forked repositories, not depending on who the author of the commits is. It does not include your contributions to other users' or organizations' repositories. Currently, there is no way to get this data from the GitHub API. If you want this behavior to be improved you can support [this feature request](https://github.com/orgs/community/discussions/18230) created by [@rickstaa](https://github.com/rickstaa) inside GitHub Community.

> [!WARNING]\
> This card counts your 200 most recently pushed repositories. Reading more would make it too slow for accounts with very many repositories.

### Usage

Copy-paste this code into your README and change the links.

Endpoint: `api/top-langs?username=Pranesh-2005`

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Options

You can customize the appearance and behavior of the top languages card using the [common options](#common-options) and exclusive options listed in the table below.

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `hide` | Hides the [specified languages](#hide-individual-languages) from the card. | string (comma-separated values) | `null` |
| `hide_title` | Hides the title of your card. | boolean | `false` |
| `layout` | Switches between five available layouts `normal` & `compact` & `donut` & `donut-vertical` & `pie`. | enum | `normal` |
| `card_width` | Sets the card's width manually. | number | `300` |
| `langs_count` | Shows more languages on the card, between 1-20. | integer | `5` for `normal` and `donut`, `6` for other layouts |
| `exclude_repo` | Excludes specified repositories. | string (comma-separated values) | `null` |
| `custom_title` | Sets a custom title for the card. | string | `Most Used Languages` |
| `disable_animations` | Disables all animations in the card. | boolean | `false` |
| `hide_progress` | Uses the compact layout option, hides percentages, and removes the bars. | boolean | `false` |
| `size_weight` | Configures language stats algorithm (see [Language stats algorithm](#language-stats-algorithm)). | number | `1` |
| `count_weight` | Configures language stats algorithm (see [Language stats algorithm](#language-stats-algorithm)). | number | `0` |
| `git_domain` | Reads from a [Gitea or Forgejo server](#cards-for-other-git-servers) instead of GitHub, e.g. `codeberg.org`. | string | `null` |

> [!WARNING]\
> Language names should be URI-escaped, as specified in [Percent Encoding](https://en.wikipedia.org/wiki/Percent-encoding)
> (e.g. `c++` should become `c%2B%2B`, `jupyter notebook` should become `jupyter%20notebook`, etc.) You can use
> [urlencoder.org](https://www.urlencoder.org/) to help you do this automatically.

### Language stats algorithm

We use the following algorithm to calculate the language percentages on the language card:

```js
ranking_index = (byte_count ^ size_weight) * (repo_count ^ count_weight)
```

By default, only the byte count is used for determining the language percentages shown on the language card (i.e. `size_weight=1` and `count_weight=0`). You can, however, use the `&size_weight=` and `&count_weight=` options to weight the language usage calculation. The values must be positive real numbers. [More details about the algorithm can be found here](https://github.com/anuraghazra/github-readme-stats/issues/1600#issuecomment-1046056305).

*   `&size_weight=1&count_weight=0` - *(default)* Orders by byte count.
*   `&size_weight=0.5&count_weight=0.5` - *(recommended)* Uses both byte and repo count for ranking.
*   `&size_weight=0&count_weight=1` - Orders by repo count.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&size_weight=0.5&count_weight=0.5)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Exclude individual repositories

You can use the `&exclude_repo=repo1,repo2` parameter to exclude individual repositories.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&exclude_repo=github-readme-stats,Pranesh-2005.github.io)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Hide individual languages

You can use `&hide=language1,language2` parameter to hide individual languages.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&hide=javascript,html)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Show more languages

You can use the `&langs_count=` option to increase or decrease the number of languages shown on the card. Valid values are integers between 1 and 20 (inclusive). By default, it is set to `5` for `normal` & `donut` and `6` for other layouts.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&langs_count=8)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Compact Language Card Layout

You can use the `&layout=compact` option to change the card design.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&layout=compact)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Donut Chart Language Card Layout

You can use the `&layout=donut` option to change the card design.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&layout=donut)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Donut Vertical Chart Language Card Layout

You can use the `&layout=donut-vertical` option to change the card design.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&layout=donut-vertical)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Pie Chart Language Card Layout

You can use the `&layout=pie` option to change the card design.

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&layout=pie)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Hide Progress Bars

You can use the `&hide_progress=true` option to hide the percentages and the progress bars (layout will be automatically set to `compact`).

```md
[![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&hide_progress=true)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Demo

![Top Langs](.github/cards/top-langs.svg)

*   Compact layout

![Top Langs](.github/cards/top-langs-compact.svg)

*   Donut Chart layout

[![Top Langs](.github/cards/top-langs-donut.svg)](https://github.com/Pranesh-2005/github-readme-stats-fast)

*   Donut Vertical Chart layout

[![Top Langs](.github/cards/top-langs-donut-vertical.svg)](https://github.com/Pranesh-2005/github-readme-stats-fast)

*   Pie Chart layout

[![Top Langs](.github/cards/top-langs-pie.svg)](https://github.com/Pranesh-2005/github-readme-stats-fast)

*   Hidden progress bars

![Top Langs](.github/cards/top-langs-hide-progress.svg)

# WakaTime Stats Card

> [!WARNING]\
> Please be aware that we currently only show data from WakaTime profiles that are public. You therefore have to make sure that **BOTH** `Display code time publicly` and `Display languages, editors, OS, categories publicly` are enabled.

Change the `?username=` value to your [WakaTime](https://wakatime.com) username.

```md
[![Pranesh's WakaTime stats](https://github-readme-stats-fast.vercel.app/api/wakatime?username=PraneshJs)](https://github.com/Pranesh-2005/github-readme-stats-fast)
```

### Options

You can customize the appearance and behavior of the WakaTime stats card using the [common options](#common-options) and exclusive options listed in the table below.

| Name | Description | Type | Default value |
| --- | --- | --- | --- |
| `hide` | Hides the languages specified from the card. | string (comma-separated values) | `null` |
| `hide_title` | Hides the title of your card. | boolean | `false` |
| `line_height` | Sets the line height between text. | integer | `25` |
| `hide_progress` | Hides the progress bar and percentage. | boolean | `false` |
| `custom_title` | Sets a custom title for the card. | string | `WakaTime Stats` |
| `layout` | Switches between two available layouts `default` & `compact`. | enum | `default` |
| `langs_count` | Limits the number of languages on the card, defaults to all reported languages. | integer | `null` |
| `api_domain` | Sets a custom API domain for the card, e.g. to use services like [Hakatime](https://github.com/mujx/hakatime) or [Wakapi](https://github.com/muety/wakapi). | string | `wakatime.com` |
| `display_format` | Sets the WakaTime stats display format. Choose `time` to display time-based stats or `percent` to show percentages. | enum | `time` |
| `disable_animations` | Disables all animations in the card. | boolean | `false` |

### Demo

![Pranesh's WakaTime stats](.github/cards/wakatime.svg)

![Pranesh's WakaTime stats](https://github-readme-stats-fast.vercel.app/api/wakatime?username=PraneshJs&hide_progress=true)

*   Compact layout

![Pranesh's WakaTime stats](.github/cards/wakatime-compact.svg)

***

# Cards for other git servers

The streak, extra pins and top languages cards can also read from a [Gitea](https://about.gitea.com) or [Forgejo](https://forgejo.org) server. The public instance allows `codeberg.org` and `gitea.com`. Add `&git_domain=` with the server's domain:

```md
![Top Langs](https://github-readme-stats-fast.vercel.app/api/top-langs?username=USERNAME&git_domain=codeberg.org)
![Repo](https://github-readme-stats-fast.vercel.app/api/pin?username=USERNAME&repo=REPO&git_domain=codeberg.org)
![Streak](https://github-readme-stats-fast.vercel.app/api/streak?username=USERNAME&git_domain=codeberg.org)
```

*   Only public data is read, and no token is sent to the server.
*   To allow other servers on [your own deployment](#deploy-on-your-own), set the `GIT_DOMAINS` env variable to a comma-separated list, e.g. `git.example.com,example.org:3000/git`. They must use HTTPS.
*   Redirects are not followed, and a card gives up if the server takes longer than 8 seconds in total.
*   The top languages card counts the 30 most recently updated of the first 200 repositories, without forks and mirrors.
*   The streak card only covers about the last year, because the server's activity graph goes no further back.
*   The stats card doesn't support `git_domain` yet.

# All Demos

*   Default

![Pranesh's GitHub stats](.github/cards/stats.svg)

*   Hiding specific stats

![Pranesh's GitHub stats](.github/cards/stats-hide-contribs-issues.svg)

*   Showing additional stats

![Pranesh's GitHub stats](.github/cards/stats-show-icons-show-reviews-discussions-started-discussion.svg)

*   Showing icons

![Pranesh's GitHub stats](.github/cards/stats-hide-issues-show-icons.svg)

*   Shows GitHub logo instead of rank level

![Pranesh's GitHub stats](.github/cards/stats-rank-icon-github.svg)

*   Shows user rank percentile instead of rank level

![Pranesh's GitHub stats](.github/cards/stats-rank-icon-percentile.svg)

*   Customize Border Color

![Pranesh's GitHub stats](.github/cards/stats-border-color-2e4058.svg)

*   Include All Commits

![Pranesh's GitHub stats](.github/cards/stats-include-all-commits.svg)

*   Themes

Choose from any of the [default themes](#themes)

![Pranesh's GitHub stats](.github/cards/stats-show-icons-radical.svg)

*   Gradient

![Pranesh's GitHub stats](.github/cards/stats-bg-color-30-e96443-904e95-title-color-fff-text-color-f.svg)

*   Customizing stats card

![Pranesh's GitHub stats](.github/cards/stats-show-icons-title-color-fff-icon-color-79ff97-text-colo.svg)

*   Setting card locale

![Pranesh's GitHub stats](.github/cards/stats-locale-es.svg)

*   Customizing repo card

![Customized Card](.github/cards/pin-github-readme-stats-title-color-fff-icon-color-f9f9f9-te.svg)

*   Gist card

![Gist Card](.github/cards/gist.svg)

*   Customizing gist card

![Gist Card](.github/cards/gist-calm.svg)

*   Top languages

![Top Langs](.github/cards/top-langs.svg)

*   WakaTime card

![Pranesh's WakaTime stats](.github/cards/wakatime.svg)

***

## Quick Tip (Align The Cards)

By default, GitHub does not lay out the cards side by side. To do that, you can use the following approaches:

### Stats and top languages cards

```html
<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img height=200 align="center" src="https://github-readme-stats-fast.vercel.app/api?username=Pranesh-2005" />
</a>
<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img height=200 align="center" src="https://github-readme-stats-fast.vercel.app/api/top-langs?username=Pranesh-2005&layout=compact&langs_count=8&card_width=320" />
</a>
```

<details>
<summary>:eyes: Show example</summary>

<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img height=200 align="center" src=".github/cards/stats.svg" />
</a>
<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img height=200 align="center" src=".github/cards/top-langs-compact-langs-count-8-card-width-320.svg" />
</a>

</details>

### Pinning repositories

```html
<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img align="center" src="https://github-readme-stats-fast.vercel.app/api/pin?username=Pranesh-2005&repo=github-readme-stats-fast" />
</a>
<a href="https://github.com/Pranesh-2005/AI-Generated-Video-Detector">
  <img align="center" src="https://github-readme-stats-fast.vercel.app/api/pin?username=Pranesh-2005&repo=AI-Generated-Video-Detector" />
</a>
```

<details>
<summary>:eyes: Show example</summary>

<a href="https://github.com/Pranesh-2005/github-readme-stats-fast">
  <img align="center" src=".github/cards/pin-github-readme-stats-fast.svg" />
</a>
<a href="https://github.com/Pranesh-2005/AI-Generated-Video-Detector">
  <img align="center" src=".github/cards/pin-ai-generated-video-detector.svg" />
</a>

</details>

# FAQ

### Why is my GitHub stats card not showing?

Open the image address in your browser. If it says `503 DEPLOYMENT_PAUSED`, the host it points to is switched off. Change `github-readme-stats.vercel.app` to `github-readme-stats-fast.vercel.app` and keep the rest of the URL.

### Is this an alternative to github-readme-stats?

Yes. It is open source (MIT), built on [anuraghazra/github-readme-stats](https://github.com/anuraghazra/github-readme-stats). It takes the same card URLs, adds a streak card and caches rendered cards. You can use the hosted version or [deploy your own](#deploy-on-your-own).

### Is it free?

Yes. There is no account, sign-up or paid plan.

### How often do the cards update?

Stats and top languages are cached for 1 day, the streak card for 1 hour, and repository and gist pins for 7 days.

### Can it count private contributions?

The hosted version reads public data. To include private repositories, see [Private repositories](#private-repositories).

# Private repositories

The hosted cards can't see private repositories. Include them with your own GitHub token, in one of two ways.

*   **Your own server:** [deploy your own copy](#deploy-on-your-own) and use its address in the card links.
*   **GitHub Actions, no server:** the [GitHub Readme Stats Fast Action](https://github.com/Pranesh-2005/github-readme-stats-fast-action) saves the cards as files in your profile repository.

For the Action, [create a personal access token](https://github.com/settings/tokens/new) with the `repo` and `read:user` scopes and save it as a repository secret named `CARDS_TOKEN`. `repo` also allows writing, so keep the token only in secrets. Then add `.github/workflows/cards.yml` to your profile repository:

```yaml
name: Update README cards

on:
  schedule:
    - cron: "0 0 * * *"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  cards:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: Pranesh-2005/github-readme-stats-fast-action@v1
        with:
          card: top-langs
          options: username=${{ github.repository_owner }}&layout=compact&langs_count=10
          path: profile/top-langs.svg
          token: ${{ secrets.CARDS_TOKEN }}

      - run: |
          git config user.name "github-actions"
          git config user.email "github-actions@users.noreply.github.com"
          git add profile
          git commit -m "Update README cards" || echo "No changes to commit"
          git push
```

Run the workflow once from the Actions tab, then add `![Top Langs](./profile/top-langs.svg)` to your README.

# Credits

This project is built on [GitHub Readme Stats](https://github.com/anuraghazra/github-readme-stats), created by [Anurag Hazra](https://github.com/anuraghazra) and built by [its many contributors](https://github.com/anuraghazra/github-readme-stats/graphs/contributors). The cards, themes and most of the options are their work. It is used here under the [MIT license](./LICENSE).

# Deploy on your own

## On Vercel

### :film\_projector: [Check Out Step By Step Video Tutorial By @codeSTACKr](https://youtu.be/n6d4KHSKqGk?t=107)


[![Deploy to Vercel](https://vercel.com/button)](https://vercel.com/import/project?template=https://github.com/Pranesh-2005/github-readme-stats-fast)

<details>
 <summary><b>:hammer_and_wrench: Step-by-step guide on setting up your own Vercel instance</b></summary>

1.  Go to [vercel.com](https://vercel.com/).
2.  Click on `Log in`.
    ![](https://files.catbox.moe/pcxk33.png)
3.  Sign in with GitHub by pressing `Continue with GitHub`.
    ![](https://files.catbox.moe/b9oxey.png)
4.  Sign in to GitHub and allow access to all repositories if prompted.
5.  Fork this repo.
6.  Go back to your [Vercel dashboard](https://vercel.com/dashboard).
7.  To import a project, click the `Add New...` button and select the `Project` option.
    ![](https://files.catbox.moe/3n76fh.png)
8.  Click the `Continue with GitHub` button, search for the required Git Repository and import it by clicking the `Import` button. Alternatively, you can import a Third-Party Git Repository using the `Import Third-Party Git Repository ->` link at the bottom of the page.
    ![](https://files.catbox.moe/mg5p04.png)
9.  Create a personal access token (PAT) [here](https://github.com/settings/tokens/new) and enable the `repo` and `user` permissions (this allows access to see private repo and user stats).
10. Add the PAT as an environment variable named `PAT_1` (as shown).
    ![](https://files.catbox.moe/0yclio.png)
11. Click deploy, and you're good to go. See your domains to use the API!

</details>

## On other platforms

> [!WARNING]\
> This way of using GitHub Readme Stats Fast is not officially supported and was added to cater to some particular use cases where Vercel could not be used. The support for this method, therefore, is limited.

<details>
<summary><b>:hammer_and_wrench: Step-by-step guide for deploying on other platforms</b></summary>

1.  Fork or clone this repo as per your needs.
2.  Run `npm i` (`express` is already in the dependencies).
3.  Run `node express.js` to start the server, or set the entry point to `express.js` in `package.json` if you're deploying on a managed service.
4.  You're done 🎉

</details>

## Keep your fork up to date

You can keep your fork, and thus your private Vercel instance, up to date with the upstream using GitHub's [Sync Fork button](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork). You can also use the [pull](https://github.com/wei/pull) package created by [@wei](https://github.com/wei) to automate this process.

# :sparkling\_heart: Support the project

I open-source almost everything I can and try to reply to everyone needing help using these projects. Obviously,
this takes time. You can use this service for free.

If this project helped you, you can support its development here:

<p align="center">
  <a href="https://razorpay.me/@praneshjs">
    <img src="https://img.shields.io/badge/Support-Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white" alt="Support via Razorpay"/>
  </a>
</p>

Thanks! :heart:

***

Contributions are welcome! <3 See [CONTRIBUTING.md](CONTRIBUTING.md) and pick a [good first issue](https://github.com/Pranesh-2005/github-readme-stats-fast/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22).

Made with :heart: and JavaScript.
