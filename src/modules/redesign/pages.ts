/* eslint-disable @typescript-eslint/no-explicit-any */
// Fork: the six pages rethought for the phone (30/11/2026), after mobile game design
// practice rather than the upstream layout:
// - glanceable status first, one tap to collect (Activities hub, quest board);
// - badges on the tab bar when something waits for the player;
// - frequent actions in the thumb zone, rare ones in sheets;
// - a tap on the foe answers at once (hit and damage figure);
// - travel from the place name, as a list instead of a map to aim at.
// Game rules are untouched: every action calls the game's own method.
import GameLoadState from '../utilities/GameLoadState';
import Automation, { lang } from './automation/Automation';

const w = window as any;
// Script-level globals (`App`, `player`, controllers) are not on window.
const g = (name: string): any => {
    // eslint-disable-next-line no-eval
    try { return (0, eval)(`typeof ${name} !== 'undefined' ? ${name} : undefined`); } catch { return undefined; }
};
const ready = ko.observable(false);
const safe = <T>(fn: () => T, fallback: T): T => {
    if (!ready()) return fallback;
    try { return fn(); } catch { return fallback; }
};
const fmt = (n: number) => w.RedesignShell?.formatNumber?.(n) ?? String(n);

const TEXT = {
    fr: {
        hatchery: 'Pension', farm: 'Ferme', mine: 'Souterrain',
        hatchReady: 'Faire éclore', harvest: 'Récolter', plant: 'Planter', open: 'Ouvrir',
        eggsReady: 'prêts', eggsIncubating: 'en incubation', eggsEmpty: 'emplacements libres', queue: 'en file',
        ripe: 'mûres', growing: 'en croissance', emptyPlots: 'vides', nothingToDo: 'Rien à faire',
        mineHint: 'Fouiller, vendre les trésors', allGood: 'Tout tourne',
        board: 'Quêtes du jour', start: 'Commencer', claim: 'Réclamer', running: 'En cours', done: 'Réclamée',
        slots: 'emplacements', refresh: 'Nouvelles quêtes', refreshFree: 'Nouvelles quêtes (gratuit)',
        questLevel: 'Niveau', full: 'Emplacements pleins',
        search: 'Rechercher un Pokémon', clear: 'Effacer', results: 'résultats', noResult: 'Aucun Pokémon ne correspond.',
        travel: 'Voyager', routes: 'Routes', towns: 'Villes et donjons', here: 'Ici', locked: 'Verrouillé',
        travelHint: 'Touchez un lieu pour y aller.', changeRegion: 'Autre région : utilisez la carte',
        oakEquip: 'Équiper', oakActive: 'actifs', oakLevel: 'Niv.', oakLocked: 'Bloqué', loadouts: 'Préréglages',
        oakHint: 'Touchez un objet pour l’équiper ou le retirer.',
        auto: 'Auto', plots: 'parcelles', replant: 'replante',
        manage: 'Gérer', eggsFree: 'libres', nextRipe: 'Prochaine dans', buySlot: 'Acheter un emplacement',
        mineFound: 'Trésors trouvés', mineSearching: 'Recherche d’une mine', mineNone: 'Aucune mine en cours',
        dailyShort: 'Du jour', linesShort: 'Histoires', achShort: 'Succès', toClaim: 'à réclamer', inProgress: 'en cours',
        step: 'Étape', paused: 'En pause', pause: 'Mettre en pause', resume: 'Reprendre', resumeAll: 'Tout reprendre',
        pauseStory: 'Histoire principale : elle ne se met pas en pause.', pauseWhere: 'Pause possible en ville ou sur une route.',
        noLines: 'Aucune histoire en cours. Les nouvelles s’ouvrent aux tableaux d’affichage des villes et au fil de l’aventure.',
        tracked: 'Succès suivi', noTracked: 'Aucun succès suivi',
        nearly: 'Presque débloqués', track: 'Suivre', trackedPill: 'Suivi', tier: 'Palier', unlocked: 'Débloqué',
        nextUp: 'Suivre : ', allFilter: 'Tous', mapFilter: 'Sur la carte', trackHint: 'Touchez un succès ci-dessous pour le suivre.',
        noNearly: 'Rien à moins de 100 % ici pour l’instant.', eventLines: 'Histoires d’événement', allQuests: 'Liste',
    },
    en: {
        hatchery: 'Day Care', farm: 'Farm', mine: 'Underground',
        hatchReady: 'Hatch', harvest: 'Harvest', plant: 'Plant', open: 'Open',
        eggsReady: 'ready', eggsIncubating: 'incubating', eggsEmpty: 'free slots', queue: 'queued',
        ripe: 'ripe', growing: 'growing', emptyPlots: 'empty', nothingToDo: 'Nothing to do',
        mineHint: 'Dig, sell treasures', allGood: 'All running',
        board: 'Today’s quests', start: 'Start', claim: 'Claim', running: 'In progress', done: 'Claimed',
        slots: 'slots', refresh: 'New quests', refreshFree: 'New quests (free)',
        questLevel: 'Level', full: 'All slots in use',
        search: 'Search Pokémon', clear: 'Clear', results: 'results', noResult: 'No Pokémon matches.',
        travel: 'Travel', routes: 'Routes', towns: 'Towns and dungeons', here: 'Here', locked: 'Locked',
        travelHint: 'Tap a place to go there.', changeRegion: 'Other region: use the map',
        oakEquip: 'Equip', oakActive: 'active', oakLevel: 'Lv', oakLocked: 'Locked', loadouts: 'Loadouts',
        oakHint: 'Tap an item to equip or remove it.',
        auto: 'Auto', plots: 'plots', replant: 'replants',
        manage: 'Manage', eggsFree: 'free', nextRipe: 'Next in', buySlot: 'Buy a slot',
        mineFound: 'Treasures found', mineSearching: 'Looking for a mine', mineNone: 'No mine in progress',
        dailyShort: 'Daily', linesShort: 'Quest lines', achShort: 'Achievements', toClaim: 'to claim', inProgress: 'in progress',
        step: 'Step', paused: 'Paused', pause: 'Pause', resume: 'Resume', resumeAll: 'Resume all',
        pauseStory: 'Main story: it can’t be paused.', pauseWhere: 'Can be paused in a town or on a route.',
        noLines: 'No quest line in progress. New ones open at town bulletin boards and along the adventure.',
        tracked: 'Tracked achievement', noTracked: 'No achievement tracked',
        nearly: 'Almost there', track: 'Track', trackedPill: 'Tracked', tier: 'Tier', unlocked: 'Unlocked',
        nextUp: 'Track: ', allFilter: 'All', mapFilter: 'On the map', trackHint: 'Tap an achievement below to track it.',
        noNearly: 'Nothing in progress here yet.', eventLines: 'Event quest lines', allQuests: 'List',
    },
};
type TextKey = keyof typeof TEXT.en;
const t = (key: TextKey) => TEXT[lang() === 'fr' ? 'fr' : 'en'][key];

