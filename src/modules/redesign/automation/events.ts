/* eslint-disable @typescript-eslint/no-explicit-any */
// infiniteseasonalevents.user.js: keep the chosen seasonal events running all year,
// several at once. Repaired: the script gave every event the same two Date objects
// (ending one moved all of them by a year), fought the game's own start and end timers
// with fake dates, and expected exactly 10 events. Here the dates are left alone: a held
// event is only marked started, which is what every event requirement reads (through
// isActive()). While it is held, its notifications are muted and its natural end just
// moves it to next year. The list comes from App.game.specialEvents.events, so a new
// upstream event shows up on its own. Nothing goes into the save: the game does not save
// an event's status. Choices live in localStorage['rd.events'].
import { SpecialEventStatus } from '../../specialEvents/SpecialEvent';
import SpecialEventRequirement from '../../requirements/SpecialEventRequirement';
import QuestLineState from '../../quests/QuestLineState';
import Automation, { lang } from './Automation';

const FEATURE = 'infiniteEvents';
const CHOICE_KEY = 'rd.events';

type Label = { fr: string; en: string };
const TEXT: Record<string, Label> = {
    title: { fr: 'Événements toute l’année', en: 'Events all year round' },
    menu: { fr: 'Événements : choisir', en: 'Events: choose' },
    choose: { fr: 'Choisir les événements', en: 'Choose events' },
    master: { fr: 'Garder les événements choisis actifs', en: 'Keep the chosen events on' },
    masterHint: {
        fr: 'Les événements cochés restent actifs en permanence, tous en même temps.',
        en: 'Ticked events stay on all the time, all at once.',
    },
    all: { fr: 'Tout cocher', en: 'Tick all' },
    none: { fr: 'Tout décocher', en: 'Untick all' },
    held: { fr: 'Actif toute l’année', en: 'On all year' },
    live: { fr: 'En cours', en: 'On now' },
    waiting: { fr: 'Coché : actif dès que l’interrupteur est allumé', en: 'Ticked: on once the switch is on' },
    close: { fr: 'Fermer', en: 'Close' },
    lines: { fr: 'Histoires d’événement', en: 'Event quest lines' },
    begin: { fr: 'Commencer', en: 'Start' },
    resume: { fr: 'Reprendre', en: 'Resume' },
    paused: { fr: 'En pause', en: 'Paused' },
    ready: { fr: 'Disponible', en: 'Available' },
    eventOff: { fr: 'Disponible quand « {e} » est actif.', en: 'Available while “{e}” is on.' },
    tutorial: { fr: 'Disponible après les quêtes du tutoriel.', en: 'Available after the Tutorial Quests.' },
};
const t = (key: string) => TEXT[key][lang()];

// What each event brings, to recognise it at a glance. Unknown names are skipped.
const SPRITES: Record<string, string[]> = {
    'Lunar New Year': ['Vivillon (Meadow)', 'Vivillon (Fancy)'],
    'Hoopa Day': ['Hoopa', 'Marill'],
    'Easter': ['Togepi (Flowering Crown)', 'Torchic (Egg)', 'Pikachu (Easter)'],
    'Golden Week': ['Bulbasaur (Rose)'],
    'Flying Pikachu': ['Flying Pikachu', 'Red Spearow'],
    'Mewtwo strikes back!': ['Armored Mewtwo', 'Bulbasaur (Clone)', 'Charmander (Clone)', 'Squirtle (Clone)', 'Pikachu (Clone)'],
    'A Pirate\'s Life': ['Captain Charizard', 'Captain Lucario', 'Magikarp (Pirate)', 'Zorua (Pirate)'],
    'Halloween!': ['Spooky Bulbasaur', 'Spooky Togepi', 'Pikachu (Gengar)', 'Gastly', 'Misdreavus', 'Shuppet'],
    'Let\'s GO!': ['Let\'s Go Pikachu', 'Let\'s Go Eevee'],
    'Merry Christmas!': ['Santa Snorlax', 'Reindeer Stantler', 'Grinch Celebi', 'Snorlax (Snowman)', 'Santa Jynx', 'Elf Munchlax'],
};

// ---------------------------------------------------------------- choices

function readChoice(): Record<string, boolean> {
    try {
        const v = JSON.parse(localStorage.getItem(CHOICE_KEY) || '{}');
        return v && typeof v === 'object' ? v : {};
    } catch {
        return {};
    }
}
const choice = ko.observable<Record<string, boolean>>(readChoice());
// Every event is ticked until the player unticks it (new upstream events included).
const isChosen = (title: string) => choice()[title] !== false;

// ---------------------------------------------------------------- holding an event

const feature = () => Automation.find(FEATURE);
const allEvents = (): any[] => {
    const f = feature();
    const ctx = f && Automation.context(f);
    return ctx?.g?.App?.game?.specialEvents?.events ?? [];
};

// Inside its real dates, the game itself keeps the event on.
const inWindow = (ev: any) => ev.timeTillStart() <= 0 && ev.timeTillEnd() > 0;

