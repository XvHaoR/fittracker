import initSqlJs from 'sql.js';
import { CREATE_TABLES_SQL } from '../../../database/schemaSql';
import { formatLocalDate, getLocalDayRangeUTC } from '../../utils';
import { computeExerciseSummaries, detectNewPRs } from '../../stats';
import { PerformanceRow } from '../../stats/types';
import { GoalProfile } from '../../types/database';
import { resolveNutritionTargets } from '../../utils/goals';

let SQL: Awaited<ReturnType<typeof initSqlJs>>;

beforeAll(async () => {
  SQL = await initSqlJs({ locateFile: (file: string) => require.resolve('sql.js/dist/' + file) });
});

function insert(
  db: InstanceType<typeof SQL.Database>,
  sql: string,
  params: (string | number | null)[] = []
): void {
  db.run(sql, params);
}

describe('real schema DDL', () => {
  it('executes CREATE_TABLES_SQL without error', () => {
    const db = new SQL.Database();
    expect(() => db.exec(CREATE_TABLES_SQL)).not.toThrow();
    db.close();
  });

  it('is idempotent (IF NOT EXISTS / IF NOT EXISTS indexes)', () => {
    const db = new SQL.Database();
    db.exec(CREATE_TABLES_SQL);
    expect(() => db.exec(CREATE_TABLES_SQL)).not.toThrow();
    db.close();
  });

  it('creates all expected tables', () => {
    const db = new SQL.Database();
    db.exec(CREATE_TABLES_SQL);
    const stmt = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    const tables: string[] = [];
    while (stmt.step()) {
      tables.push(stmt.getAsObject().name as string);
    }
    stmt.free();
    db.close();

    for (const table of [
      'user_profile',
      'goal_profile',
      'body_baseline',
      'weight_entry',
      'body_measurement_entry',
      'water_entry',
      'workout_plan',
      'workout_day_plan',
      'workout_completion',
      'exercise_performed',
      'food_entry',
      'food_item_entry',
      'food_photo_analysis',
      'run_session',
      'run_route_point',
      'ai_plan_version',
      'ai_adjustment_event',
      'weekly_summary',
      'app_setting',
      'daily_metric_cache',
    ]) {
      expect(tables).toContain(table);
    }
  });
});