// ----- Rings: completion as a circle (r = 18 in a 44 box) -----
const RING = 2 * Math.PI * 18;
const clamp01 = (f: number) => (Number.isFinite(f) ? Math.max(0, Math.min(1, f)) : 0);
const ringOffset = (f: number) => (RING * (1 - clamp01(f))).toFixed(2);
const percent = (f: number) => `${Math.floor(clamp01(f) * 100)}%`;
const formatTime = (seconds: number) => {
    try { return w.GameConstants.formatTime(seconds); } catch { return `${Math.ceil(seconds)} s`; }
};

// ----- Activities: day care, farm and underground at a glance -----
// While an activity's automation runs, « ready » lasts a tick: the card then shows a steady
// state (no highlight, no collect button, no badge) instead of blinking with every tick.
const autoOn = (id: string) => !!Automation.find(id)?.enabled();

const hatchery = ko.pureComputed(() => safe(() => {
    const App = g('App');
    const b = App.game.breeding;
    if (!b.canAccess()) return null;
    const eggs = b.eggList.map((o: any) => o()).slice(0, b.eggSlots);
    const filled = eggs.filter((e: any) => !e.isNone());
    const readyEggs = filled.filter((e: any) => e.canHatch());
    const growing = filled.filter((e: any) => !e.canHatch());
    const canBuy = b.eggSlots < b.eggList.length;
    const cost = canBuy ? b.nextEggSlotCost() : null;
    const auto = autoOn('autoHatch');
    return {
        auto,
        ready: auto ? 0 : readyEggs.length,
        busy: filled.length,
        incubating: growing.length,
        free: eggs.length - filled.length,
        queue: b.queueList().length,
        buyLabel: cost ? `${t('buySlot')} · ${fmt(cost.amount)}` : '',
        buyCost: cost ? fmt(cost.amount) : '',
        canBuy: !!cost && App.game.wallet.hasAmount(cost),
        showBuy: !!cost,
    };
}, null)).extend({ rateLimit: 500 });
const eggSlots = ko.pureComputed(() => safe(() => {
    const b = g('App').game.breeding;
    return b.canAccess() ? b.eggList.slice(0, b.eggSlots) : [];
}, [] as any[]));
const eggProgress = (egg: any) => (egg.isNone() ? 0 : Math.min(1, egg.progress() / 100));
// The Pokémon inside a bred egg (the game names it in its tooltip); item eggs keep the egg.
const eggImage = (egg: any) => safe(() => {
    if (egg.isNone()) return '';
    const name = g('BreedingController').getEggPokemonName(egg);
    if (!name) return '';
    const id = w.pokemonMap?.[name]?.id ?? g('pokemonMap')?.[name]?.id;
    return id === undefined ? '' : g('PokemonHelper').getImage(id);
}, '');
const hatchOne = (index: number) => safe(() => {
    const b = g('App').game.breeding;
    if (b.eggList[index]?.().canHatch()) b.hatchPokemonEgg(index);
    return true;
}, false);
const buyEggSlot = () => safe(() => { g('App').game.breeding.buyEggSlot(); return true; }, false);
const openHatchery = () => { try { g('BreedingController').openBreedingModal(); } catch { /* not unlocked */ } };

