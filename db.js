const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const DB_PATH = path.join(__dirname, "workouts.db");
const db = new sqlite3.Database(DB_PATH);

// Удобные промис-обёртки над sqlite3
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

// Инициализация таблицы workouts (Вариант 18)
async function initDb() {
  await run(`
    CREATE TABLE IF NOT EXISTS workouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workout_name TEXT NOT NULL,
      duration_min INTEGER NOT NULL CHECK(duration_min > 0),
      type TEXT NOT NULL CHECK(type IN ('cardio', 'strength', 'yoga'))
    )
  `);
}

// READ: список тренировок с фильтрацией по type и сортировкой по duration_min
async function getWorkouts({ type, order = "asc" } = {}) {
  const direction = order.toLowerCase() === "desc" ? "DESC" : "ASC";

  if (type) {
    return all(
      `SELECT * FROM workouts WHERE type = ? ORDER BY duration_min ${direction}`,
      [type]
    );
  }

  return all(`SELECT * FROM workouts ORDER BY duration_min ${direction}`);
}

// READ (одна запись по id)
async function getWorkoutById(id) {
  return get(`SELECT * FROM workouts WHERE id = ?`, [id]);
}

// АГРЕГАЦИЯ: суммарная длительность всех тренировок (и опционально по фильтру)
async function getTotalDuration(type = null) {
  if (type) {
    const row = await get(
      `SELECT COALESCE(SUM(duration_min), 0) AS total FROM workouts WHERE type = ?`,
      [type]
    );
    return row.total;
  }

  const row = await get(
    `SELECT COALESCE(SUM(duration_min), 0) AS total FROM workouts`
  );
  return row.total;
}

// CREATE
async function createWorkout({ workout_name, duration_min, type }) {
  const result = await run(
    `INSERT INTO workouts (workout_name, duration_min, type) VALUES (?, ?, ?)`,
    [workout_name, duration_min, type]
  );
  return getWorkoutById(result.id);
}

// UPDATE
async function updateWorkout(id, { workout_name, duration_min, type }) {
  const result = await run(
    `UPDATE workouts SET workout_name = ?, duration_min = ?, type = ? WHERE id = ?`,
    [workout_name, duration_min, type, id]
  );
  if (result.changes === 0) return null;
  return getWorkoutById(id);
}

// DELETE
async function deleteWorkout(id) {
  const result = await run(`DELETE FROM workouts WHERE id = ?`, [id]);
  return result.changes > 0;
}

module.exports = {
  initDb,
  getWorkouts,
  getWorkoutById,
  getTotalDuration,
  createWorkout,
  updateWorkout,
  deleteWorkout
};