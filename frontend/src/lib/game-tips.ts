/**
 * "How to play" tips generated from a game's real attributes.
 *
 * Deliberately derived only from fields the catalog actually knows — input
 * modes, orientation, mobile support, source type, category and rating volume.
 * Nothing here claims a specific mechanic the data does not support, which
 * keeps the copy honest across 2,400 imported titles.
 */

import type { Game } from '@/lib/types';
import type { DockIconName } from '@/components/icons/PlayDockIcons';

export interface GameTip {
  icon: DockIconName;
  text: string;
}

const INPUT_LABEL_ZH: Record<string, string> = {
  keyboard: '键盘',
  mouse: '鼠标',
  touch: '触屏',
  gamepad: '手柄',
};

const INPUT_LABEL_EN: Record<string, string> = {
  keyboard: 'keyboard',
  mouse: 'mouse',
  touch: 'touch',
  gamepad: 'gamepad',
};

const CATEGORY_TIP_ZH: Array<{ match: string[]; text: string }> = [
  {
    match: ['arcade', 'action', 'reflex'],
    text: '这类节奏型玩法通常奖励「稳」而不是「快」，先记住关卡节奏再提速，比一开始就抢连击更容易过关。',
  },
  {
    match: ['puzzle', 'brain', 'strategy'],
    text: '卡关时先停下来观察整体布局，比反复试错更快；多数解谜关卡的突破口在角落或边缘。',
  },
  {
    match: ['racing', 'driv'],
    text: '入弯前减速、出弯时加速是竞速类共通的省时技巧，全程踩到底反而更容易失控。',
  },
  {
    match: ['shoot', 'space'],
    text: '保持移动比站在原地输出更安全，弹幕类作品尤其如此；优先清理靠近身边的威胁。',
  },
  {
    match: ['sport'],
    text: '体育类玩法先熟悉一次完整的得分流程再谈操作，理解规则后再练手感效率更高。',
  },
  {
    match: ['cards', 'board'],
    text: '棋牌类建议先开一局慢速或练习模式熟悉规则，再进入正式对局，避免因规则不熟丢分。',
  },
  {
    match: ['casual', 'sim'],
    text: '休闲与模拟类不必追求一次通关，分段推进、随时回来接着玩是这类作品的正常节奏。',
  },
  {
    match: ['adventure'],
    text: '冒险闯关类建议先探索完当前区域再推进主线，遗漏的道具往往在后面才是必需品。',
  },
];

const CATEGORY_TIP_EN: Array<{ match: string[]; text: string }> = [
  {
    match: ['arcade', 'action', 'reflex'],
    text: 'Rhythm-driven games reward consistency over raw speed — learn the pattern first, then push for combos.',
  },
  {
    match: ['puzzle', 'brain', 'strategy'],
    text: 'When a puzzle stalls you, scan the whole board instead of retrying blindly; the opening is usually at an edge or corner.',
  },
  {
    match: ['racing', 'driv'],
    text: 'Brake before the corner and accelerate out of it — holding the throttle the whole way usually costs you the line.',
  },
  {
    match: ['shoot', 'space'],
    text: 'Keep moving rather than standing and firing; in bullet-heavy games, clear the threats closest to you first.',
  },
  {
    match: ['sport'],
    text: 'Learn one full scoring sequence before worrying about technique — understanding the rules makes practice far more effective.',
  },
  {
    match: ['cards', 'board'],
    text: 'Play a slow or practice round first to absorb the rules, then move into ranked play without giving away points.',
  },
  {
    match: ['casual', 'sim'],
    text: 'There is no need to finish in one sitting — casual and sim titles are built to be returned to in short sessions.',
  },
  {
    match: ['adventure'],
    text: 'Explore the current area before pushing the main objective; missed items tend to become mandatory later.',
  },
];

export function buildGameTips(game: Game, isZh: boolean): GameTip[] {
  const tips: GameTip[] = [];
  const modes = game.inputModes || [];
  const slug = (game.categorySlug || '').toLowerCase();

  // 1. Controls — always the most searched question on a game page.
  if (modes.length > 0) {
    const labels = modes.map((m) => (isZh ? INPUT_LABEL_ZH[m] : INPUT_LABEL_EN[m]) || m);
    tips.push({
      icon: modes.includes('touch') ? 'mobile' : modes.includes('gamepad') ? 'gamepad' : 'keyboard',
      text: isZh
        ? `本作支持 ${labels.join(' / ')} 操作。首次游玩建议先用一两局熟悉按键位置，再开始追求成绩。`
        : `This title supports ${labels.join(' / ')} input. Spend a round or two learning the key layout before chasing a score.`,
    });
  }

  // 2. Layout / orientation advice for touch players.
  if (game.mobileFriendly) {
    const shape =
      game.orientation === 'portrait'
        ? isZh
          ? '竖屏体验更佳'
          : 'portrait works best'
        : game.orientation === 'landscape'
          ? isZh
            ? '建议横屏并开启全屏'
            : 'rotate to landscape and use fullscreen'
          : isZh
            ? '横竖屏均可'
            : 'either orientation works';
    tips.push({
      icon: 'mobile',
      text: isZh
        ? `已适配触屏，${shape}。进入游戏后点控制栏的全屏按钮，可以避免误触页面其它元素。`
        : `Touch-ready — ${shape}. Use the fullscreen button in the control bar to avoid mis-taps on the page around it.`,
    });
  } else {
    tips.push({
      icon: 'mouse',
      text: isZh
        ? '本作主要针对桌面键鼠优化，用笔记本或台式机体验最完整；手机上可用外接键鼠尝试。'
        : 'Primarily tuned for desktop keyboard and mouse — a laptop or desktop gives the fullest experience.',
    });
  }

  // 3. Genre-specific pacing advice.
  const matched = (isZh ? CATEGORY_TIP_ZH : CATEGORY_TIP_EN).find((entry) =>
    entry.match.some((m) => slug.includes(m)),
  );
  if (matched) {
    tips.push({ icon: 'star', text: matched.text });
  }

  // 4. Reload / sandbox behaviour — real, and the most common support question.
  tips.push({
    icon: 'reload',
    text: isZh
      ? '如果画面卡住或没有声音，先用控制栏的重载按钮刷新游戏舞台；仍然异常再回到列表换一款。'
      : 'If the stage freezes or audio does not start, use the reload button first — it restarts the game without losing your place in the catalog.',
  });

  return tips.slice(0, 4);
}