const hatchAll = () => safe(() => {
    const App = g('App');
    const b = App.game.breeding;
    // Hatching an egg can move the queue into its slot: look again after each one.
    for (let guard = 0; guard < 32; guard++) {
        const i = b.eggList.findIndex((o: any, idx: number) => idx < b.eggSlots && o().canHatch());
        if (i < 0) break;
        b.hatchPokemonEgg(i);
    }
    return true;
}, false);

type PlotCell = 'locked' | 'empty' | 'growing' | 'ripe';
const farm = ko.pureComputed(() => safe(() => {
    const App = g('App');
    const f = App.game.farming;
    if (!f.canAccess()) return null;
    const PlotStage = w.PlotStage ?? g('PlotStage');
    const BerryType = w.BerryType ?? g('BerryType');
    const cells: PlotCell[] = f.plotList.map((p: any) => {
        if (!p.isUnlocked) return 'locked';
        if (p.isEmpty()) return 'empty';
        return p.stage() === PlotStage.Berry ? 'ripe' : 'growing';
    });
    const auto = autoOn('autoFarm');
    const ripe = cells.filter((c) => c === 'ripe').length;
    const empty = cells.filter((c) => c === 'empty').length;
    const growing = cells.filter((c) => c === 'growing').length;
    // Soonest berry to ripen, with the farm's growth multipliers.
    let next = Infinity;
    f.plotList.forEach((p: any) => {
        if (!p.isUnlocked || p.isEmpty() || p.stage() === PlotStage.Berry) return;
        try { next = Math.min(next, p.calcTimeLeft(true)); } catch { /* no data */ }
    });
    const FarmController = g('FarmController');
    const berry = FarmController?.selectedBerry?.();
    // Under auto harvest (above all with instant growth) a plot goes empty, planted and ripe
    // within a second, and the game's own mutations fill empty plots now and then: the card
    // shows only what does not move (unlocked plots, the berry replanted).
    const unlocked = cells.filter((c) => c !== 'locked').length;
    const mode = auto ? Automation.find('autoFarm')?.options?.mode?.() : '';
    return {
        auto,
        unlocked,
        replant: auto && mode !== 'none' && mode !== 'same' && berry !== undefined && BerryType ? BerryType[berry] : '',
        cells: auto ? cells.map((c) => (c === 'locked' ? c : 'auto')) : cells,
        ripe: auto ? 0 : ripe,
        empty,
        growing,
        next: !auto && Number.isFinite(next) && next > 0 ? `${t('nextRipe')} ${formatTime(next)}` : '',
        berryName: berry !== undefined && BerryType ? BerryType[berry] : '',
        canPlant: !auto && empty > 0 && berry !== undefined && f.hasBerry(berry),
    };
}, null)).extend({ rateLimit: 500 });

