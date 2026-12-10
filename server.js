const express = require("express");
const {
  initDb,
  getWorkouts,
  getWorkoutById,
  getTotalDuration,
  createWorkout,
  updateWorkout,
  deleteWorkout
} = require("./db");

const app = express();
const PORT = process.env.PORT || 3001;

const ALLOWED_TYPES = ["cardio", "strength", "yoga"];

// Чтобы Express понимал JSON в теле POST и PUT запросов
app.use(express.json());

// Проверка входных данных для POST и PUT
function validateWorkoutBody(body) {
  const { workout_name, duration_min, type } = body || {};

  if (!workout_name || typeof workout_name !== "string" || !workout_name.trim()) {
    return { error: "Поле workout_name обязательно и должно быть непустой строкой" };
  }

  const duration = Number(duration_min);
  if (
    duration_min === undefined ||
    duration_min === null ||
    duration_min === "" ||
    Number.isNaN(duration) ||
    !Number.isInteger(duration) ||
    duration <= 0
  ) {
    return { error: "Поле duration_min должно быть целым числом больше 0" };
  }

  if (!ALLOWED_TYPES.includes(type)) {
    return {
      error: `Поле type должно быть одним из: ${ALLOWED_TYPES.join(", ")}`
    };
  }

  return {
    data: {
      workout_name: workout_name.trim(),
      duration_min: duration,
      type
    }
  };
}

// GET /api/workouts?type=cardio&order=asc|desc
app.get("/api/workouts", async (req, res) => {
  try {
    const { type, order } = req.query;

    if (type && !ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({
        error: `Недопустимый type. Используйте: ${ALLOWED_TYPES.join(", ")}`
      });
    }

    const workouts = await getWorkouts({ type, order });
    const totalDuration = await getTotalDuration(); // сумма всех тренировок в БД

    const response = {
      count: workouts.length,
      totalDuration,
      workouts
    };

    // Если включён фильтр по типу, дополнительно покажем сумму отфильтрованных
    if (type) {
      response.filteredDuration = await getTotalDuration(type);
    }

    res.json(response);
  } catch (err) {
    res.status(500).json({ error: "Ошибка сервера", details: err.message });
  }
});

// GET /api/workouts/:id
app.get("/api/workouts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Некорректный id" });
    }

    const workout = await getWorkoutById(id);
    if (!workout) {
      return res.status(404).json({ error: `Тренировка с id=${id} не найдена` });
    }

    res.json(workout);
  } catch (err) {
    res.status(500).json({ error: "Ошибка сервера", details: err.message });
  }
});

// POST /api/workouts
app.post("/api/workouts", async (req, res) => {
  try {
    const { data, error } = validateWorkoutBody(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const created = await createWorkout(data);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Ошибка при создании", details: err.message });
  }
});

// PUT /api/workouts/:id
app.put("/api/workouts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Некорректный id" });
    }

    const { data, error } = validateWorkoutBody(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const updated = await updateWorkout(id, data);
    if (!updated) {
      return res.status(404).json({ error: `Тренировка с id=${id} не найдена` });
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Ошибка при обновлении", details: err.message });
  }
});

// DELETE /api/workouts/:id
app.delete("/api/workouts/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Некорректный id" });
    }

    const deleted = await deleteWorkout(id);
    if (!deleted) {
      return res.status(404).json({ error: `Тренировка с id=${id} не найдена` });
    }

    res.json({ message: "Тренировка удалена", id });
  } catch (err) {
    res.status(500).json({ error: "Ошибка при удалении", details: err.message });
  }
});

// Сначала создаём таблицу, потом поднимаем сервер
initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Сервер запущен: http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Не удалось инициализировать БД:", err);
    process.exit(1);
  });