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
import { lang } from './automation/Automation';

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
    },
};
type TextKey = keyof typeof TEXT.en;
const t = (key: TextKey) => TEXT[lang() === 'fr' ? 'fr' : 'en'][key];

// ----- Activities: day care, farm and underground at a glance -----
const hatchery = ko.pureComputed(() => safe(() => {
    const App = g('App');
    const b = App.game.breeding;
    if (!b.canAccess()) return null;
    const eggs = b.eggList.map((o: any) => o()).slice(0, b.eggSlots);
    const filled = eggs.filter((e: any) => !e.isNone());
    const readyEggs = filled.filter((e: any) => e.canHatch());
    const growing = filled.filter((e: any) => !e.canHatch());
    return {
        ready: readyEggs.length,
        incubating: growing.length,
        free: eggs.length - filled.length,
        queue: b.queueList().length,
        // The egg closest to hatching sets the bar.
    };
}, null));
const eggSlots = ko.pureComputed(() => safe(() => {
    const b = g('App').game.breeding;
    return b.canAccess() ? b.eggList.slice(0, b.eggSlots) : [];
}, [] as any[]));
const eggProgress = (egg: any) => (egg.isNone() ? 0 : Math.min(1, egg.progress() / 100));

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

const farm = ko.pureComputed(() => safe(() => {
    const App = g('App');
    const f = App.game.farming;
    if (!f.canAccess()) return null;
    const PlotStage = w.PlotStage ?? g('PlotStage');
    const plots = f.plotList.filter((p: any) => p.isUnlocked);
    const ripe = plots.filter((p: any) => !p.isEmpty() && p.stage() === PlotStage.Berry).length;
    const empty = plots.filter((p: any) => p.isEmpty()).length;
    const FarmController = g('FarmController');
    const berry = FarmController?.selectedBerry?.();
    const BerryType = w.BerryType ?? g('BerryType');
    return {
        ripe,
        empty,
        growing: plots.length - ripe - empty,
        berryName: berry !== undefined && BerryType ? BerryType[berry] : '',
        canPlant: empty > 0 && berry !== undefined && f.hasBerry(berry),
    };
}, null));

const harvestAll = () => safe(() => { g('App').game.farming.harvestAll(); return true; }, false);
const plantAll = () => safe(() => {
    const berry = g('FarmController').selectedBerry();
    g('App').game.farming.plantAll(berry);
    return true;
}, false);

const mine = ko.pureComputed(() => safe(() => (g('App').game.underground.canAccess() ? {} : null), null));
const openMine = () => { try { w.$('#mineModal').modal('show'); } catch { /* not unlocked */ } };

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
    hatchAll,
    farm,
    harvestAll,
    plantAll,
    mine,
    openMine,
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
    GameLoadState.onLoadState(GameLoadState.states.running, () => ready(true));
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