const harvestAll = () => safe(() => { g('App').game.farming.harvestAll(); return true; }, false);
const plantAll = () => safe(() => {
    const berry = g('FarmController').selectedBerry();
    g('App').game.farming.plantAll(berry);
    return true;
}, false);
const openFarm = () => { try { g('FarmController').openFarmModal(); } catch { /* not unlocked */ } };

const mine = ko.pureComputed(() => safe(() => {
    const u = g('App').game.underground;
    if (!u.canAccess()) return null;
    const m = u.mine;
    if (!m) return { found: 0, buried: 0, progress: 0, line: t('mineNone') };
    if (m.timeUntilDiscovery > 0) {
        return { found: 0, buried: 0, progress: 0, line: `${t('mineSearching')} · ${formatTime(m.timeUntilDiscovery)}` };
    }
    return {
        found: m.itemsFound,
        buried: m.itemsBuried,
        progress: m.itemsBuried ? m.itemsFound / m.itemsBuried : 0,
        line: `${t('mineFound')} ${m.itemsFound}/${m.itemsBuried}`,
    };
}, null)).extend({ rateLimit: 500 });
const openMine = () => {
    try { g('UndergroundController').openUndergroundModal(); } catch {
        try { w.$('#mineModal').modal('show'); } catch { /* not unlocked */ }
    }
};

// ----- Progress: today's quests, startable and claimable in place -----
type QuestState = 'claim' | 'running' | 'start' | 'done';
const questState = (quest: any): QuestState => {
    if (quest.claimed()) return 'done';
    if (quest.isCompleted()) return 'claim';
    if (quest.inProgress()) return 'running';
    return 'start';
};
const ORDER: Record<QuestState, number> = { claim: 0, running: 1, start: 2, done: 3 };
const questBoard = ko.pureComputed(() => safe(() => {
    const q = g('App').game.quests;
    if (!q.isDailyQuestsUnlocked()) return null;
    const free = q.isRefreshFree();
    return {
        running: q.currentQuests().length,
        slots: q.questSlots(),
        level: q.level(),
        claimable: q.questList().filter((quest: any) => questState(quest) === 'claim').length,
        refreshLabel: free ? t('refreshFree') : `${t('refresh')} · ${fmt(q.getRefreshCost().amount)}`,
        canRefresh: free || q.canAffordRefresh(),
    };
}, null));
// The same Quest objects in a stable order: progress ticks never rebuild the rows.
const questRows = ko.pureComputed(() => safe(() => {
    const q = g('App').game.quests;
    if (!q.isDailyQuestsUnlocked()) return [];
    return [...q.questList()].sort((a: any, b: any) => ORDER[questState(a)] - ORDER[questState(b)] || a.index - b.index);
}, [] as any[]));
const questCanStart = (quest: any) => safe(() => {
    const q = g('App').game.quests;
    return questState(quest) === 'start' && q.currentQuests().length < q.questSlots();
}, false);
const questProgress = (quest: any) => Math.max(0, Math.min(1, quest.progress()));

const questAction = (quest: any) => safe(() => {
    const q = g('App').game.quests;
    const state = questState(quest);
    if (state === 'claim') q.claimQuest(quest.index);
    else if (state === 'start' && questCanStart(quest)) q.beginQuest(quest.index);
    return true;
}, false);

const refreshQuests = () => safe(() => {
    const q = g('App').game.quests;
    // Refreshing quits the quests in progress: ask only when that loses something.
    q.refreshQuests(q.isRefreshFree(), q.currentQuests().length > 0);
    return true;
}, false);

const questCenter = (quest: any) => {
    const state = questState(quest);
    if (state === 'done' || state === 'claim') return '✓';
    if (state === 'start') return '';
    return percent(questProgress(quest));
};
const questLabel = (quest: any) => {
    const state = questState(quest);
    if (state === 'claim') return t('claim');
    // Full slots: the card dims; the board's ring already says how many run.
    if (state === 'start') return t('start');
    if (state === 'done') return t('done');
    return quest.progressText();
};
const openQuestList = () => { try { w.$('#QuestModal').modal('show'); } catch { /* not ready */ } };

