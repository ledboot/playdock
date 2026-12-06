/**
 * SEO landing-page matrix.
 *
 * Each entry targets one search intent that the /category/* hubs do not own, so
 * the two families never compete for the same query. `query` is passed straight
 * to the public games API; every field there is a real, server-side filter.
 *
 * Copy is authored per language rather than pulled from the shared dictionary:
 * landing pages carry the long-tail wording, and keeping it inline makes it
 * obvious when a page still needs work.
 */

export type CollectionTheme = 'default' | 'christmas';

export interface CollectionQuery {
  q?: string;
  category?: string;
  tag?: string;
  mobileOnly?: boolean;
  sort?: 'popular' | 'newest' | 'rating' | 'updated';
}

export interface CollectionFaq {
  q: string;
  a: string;
}

export interface CollectionDef {
  slug: string;
  theme?: CollectionTheme;
  query: CollectionQuery;
  /** SEO <title>; %s is replaced with the live game count. */
  titleEn: string;
  titleZh: string;
  h1En: string;
  h1Zh: string;
  kickerEn: string;
  kickerZh: string;
  metaDescEn: string;
  metaDescZh: string;
  introEn: string[];
  introZh: string[];
  highlightsEn: string[];
  highlightsZh: string[];
  faqsEn: CollectionFaq[];
  faqsZh: CollectionFaq[];
  /** Slugs of sibling collections shown as internal links. */
  related: string[];
  /** Category slugs linked underneath the grid. */
  categories: string[];
}