describe('service SQL against a real engine', () => {
  function buildSampleDb() {
    const db = new SQL.Database();
    db.exec(CREATE_TABLES_SQL);
    const now = '2026-08-01T12:00:00.000Z';

    insert(
      db,
      `INSERT INTO user_profile (id, nickname, units_weight, units_height, units_distance, created_at, updated_at)
                VALUES ('u1', '测试', 'kg', 'cm', 'km', ?, ?)`,
      [now, now]
    );

    // One completed workout with two logged exercises (in range).
    insert(
      db,
      `INSERT INTO workout_completion (id, user_id, plan_day_id, completed_date, completion_type,
                  perceived_effort, duration_min, completion_ratio, deviation_reason, note, created_at, updated_at)
                VALUES ('c1', 'u1', NULL, ?, 'as_planned', NULL, 40, 1, NULL, NULL, ?, ?)`,
      ['2026-07-31T10:00:00.000Z', now, now]
    );
    insert(
      db,
      `INSERT INTO exercise_performed (id, workout_completion_id, name, category, sets, reps_text,
                  weight_value, created_at, updated_at)
                VALUES ('e1', 'c1', '哑铃卧推', 'strength', 4, '12', 25, ?, ?), ('e2', 'c1', '坐姿划船', 'strength', 3, '10', 35, ?, ?)`,
      [now, now, now, now]
    );

    // One skipped completion (must be excluded from stats).
    insert(
      db,
      `INSERT INTO workout_completion (id, user_id, plan_day_id, completed_date, completion_type,
                  perceived_effort, duration_min, completion_ratio, deviation_reason, note, created_at, updated_at)
                VALUES ('c2', 'u1', NULL, ?, 'skipped', NULL, NULL, 0, 'tired', NULL, ?, ?)`,
      ['2026-07-30T09:00:00.000Z', now, now]
    );
    insert(
      db,
      `INSERT INTO exercise_performed (id, workout_completion_id, name, category, sets, reps_text,
                  weight_value, created_at, updated_at)
                VALUES ('e3', 'c2', '哑铃卧推', 'strength', 0, '0', NULL, ?, ?)`,
      [now, now]
    );

    // One completed run + one stale active run.
    insert(
      db,
      `INSERT INTO run_session (id, user_id, started_at, session_status, distance_km, created_at, updated_at)
                VALUES ('r1', 'u1', ?, 'completed', 5.2, ?, ?), ('r2', 'u1', ?, 'active', NULL, ?, ?)`,
      ['2026-07-29T08:00:00.000Z', now, now, '2026-07-28T08:00:00.000Z', now, now]
    );
    return db;
  }

  it('getAllPerformances JOIN returns only non-skipped, date-filtered rows', () => {
    const db = buildSampleDb();
    const { start, end } = getLocalDayRangeUTC('2026-07-31');
    const stmt = db.prepare(
      `SELECT ep.id, ep.workout_completion_id, ep.name, ep.category, ep.sets, ep.reps_text,
              ep.weight_value, wc.completed_date
       FROM exercise_performed ep
       JOIN workout_completion wc ON wc.id = ep.workout_completion_id
       WHERE wc.user_id = ? AND wc.completion_type != 'skipped'
         AND wc.completed_date >= ? AND wc.completed_date <= ?
       ORDER BY wc.completed_date ASC`
    );
    stmt.bind(['u1', start, end]);
    const rows: Record<string, unknown>[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    db.close();

    expect(rows).toHaveLength(2); // e1, e2 from c1; e3 (skipped c2) excluded; c1 within 7/31 local day
    expect(rows.map(r => r.id).sort()).toEqual(['e1', 'e2']);
  });

  it('getActiveDates UNION dedupes workout + run activity and excludes skipped', () => {
    const db = buildSampleDb();
    const stmt = db.prepare(
      `SELECT completed_date FROM workout_completion WHERE user_id = ? AND completion_type != 'skipped'
       UNION ALL
       SELECT started_at FROM run_session WHERE user_id = ? AND session_status = 'completed'`
    );
    stmt.bind(['u1', 'u1']);
    const raw: string[] = [];
    while (stmt.step()) {
      raw.push(stmt.getAsObject().completed_date as string);
    }
    stmt.free();
    db.close();

    // c1 (7/31), r1 (7/29) — c2 skipped excluded, r2 active excluded.
    expect(raw.map(s => s.slice(0, 10)).sort()).toEqual(['2026-07-29', '2026-07-31']);
  });

  it('getWeeklyCompletionRatio planned-day count excludes rest and skipped', () => {
    const db = buildSampleDb();
    const now = '2026-08-01T12:00:00.000Z';
    insert(
      db,
      `INSERT INTO workout_day_plan (id, plan_id, user_id, plan_date, focus_type, status, created_at, updated_at)
                VALUES ('p1', 'plan1', 'u1', '2026-07-31', 'upper_body', 'planned', ?, ?),
                       ('p2', 'plan1', 'u1', '2026-07-30', 'rest', 'planned', ?, ?),
                       ('p3', 'plan1', 'u1', '2026-07-29', 'full_body', 'skipped', ?, ?)`,
      [now, now, now, now, now, now]
    );
    const stmt = db.prepare(
      `SELECT COUNT(*) as c FROM workout_day_plan
       WHERE user_id = ? AND plan_date >= ? AND plan_date <= ? AND focus_type != 'rest' AND status != 'skipped'`
    );
    stmt.bind(['u1', '2026-07-29', '2026-07-31']);
    let count = 0;
    while (stmt.step()) {
      count = stmt.getAsObject().c as number;
    }
    stmt.free();
    db.close();
    expect(count).toBe(1); // only p1
  });
});

describe('write → read → stats round-trip', () => {
  const NOW = '2026-08-01T12:00:00.000Z';

  function makeDb() {
    const db = new SQL.Database();
    db.exec(CREATE_TABLES_SQL);
    insert(
      db,
      `INSERT INTO user_profile (id, nickname, units_weight, units_height, units_distance, created_at, updated_at)
                VALUES ('u1', '测试', 'kg', 'cm', 'km', ?, ?)`,
      [NOW, NOW]
    );
    return db;
  }

  function insertCompletion(
    db: InstanceType<typeof SQL.Database>,
    id: string,
    dateIso: string,
    exercises: [name: string, sets: number, reps: number, weight: number][]
  ) {
    insert(
      db,
      `INSERT INTO workout_completion (id, user_id, plan_day_id, completed_date, completion_type,
                  perceived_effort, duration_min, completion_ratio, deviation_reason, note, created_at, updated_at)
                VALUES (?, 'u1', NULL, ?, 'as_planned', NULL, 40, 1, NULL, NULL, ?, ?)`,
      [id, dateIso, NOW, NOW]
    );
    for (const [name, sets, reps, weight] of exercises) {
      insert(
        db,
        `INSERT INTO exercise_performed (id, workout_completion_id, name, category, sets, reps_text,
                    weight_value, created_at, updated_at)
                  VALUES (?, ?, ?, 'strength', ?, ?, ?, ?, ?)`,
        [`${id}-${name}`, id, name, sets, String(reps), weight, NOW, NOW]
      );
    }
  }

  function queryPerformances(db: InstanceType<typeof SQL.Database>): PerformanceRow[] {
    const stmt = db.prepare(
      `SELECT ep.id, ep.workout_completion_id, ep.name, ep.category, ep.sets, ep.reps_text,
              ep.weight_value, wc.completed_date
       FROM exercise_performed ep
       JOIN workout_completion wc ON wc.id = ep.workout_completion_id
       WHERE wc.user_id = ? AND wc.completion_type != 'skipped'
       ORDER BY wc.completed_date ASC`
    );
    stmt.bind(['u1']);
    const rows: Record<string, unknown>[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows.map(row => ({
      id: String(row.id),
      workoutCompletionId: String(row.workout_completion_id),
      name: String(row.name),
      category: row.category == null ? null : String(row.category),
      sets: row.sets == null ? null : Number(row.sets),
      repsText: row.reps_text == null ? null : String(row.reps_text),
      weightKg: row.weight_value == null ? null : Number(row.weight_value),
      completedDate: formatLocalDate(new Date(String(row.completed_date))),
    }));
  }

  it('a saved workout round-trips into summaries and PR detection', () => {
    const db = makeDb();
    insertCompletion(db, 'c1', '2026-07-31T10:00:00.000Z', [
      ['哑铃卧推', 4, 12, 20],
      ['坐姿划船', 3, 10, 30],
    ]);
    insertCompletion(db, 'c2', '2026-07-29T10:00:00.000Z', [['哑铃卧推', 3, 8, 25]]);

    const rows = queryPerformances(db);
    db.close();

    expect(rows).toHaveLength(3);
    expect(rows.filter(r => r.name === '哑铃卧推')).toHaveLength(2);

    const summaries = computeExerciseSummaries(rows);
    const bench = summaries.find(s => s.name === '哑铃卧推')!;
    expect(bench.bestWeight?.weight).toBe(25);
    expect(bench.bestE1RM?.e1rm).toBeCloseTo(25 * (1 + 8 / 30), 1);

    // 追加一次更重的卧推 → 应检出 weight + e1RM 新纪录。
    const newly: PerformanceRow[] = [
      {
        id: 'x',
        workoutCompletionId: 'c3',
        name: '哑铃卧推',
        category: 'strength',
        sets: 3,
        repsText: '10',
        weightKg: 30,
        completedDate: '2026-08-01',
      },
    ];
    const hits = detectNewPRs([...rows, ...newly], newly);
    expect(hits.some(h => h.metric === 'weight' && h.value === 30)).toBe(true);
    expect(hits.some(h => h.metric === 'e1rm')).toBe(true);
  });

  it('goal round-trips into resolved nutrition targets', () => {
    const db = makeDb();
    insert(
      db,
      `INSERT INTO goal_profile (id, user_id, goal_type, target_weight_kg, weekly_weight_change_target,
                  target_date, target_calorie_strategy, target_protein_g, target_water_ml, notes, is_active, created_at, updated_at)
                VALUES ('g1', 'u1', 'fat_loss', 70, NULL, NULL, '1900', 140, 3000, NULL, 1, ?, ?)`,
      [NOW, NOW]
    );
    const stmt = db.prepare('SELECT * FROM goal_profile WHERE id = ?');
    stmt.bind(['g1']);
    const row = (stmt.step() ? stmt.getAsObject() : null) as Record<string, unknown> | null;
    stmt.free();
    db.close();

    expect(row).not.toBeNull();
    const goal = {
      target_calorie_strategy: row!.target_calorie_strategy,
      target_protein_g: Number(row!.target_protein_g),
      target_water_ml: Number(row!.target_water_ml),
    } as GoalProfile;
    const targets = resolveNutritionTargets(goal);
    expect(targets.calorieGoal).toBe(1900);
    expect(targets.proteinGoal).toBe(140);
    expect(targets.waterGoal).toBe(3000);
  });

  it('weight and water entries round-trip through date-range totals', () => {
    const db = makeDb();
    insert(
      db,
      `INSERT INTO weight_entry (id, user_id, measured_at, weight_kg, source_type, note, created_at, updated_at)
                VALUES ('w1', 'u1', ?, 72.5, 'user', NULL, ?, ?)`,
      ['2026-08-01T02:00:00.000Z', NOW, NOW]
    );
    insert(
      db,
      `INSERT INTO water_entry (id, user_id, logged_at, amount_ml, source_type, note, created_at, updated_at)
                VALUES ('h1', 'u1', ?, 500, 'user', NULL, ?, ?), ('h2', 'u1', ?, 750, 'user', NULL, ?, ?)`,
      ['2026-08-01T02:00:00.000Z', NOW, NOW, '2026-08-01T10:00:00.000Z', NOW, NOW]
    );

    const { start, end } = getLocalDayRangeUTC('2026-08-01');
    const stmt = db.prepare(
      'SELECT COALESCE(SUM(amount_ml), 0) AS total FROM water_entry WHERE user_id = ? AND logged_at >= ? AND logged_at <= ?'
    );
    stmt.bind(['u1', start, end]);
    const total = stmt.step() ? (stmt.getAsObject().total as number) : 0;
    stmt.free();
    db.close();
    expect(total).toBe(1250);
  });
});