// ----- Progress: summary rings that also switch the section -----
const QLS = () => w.QuestLineState ?? g('QuestLineState');
const isStartedLine = (l: any) => l.state() === QLS().started;
const linePaused = (l: any) => l.state() === QLS().suspended;
const summary = ko.pureComputed(() => safe(() => {
    const q = g('App').game.quests;
    const daily = q.isDailyQuestsUnlocked() ? q.questList() : [];
    const dailyDone = daily.filter((quest: any) => quest.claimed()).length;
    const lines = q.questLines();
    const linesDone = lines.filter((l: any) => l.state() === QLS().ended).length;
    return {
        daily: { done: dailyDone, total: daily.length, claim: daily.filter((quest: any) => questState(quest) === 'claim').length, f: daily.length ? dailyDone / daily.length : 0 },
        lines: { done: linesDone, total: lines.length, open: lines.filter(isStartedLine).length, f: lines.length ? linesDone / lines.length : 0 },
    };
}, null));

// Achievements the game lists (unlocked category, achievable, not secret).
const listedAchievements = () => (g('AchievementHandler')?.achievementList ?? [])
    .filter((a: any) => a.category.isUnlocked() && a.achievable() && a.category.name !== 'secret');
const achievementSummary = ko.pureComputed(() => safe(() => {
    const list = listedAchievements();
    const done = list.filter((a: any) => a.unlocked()).length;
    return { done, total: list.length, f: list.length ? done / list.length : 0 };
}, null)).extend({ rateLimit: 2000 });
const achievementFraction = (a: any) => clamp01(parseFloat(a.getProgressPercentage()) / 100);

// Quest lines in progress: overall progress = finished steps + the current one.
const openLines = ko.pureComputed(() => safe(() => g('App').game.quests.questLines().filter(isStartedLine), [] as any[]));
const pausedLines = ko.pureComputed(() => safe(() => g('App').game.quests.questLines().filter(linePaused), [] as any[]));
const lineTotal = (l: any) => l.totalQuests || l.quests().length || 1;
const lineFraction = (l: any) => {
    const total = lineTotal(l);
    const cur = Math.min(l.curQuest(), total);
    const step = cur < total ? l.curQuestObject() : null;
    return clamp01((cur + (step ? clamp01(step.progress()) : 0)) / total);
};
const lineStep = (l: any) => `${Math.min(l.curQuest() + 1, lineTotal(l))}/${lineTotal(l)}`;
const lineTask = (l: any) => l.curQuestObject()?.description ?? '';
const lineTasks = (l: any) => safe(() => {
    const step = l.curQuestObject();
    if (!step) return [];
    const hide = w.Settings?.getSetting?.('hideCompletedQuestLineTasks')?.observableValue?.();
    const tasks = step.quests ? step.quests : [step];
    return tasks.filter((task: any) => !hide || !task.isCompleted());
}, [] as any[]);
const openLine = ko.observable<string | null>(null);
const toggleLine = (l: any) => openLine(openLine() === l.name ? null : l.name);
// Pausing follows the game's rules (bulletin board lines only, in a town or on a route).
// Resuming works from here too, instead of only at the board where the line was accepted.
const pauseBlocker = (l: any) => safe(() => {
    if (l.isPausable()) return '';
    return l.disablePausing || l.bulletinBoard === g('GameConstants').BulletinBoards.None ? t('pauseStory') : t('pauseWhere');
}, '');
const pauseLine = (l: any) => safe(() => {
    l.suspendQuest();
    if (linePaused(l) && openLine() === l.name) openLine(null);
}, undefined);
const resumeLine = (l: any) => safe(() => l.resumeSuspendedQuest(), undefined);
const resumeAllLines = () => pausedLines().forEach(resumeLine);