// Wrap the event's own methods once; the wrappers only change anything while it is held.
function patch(ev: any) {
    if (ev.__rdHeld) return;
    ev.__rdHeld = ko.observable(false);
    const { start, end, notify, timeLeft } = ev;
    // "Starts in", "on now", "ends in": nothing to announce for an event that never stops.
    ev.notify = function (...args: any[]) {
        if (this.__rdHeld.peek()) return;
        return notify.apply(this, args);
    };
    // Its real start date came while held: keep the yearly timers going, without
    // starting it a second time.
    ev.start = function (...args: any[]) {
        if (this.__rdHeld.peek() && this.hasStarted()) {
            this.checkEnd();
            return;
        }
        return start.apply(this, args);
    };
    // Its real end date came while held: it stays on, and its dates move to next year
    // as the game does at every end.
    ev.end = function (...args: any[]) {
        if (this.__rdHeld.peek()) {
            this.updateDate();
            return;
        }
        return end.apply(this, args);
    };
    // The game's Events window shows "Time left": no end to count down to.
    ev.timeLeft = function (...args: any[]) {
        const text = timeLeft.apply(this, args); // keeps the window's per-second refresh
        return this.__rdHeld() && !inWindow(this) ? '∞' : text;
    };
}

function hold(ev: any) {
    patch(ev);
    if (ev.__rdHeld.peek()) return;
    ev.__rdHeld(true);
    if (!ev.hasStarted()) {
        ev.status(SpecialEventStatus.started);
        ev.startFunction?.();
    }
}

function release(ev: any) {
    if (!ev.__rdHeld?.peek()) return;
    ev.__rdHeld(false);
    // Outside its real dates it stops now, quietly; inside them the game ends it on time.
    if (ev.hasStarted() && !inWindow(ev)) {
        ev.endFunction?.();
        ev.status(SpecialEventStatus.none);
    }
}

function apply() {
    const f = feature();
    if (!f || !Automation.ready.peek()) return;
    const on = f.enabled.peek();
    allEvents().forEach((ev) => {
        try {
            if (on && isChosen(ev.title)) hold(ev); else release(ev);
        } catch (e) {
            Automation.report(f, e);
        }
    });
}

