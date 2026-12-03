import type { Locale } from './config';

export interface Dictionary {
  brandName: string;
  brandSub: string;
  seo: {
    siteTitle: string;
    siteTitleTemplate: string;
    siteDescription: string;
    keywords: string[];
    gameTitleSuffix: string;
    gameDefaultDesc: (title: string) => string;
  };
  nav: {
    searchPlaceholder: string;
    searchAria: string;
    clearSearch: string;
    openCommand: string;
    favorites: string;
    admin: string;
    backToHall: string;
    home: string;
    switchThemeLight: string;
    switchThemeDark: string;
    switchLangLabel: string;
  };
  command: {
    placeholder: string;
    loading: string;
    empty: string;
    groupHeading: string;
    uncategorized: string;
    close: string;
  };
  home: {
    featuredBadge: string;
    touchSupported: string;
    playNow: string;
    sandboxHint: string;
    playsSuffix: string;
    votes: (n: number) => string;
    allGamesTab: string;
    mobileOnly: string;
    allInputs: string;
    inputTouch: string;
    inputKeyboard: string;
    inputMouse: string;
    inputGamepad: string;
    sortPopular: string;
    sortNewest: string;
    sortPlays: string;
    sortRating: string;
    currentTag: string;
    filteredResults: (n: number) => string;
    allPlayableGames: (n: number) => string;
    resetFilters: string;
    emptyTitle: string;
    emptyDesc: string;
    viewAllGames: string;
    goAdminUpload: string;
    prevPage: string;
    nextPage: string;
    pageInfo: (page: number, total: number) => string;
    footerDesc: string;
    footerHall: string;
    footerAdmin: string;
    loadError: string;
    mobileTag: string;
    featuredFallback: string;
  };
  shelf: {
    recentTab: string;
    favoritesTab: string;
    clearRecent: string;
    emptyRecent: string;
    emptyFavorites: string;
    favoriteAdded: (title: string) => string;
    favoriteRemoved: (title: string) => string;
  };
  inputs: {
    keyboard: string;
    mouse: string;
    touch: string;
    gamepad: string;
    supportsPrefix: string;
  };
  orientations: {
    landscape: string;
    portrait: string;
    any: string;
  };
  detail: {
    previewBanner: (statusLabel: string) => string;
    backAdmin: string;
    notFoundTitle: string;
    notFoundDesc: string;
    backHome: string;
    sandboxBadge: string;
    sandboxTooltip: (url: string) => string;
    favorite: string;
    favorited: string;
    reload: string;
    openNewTab: string;
    fullscreen: string;
    fullscreenBlocked: string;
    mobileAdapted: string;
    aboutHeading: string;
    controlsHeading: string;
    infoHeading: string;
    totalPlays: string;
    playerRating: string;
    noRatingYet: string;
    developer: string;
    hostingMode: string;
    hostingSandbox: string;
    hostingExternal: string;
    version: string;
    yourRating: (score: number) => string;
    ratePrompt: string;
    ratedToast: (score: number) => string;
    rateFailed: string;
    relatedHeading: string;
    playsUnit: string;
  };
  report: {
    trigger: string;
    title: string;
    description: (title: string) => string;
    legend: string;
    reasons: string[];
    detailLabel: string;
    detailPlaceholder: string;
    cancel: string;
    submit: string;
    successToast: string;
    failToast: string;
  };
  admin: {
    brand: string;
    operator: string;
    sandboxActive: string;
    goStorefront: string;
    logout: string;
    loggedOut: string;
    welcomeBack: (user: string) => string;
    checkingSession: string;
    loginTitle: string;
    loginSubtitle: string;
    username: string;
    password: string;
    verifying: string;
    signIn: string;
    devCredsTitle: string;
    quickFill: string;
    tabGames: string;
    tabReports: string;
    tabCategories: string;
    tabLogs: string;
    titleGames: string;
    titleReports: string;
    titleCategories: string;
    titleLogs: string;
    checkAllHealth: string;
    bulkImport: string;
    addGame: string;
    kpiPublished: string;
    kpiFeaturedCount: (n: number) => string;
    kpiDraft: string;
    kpiArchivedCount: (n: number) => string;
    kpiReports: string;
    kpiUnhealthy: (n: number) => string;
    kpiPlays: string;
    kpiMobileCount: (n: number) => string;
    statusAll: string;
    statusPublished: string;
    statusDraft: string;
    statusArchived: string;
    healthAll: string;
    healthOk: string;
    healthBlocked: string;
    healthError: string;
    healthUnchecked: string;
    sourceAll: string;
    sourceHosted: string;
    sourceExternal: string;
    allCategories: string;
    searchPlaceholder: string;
    selectedCount: (n: number) => string;
    batchPublish: string;
    batchArchive: string;
    batchDraft: string;
    batchCategory: string;
    apply: string;
    batchDelete: string;
    colGame: string;
    colCatDevice: string;
    colHosting: string;
    colHealth: string;
    colStatus: string;
    colFeatured: string;
    colActions: string;
    totalGamesCount: (n: number) => string;
    publishAction: string;
    archiveAction: string;
    featuredOn: string;
    featuredOff: string;
    emptyGames: string;
    loadingGames: string;
    uncategorized: string;
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  zh: {
    brandName: '游舱 PlayDock',
    brandSub: '即开即玩游戏聚合站',
    seo: {
      siteTitle: '游舱 PlayDock — 免费在线 HTML5 游戏聚合站',
      siteTitleTemplate: '%s | 游舱 PlayDock',
      siteDescription:
        '游舱 PlayDock 聚合精选免费 HTML5 网页小游戏，免下载安装、跨源安全沙箱即开即玩，支持手机触屏与桌面键鼠畅玩动作街机、太空射击、2048 益智与脑力挑战。',
      keywords: [
        '网页游戏',
        'HTML5小游戏',
        '在线小游戏',
        '免费即开即玩',
        '游戏聚合网站',
        '手机网页游戏',
        '2048',
        '打砖块',
        'PlayDock',
      ],
      gameTitleSuffix: '免费在线玩',
      gameDefaultDesc: (title) => `在游舱 PlayDock 免费在线游玩《${title}》，免下载安装，支持浏览器跨源安全沙箱即开即玩。`,
    },
    nav: {
      searchPlaceholder: '搜索游戏、标签或工作室...',
      searchAria: '搜索游戏名称、标签或开发者',
      clearSearch: '清空搜索',
      openCommand: '打开快捷命令搜索',
      favorites: '收藏',
      admin: '管理后台',
      backToHall: '返回游戏大厅',
      home: '游戏首页',
      switchThemeLight: '切换亮色主题',
      switchThemeDark: '切换暗色主题',
      switchLangLabel: 'Switch to English',
    },
    command: {
      placeholder: '输入游戏名或标签快速直达...',
      loading: '正在检索游戏库...',
      empty: '未找到匹配的游戏',
      groupHeading: '立即开玩',
      uncategorized: '未分类',
      close: '关闭命令面板',
    },
    home: {
      featuredBadge: '精选推荐',
      touchSupported: '支持触屏',
      playNow: '立即开玩',
      sandboxHint: '独立安全沙箱加载 · 免下载安装',
      playsSuffix: '次游玩',
      votes: (n) => `${n} 票`,
      allGamesTab: '全部游戏',
      mobileOnly: '仅看手机可玩',
      allInputs: '全部操控',
      inputTouch: '触屏操控',
      inputKeyboard: '键盘操控',
      inputMouse: '鼠标操控',
      inputGamepad: '手柄支持',
      sortPopular: '编辑推荐',
      sortNewest: '最新上架',
      sortPlays: '最多游玩',
      sortRating: '评分最高',
      currentTag: '当前标签筛选：',
      filteredResults: (n) => `筛选结果（${n} 款）`,
      allPlayableGames: (n) => `全部可玩游戏（${n} 款）`,
      resetFilters: '重置全部筛选',
      emptyTitle: '没有找到符合条件的游戏',
      emptyDesc: '调整筛选条件试试，或者前往管理后台上传、批量导入新的 HTML5 游戏。',
      viewAllGames: '查看全部游戏',
      goAdminUpload: '前往后台上架游戏',
      prevPage: '上一页',
      nextPage: '下一页',
      pageInfo: (p, t) => `第 ${p} / ${t} 页`,
      footerDesc: '游舱 PlayDock — HTML5 跨源安全沙箱游戏聚合平台',
      footerHall: '游戏大厅',
      footerAdmin: '上架管理后台',
      loadError: '加载游戏列表失败',
      mobileTag: '手机可玩',
      featuredFallback: '精选',
    },
    shelf: {
      recentTab: '最近玩过',
      favoritesTab: '我的收藏',
      clearRecent: '清空记录',
      emptyRecent: '暂无最近游玩记录，点开任意一款游戏即可自动保存在这里。',
      emptyFavorites: '还没有收藏的游戏，点击游戏卡片右上角的红心即可加入收藏夹。',
      favoriteAdded: (t) => `已收藏《${t}》`,
      favoriteRemoved: (t) => `已取消收藏《${t}》`,
    },
    inputs: {
      keyboard: '键盘',
      mouse: '鼠标',
      touch: '触屏',
      gamepad: '手柄',
      supportsPrefix: '支持',
    },
    orientations: {
      landscape: '推荐横屏',
      portrait: '推荐竖屏',
      any: '横竖屏自适应',
    },
    detail: {
      previewBanner: (st) => `管理员预览模式（当前状态：${st}，普通玩家不可见）`,
      backAdmin: '返回后台',
      notFoundTitle: '找不到这款游戏',
      notFoundDesc: '该游戏可能已被下架或链接有误。',
      backHome: '回到游戏首页',
      sandboxBadge: '独立沙箱隔离',
      sandboxTooltip: (url) => `独立跨源安全沙箱运行：${url}`,
      favorite: '收藏',
      favorited: '已收藏',
      reload: '重载',
      openNewTab: '新窗口',
      fullscreen: '全屏游玩',
      fullscreenBlocked: '浏览器阻止了全屏请求，可点击“新窗口”全屏游玩',
      mobileAdapted: '手机触屏适配',
      aboutHeading: '游戏简介',
      controlsHeading: '操作指南',
      infoHeading: '游戏信息',
      totalPlays: '累计游玩',
      playerRating: '玩家评分',
      noRatingYet: '暂无评分',
      developer: '开发者 / 工作室',
      hostingMode: '托管方式',
      hostingSandbox: '跨源沙箱托管',
      hostingExternal: '外部链接嵌入',
      version: '版本号',
      yourRating: (s) => `你给出了 ${s} 星评价`,
      ratePrompt: '给这款游戏打个分',
      ratedToast: (s) => `已给出 ${s} 星评分，感谢反馈`,
      rateFailed: '评分提交失败',
      relatedHeading: '更多精彩推荐',
      playsUnit: '次',
    },
    report: {
      trigger: '报错反馈',
      title: '反馈游戏运行异常',
      description: (t) => `正在反馈《${t}》，提交后工单会立即进入管理后台待处理队列。`,
      legend: '遇到的问题类型',
      reasons: [
        '画面黑屏 / 一直加载中',
        '外链失效或被禁止嵌入',
        '键盘 / 触屏按键无响应',
        '画面显示错位 / 严重卡顿',
        '其他异常问题',
      ],
      detailLabel: '补充说明（选填）',
      detailPlaceholder: '例如：使用的浏览器/手机型号，或具体在哪一关出现报错...',
      cancel: '取消',
      submit: '提交异常工单',
      successToast: '已收到异常反馈，管理员将尽快核查修复',
      failToast: '提交反馈失败',
    },
    admin: {
      brand: 'PlayDock 后台',
      operator: '管理员',
      sandboxActive: '跨源安全沙箱已启用',
      goStorefront: '前往玩家前台',
      logout: '退出登录',
      loggedOut: '已退出管理后台',
      welcomeBack: (u) => `欢迎回来，${u}`,
      checkingSession: '正在校验管理员会话...',
      loginTitle: '游舱 PlayDock 管理后台',
      loginSubtitle: '游戏资源托管、外链巡检与批量上架中心',
      username: '管理员账号',
      password: '管理员密码',
      verifying: '正在验证...',
      signIn: '登录管理后台',
      devCredsTitle: '默认开发管理员凭据',
      quickFill: '一键填入',
      tabGames: '游戏上架管理',
      tabReports: '异常反馈工单',
      tabCategories: '分类管理',
      tabLogs: '操作审计日志',
      titleGames: '游戏上架管理',
      titleReports: '玩家异常反馈工单',
      titleCategories: '游戏分类管理',
      titleLogs: '操作审计日志',
      checkAllHealth: '全量外链巡检',
      bulkImport: '批量导入 JSON',
      addGame: '上架新游戏',
      kpiPublished: '已上架 / 首页精选',
      kpiFeaturedCount: (n) => `精选 ${n} 款`,
      kpiDraft: '草稿待审 / 已下架',
      kpiArchivedCount: (n) => `下架 ${n} 款`,
      kpiReports: '待处理报错 / 异常链接',
      kpiUnhealthy: (n) => `异常源 ${n}`,
      kpiPlays: '累计游玩 / 手机可玩',
      kpiMobileCount: (n) => `${n} 款适配`,
      statusAll: '全部',
      statusPublished: '已上架',
      statusDraft: '草稿',
      statusArchived: '已下架',
      healthAll: '全部健康状态',
      healthOk: '可用正常',
      healthBlocked: '禁止嵌入',
      healthError: '访问异常',
      healthUnchecked: '未巡检',
      sourceAll: '全部来源',
      sourceHosted: '沙箱托管包',
      sourceExternal: '外部链接',
      allCategories: '全部分类',
      searchPlaceholder: '按名称 / slug 搜索...',
      selectedCount: (n) => `已勾选 ${n} 款游戏`,
      batchPublish: '批量上架',
      batchArchive: '批量下架',
      batchDraft: '批量转草稿',
      batchCategory: '改分类...',
      apply: '应用',
      batchDelete: '批量删除',
      colGame: '游戏',
      colCatDevice: '分类 / 适配',
      colHosting: '托管方式',
      colHealth: '外链 / 沙箱健康',
      colStatus: '状态',
      colFeatured: '精选',
      colActions: '操作',
      totalGamesCount: (n) => `共 ${n} 款游戏`,
      publishAction: '上架',
      archiveAction: '下架',
      featuredOn: '精选',
      featuredOff: '推荐',
      emptyGames: '当前条件下暂无游戏，可点击右上角「上架新游戏」或「批量导入 JSON」。',
      loadingGames: '正在加载游戏库...',
      uncategorized: '未分类',
    },
  },

  en: {
    brandName: 'PlayDock',
    brandSub: 'Instant Browser Arcade',
    seo: {
      siteTitle: 'PlayDock — Free Instant HTML5 Browser Games Portal',
      siteTitleTemplate: '%s | PlayDock',
      siteDescription:
        'Discover and play curated free HTML5 browser games instantly with zero downloads. Sandboxed arcade action, space shooters, 2048 puzzles, and touch-friendly mobile web games.',
      keywords: [
        'browser games',
        'HTML5 games',
        'free online games',
        'instant play arcade',
        'web game portal',
        'mobile web games',
        '2048',
        'PlayDock',
      ],
      gameTitleSuffix: 'Play Free Online',
      gameDefaultDesc: (title) =>
        `Play ${title} free in your browser on PlayDock — instant launch, zero installs, and cross-origin sandbox security.`,
    },
    nav: {
      searchPlaceholder: 'Search games, tags, or studios...',
      searchAria: 'Search games by title, tag, or developer',
      clearSearch: 'Clear search',
      openCommand: 'Open quick search palette',
      favorites: 'Favorites',
      admin: 'Admin',
      backToHall: 'Back to Arcade',
      home: 'Home',
      switchThemeLight: 'Switch to light mode',
      switchThemeDark: 'Switch to dark mode',
      switchLangLabel: '切换到中文',
    },
    command: {
      placeholder: 'Jump to any game by name or tag...',
      loading: 'Searching catalog...',
      empty: 'No matching games found',
      groupHeading: 'Play Immediately',
      uncategorized: 'Uncategorized',
      close: 'Close command palette',
    },
    home: {
      featuredBadge: 'Featured',
      touchSupported: 'Touch Ready',
      playNow: 'Play Now',
      sandboxHint: 'Isolated sandbox launch · No download required',
      playsSuffix: 'plays',
      votes: (n) => `${n} ratings`,
      allGamesTab: 'All Games',
      mobileOnly: 'Mobile Ready',
      allInputs: 'All Controls',
      inputTouch: 'Touchscreen',
      inputKeyboard: 'Keyboard',
      inputMouse: 'Mouse',
      inputGamepad: 'Gamepad',
      sortPopular: 'Featured',
      sortNewest: 'Newest',
      sortPlays: 'Most Played',
      sortRating: 'Top Rated',
      currentTag: 'Active tag:',
      filteredResults: (n) => `Filtered Games (${n})`,
      allPlayableGames: (n) => `All Playable Games (${n})`,
      resetFilters: 'Reset filters',
      emptyTitle: 'No games match your filters',
      emptyDesc: 'Try another keyword or category, or upload new HTML5 bundles in the Admin Console.',
      viewAllGames: 'Show all games',
      goAdminUpload: 'Publish in Admin',
      prevPage: 'Previous',
      nextPage: 'Next',
      pageInfo: (p, t) => `Page ${p} of ${t}`,
      footerDesc: 'PlayDock — Cross-Origin Sandboxed HTML5 Game Portal',
      footerHall: 'Game Catalog',
      footerAdmin: 'Publishing Console',
      loadError: 'Failed to load games',
      mobileTag: 'Mobile',
      featuredFallback: 'Featured',
    },
    shelf: {
      recentTab: 'Recently Played',
      favoritesTab: 'Favorites',
      clearRecent: 'Clear history',
      emptyRecent: 'No recently played games yet. Launch any game to keep track here.',
      emptyFavorites: 'No favorite games yet. Click the heart icon on any card to bookmark it.',
      favoriteAdded: (t) => `Added "${t}" to favorites`,
      favoriteRemoved: (t) => `Removed "${t}" from favorites`,
    },
    inputs: {
      keyboard: 'Keyboard',
      mouse: 'Mouse',
      touch: 'Touch',
      gamepad: 'Gamepad',
      supportsPrefix: 'Supports ',
    },
    orientations: {
      landscape: 'Landscape',
      portrait: 'Portrait',
      any: 'Responsive',
    },
    detail: {
      previewBanner: (st) => `Admin Preview Mode (Status: ${st} — hidden from public players)`,
      backAdmin: 'Back to Admin',
      notFoundTitle: 'Game not found',
      notFoundDesc: 'This game may have been archived or the URL is invalid.',
      backHome: 'Back to Home',
      sandboxBadge: 'Sandboxed Origin',
      sandboxTooltip: (url) => `Running in cross-origin isolated sandbox: ${url}`,
      favorite: 'Favorite',
      favorited: 'Saved',
      reload: 'Reload',
      openNewTab: 'New Tab',
      fullscreen: 'Fullscreen',
      fullscreenBlocked: 'Fullscreen was blocked by your browser. Try opening in a new tab.',
      mobileAdapted: 'Mobile Touch Ready',
      aboutHeading: 'About This Game',
      controlsHeading: 'Controls',
      infoHeading: 'Game Details',
      totalPlays: 'Total Plays',
      playerRating: 'Player Rating',
      noRatingYet: 'No ratings yet',
      developer: 'Developer',
      hostingMode: 'Hosting',
      hostingSandbox: 'Isolated Sandbox',
      hostingExternal: 'External Embed',
      version: 'Version',
      yourRating: (s) => `You rated this ${s} / 5 stars`,
      ratePrompt: 'Rate this game',
      ratedToast: (s) => `Submitted ${s}-star rating. Thanks!`,
      rateFailed: 'Failed to submit rating',
      relatedHeading: 'More Games Like This',
      playsUnit: 'plays',
    },
    report: {
      trigger: 'Report Issue',
      title: 'Report a Broken Game',
      description: (t) =>
        `Reporting an issue with "${t}". Your ticket goes straight to the admin queue.`,
      legend: 'What went wrong?',
      reasons: [
        'Black screen / stuck loading',
        'Broken link or blocked embed',
        'Keyboard / touch controls unresponsive',
        'Broken layout or severe lag',
        'Other issue',
      ],
      detailLabel: 'Additional details (optional)',
      detailPlaceholder: 'Browser or device model, or where the issue happened...',
      cancel: 'Cancel',
      submit: 'Submit Report',
      successToast: 'Report submitted — our team will inspect it shortly.',
      failToast: 'Failed to submit report',
    },
    admin: {
      brand: 'PlayDock Console',
      operator: 'Signed in as',
      sandboxActive: 'Cross-Origin Sandbox Active',
      goStorefront: 'Open Storefront',
      logout: 'Sign Out',
      loggedOut: 'Signed out of Admin Console',
      welcomeBack: (u) => `Welcome back, ${u}`,
      checkingSession: 'Checking admin session...',
      loginTitle: 'PlayDock Admin Console',
      loginSubtitle: 'Game hosting, health monitoring & batch publishing studio',
      username: 'Admin Username',
      password: 'Password',
      verifying: 'Verifying...',
      signIn: 'Sign In',
      devCredsTitle: 'Local Dev Credentials',
      quickFill: 'Auto-fill',
      tabGames: 'Game Publishing',
      tabReports: 'Broken Reports',
      tabCategories: 'Categories',
      tabLogs: 'Audit Logs',
      titleGames: 'Game Publishing',
      titleReports: 'Broken-Game Tickets',
      titleCategories: 'Category Manager',
      titleLogs: 'Audit Logs',
      checkAllHealth: 'Check All Links',
      bulkImport: 'Bulk Import JSON',
      addGame: 'Publish Game',
      kpiPublished: 'Published / Featured',
      kpiFeaturedCount: (n) => `${n} featured`,
      kpiDraft: 'Drafts / Archived',
      kpiArchivedCount: (n) => `${n} archived`,
      kpiReports: 'Open Reports / Unhealthy',
      kpiUnhealthy: (n) => `${n} alerts`,
      kpiPlays: 'Total Plays / Mobile Ready',
      kpiMobileCount: (n) => `${n} mobile`,
      statusAll: 'All',
      statusPublished: 'Published',
      statusDraft: 'Draft',
      statusArchived: 'Archived',
      healthAll: 'All Health',
      healthOk: 'Healthy',
      healthBlocked: 'Blocked',
      healthError: 'Error',
      healthUnchecked: 'Unchecked',
      sourceAll: 'All Sources',
      sourceHosted: 'Sandbox Bundle',
      sourceExternal: 'External URL',
      allCategories: 'All Categories',
      searchPlaceholder: 'Search title or slug...',
      selectedCount: (n) => `${n} selected`,
      batchPublish: 'Publish Selected',
      batchArchive: 'Archive Selected',
      batchDraft: 'Move to Draft',
      batchCategory: 'Set Category...',
      apply: 'Apply',
      batchDelete: 'Delete Selected',
      colGame: 'Game',
      colCatDevice: 'Category / Device',
      colHosting: 'Source',
      colHealth: 'Link Health',
      colStatus: 'Status',
      colFeatured: 'Featured',
      colActions: 'Actions',
      totalGamesCount: (n) => `${n} total games`,
      publishAction: 'Publish',
      archiveAction: 'Archive',
      featuredOn: 'Featured',
      featuredOff: 'Feature',
      emptyGames: 'No games match the current filter. Click "Publish Game" or "Bulk Import JSON".',
      loadingGames: 'Loading catalog...',
      uncategorized: 'Uncategorized',
    },
  },
};

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? dictionaries.en;
}