// Achievements: the tracked one, then the closest ones to finish (tap to track).
const tracked = ko.pureComputed(() => safe(() => {
    const tr = g('App').game.achievementTracker;
    return tr.hasTrackedAchievement() ? tr.trackedAchievement() : null;
}, null));
// Tiers: the same requirement with another threshold (same class, same settings, compared
// field by field so a filter function or a route keeps tiers apart).
const sameRequirement = (p: any, q: any) => {
    if (p === q) return true;
    if (!p || !q || p.constructor !== q.constructor) return false;
    const keys = new Set([...Object.keys(p), ...Object.keys(q)]);
    keys.delete('requiredValue');
    return [...keys].every((k) => p[k] === q[k]);
};
const tiersOf = (a: any) => {
    const Secret = g('SecretAchievement');
    return (g('AchievementHandler')?.achievementList ?? [])
        .filter((x: any) => sameRequirement(x.property, a.property) && !(Secret && x instanceof Secret))
        .sort((x: any, y: any) => x.property.requiredValue - y.property.requiredValue);
};
const trackedTiers = ko.pureComputed(() => safe(() => {
    const a = tracked();
    if (!a) return null;
    const tiers = tiersOf(a);
    if (tiers.length < 2) return null;
    return {
        index: tiers.indexOf(a) + 1,
        total: tiers.length,
        dots: tiers.map((x: any) => (x === a ? 'current' : x.unlocked() ? 'done' : 'todo')),
    };
}, null));
const trackedDone = ko.pureComputed(() => safe(() => !!tracked()?.unlocked(), false));
// A tap on a card says so at once: the tracked card lights up briefly.
const justTracked = ko.observable(false);
let justTimer = 0;

// « Almost there »: a list that holds still while it is on screen. Built when the section
// opens and when its filter changes; only the percentages move meanwhile. A tracked card
// stays in place, marked, and an achievement unlocked meanwhile stays too, ticked off.
// « On the map » keeps the ones not started yet: going there starts them.
const nearlyFilter = ko.observable<'all' | 'map'>('all');
const nearlyList = ko.observableArray<any>([]);
const destinationFor = (a: any) => safe(() => w.RedesignShell.destinationFor(a), null);
const buildNearly = () => safe(() => {
    const current = tracked.peek();
    const onMap = nearlyFilter.peek() === 'map';
    const list = ko.ignoreDependencies(() => listedAchievements()
        .filter((a: any) => !a.unlocked() && a !== current && (!onMap || destinationFor(a)))
        .map((a: any) => ({ a, f: achievementFraction(a) }))
        .filter((x: any) => (onMap ? x.f >= 0 : x.f > 0) && x.f < 1)
        .sort((x: any, y: any) => y.f - x.f || x.a.property.requiredValue - y.a.property.requiredValue)
        // One card per tiered achievement: its next tier (the closest one).
        .filter((x: any, i: number, all: any[]) => !all.slice(0, i).some((y: any) => sameRequirement(y.a.property, x.a.property)))
        .slice(0, 6)
        .map((x: any) => x.a));
    nearlyList(list);
    return true;
}, false);
const setNearlyFilter = (f: 'all' | 'map') => { nearlyFilter(f); buildNearly(); };
const isTracked = (a: any) => tracked() === a;
const track = (a: any) => safe(() => {
    if (tracked.peek() === a || a.unlocked()) return true;
    g('App').game.achievementTracker.trackAchievement(a);
    justTracked(true);
    window.clearTimeout(justTimer);
    justTimer = window.setTimeout(() => justTracked(false), 700);
    return true;
}, false);
// The tracked achievement is done and has no next tier: offer the closest one instead.
const suggestion = ko.pureComputed(() => (trackedDone() ? nearlyList().find((a: any) => a !== tracked() && !a.unlocked()) ?? null : null));
const goTo = (a: any) => safe(() => w.RedesignShell.travelTo(a), false);
const openAchievements = () => {
    try { g('AchievementHandler').filterAchievementList(true); w.$('#achievementsModal').modal('show'); } catch { /* not ready */ }
};
function watchNearly() {
    const shell = w.RedesignShell;
    if (!shell) return;
    const visible = () => shell.page() === 'progress' && shell.progressTab() === 'achievements';
    ko.computed(() => { if (visible()) buildNearly(); });
}