function setChoice(titles: string[], on: boolean) {
    const next = { ...choice.peek() };
    titles.forEach((title) => { next[title] = on; });
    choice(next);
    try { localStorage.setItem(CHOICE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    apply();
}

// From another window (the game's Events window): close it first, Bootstrap stacks badly.
function openPicker() {
    const $ = (window as any).$;
    if (!$) return;
    const shown = $('.modal.show').not('#rdEventsModal');
    if (shown.length) {
        shown.one('hidden.bs.modal', () => $('#rdEventsModal').modal('show'));
        shown.modal('hide');
    } else {
        $('#rdEventsModal').modal('show');
    }
}

// ---------------------------------------------------------------- feature

Automation.register({
    id: FEATURE,
    group: 'custom',
    name: { fr: 'Événements toute l’année', en: 'Events all year round' },
    description: {
        fr: 'Les événements saisonniers cochés restent actifs en permanence, plusieurs à la fois : leurs Pokémon errants, donjons, quêtes et formes spéciales sont accessibles toute l’année. Tous sont cochés au départ.',
        en: 'Ticked seasonal events stay on all the time, several at once: their roaming Pokémon, dungeons, quests and special forms are available all year. All are ticked at first.',
    },
    warning: {
        fr: 'Change les règles du jeu tant que c’est actif. Rien n’est écrit dans la sauvegarde ; à la désactivation, chaque événement reprend ses dates. Les succès « événements en même temps » peuvent se débloquer.',
        en: 'Changes the game rules while enabled. Nothing is written to the save; disabling puts every event back on its dates. The “events at once” achievements can unlock.',
    },
    action: { label: TEXT.choose, run: () => openPicker() },
    enable: () => apply(),
    disable: () => apply(),
    status: () => {
        choice();
        const events = allEvents();
        events.forEach(patch); // so the count follows each event's held flag
        const held = events.filter((ev) => ev.__rdHeld()).length;
        return `${held}/${events.length}`;
    },
});

// ---------------------------------------------------------------- window

function spritesFor(title: string): { src: string; name: string }[] {
    const w = window as any;
    // getImage reads the party and sprite settings: not a reason to rebuild the list.
    return ko.ignoreDependencies(() => (SPRITES[title] ?? []).map((name) => {
        try {
            const id = w.PokemonHelper?.getPokemonByName(name)?.id;
            return id ? { src: w.PokemonHelper.getImage(id), name } : null;
        } catch {
            return null;
        }
    }).filter(Boolean));
}

const fmt = (d: Date) => d.toLocaleDateString(lang() === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short' });

const RedesignEvents = {
    t,
    on: ko.pureComputed(() => !!feature()?.enabled()),
    toggle: () => feature()?.toggle(),
    // Calendar order (January first), steady through the year.
    list: ko.pureComputed(() => {
        if (!Automation.ready()) return [];
        const key = (d: Date) => d.getMonth() * 100 + d.getDate();
        return [...allEvents()]
            .sort((a, b) => key(a.startTime) - key(b.startTime))
            .map((ev) => {
                patch(ev);
                return {
                    title: ev.title as string,
                    description: ev.description as string,
                    when: `${fmt(ev.startTime)} – ${fmt(ev.endTime)}`,
                    sprites: spritesFor(ev.title),
                    chosen: ko.pureComputed({
                        read: () => isChosen(ev.title),
                        write: (on: boolean) => setChoice([ev.title], !!on),
                    }),
                    state: ko.pureComputed(() => {
                        if (ev.__rdHeld()) return t('held');
                        if (ev.isActive()) return t('live');
                        return isChosen(ev.title) && !feature()?.enabled() ? t('waiting') : '';
                    }),
                    active: ko.pureComputed(() => ev.isActive()),
                };
            });
    }),
    setAll: (on: boolean) => setChoice(allEvents().map((ev) => ev.title), on),
    // Progress page: event quest lines not yet in the player's list. Upstream only offers
    // them on town bulletin boards; once started they join the game's own quest line list.
    questLines: ko.pureComputed(() => {
        if (!Automation.ready()) return [];
        const f = feature();
        const game = f && Automation.context(f)?.g?.App?.game;
        if (!game?.quests) return [];
        const tutorialDone = game.quests.getQuestLine('Tutorial Quests')?.state() === QuestLineState.ended;
        return game.quests.questLines()
            .filter((ql: any) => ql.requirement instanceof SpecialEventRequirement)
            .filter((ql: any) => ql.state() === QuestLineState.inactive || ql.state() === QuestLineState.suspended)
            .map((ql: any) => {
                const eventName: string = (ql.requirement as any).specialEventName;
                const suspended = ql.state() === QuestLineState.suspended;
                const eventOn = ql.requirement.isCompleted();
                // Same rules as the bulletin board: after the tutorial, while the event is on
                // (a paused line can always be resumed there).
                const usable = tutorialDone && (eventOn || suspended);
                let note = '';
                if (!tutorialDone) note = t('tutorial');
                else if (!usable) note = t('eventOff').replace('{e}', eventName);
                return {
                    name: ql.displayName as string,
                    description: ql.description as string,
                    state: suspended ? t('paused') : (usable ? t('ready') : ''),
                    note,
                    usable,
                    // Unticked or switched off: the picker is where to turn it on.
                    needsEvent: tutorialDone && !usable,
                    button: suspended ? t('resume') : t('begin'),
                    run: () => (suspended ? ql.resumeSuspendedQuest() : ql.beginQuest()),
                };
            });
    }),
    open: openPicker,
};

// Progress > Quest lines: the event quest lines card folds like the game's modules,
// remembered per device.
const LINES_OPEN_KEY = 'rd.eventLinesOpen';
function foldEventLines() {
    const body = document.getElementById('rdEventLinesBody');
    const head = document.querySelector<HTMLElement>('#rd-event-lines > .card-header');
    if (!body || !head) return;
    let open = true;
    try { open = localStorage.getItem(LINES_OPEN_KEY) !== '0'; } catch { /* storage unavailable */ }
    body.classList.toggle('show', open);
    head.classList.toggle('collapsed', !open);
    head.setAttribute('aria-expanded', String(open));
    const $ = (window as any).$;
    $?.(body).on('show.bs.collapse hide.bs.collapse', (e: any) => {
        if (e.target !== body) return;
        try { localStorage.setItem(LINES_OPEN_KEY, e.type === 'show' ? '1' : '0'); } catch { /* not saved */ }
    });
}

// Entries in the game menu (both interfaces) and in the game's Events window. Inserted
// before Knockout applies the bindings.
function addEntries() {
    foldEventLines();
    // The redesign may already have moved the start menu's list into Menu > Game.
    const eventsLink = document.querySelector('#startMenu a[href="#eventsModal"], #rd-menu-game a[href="#eventsModal"]');
    if (eventsLink && !document.getElementById('rd-events-menu')) {
        const li = document.createElement('li');
        li.innerHTML = '<a id="rd-events-menu" class="dropdown-item" href="#rdEventsModal" data-toggle="modal" data-bind="text: RedesignEvents.t(\'menu\')"></a>';
        eventsLink.closest('li')?.after(li);
    }
    const footer = document.querySelector('#eventsModal .modal-footer');
    if (footer && !document.getElementById('rd-events-choose')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'rd-events-choose';
        btn.className = 'btn btn-secondary mr-auto';
        btn.setAttribute('data-bind', 'click: () => RedesignEvents.open(), text: RedesignEvents.t(\'choose\')');
        footer.prepend(btn);
    }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addEntries); else addEntries();

Object.assign(window, { RedesignEvents });

export default RedesignEvents;