export const COLLECTIONS: CollectionDef[] = [
  {
    slug: 'free-browser-games',
    query: { sort: 'popular' },
    titleEn: 'Free Browser Games — %s HTML5 Titles, No Signup | PlayDock',
    titleZh: '免费在线网页游戏 — %s 款 HTML5 游戏免注册即玩 | 游舱 PlayDock',
    h1En: 'Free Browser Games You Can Play Instantly',
    h1Zh: '免下载、免注册的免费在线网页游戏',
    kickerEn: 'No download · No signup · No install',
    kickerZh: '免下载 · 免注册 · 免安装',
    metaDescEn:
      'Play %s free browser games instantly. Every title runs in an isolated sandbox with no download, no account and no plugin — works on desktop, tablet and phone.',
    metaDescZh:
      '直接在线畅玩 %s 款免费网页游戏。全部游戏运行于独立沙箱，免下载、免注册、免插件，桌面、平板与手机均可即开即玩。',
    introEn: [
      'PlayDock collects free browser games that start the moment you click a cover. There is no launcher to download, no account to create and no plugin to install — the game runs inside a plain browser tab.',
      'Every self-hosted title executes in an isolated cross-origin sandbox, so a game cannot touch other sites you have open. External titles are checked for availability before they are listed.',
      'Use the categories above to narrow by genre, or search by name if you already know what you want to play.',
    ],
    introZh: [
      '游舱 PlayDock 收录的免费网页游戏，点击封面即刻开始。无需下载启动器、无需注册账号、无需安装插件——游戏直接运行在普通浏览器标签页里。',
      '站内自研游戏全部运行在独立的跨源安全沙箱中，游戏无法访问你正在打开的其它网站；外部收录作品在上架前均经过可用性检测。',
      '可以按上方分类缩小范围，也可以直接搜索游戏名。',
    ],
    highlightsEn: [
      'Instant start from a single click, with progress saved locally in your browser',
      'Isolated sandbox per game — no cross-site access, no bundled installers',
      'Touch, keyboard, mouse and gamepad input all supported where the game allows',
    ],
    highlightsZh: [
      '一次点击即可开局，游戏进度保存在本地浏览器',
      '每款游戏独立沙箱运行，不跨站访问、不捆绑安装',
      '支持触屏、键鼠与手柄，具体取决于游戏本身',
    ],
    faqsEn: [
      {
        q: 'Do I need to create an account to play?',
        a: 'No. Every game launches without registration. Favorites and recently played titles are stored in your own browser rather than on a server.',
      },
      {
        q: 'Are these browser games really free?',
        a: 'Yes. All listed titles are free to play. The site is supported by advertising, which is why you never hit a paywall or a coin gate.',
      },
      {
        q: 'Will browser games run on a low-end laptop?',
        a: 'Most HTML5 titles run smoothly on any modern browser. WebGL games are heavier; if one stutters, try a lower-quality setting inside the game or pick another title from the same category.',
      },
    ],
    faqsZh: [
      {
        q: '玩这些网页游戏需要注册账号吗？',
        a: '不需要。所有游戏免注册直接开局。收藏和最近在玩记录保存在你自己的浏览器里，不上传到服务器。',
      },
      {
        q: '这些网页游戏真的免费吗？',
        a: '是的，站内游戏全部免费。站点通过广告维持运营，因此你不会遇到付费墙或充值解锁。',
      },
      {
        q: '低配置电脑能玩得动吗？',
        a: '大多数 HTML5 游戏在现代浏览器上都能流畅运行。WebGL 游戏对显卡要求更高，若出现卡顿可在游戏内调低画质，或换同分类下的其它作品。',
      },
    ],
    related: ['games-without-download', 'instant-play-games', 'mobile-browser-games'],
    categories: ['arcade-action', 'puzzle-strategy', 'racing-driving'],
  },

  {
    slug: 'games-without-download',
    query: { sort: 'newest' },
    titleEn: 'Games Without Download — Play %s Titles Right in Your Browser | PlayDock',
    titleZh: '免下载游戏 — %s 款网页游戏浏览器直接开玩 | 游舱 PlayDock',
    h1En: 'Games Without Download',
    h1Zh: '免下载游戏：打开浏览器就能玩',
    kickerEn: 'Nothing to install',
    kickerZh: '零安装 · 零等待',
    metaDescEn:
      'Browse %s games you can play without downloading anything. No installers, no setup wizards, no disk space — just a browser tab and a click.',
    metaDescZh:
      '浏览 %s 款无需下载即可游玩的游戏。没有安装包、没有设置向导、不占磁盘空间，打开浏览器点一下就开始。',
    introEn: [
      'Downloading a game means picking a folder, granting permissions and later wondering how to uninstall it. Browser games skip all of that: the game streams as part of the page, and closing the tab is the uninstall.',
      'This list is ordered newest first, so the top of the page shows what was most recently added rather than the same handful of titles every visit.',
      'If you are on a work machine or a shared computer, nothing here writes an installer to disk — only local storage for your own preferences.',
    ],
    introZh: [
      '下载游戏意味着选目录、给权限，之后还要想怎么卸载。网页游戏把这些全省掉了：游戏作为页面的一部分加载，关掉标签页就等于卸载。',
      '这一页按最新收录排序，所以页面最上方是本阶段新上架的作品，而不是每次来都看到的同一批。',
      '如果你用的是办公电脑或公共设备，这些游戏不会往磁盘写安装包，只会用本地存储记住你自己的偏好。',
    ],
    highlightsEn: [
      'No installer touches your disk — the tab is the entire game',
      'Nothing to uninstall afterwards, and no leftover services running',
      'Works on locked-down work laptops where you cannot install software',
    ],
    highlightsZh: [
      '不会有安装包落到磁盘上，标签页本身就是游戏',
      '玩完无需卸载，也不会留下后台进程',
      '适合不允许自行安装软件的办公电脑',
    ],
    faqsEn: [
      {
        q: 'Is "no download" the same as "no install"?',
        a: 'Here, yes. The game files are served by the site and run in the browser. You never receive an executable to run yourself.',
      },
      {
        q: 'Can I play on a computer where I cannot install software?',
        a: 'Yes, as long as the browser and network allow it. These games need no local installation rights at all.',
      },
      {
        q: 'Will the game keep working if I close the tab?',
        a: 'The session ends when you close the tab. Progress that the game saves in browser storage is usually restored when you come back to the same title.',
      },
    ],
    faqsZh: [
      {
        q: '「免下载」和「免安装」是一回事吗？',
        a: '在这里是同一件事。游戏文件由站点提供并在浏览器中运行，你不需要执行任何下载下来的程序。',
      },
      {
        q: '公司电脑不让装软件，能玩吗？',
        a: '可以，只要浏览器和网络允许访问即可。这类游戏完全不需要本地安装权限。',
      },
      {
        q: '关掉标签页后进度还在吗？',
        a: '本次游玩会结束。游戏若把进度写入浏览器本地存储，重新打开同一款游戏时通常可以恢复。',
      },
    ],
    related: ['free-browser-games', 'instant-play-games', 'mobile-browser-games'],
    categories: ['casual-sim', 'puzzle-strategy', 'adventure-rpg'],
  },

  {
    slug: 'instant-play-games',
    query: { sort: 'rating' },
    titleEn: 'Instant Play Games — %s Top-Rated Browser Titles | PlayDock',
    titleZh: '即开即玩游戏 — %s 款高分网页游戏直接开局 | 游舱 PlayDock',
    h1En: 'Instant Play Games, Ranked by Player Rating',
    h1Zh: '即开即玩：按玩家评分排序的高分网页游戏',
    kickerEn: 'Highest rated first',
    kickerZh: '高分优先',
    metaDescEn:
      'The %s best-rated games on PlayDock, each launching in one click. Sorted by real player ratings so the strongest titles surface first.',
    metaDescZh:
      '游舱 PlayDock 评分最高的 %s 款游戏，一律一次点击即可开局。按真实玩家评分排序，口碑最好的作品排在前面。',
    introEn: [
      'Clicking a game and waiting is the most common way a browser game loses a player. Every title on this page launches into the stage immediately — the cover is the start button.',
      'The order here is by player rating rather than by raw play count, so a smaller game with consistently high scores can outrank a viral one with mixed reviews.',
      'If a title has too few ratings to be meaningful, rating sort pushes it down rather than letting one lucky score dominate.',
    ],
    introZh: [
      '点开游戏再等待，是网页游戏流失玩家最常见的原因。本页所有作品都直接进入游戏舞台——封面本身就是开始按钮。',
      '这里按玩家评分排序而不是按播放量，所以一款体量小但评分稳定的作品，可以排在评价两极分化的爆款前面。',
      '评分样本过少的作品会被排到后面，避免单个高分把结果带偏。',
    ],
    highlightsEn: [
      'Rating-weighted ordering, not just play-count popularity',
      'One click from cover to playable frame',
      'Fullscreen and reload controls built into the game stage',
    ],
    highlightsZh: [
      '按评分加权排序，不只看播放量',
      '从封面到可玩画面只需一次点击',
      '游戏舞台内置全屏与重载控制',
    ],
    faqsEn: [
      {
        q: 'How is the rating calculated?',
        a: 'Visitors rate games from one to five stars. The average is weighted by how many ratings a title has received, so a single review cannot float a game to the top.',
      },
      {
        q: 'Why are some popular games ranked lower here?',
        a: 'This page sorts by rating rather than play count. A game can be widely played and still sit below a title players rate more highly.',
      },
      {
        q: 'Can I rate a game without an account?',
        a: 'Yes. Ratings are open to any visitor; the site uses browser storage to avoid counting the same person repeatedly.',
      },
    ],
    faqsZh: [
      {
        q: '评分是怎么算出来的？',
        a: '访客可为一款游戏打 1 到 5 星，最终分数按评价数量加权平均，因此单条评价无法把某款游戏顶到榜首。',
      },
      {
        q: '为什么一些热门游戏在这里排名不高？',
        a: '本页按评分而非播放量排序。一款游戏可以玩的人很多，但评分低于更受好评的作品。',
      },
      {
        q: '不注册能评分吗？',
        a: '可以。评分对所有访客开放，站点通过浏览器本地存储避免同一人重复计分。',
      },
    ],
    related: ['free-browser-games', 'games-without-download', 'three-d-browser-games'],
    categories: ['arcade-action', 'brain-memory', 'cards-board'],
  },

  {
    slug: 'mobile-browser-games',
    query: { mobileOnly: true, sort: 'popular' },
    titleEn: 'Mobile Browser Games — %s Touch-Ready Games for Phone & Tablet | PlayDock',
    titleZh: '手机网页游戏 — %s 款触屏适配的移动端游戏 | 游舱 PlayDock',
    h1En: 'Mobile Browser Games That Actually Work on a Phone',
    h1Zh: '真正适配手机触屏的网页游戏',
    kickerEn: 'Touch ready · Fullscreen',
    kickerZh: '触屏适配 · 支持全屏',
    metaDescEn:
      '%s touch-ready browser games built for phones and tablets. Tap to play, fullscreen support, no app store and no download.',
    metaDescZh:
      '%s 款为手机和平板适配的触屏网页游戏。点一下就玩，支持全屏，不需要应用商店，也不需要下载。',
    introEn: [
      'A game can be playable on a phone without being comfortable on one. Every title in this list is flagged touch-ready by its source, so you are not relying on on-screen keyboard emulation.',
      'Open a game and the stage switches to a fullscreen-friendly layout, with the page chrome out of the way. Portrait and landscape games are both handled — the stage picks the shape each title needs.',
      'On mobile data, heavier WebGL titles take longer to load. If one is slow, the casual and puzzle lanes below are lighter.',
    ],
    introZh: [
      '能在手机上打开，和用起来舒服是两件事。本页列出的作品在来源处即标注了触屏适配，不依赖虚拟键盘去凑合操作。',
      '进入游戏后舞台会切换为适合全屏的布局，页面其它元素自动让位。竖屏与横屏游戏都做了处理，由舞台按每款游戏的需要选择比例。',
      '在移动网络下，较重的 WebGL 作品加载会慢一些；如果卡在网络环节，可以往下找休闲和益智类，体积更小。',
    ],
    highlightsEn: [
      'Explicit touch-ready flag, not guessed from screen size',
      'Fullscreen stage sized for portrait and landscape titles separately',
      'No app store account, no APK download, nothing left on the device',
    ],
    highlightsZh: [
      '依据来源标注的触屏适配，而非按屏幕尺寸猜测',
      '舞台分别处理竖屏与横屏作品的全屏尺寸',
      '不需要应用商店账号、不下载安装包，设备上不留残余',
    ],
    faqsEn: [
      {
        q: 'Do these games need an app store?',
        a: 'No. They run in the mobile browser. You can add a bookmark or a home-screen shortcut, but there is no store listing, account or install step.',
      },
      {
        q: 'Will a game rotate the screen automatically?',
        a: 'The stage adapts to each title. Landscape games are easiest in landscape; if your phone locks orientation, rotating it manually gives the intended layout.',
      },
      {
        q: 'Are they playable without sound?',
        a: 'Most are. Sound usually starts only after you tap, so you can keep the phone silent without breaking a game.',
      },
    ],
    faqsZh: [
      {
        q: '这些游戏需要应用商店吗？',
        a: '不需要，它们在手机浏览器里直接运行。你可以加书签或添加到主屏幕，但不存在商店页面、账号或安装步骤。',
      },
      {
        q: '游戏会自动横屏吗？',
        a: '舞台会为每款作品适配比例。横屏游戏在横屏下体验最好；如果手机锁定了方向，手动旋转即可得到设计中的布局。',
      },
      {
        q: '静音状态下能玩吗？',
        a: '大多数可以。音效通常在你点击之后才开始播放，保持手机静音不会影响游戏进行。',
      },
    ],
    related: ['free-browser-games', 'instant-play-games', 'two-player-games'],
    categories: ['casual-sim', 'brain-memory', 'racing-driving'],
  },

  {
    slug: 'two-player-games',
    query: { q: 'multiplayer', sort: 'popular' },
    titleEn: 'Two Player & Multiplayer Browser Games — %s Titles | PlayDock',
    titleZh: '双人 / 多人网页游戏 — %s 款同屏对战作品 | 游舱 PlayDock',
    h1En: 'Two Player and Multiplayer Browser Games',
    h1Zh: '双人与多人同屏网页游戏',
    kickerEn: 'Same screen · Same keyboard',
    kickerZh: '同屏 · 同一块键盘',
    metaDescEn:
      '%s two-player and multiplayer browser games. Share a keyboard or the same screen, no extra account and no download.',
    metaDescZh:
      '%s 款双人与多人网页游戏。共用一块键盘或同一块屏幕即可开局，无需额外账号，也无需下载。',
    introEn: [
      'Same-screen multiplayer is the one thing a browser game does better than a phone app: two people, one laptop, no accounts, no lobby, no waiting for a match.',
      'The titles here cover local versus modes — shared-keyboard fighting, co-op puzzle runs and turn-based board games. Where a game needs a second player, its controls usually split the keyboard into left and right halves.',
      'If you want online matchmaking instead of local play, look for the .io and sports lanes — those games pair you with strangers automatically.',
    ],
    introZh: [
      '同屏多人是网页游戏相对手机 App 的优势所在：两个人、一台笔记本，不需要账号、不需要房间、不需要等匹配。',
      '本页作品覆盖本地对战模式——共键盘格斗、双人合作解谜、轮流下子的棋牌。需要第二名玩家时，操作通常会把键盘分成左右两半。',
      '如果你想找的是在线匹配而不是本地对战，可以去看 .io 与体育分类，那些游戏会自动帮你配对对手。',
    ],
    highlightsEn: [
      'Local versus and co-op modes that need no second account',
      'Shared-keyboard control schemes documented inside each game',
      'Turn-based board and card titles for slower sessions',
    ],
    highlightsZh: [
      '本地对战与合作模式，第二名玩家无需注册',
      '共键盘操作方案在游戏内有说明',
      '棋牌类轮流出手，节奏更从容',
    ],
    faqsEn: [
      {
        q: 'Do two-player games need two accounts?',
        a: 'The local ones do not. Both players use the same browser session and the same keyboard or touchscreen.',
      },
      {
        q: 'Can two people play on one phone?',
        a: 'Some turn-based and split-screen titles work, but a shared laptop or tablet is far more comfortable. The touch-ready filter helps narrow this down.',
      },
      {
        q: 'Is there online matchmaking as well?',
        a: 'Yes for .io and sports titles, which pair you with other players automatically. Local two-player games never require a network connection to start.',
      },
    ],
    faqsZh: [
      {
        q: '双人游戏需要两个账号吗？',
        a: '本地双人游戏不需要。两名玩家共用同一个浏览器会话和同一块键盘或触屏。',
      },
      {
        q: '两个人能在一台手机上玩吗？',
        a: '部分轮流出手和分屏作品可以，但共用笔记本或平板舒服得多。可以用触屏筛选缩小范围。',
      },
      {
        q: '有在线匹配的对战吗？',
        a: '.io 与体育类支持自动匹配对手。本地双人游戏开局不需要联网。',
      },
    ],
    related: ['free-browser-games', 'io-games', 'mobile-browser-games'],
    categories: ['sports-arena', 'cards-board', 'arcade-action'],
  },

  {
    slug: 'io-games',
    query: { q: '.io', sort: 'popular' },
    titleEn: '.io Games — %s Free Browser Multiplayer Titles | PlayDock',
    titleZh: '.io 游戏 — %s 款免费网页多人对战 | 游舱 PlayDock',
    h1En: '.io Games You Can Join in One Click',
    h1Zh: '一次点击就能加入的 .io 网页对战游戏',
    kickerEn: 'No lobby · No install',
    kickerZh: '免房间 · 免安装',
    metaDescEn:
      'Play %s .io browser games free. Join a live match in one click — no download, no account, no launcher.',
    metaDescZh:
      '免费游玩 %s 款 .io 网页游戏。一次点击加入在线对局——免下载、免账号、免启动器。',
    introEn: [
      '.io games compress the multiplayer loop into a single click. There is no lobby screen, no queue timer and no patch to download — you land in a live arena with other players already moving.',
      'The genre is built around short sessions: one round is usually a few minutes, which is why it works well in a browser tab you keep open in the background.',
      'Because these games are hosted externally, connection quality depends on the game server rather than on PlayDock. If a match will not load, reload the stage once before moving on.',
    ],
    introZh: [
      '.io 游戏把多人对战压缩成一次点击：没有房间界面、没有排队计时、没有补丁要下——进去时场上已经有其他玩家在动。',
      '这个品类的设计前提是短对局，一局通常几分钟，所以很适合常驻在浏览器后台标签页里随时切回来。',
      '这类游戏由外部服务器承载，连接质量取决于游戏服务器而非游舱本身。如果一局加载不出来，先在游戏舞台内重载一次再换。',
    ],
    highlightsEn: [
      'Straight into a live match — no lobby or queue screen',
      'Short rounds that fit into a browser break',
      'Runs in the same sandboxed stage as everything else on the site',
    ],
    highlightsZh: [
      '直接进入在线对局，没有房间或排队界面',
      '单局时间短，适合碎片时间',
      '与站内其它游戏一样运行在沙箱舞台中',
    ],
    faqsEn: [
      {
        q: 'Do .io games need an account?',
        a: 'Usually not. Most let you pick a nickname and join immediately; progress is typically limited to the current session.',
      },
      {
        q: 'Why is a match slow to load sometimes?',
        a: 'These games connect to their own servers. A congested game server or a strict corporate network can slow the join step even when PlayDock itself loads fast.',
      },
      {
        q: 'Can I play .io games on a phone?',
        a: 'Many support touch, but the genre leans on precise aiming, so a mouse is usually easier. The mobile lane lists titles that are genuinely touch-friendly.',
      },
    ],
    faqsZh: [
      {
        q: '.io 游戏需要账号吗？',
        a: '通常不需要。多数作品取个昵称就能加入，进度一般只保留在当前这一局。',
      },
      {
        q: '为什么有时候对局加载很慢？',
        a: '这类游戏连接的是各自的服务器。游戏服务器拥塞或公司网络限制较严时，加入环节会变慢，即便游舱本身加载很快。',
      },
      {
        q: '手机能玩 .io 游戏吗？',
        a: '不少作品支持触屏，但这个品类依赖精准瞄准，用鼠标通常更顺手。移动端分类里收录的是真正适配触屏的作品。',
      },
    ],
    related: ['two-player-games', 'free-browser-games', 'instant-play-games'],
    categories: ['arcade-action', 'space-shooter', 'sports-arena'],
  },

  {
    slug: 'idle-clicker-games',
    query: { q: 'idle', sort: 'popular' },
    titleEn: 'Idle & Clicker Games — %s Browser Titles That Run While You Wait | PlayDock',
    titleZh: '放置 / 点击游戏 — %s 款后台成长的网页游戏 | 游舱 PlayDock',
    h1En: 'Idle and Clicker Games for Background Play',
    h1Zh: '适合后台挂机的放置与点击游戏',
    kickerEn: 'Slow burn · Low effort',
    kickerZh: '慢节奏 · 低操作',
    metaDescEn:
      '%s idle and clicker browser games. Start a run, leave the tab, come back to progress — no download and no account.',
    metaDescZh:
      '%s 款放置与点击类网页游戏。开一局挂着、离开标签页、回来收成长——免下载、免账号。',
    introEn: [
      'Idle games invert the usual demand: instead of rewarding attention, they reward leaving. You set up a loop, close the tab, and the numbers grow while you do something else.',
      'This lane collects the titles that work that way — clickers, tycoon builders and incremental games where the first minute is busy and the tenth is automatic.',
      'One caveat worth knowing: a game only keeps running while its tab is open, unless the game explicitly supports offline progress. If a title offers an offline earnings setting, turn it on before you leave.',
    ],
    introZh: [
      '放置类游戏把通常的要求倒过来：它奖励的不是注意力，而是离开。你搭好一个循环、关掉标签页，数字在你做别的事情时自己长。',
      '本分类收录的正是这样运作的作品——点击类、模拟经营与增量游戏，第一分钟要动手，第十分钟就自动跑了。',
      '有一点值得注意：除非游戏明确支持离线收益，否则只有标签页开着时游戏才在计算。如果某款作品有离线收益开关，离开前记得打开。',
    ],
    highlightsEn: [
      'Low attention cost — plays well in a background tab',
      'Incremental progression that survives a reload where the game supports saving',
      'No timers that punish you for stepping away',
    ],
    highlightsZh: [
      '注意力成本低，适合挂在后台标签页',
      '支持存档的作品在刷新后能接着玩',
      '不会因为你离开而惩罚你',
    ],
    faqsEn: [
      {
        q: 'Do idle games keep running when the tab is closed?',
        a: 'Only if the game supports offline earnings. Otherwise the simulation pauses with the tab. Check the in-game settings for an offline option.',
      },
      {
        q: 'Can I play these while doing something else?',
        a: 'That is the point of the genre. Keep the tab open, check in occasionally, and the progress accumulates between visits.',
      },
      {
        q: 'Is there anything to actually do?',
        a: 'Early on, yes — the first stretch is active clicking and decisions. Later, the loop automates and the game becomes about optimisation.',
      },
    ],
    faqsZh: [
      {
        q: '关掉标签页后放置游戏还会继续吗？',
        a: '只有支持离线收益的作品才会。否则模拟会随标签页一起暂停，可以在游戏设置里找离线选项。',
      },
      {
        q: '能一边做别的事一边玩吗？',
        a: '这正是这个品类存在的意义。标签页挂着、偶尔回来看一眼，进度在你离开的期间积累。',
      },
      {
        q: '玩起来有事可做吗？',
        a: '前期有——最开始一段需要主动点击和做决策，之后循环自动化，游戏重心转向优化。',
      },
    ],
    related: ['free-browser-games', 'games-without-download', 'mobile-browser-games'],
    categories: ['casual-sim', 'puzzle-strategy', 'brain-memory'],
  },

  {
    slug: 'three-d-browser-games',
    query: { q: '3d', sort: 'popular' },
    titleEn: '3D Browser Games — %s WebGL Titles With No Download | PlayDock',
    titleZh: '3D 网页游戏 — %s 款免下载 WebGL 作品 | 游舱 PlayDock',
    h1En: '3D Browser Games Running on WebGL',
    h1Zh: '基于 WebGL 运行的 3D 网页游戏',
    kickerEn: 'WebGL · No install',
    kickerZh: 'WebGL · 免安装',
    metaDescEn:
      'Play %s 3D browser games built on WebGL. Real-time 3D in a browser tab — no download, no graphics driver setup.',
    metaDescZh:
      '游玩 %s 款基于 WebGL 的 3D 网页游戏。在浏览器标签页里跑实时 3D——免下载，也无需配置显卡驱动。',
    introEn: [
      'WebGL put real 3D rendering into the browser years ago, but the experience still depends heavily on the GPU behind it. These titles use hardware acceleration when it is available and fall back to software rendering when it is not.',
      'Expect faster loads and steadier frame rates on a desktop with a dedicated GPU. Integrated graphics handle most of these games fine; older machines may need to reduce quality in the game menu.',
      'If a 3D title stutters, closing other GPU-heavy tabs usually helps more than anything else.',
    ],
    introZh: [
      'WebGL 让浏览器具备真正的 3D 渲染能力已经很多年，但体验仍然高度依赖背后的显卡。这些作品在有硬件加速时启用 GPU，没有时回退到软件渲染。',
      '在配有独立显卡的桌面上，加载更快、帧率更稳。集成显卡应付这里大多数游戏没有问题；较老的机器可能需要在游戏菜单里降低画质。',
      '如果某款 3D 游戏卡顿，先关掉其它占用显卡的标签页，通常比任何设置都有效。',
    ],
    highlightsEn: [
      'Real-time 3D in a plain browser tab via WebGL',
      'Hardware acceleration with graceful fallback',
      'No driver installs or runtime setups to worry about',
    ],
    highlightsZh: [
      '在普通浏览器标签页里通过 WebGL 实现实时 3D',
      '优先硬件加速，不可用时平滑回退',
      '无需安装驱动或运行库',
    ],
    faqsEn: [
      {
        q: 'Why does a 3D game run slowly for me?',
        a: 'WebGL performance tracks the GPU. Integrated graphics and older laptops often need lower quality settings, and other open GPU-heavy tabs compete for the same resources.',
      },
      {
        q: 'Do I need to install a plugin?',
        a: 'No. WebGL ships with every modern browser. If a game refuses to start, check that hardware acceleration is enabled in your browser settings.',
      },
      {
        q: 'Do 3D games work on phones?',
        a: 'Many do, with reduced quality. Phone GPUs handle simple 3D well; complex scenes drain battery quickly.',
      },
    ],
    faqsZh: [
      {
        q: '为什么 3D 游戏在我这里很卡？',
        a: 'WebGL 性能取决于显卡。集成显卡和较老的笔记本通常需要调低画质，同时打开的其它高负载标签页也会争抢资源。',
      },
      {
        q: '需要安装插件吗？',
        a: '不需要，现代浏览器都内置 WebGL。若游戏无法启动，检查浏览器设置里是否开启了硬件加速。',
      },
      {
        q: '3D 游戏在手机上能玩吗？',
        a: '很多可以，画质会降低。手机 GPU 应付简单 3D 没问题，复杂场景会更耗电。',
      },
    ],
    related: ['instant-play-games', 'free-browser-games', 'christmas-games'],
    categories: ['racing-driving', 'space-shooter', 'adventure-rpg'],
  },

  {
    slug: 'retro-arcade-games',
    query: { q: 'arcade', sort: 'popular' },
    titleEn: 'Retro Arcade Games — %s Classic-Style Browser Titles | PlayDock',
    titleZh: '复古街机游戏 — %s 款经典街机风网页游戏 | 游舱 PlayDock',
    h1En: 'Retro Arcade Games in the Browser',
    h1Zh: '浏览器里的复古街机游戏',
    kickerEn: 'Classic loops · Modern tabs',
    kickerZh: '经典玩法 · 现代体验',
    metaDescEn:
      'Play %s retro arcade browser games free. Brick breaker, space shooters and endless runners, all without a download or an emulator.',
    metaDescZh:
      '免费游玩 %s 款复古街机风格网页游戏。打砖块、太空射击、无尽跑酷，无需下载也无需模拟器。',
    introEn: [
      'Arcade design is defined by a single tight loop: one screen, one skill, one score. That constraint is why the genre translates so cleanly to a browser tab — nothing needs to load first.',
      'The titles in this lane borrow the arcade formula rather than emulating original cabinets, so you get the feel without ROMs, emulators or legal grey areas.',
      'Scores are per-session unless a game stores a local high score. If you are chasing a personal best, check whether the title keeps one in browser storage.',
    ],
    introZh: [
      '街机玩法的核心是一个紧凑循环：一块屏幕、一项技巧、一个分数。正因为这样，它才如此适合搬到浏览器标签页里——不需要先加载任何东西。',
      '本分类的作品借用的是街机玩法本身，而不是去模拟原版机台，因此你有那个手感，但不涉及 ROM、模拟器或版权灰色地带。',
      '除非游戏把最高分存在本地，否则分数只在当前这一局有效。如果你在冲个人纪录，先确认这款游戏有没有本地存档。',
    ],
    highlightsEn: [
      'Original games in the arcade style, not emulated ROMs',
      'Short skill loops that suit a five-minute break',
      'Local high scores where the title supports them',
    ],
    highlightsZh: [
      '街机风格原创玩法，而非模拟 ROM',
      '短平快的技巧循环，适合五分钟空档',
      '支持存档的作品可保留本地最高分',
    ],
    faqsEn: [
      {
        q: 'Are these the original arcade games?',
        a: 'No. These are original browser titles built in the arcade style. Emulated original cabinets are not distributed here.',
      },
      {
        q: 'Do I need an emulator?',
        a: 'Never. Everything runs natively in the browser — there is no emulator layer to configure.',
      },
      {
        q: 'Are scores shared between players?',
        a: 'Only where a game offers online leaderboards. Most keep a local high score in your own browser.',
      },
    ],
    faqsZh: [
      {
        q: '这些是原版街机游戏吗？',
        a: '不是。这些是以街机风格原创的浏览器作品，本站不提供原版机台的模拟版本。',
      },
      {
        q: '需要模拟器吗？',
        a: '完全不需要。所有游戏原生运行在浏览器里，没有需要配置的模拟层。',
      },
      {
        q: '分数会在玩家之间共享吗？',
        a: '仅当游戏提供在线排行榜时才会。多数作品只在你自己的浏览器里保存本地最高分。',
      },
    ],
    related: ['free-browser-games', 'instant-play-games', 'io-games'],
    categories: ['arcade-action', 'space-shooter', 'reflex-speed'],
  },

  {
    slug: 'christmas-games',
    theme: 'christmas',
    query: { q: 'christmas', sort: 'popular' },
    titleEn: 'Christmas Games — %s Free Holiday Browser Games | PlayDock',
    titleZh: '圣诞游戏 — %s 款免费节日网页游戏 | 游舱 PlayDock',
    h1En: 'Christmas Games to Play in Your Browser',
    h1Zh: '圣诞主题网页游戏：节日氛围一次点开',
    kickerEn: 'Holiday season · Free · No install',
    kickerZh: '圣诞季 · 免费 · 免安装',
    metaDescEn:
      '%s free Christmas games for the holiday season — snow, solitaire, gift matching and festive puzzles, playable instantly in your browser.',
    metaDescZh:
      '%s 款圣诞主题免费网页游戏——雪景、接龙、礼物连连看与节日解谜，浏览器里即刻开玩。',
    introEn: [
      'The holiday season is the one time of year when a casual browser game and the mood of the room agree. This collection gathers the Christmas titles in the catalog: snow-themed runners, festive solitaire, gift-matching puzzles and holiday rhythm games.',
      'They are all short-session games by design, which makes them a reasonable fit for a quiet evening, a family laptop passed around, or a break between cooking steps.',
      'Nothing here needs an account or a download, and no title requires sound — several are perfectly playable muted with a film running in the background.',
    ],
    introZh: [
      '圣诞季是一年里少有的、休闲网页游戏和当下气氛刚好对上的时间。这个合集收录了站内所有圣诞主题作品：雪景跑酷、节日接龙、礼物连连看与圣诞节奏游戏。',
      '它们在设计上都是短对局，适合安静的夜晚、一家人轮着用的那台笔记本，或者做饭间隙的几分钟。',
      '这里不需要账号也不需要下载，也没有哪款作品非开声音不可——好几款静音玩同样成立，可以一边放着电影一边玩。',
    ],
    highlightsEn: [
      'All Christmas titles in one place, refreshed as new ones are added',
      'Short festive rounds — no long commitments',
      'Playable muted, and comfortable on a shared family laptop',
    ],
    highlightsZh: [
      '圣诞主题作品集中在一处，新作品入库后自动纳入',
      '节日短对局，不需要长时间投入',
      '可静音游玩，适合一家人共用的笔记本',
    ],
    faqsEn: [
      {
        q: 'Are these Christmas games free?',
        a: 'Yes. Every title in this collection is free to play in the browser, with no holiday paywall or unlock requirement.',
      },
      {
        q: 'Do any of them need sound?',
        a: 'No. Several Christmas titles use music for atmosphere rather than mechanics, so they remain fully playable with the volume off.',
      },
      {
        q: 'Can children play these?',
        a: 'Most of the collection is casual puzzle and matching content suitable for family play. As with any open catalog, check a specific title before handing over the device.',
      },
      {
        q: 'Will the collection change after the holidays?',
        a: 'The Christmas titles stay available year-round; the collection simply lists whatever festive games are in the catalog at the time you visit.',
      },
    ],
    faqsZh: [
      {
        q: '这些圣诞游戏免费吗？',
        a: '免费。本合集内所有作品都可以在浏览器中免费游玩，没有节日付费墙或解锁条件。',
      },
      {
        q: '有必须开声音才能玩的吗？',
        a: '没有。多款圣诞作品用音乐营造氛围，而不是作为玩法机制，静音状态下依然可以完整游玩。',
      },
      {
        q: '小孩能玩吗？',
        a: '合集以休闲解谜与连连看为主，适合家庭一起玩。和任何开放游戏库一样，把设备交给孩子前建议先看一眼具体作品。',
      },
      {
        q: '节后这个合集还在吗？',
        a: '圣诞主题作品全年可玩；这个合集只是列出你访问时库中已有的节日游戏。',
      },
    ],
    related: ['free-browser-games', 'instant-play-games', 'mobile-browser-games'],
    categories: ['casual-sim', 'brain-memory', 'cards-board'],
  },
];

export function findCollection(slug: string): CollectionDef | undefined {
  return COLLECTIONS.find((c) => c.slug === slug);
}

export const COLLECTION_SLUGS = COLLECTIONS.map((c) => c.slug);