// ----- Items: every Oak item as a tile, tap to equip -----
const oakItems = ko.pureComputed(() => safe(() => {
    const oak = g('App').game.oakItems;
    if (!oak.canAccess()) return null;
    return { active: oak.activeCount(), max: oak.maxActiveCount() };
}, null));
const oakCount = ko.pureComputed(() => { const o = oakItems(); return o ? `${o.active}/${o.max}` : ''; });
const oakList = ko.pureComputed(() => safe(() => (g('App').game.oakItems.canAccess() ? g('App').game.oakItems.itemList : []), [] as any[]));
const oakImage = (item: any) => `assets/images/oakitems/${(w.OakItemType ?? g('OakItemType'))[item.name]}.png`;

const toggleOak = (item: any) => {
    if (!item.isUnlocked()) return;
    try { (w.OakItemController ?? g('OakItemController')).click(item.name); } catch { /* challenge mode */ }
};

// ----- Tab badges: what waits for the player -----
const badges = {
    progress: ko.pureComputed(() => questBoard()?.claimable ?? 0),
    activities: ko.pureComputed(() => (hatchery()?.ready ?? 0) + (farm()?.ripe ?? 0)),
};

// ----- Pokémon: search by name or number -----
const pokemonQuery = ko.observable('').extend({ rateLimit: { timeout: 120, method: 'notifyWhenChangesStop' } as any });
const pokemonCount = ko.observable<number | null>(null);
const normalise = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function patchPartySearch() {
    const PartyController = g('PartyController');
    if (!PartyController?.getSortedList || PartyController.getSortedList.__rdSearch) return;
    const original = PartyController.getSortedList;
    const filtered = ko.pureComputed(() => {
        const list = original();
        const q = normalise(pokemonQuery());
        if (!q) { pokemonCount(null); return list; }
        const out = list.filter((p: any) => normalise(p.displayName ?? p.name ?? '').includes(q) || String(Math.floor(p.id)) === q);
        pokemonCount(out.length);
        return out;
    });
    (filtered as any).__rdSearch = true;
    PartyController.getSortedList = filtered;
}

// ----- Travel: every route and town of the region, as a list -----
const travelOpen = ko.observable(false);
const travelTab = ko.observable<'routes' | 'towns'>('routes');
const travel = ko.pureComputed(() => {
    if (!travelOpen()) return null;
    return safe(() => {
        const player = g('player');
        const MapHelper = g('MapHelper');
        const RouteHelper = g('RouteHelper');
        const TownList = g('TownList');
        const region = player.region;
        const GS = w.GameConstants.GameState;
        const App = g('App');
        const onRoute = App.game.gameState === GS.fighting;
        const routes = w.Routes.getRoutesByRegion(region).map((r: any) => {
            const open = MapHelper.accessToRoute(r.number, region);
            let mark = '';
            if (open) {
                try {
                    if (RouteHelper.routeCompleted(r.number, region, true)) mark = '✶';
                    else if (RouteHelper.routeCompleted(r.number, region, false)) mark = '●';
                } catch { /* no data */ }
            }
            return {
                name: r.routeName,
                open,
                here: onRoute && player.route === r.number,
                mark,
                go: () => { MapHelper.moveToRoute(r.number, region); travelOpen(false); w.$('#rdTravelModal').modal('hide'); w.RedesignShell.go('combat'); },
            };
        });
        const towns = Object.values(TownList ?? {})
            .filter((town: any) => town.region === region && !town.ignoreAreaStatus)
            .map((town: any) => ({
                name: town.name,
                open: MapHelper.accessToTown(town.name),
                here: !onRoute && player.town?.name === town.name,
                mark: town.dungeon ? '◆' : '',
                go: () => { MapHelper.moveToTown(town.name); travelOpen(false); w.$('#rdTravelModal').modal('hide'); w.RedesignShell.go('combat'); },
            }));
        return { routes, towns };
    }, null);
});
const openTravel = () => {
    travelOpen(true);
    try { w.$('#rdTravelModal').modal('show'); } catch { /* bootstrap not ready */ }
};

