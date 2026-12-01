import type { State } from './types';
import { ORRBI_ROLES } from './orrbi-roles';
const fail = () => {
  throw new Error('This save is incomplete or damaged. Your current journey has been kept.');
};
const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const list = (v: unknown, max = 100000): v is unknown[] => Array.isArray(v) && v.length <= max;
export function validateSave(value: unknown): asserts value is State {
  if (!value || typeof value !== 'object') fail();
  const s = value as State;
  if (s.version !== 1)
    throw new Error('This save version is unsupported. Keep the file and use the matching game version.');
  if (
    !s.world ||
    !list(s.world.stations, 80) ||
    s.world.stations.length < 2 ||
    typeof s.world.seed !== 'string' ||
    s.world.seed.length > 100
  )
    fail();
  const count = s.world.stations.length;
  if (
    s.world.terminals !== undefined &&
    (!list(s.world.terminals, 8) ||
      s.world.terminals.length < 2 ||
      new Set(s.world.terminals).size !== s.world.terminals.length ||
      s.world.terminals.some((id) => !Number.isInteger(id) || id < 0 || id >= count))
  )
    fail();
  if (
    s.training &&
    ((s.training.deckVersion !== undefined && ![1, 2, 3, 4, 5, 6, 7].includes(s.training.deckVersion)) ||
      (s.training.mechanicsVersion !== undefined && s.training.mechanicsVersion !== 1) ||
      !['free', 'story'].includes(s.training.mode) ||
      !['seeker', 'hider'].includes(s.training.role) ||
      !Number.isInteger(s.training.chapter) ||
      s.training.chapter < 0 ||
      s.training.chapter > 9 ||
      typeof s.training.gate !== 'string' ||
      !list(s.training.rewards, 1000) ||
      s.training.rewards.some((x) => typeof x !== 'string'))
  )
    fail();
  if (s.training?.fieldPractice) {
    const task = s.training.fieldPractice;
    if (
      !['seeker', 'hider'].includes(task.role) ||
      !Number.isInteger(task.station) ||
      task.station < 0 ||
      task.station >= count ||
      !Number.isInteger(task.round) ||
      task.round < 0 ||
      (task.lesson !== undefined && typeof task.lesson !== 'boolean') ||
      (task.assembled !== undefined && typeof task.assembled !== 'boolean') ||
      (task.verified !== undefined && typeof task.verified !== 'boolean')
    )
      fail();
  }
  if (s.training?.lesson) {
    const lesson = s.training.lesson;
    if (
      ![lesson.introduced, lesson.evidence, lesson.saved, lesson.sent, lesson.checked].every(
        (v) => typeof v === 'boolean',
      ) ||
      !Number.isInteger(lesson.demo) ||
      lesson.demo < 0 ||
      lesson.demo > 3 ||
      (lesson.demoSeen !== undefined && typeof lesson.demoSeen !== 'boolean') ||
      (lesson.checked && !lesson.sent) ||
      (lesson.sent && (!lesson.saved || !lesson.evidence))
    )
      fail();
  }
  if (s.training?.workshop) {
    const bag = s.training.workshop;
    if (
      ![bag.round, bag.alloy, bag.wire, bag.kits].every((v) => Number.isInteger(v) && v >= 0 && v <= 10000) ||
      !list(bag.searched, 160) ||
      bag.searched.some((key) => typeof key !== 'string' || !/^\d+:space-(alloy|wire)$/.test(key)) ||
      new Set(bag.searched).size !== bag.searched.length
    )
      fail();
  }
  if (![0.5, 1, 2, 4, 8].includes(s.speed)) fail();
  if (
    !list(s.world.landmarks, 100) ||
    ['hub', 'lake', 'hill', 'park'].some(
      (kind) =>
        !s.world.landmarks.some(
          (p) => p && p.kind === kind && typeof p.name === 'string' && finite(p.x) && finite(p.y),
        ),
    )
  )
    fail();
  if (
    s.session &&
    (!['quick', 'classic'].includes(s.session.pace) ||
      !['relaxed', 'standard', 'sharp'].includes(s.session.difficulty))
  )
    fail();
  const station = (id: unknown) => Number.isInteger(id) && Number(id) >= 0 && Number(id) < count;
  if (s.rules?.fieldInvestigation !== undefined && typeof s.rules.fieldInvestigation !== 'boolean') fail();
  if (s.investigation !== undefined) {
    const inv = s.investigation;
    if (
      !inv ||
      !Number.isInteger(inv.radio) ||
      inv.radio < 0 ||
      inv.radio > 2 ||
      !list(inv.visited, count) ||
      inv.visited.some((id) => !station(id)) ||
      new Set(inv.visited).size !== inv.visited.length ||
      ![0, 1, 2].includes(inv.hintStage) ||
      (inv.onward !== undefined && !station(inv.onward))
    )
      fail();
    if (
      inv.active &&
      (!station(inv.active.station) ||
        ![0, 1, 2].includes(inv.active.actor) ||
        inv.active.actor === s.hider ||
        !['board', 'witness', 'viewpoint'].includes(inv.active.site) ||
        !finite(inv.active.progress) ||
        inv.active.progress < 0 ||
        inv.active.progress > 10)
    )
      fail();
    if (
      inv.hint &&
      (!station(inv.hint.station) ||
        ![inv.hint.x, inv.hint.y, inv.hint.until].every(finite) ||
        ![6, 12].includes(inv.hint.radius) ||
        typeof inv.hint.label !== 'string' ||
        inv.hint.label.length > 100)
    )
      fail();
  }
  const activity = (id: unknown) =>
    typeof id === 'string' && ['work', 'errand', 'break', 'lunch', 'home'].includes(id);
  if (s.residents !== undefined) {
    const population = s.training ? ORRBI_ROLES.length : 3;
    if (!list(s.residents, count * population)) fail();
    const ids = new Set<string>();
    for (const r of s.residents) {
      if (
        !r ||
        !station(r.station) ||
        !Number.isInteger(r.index) ||
        r.index < 0 ||
        r.index >= population ||
        ![0, 1, 2, 3].includes(r.dir) ||
        ![r.x, r.y, r.until, r.updated, r.step].every(finite) ||
        !Number.isInteger(r.step) ||
        r.step < 0 ||
        !activity(r.activity) ||
        typeof r.indoors !== 'boolean' ||
        !list(r.path, 20000) ||
        r.path.some((p) => !p || !finite(p.x) || !finite(p.y)) ||
        (r.talkUntil !== undefined && !finite(r.talkUntil)) ||
        (r.dialogue !== undefined && (typeof r.dialogue !== 'string' || r.dialogue.length > 160)) ||
        (r.dialogueActivity !== undefined && !activity(r.dialogueActivity)) ||
        (r.dialogueUntil !== undefined && !finite(r.dialogueUntil)) ||
        (r.advice && (!activity(r.advice.activity) || !finite(r.advice.until))) ||
        (r.memory !== undefined &&
          (!list(r.memory, 3) || r.memory.some((line) => typeof line !== 'string' || line.length > 160)))
      )
        fail();
      const key = `${r.station}:${r.index}`;
      if (ids.has(key)) fail();
      ids.add(key);
      const town = s.world.stations[r.station].local;
      if (
        r.x < 0 ||
        r.y < 0 ||
        r.x >= town.width ||
        r.y >= town.height ||
        r.path.some((p) => p.x < 0 || p.y < 0 || p.x >= town.width || p.y >= town.height)
      )
        fail();
    }
  }
  if (
    s.residentChat &&
    (!station(s.residentChat.station) ||
      !Number.isInteger(s.residentChat.index) ||
      s.residentChat.index < 0 ||
      s.residentChat.index >= (s.training ? ORRBI_ROLES.length : 3) ||
      !finite(s.residentChat.at))
  )
    fail();
  if (s.settings?.autoQuestions !== undefined && typeof s.settings.autoQuestions !== 'boolean') fail();
  if (s.settings?.townMinimap !== undefined && typeof s.settings.townMinimap !== 'boolean') fail();
  if (s.settings?.playerMarker !== undefined && typeof s.settings.playerMarker !== 'boolean') fail();
  if (s.settings?.stationZoom !== undefined && ![2, 4, 6].includes(s.settings.stationZoom)) fail();
  if (
    s.settings?.orrbiAccessory !== undefined &&
    (!Number.isInteger(s.settings.orrbiAccessory) ||
      s.settings.orrbiAccessory < 0 ||
      s.settings.orrbiAccessory > 5)
  )
    fail();
  if (s.movementMetrics !== undefined) {
    if (
      !s.movementMetrics ||
      typeof s.movementMetrics !== 'object' ||
      Object.keys(s.movementMetrics).length > 20
    )
      fail();
    for (const [key, sample] of Object.entries(s.movementMetrics))
      if (
        !/^(human|auto)-(preparation|headstart|search|results|finished)-(hider|seeker)$/.test(key) ||
        !sample ||
        ![sample.movingSeconds, sample.sprintSeconds, sample.distance].every((n) => finite(n) && n >= 0) ||
        sample.sprintSeconds > sample.movingSeconds + 0.001
      )
        fail();
  }
  if (s.questionSuggestion) {
    const p = s.questionSuggestion;
    if (
      typeof p.id !== 'string' ||
      p.id.length > 100 ||
      ![0, 1, 2].includes(p.actor) ||
      !station(p.origin) ||
      !station(p.previous)
    )
      fail();
  }
  for (const [index, st] of s.world.stations.entries()) {
    if (
      !st ||
      st.id !== index ||
      !finite(st.x) ||
      !finite(st.y) ||
      typeof st.name !== 'string' ||
      st.name.length > 100
    )
      fail();
    const t = st.local;
    if (
      !t ||
      !Number.isInteger(t.width) ||
      !Number.isInteger(t.height) ||
      t.width < 4 ||
      t.height < 4 ||
      t.width > 128 ||
      t.height > 128 ||
      !list(t.tiles, 16384) ||
      t.tiles.length !== t.width * t.height
    )
      fail();
    if (
      t.tiles.some((n) => !Number.isInteger(n) || n < 0 || n > 15) ||
      !list(t.buildings, 100) ||
      !list(t.props, 4096) ||
      !list(t.spots, 500)
    )
      fail();
    if (
      t.hull !== undefined &&
      (!list(t.hull, 16384) || t.hull.length !== t.width * t.height || t.hull.some((v) => v !== 0 && v !== 1))
    )
      fail();
    for (const p of [t.platform, t.attraction, t.bridge, t.bench, t.scenic, ...t.spots, ...t.props])
      if (!p || !finite(p.x) || !finite(p.y)) fail();
    for (const p of t.props)
      if (
        (p.facing !== undefined && ![0, 1, 2, 3].includes(p.facing)) ||
        (p.w !== undefined && (!Number.isInteger(p.w) || p.w < 1 || p.w > t.width)) ||
        (p.h !== undefined && (!Number.isInteger(p.h) || p.h < 1 || p.h > t.height))
      )
        fail();
    if (t.doors !== undefined) {
      if (!list(t.doors, 50)) fail();
      const ids = new Set<string>();
      for (const d of t.doors) {
        if (
          !d ||
          typeof d.id !== 'string' ||
          d.id.length > 60 ||
          ids.has(d.id) ||
          !['x', 'y'].includes(d.axis) ||
          !['door', 'airlock'].includes(d.kind) ||
          ![d.x, d.y, d.length].every((n) => finite(n) && Number.isInteger(n)) ||
          d.x < 0 ||
          d.y < 0 ||
          d.length < 1 ||
          d.length > 4 ||
          d.x + (d.axis === 'x' ? d.length : 1) > t.width ||
          d.y + (d.axis === 'y' ? d.length : 1) > t.height ||
          !finite(d.openness) ||
          d.openness < 0 ||
          d.openness > 1 ||
          !finite(d.holdUntil) ||
          (d.blockedUntil !== undefined && !finite(d.blockedUntil)) ||
          [d.locked, d.powered].some((v) => v !== undefined && typeof v !== 'boolean')
        )
          fail();
        ids.add(d.id);
      }
    }
    for (const b of t.buildings)
      if (!b || ![b.x, b.y, b.w, b.h, b.door?.x, b.door?.y, b.interior?.x, b.interior?.y].every(finite))
        fail();
    for (const b of t.buildings) {
      if (
        b.room &&
        (![b.room.x, b.room.y, b.room.w, b.room.h].every((n) => finite(n) && Number.isInteger(n)) ||
          b.room.x < 0 ||
          b.room.y < 0 ||
          b.room.w < 4 ||
          b.room.h < 4 ||
          b.room.x + b.room.w > t.width ||
          b.room.y + b.room.h > t.height)
      )
        fail();
      if (
        b.furnishings &&
        (!list(b.furnishings, 100) ||
          b.furnishings.some(
            (f) =>
              !f ||
              typeof f.kind !== 'string' ||
              ![f.x, f.y, f.w, f.h].every((n) => finite(n) && Number.isInteger(n)) ||
              f.w < 1 ||
              f.h < 1 ||
              f.w > 128 ||
              f.h > 128,
          ))
      )
        fail();
      if (
        [b.lightsOff, b.blindsClosed].some((v) => v !== undefined && typeof v !== 'boolean') ||
        (b.exits &&
          (!list(b.exits, 6) ||
            b.exits.some(
              (e) =>
                !e ||
                !['window', 'backdoor'].includes(e.kind) ||
                ![e.x, e.y].every(finite) ||
                typeof e.open !== 'boolean',
            )))
      )
        fail();
    }
    if (
      t.cover &&
      (!list(t.cover, 500) || t.cover.some((p) => !p || ![p.x, p.y, p.hide?.x, p.hide?.y].every(finite)))
    )
      fail();
    if (
      t.features &&
      (!list(t.features, 300) ||
        t.features.some(
          (f) =>
            !f ||
            typeof f.id !== 'string' ||
            f.id.length > 50 ||
            ![
              'equipment',
              'wardrobe',
              'changing',
              'booth',
              'counter',
              'lights',
              'blinds',
              'obstacle',
              'window',
              'backdoor',
              'gate',
              'corridor',
              'crowd',
              'salvage',
              'workbench',
              'equipment',
            ].includes(f.kind) ||
            typeof f.label !== 'string' ||
            f.label.length > 100 ||
            ![f.x, f.y].every(finite) ||
            (f.building !== undefined &&
              (!Number.isInteger(f.building) || f.building < 0 || f.building >= t.buildings.length)) ||
            [f.passage, f.outside, f.original].some((p) => p && ![p.x, p.y].every(finite)),
        ))
    )
      fail();
  }
  if (
    !list(s.world.edges, 1000) ||
    s.world.edges.some(
      (e) =>
        !e ||
        !station(e.a) ||
        !station(e.b) ||
        ![e.duration, e.every, e.offset].every(finite) ||
        e.duration <= 0 ||
        e.every <= 0,
    )
  )
    fail();
  if (
    !list(s.actors, 3) ||
    s.actors.length !== 3 ||
    !Number.isInteger(s.hider) ||
    s.hider < 0 ||
    s.hider > 2 ||
    !['preparation', 'headstart', 'search', 'results', 'finished'].includes(s.phase)
  )
    fail();
  for (const [id, a] of s.actors.entries()) {
    if (!a) fail();
    if (
      (a.stamina !== undefined && (!finite(a.stamina) || a.stamina < 0 || a.stamina > 1)) ||
      (a.winded !== undefined && typeof a.winded !== 'boolean')
    )
      fail();
    if (
      (a.hidingPlace !== undefined && (typeof a.hidingPlace !== 'string' || a.hidingPlace.length > 50)) ||
      (a.enterPlace !== undefined && (typeof a.enterPlace !== 'string' || a.enterPlace.length > 50)) ||
      [a.revealedUntil, a.exposureUntil, a.movingUntil, a.noiseAt, a.hideLuckUntil].some(
        (n) => n !== undefined && !finite(n),
      ) ||
      (a.inspection &&
        (typeof a.inspection.feature !== 'string' ||
          !finite(a.inspection.progress) ||
          a.inspection.progress < 0)) ||
      (a.inspectedPlaces &&
        (typeof a.inspectedPlaces !== 'object' ||
          Object.keys(a.inspectedPlaces).length > 2000 ||
          Object.values(a.inspectedPlaces).some((n) => !finite(n))))
    )
      fail();
    if (
      a.pursuit !== undefined &&
      (!a.pursuit ||
        typeof a.pursuit !== 'object' ||
        !station(a.pursuit.station) ||
        ![a.pursuit.x, a.pursuit.y, a.pursuit.seenAt, a.pursuit.until].every(finite) ||
        a.pursuit.seenAt < 0 ||
        a.pursuit.until < a.pursuit.seenAt ||
        (a.pursuit.witnessed !== undefined && typeof a.pursuit.witnessed !== 'boolean') ||
        (a.pursuit.feature !== undefined &&
          (typeof a.pursuit.feature !== 'string' || a.pursuit.feature.length > 50)))
    )
      fail();
    if (
      !a ||
      a.id !== id ||
      !station(a.station) ||
      ![a.x, a.y, a.nextThink].every(finite) ||
      (a.evades !== undefined && (!Number.isInteger(a.evades) || a.evades < 0 || a.evades > 2)) ||
      (a.evadeAt !== undefined && !finite(a.evadeAt)) ||
      !list(a.path, 20000) ||
      (a.travelPlan !== undefined &&
        (!a.travelPlan ||
          !['fastest', 'buffered', 'rail'].includes(a.travelPlan.strategy) ||
          (a.travelPlan.firstKind !== undefined &&
            !['local', 'express', 'bus', 'ferry', 'walk'].includes(a.travelPlan.firstKind)) ||
          !finite(a.travelPlan.notBefore) ||
          a.travelPlan.notBefore < 0)) ||
      !list(a.journey, 100) ||
      !list(a.searched, 500) ||
      !list(a.visited, 100)
    )
      fail();
    if (
      a.path.some((p) => !p || !finite(p.x) || !finite(p.y)) ||
      a.journey.some(
        (l) =>
          !l ||
          !station(l.from) ||
          !station(l.to) ||
          !finite(l.depart) ||
          !finite(l.arrive) ||
          l.arrive < l.depart ||
          (l.service !== undefined &&
            (!l.service ||
              !['fast', 'signal', 'repair', 'traffic'].includes(l.service.mode) ||
              !finite(l.service.seconds) ||
              l.service.seconds < 1 ||
              l.service.seconds > 10 ||
              !finite(l.service.scheduled) ||
              (['repair', 'traffic'].includes(l.service.mode) && l.arrive - l.depart <= l.service.seconds))),
      )
    )
      fail();
  }
  if (s.fieldcraft) {
    const f = s.fieldcraft;
    if (
      ![f.revision, f.serial].every(finite) ||
      !list(f.noises, 24) ||
      !list(f.trail, 18) ||
      !f.heard ||
      !f.cooldowns ||
      typeof f.heard !== 'object' ||
      typeof f.cooldowns !== 'object' ||
      Object.keys(f.heard).length > 3 ||
      Object.keys(f.cooldowns).length > 2000 ||
      Object.values(f.cooldowns).some((n) => !finite(n)) ||
      f.noises.some(
        (n) =>
          !n ||
          !station(n.station) ||
          ![n.id, n.x, n.y, n.at, n.until, n.radius].every(finite) ||
          n.radius < 0 ||
          n.radius > 30 ||
          ![0, 1, 2].includes(n.source) ||
          typeof n.kind !== 'string',
      ) ||
      f.trail.some(
        (p) =>
          !p || !station(p.station) || ![p.x, p.y, p.until].every(finite) || ![0, 1, 2].includes(p.owner),
      ) ||
      Object.values(f.heard).some(
        (p) =>
          !p ||
          !station(p.station) ||
          ![p.id, p.x, p.y, p.until].every(finite) ||
          typeof p.label !== 'string',
      )
    )
      fail();
  }
  if (
    s.challenge &&
    (!['shopping-escape', 'three-questions', 'no-cards'].includes(s.challenge.id) ||
      !['active', 'won', 'lost'].includes(s.challenge.status) ||
      !station(s.challenge.district) ||
      !Number.isInteger(s.challenge.questions) ||
      s.challenge.questions < 0 ||
      s.challenge.questions > 3 ||
      !finite(s.challenge.started) ||
      typeof s.challenge.usedExit !== 'boolean')
  )
    fail();
  for (const key of [
    'time',
    'phaseAt',
    'searchAt',
    'rng',
    'round',
    'set',
    'questionReady',
    'cardReady',
  ] as const)
    if (!finite(s[key])) fail();
  if (
    !s.rules ||
    ![
      s.rules.headStart,
      s.rules.searchCap,
      s.rules.walkSpeed,
      s.rules.questionCooldown,
      s.rules.cardCooldown,
    ].every(finite) ||
    s.rules.walkSpeed <= 0 ||
    s.rules.searchCap <= 0
  )
    fail();
  for (const key of [
    'deck',
    'hand',
    'discard',
    'candidates',
    'effects',
    'rewards',
    'events',
    'evidence',
    'results',
    'roundScores',
    'usedQuestions',
    'order',
    'totals',
    'lastKnown',
    'cleared',
  ] as const)
    if (!list(s[key])) fail();
  if (
    [...s.deck, ...s.hand, ...s.discard].some((id) => !Number.isInteger(id) || id < 0 || id > 23) ||
    s.candidates.some((id) => !station(id))
  )
    fail();
  if (
    !s.settings ||
    !s.settings.bindings ||
    typeof s.settings.bindings !== 'object' ||
    !finite(s.settings.textScale) ||
    !s.notes ||
    !s.blocked
  )
    fail();
  for (const key of ['up', 'down', 'left', 'right', 'interact', 'map', 'pause'])
    if (typeof s.settings.bindings[key] !== 'string' || s.settings.bindings[key].length > 40) fail();
  if (
    Object.entries(s.notes).some(
      ([id, note]) => !station(Number(id)) || typeof note !== 'string' || note.length > 5000,
    )
  )
    fail();
  for (const r of [...s.results, ...s.roundScores])
    if (
      !r ||
      !station(r.district) ||
      !Number.isInteger(r.hider) ||
      r.hider < 0 ||
      r.hider > 2 ||
      ![r.survival, r.bonus, r.score].every(finite) ||
      typeof r.reason !== 'string' ||
      (r.hidingPlace !== undefined &&
        (!r.hidingPlace ||
          ![r.hidingPlace.x, r.hidingPlace.y].every(finite) ||
          typeof r.hidingPlace.label !== 'string' ||
          r.hidingPlace.label.length > 160)) ||
      !list(r.events)
    )
      fail();
  if (
    s.settings.textScale < 1 ||
    s.settings.textScale > 1.4 ||
    !['match', 'hider', 'seeker', 'tutorial'].includes(s.mode)
  )
    fail();
  for (const key of ['masterVolume', 'musicVolume', 'effectsVolume', 'ambienceVolume', 'uiVolume'] as const)
    if (
      s.settings[key] !== undefined &&
      (!finite(s.settings[key]) || s.settings[key]! < 0 || s.settings[key]! > 1)
    )
      fail();
  for (const [key, limit] of [
    ['seekerSpeed', 3],
    ['sightRange', 20],
    ['targetPoints', 100],
  ] as const)
    if (s.rules[key] !== undefined && (!finite(s.rules[key]) || s.rules[key]! <= 0 || s.rules[key]! > limit))
      fail();
  if (
    s.order.length !== 3 ||
    new Set(s.order).size !== 3 ||
    s.order.some((n) => !Number.isInteger(n) || n < 0 || n > 2) ||
    s.totals.length !== 3 ||
    s.totals.some((n) => !finite(n))
  )
    fail();
  for (const e of s.effects)
    if (
      !e ||
      !Number.isInteger(e.card) ||
      e.card < 0 ||
      e.card > 23 ||
      ![e.until, e.progress].every(finite) ||
      (e.target && (!station(e.target.station) || !finite(e.target.x) || !finite(e.target.y)))
    )
      fail();
  for (const r of s.rewards)
    if (
      !r ||
      !list(r.cards, 52) ||
      r.cards.some((n) => !Number.isInteger(n) || n < 0 || n > 23) ||
      !Number.isInteger(r.keep) ||
      r.keep < 0 ||
      r.keep > r.cards.length
    )
      fail();
  for (const e of s.evidence)
    if (
      !e ||
      !station(e.origin) ||
      !station(e.previous) ||
      typeof e.question !== 'string' ||
      typeof e.answer !== 'string' ||
      !list(e.excluded, 80) ||
      e.excluded.some((id) => !station(id))
    )
      fail();
  for (const e of s.evidence)
    if (
      e.photo &&
      (!station(e.photo.station) ||
        !finite(e.photo.x) ||
        !finite(e.photo.y) ||
        !['station', 'landmark', 'position'].includes(e.photo.subject))
    )
      fail();
  for (const e of s.events)
    if (
      !e ||
      !finite(e.time) ||
      typeof e.text !== 'string' ||
      typeof e.type !== 'string' ||
      (e.feature !== undefined && (typeof e.feature !== 'string' || e.feature.length > 80)) ||
      (e.speaker !== undefined &&
        (!Number.isInteger(e.speaker) ||
          e.speaker < 1 ||
          e.speaker > (s.training ? ORRBI_ROLES.length + 2 : 5))) ||
      (e.card !== undefined &&
        (!Number.isInteger(e.card) || e.card < 0 || e.card > 23 || ![0, 1, 2].includes(e.actor ?? -1)))
    )
      fail();
  if (
    s.coach &&
    (!Number.isInteger(s.coach.step) ||
      s.coach.step < 0 ||
      s.coach.step > 9 ||
      !station(s.coach.target) ||
      !finite(s.coach.origin?.x) ||
      !finite(s.coach.origin?.y))
  )
    fail();
}