// ----- Combat: a tap on the foe answers at once -----
const POOL = 8;
function foeTapFeedback() {
    const layer = document.createElement('div');
    layer.id = 'rd-fx';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    const pool: HTMLElement[] = Array.from({ length: POOL }, () => {
        const n = document.createElement('b');
        n.className = 'rd-dmg';
        layer.appendChild(n);
        return n;
    });
    let next = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const target = e.target as Element;
        const hit = target?.closest?.('#battleContainer .battle-view .clickable, #rd-mini .rd-mini-hit');
        if (!hit) return;
        safe(() => {
            const App = g('App');
            const GS = w.GameConstants.GameState;
            const state = App.game.gameState;
            if (![GS.fighting, GS.gym, GS.dungeon, GS.temporaryBattle].includes(state)) return false;
            const foe = w.Battle?.enemyPokemon?.() ?? null;
            const enemy = (state === GS.gym ? g('GymBattle') : state === GS.dungeon ? g('DungeonBattle') : state === GS.temporaryBattle ? g('TemporaryBattleBattle') : w.Battle)?.enemyPokemon?.() ?? foe;
            if (!enemy || enemy.health() <= 0) return false;
            if (state === GS.dungeon && !g('DungeonRunner')?.fighting?.()) return false;
            const img = (hit.querySelector('img.enemy, img') as HTMLElement | null);
            if (img && !reduce.matches) {
                img.getAnimations?.().forEach((a) => a.cancel());
                img.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(.92)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 160, easing: 'cubic-bezier(.23, 1, .32, 1)' });
            }
            const n = pool[next];
            next = (next + 1) % POOL;
            n.textContent = fmt(App.game.party.calculateClickAttack());
            n.style.left = `${e.clientX}px`;
            n.style.top = `${e.clientY}px`;
            // Restart the float from the start for this figure only.
            n.classList.remove('is-on');
            void n.offsetWidth;
            n.classList.add('is-on');
            return true;
        }, false);
    }, { passive: true });
}

const RedesignPages = {
    t,
    ready,
    hatchery,
    eggSlots,
    eggProgress,
    eggImage,
    hatchOne,
    buyEggSlot,
    openHatchery,
    hatchAll,
    farm,
    harvestAll,
    plantAll,
    openFarm,
    mine,
    openMine,
    ringOffset,
    percent,
    questCenter,
    questLabel,
    openQuestList,
    summary,
    achievementSummary,
    achievementFraction,
    openLines,
    pausedLines,
    pauseBlocker,
    pauseLine,
    resumeLine,
    resumeAllLines,
    lineFraction,
    lineStep,
    lineTask,
    lineTasks,
    linePaused,
    openLine,
    toggleLine,
    tracked,
    trackedTiers,
    trackedDone,
    justTracked,
    nearlyFilter,
    nearlyList,
    setNearlyFilter,
    destinationFor,
    isTracked,
    track,
    suggestion,
    goTo,
    openAchievements,
    questBoard,
    questRows,
    questState,
    questCanStart,
    questProgress,
    questAction,
    refreshQuests,
    oakItems,
    oakCount,
    oakList,
    oakImage,
    toggleOak,
    badges,
    pokemonQuery,
    pokemonCount,
    clearPokemonQuery: () => pokemonQuery(''),
    travel,
    travelTab,
    openTravel,
    formatNumber: fmt,
};

Object.assign(window, { RedesignPages });

if (localStorage.getItem('rd.enabled') !== '0') {
    // Before Knockout binds the Pokémon list, so the search reaches its lazy loader.
    GameLoadState.onLoadState(GameLoadState.states.initialized, () => patchPartySearch());
    GameLoadState.onLoadState(GameLoadState.states.running, () => { ready(true); watchNearly(); });
    const boot = () => {
        foeTapFeedback();
        // Oak item tiles live in the Oak items module, under its header (before bindings).
        const grid = document.getElementById('rd-oak-grid');
        const body = document.getElementById('oakItemsBody');
        if (grid && body) body.prepend(grid);
        // The loadout buttons say what they are.
        const loadouts = document.getElementById('oakItemLoadout');
        if (loadouts && !loadouts.querySelector('.rd-loadouts-title')) {
            const title = document.createElement('p');
            title.className = 'rd-loadouts-title';
            title.setAttribute('data-bind', "text: RedesignPages.t('loadouts')");
            loadouts.prepend(title);
        }
        // The travel sheet closes from Bootstrap too (handle, backdrop).
        w.$?.(document).on('hidden.bs.modal', '#rdTravelModal', () => travelOpen(false));
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
}

export default RedesignPages;
