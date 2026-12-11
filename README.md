# Лабораторная работа №7. Работа с базой данных SQLite и CRUD API

## Цель работы

Освоить подключение реляционной встраиваемой базы данных SQLite к серверу на Node.js и Express, реализовать полноценный REST API с CRUD-операциями, фильтрацией, сортировкой, SQL-агрегацией и серверной валидацией входных данных.

## Описание проекта

**Вариант 18:** «Тренировки и упражнения» (длительность и тип).

Серверное приложение предоставляет REST API для учёта тренировок с постоянным хранением данных на диске в файле `workouts.db`. В отличие от хранения состояния в оперативной памяти, все записи сохраняются после перезапуска сервера. API поддерживает создание, просмотр, редактирование и удаление тренировок, выборку по типу нагрузки, сортировку по длительности и автоматический расчёт суммарного времени тренировок.

## Используемые технологии

- **Среда выполнения:** Node.js (CommonJS)
- **Веб-фреймворк:** Express (`express.json()` для разбора JSON-запросов)
- **СУБД и драйвер:** SQLite (`sqlite3`)
- **Язык запросов:** SQL (DDL с ограничениями целостности `CHECK`, параметризованные запросы, агрегатная функция `SUM`)
- **Инструменты разработки и тестирования:** npm, Git / GitHub, PowerShell (`Invoke-RestMethod`), `curl`, SQLite Viewer

## Структура проекта

```text
lab7/
├── .gitignore           # Исключение node_modules/ и *.db из Git
├── package.json         # Метаданные проекта, зависимости и скрипт start
├── package-lock.json    # Зафиксированное дерево версий зависимостей
├── db.js                # Слой работы с SQLite: схема, Promise-обёртки, CRUD и агрегация
├── server.js            # Express-сервер, валидация входных данных и REST-маршруты
└── README.md            # Документация проекта
```

*(Файл базы данных `workouts.db` создаётся автоматически при первом запуске сервера и не хранится в репозитории.)*

## Структура базы данных

### `workouts`

| Поле | Тип и ограничения | Описание |
| :--- | :--- | :--- |
| `id` | `INTEGER PRIMARY KEY AUTOINCREMENT` | Уникальный идентификатор тренировки |
| `workout_name` | `TEXT NOT NULL` | Название тренировки или упражнения |
| `duration_min` | `INTEGER NOT NULL CHECK(duration_min > 0)` | Длительность в минутах (строго больше 0) |
| `type` | `TEXT NOT NULL CHECK(type IN ('cardio', 'strength', 'yoga'))` | Категория нагрузки |

## Логика сортировки, фильтрации и агрегации

- **Асинхронная работа с SQLite:** стандартные callback-методы `sqlite3` (`db.run`, `db.get`, `db.all`) вынесены в Promise-обёртки в `db.js`, что позволяет использовать `async/await` и централизованно перехватывать ошибки в `server.js`.
- **Сортировка:** по умолчанию записи упорядочиваются по `duration_min ASC` (от коротких к длинным); параметр `?order=desc` переключает сортировку на убывание. Значение направления проверяется по белому списку, чтобы исключить SQL-инъекцию в `ORDER BY`.
- **Агрегация длительности:** при каждом запросе списка рассчитывается `totalDuration` через SQL-запрос `SELECT COALESCE(SUM(duration_min), 0) AS total FROM workouts`. При активном фильтре `?type=...` дополнительно возвращается `filteredDuration` — сумма длительности выбранной категории.

## Запуск проекта

### 1. Установить инструменты

Убедитесь, что в системе установлены:
- **Node.js** (рекомендуется LTS-версия) и **npm**
- **Git** (для клонирования и управления репозиторием)

Проверка версий:
```powershell
node -v
npm -v
```

### 2. Установить зависимости

Перейдите в папку проекта и установите пакеты:
```powershell
cd lab7
npm install
```

Если npm заблокирует сборочный скрипт нативного модуля `sqlite3`, разрешите его выполнение:
```powershell
npm install-scripts approve sqlite3
```

### 3. Запустить сервер

```powershell
node server.js
```

По умолчанию сервер запускается на порту **`3001`** (`http://localhost:3001`). При необходимости порт можно переопределить через переменную окружения:

- **PowerShell:**
  ```powershell
  $env:PORT=4000; node server.js
  ```
- **Git Bash:**
  ```bash
  PORT=4000 node server.js
  ```

## Возможности API

- Полный цикл CRUD для сущности `workouts`.
- Получение одной записи по `id` и полного списка с метаданными (`count`, `totalDuration`).
- Фильтрация по типу тренировки (`cardio`, `strength`, `yoga`) с подсчётом `filteredDuration`.
- Сортировка по длительности (`asc` / `desc`).
- Двойной уровень контроля целостности данных: проверка в Express + ограничения `CHECK` и `NOT NULL` на уровне SQLite.

## API-маршруты

| Метод | Маршрут | Описание | Коды ответа |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/workouts` | Список всех тренировок + `totalDuration` | `200`, `400`, `500` |
| `GET` | `/api/workouts?type=cardio` | Фильтрация по типу + `filteredDuration` | `200`, `400`, `500` |
| `GET` | `/api/workouts?order=desc` | Сортировка по `duration_min` (`asc` / `desc`) | `200`, `400`, `500` |
| `GET` | `/api/workouts/:id` | Получение одной тренировки по `id` | `200`, `400`, `404` |
| `POST` | `/api/workouts` | Создание новой тренировки | `201`, `400`, `500` |
| `PUT` | `/api/workouts/:id` | Полное обновление тренировки по `id` | `200`, `400`, `404` |
| `DELETE` | `/api/workouts/:id` | Удаление тренировки по `id` | `200`, `400`, `404` |

### Пример ответа `GET /api/workouts`

```json
{
  "count": 3,
  "totalDuration": 105,
  "workouts": [
    {
      "id": 3,
      "workout_name": "Morning Yoga",
      "duration_min": 20,
      "type": "yoga"
    },
    {
      "id": 1,
      "workout_name": "Morning Run 5km",
      "duration_min": 35,
      "type": "cardio"
    },
    {
      "id": 2,
      "workout_name": "Bench Press",
      "duration_min": 50,
      "type": "strength"
    }
  ]
}
```

## Проверка API в PowerShell

**1. Создание тренировок (`POST`):**
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts" -Method Post -ContentType "application/json" -Body '{"workout_name":"Morning Run 5km","duration_min":35,"type":"cardio"}'
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts" -Method Post -ContentType "application/json" -Body '{"workout_name":"Bench Press","duration_min":50,"type":"strength"}'
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts" -Method Post -ContentType "application/json" -Body '{"workout_name":"Morning Yoga","duration_min":20,"type":"yoga"}'
```

**2. Получение списка, фильтрация и сортировка (`GET`):**
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts" | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts?type=cardio&order=desc" | ConvertTo-Json -Depth 5
```

**3. Обновление (`PUT`) и удаление (`DELETE`):**
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts/1" -Method Put -ContentType "application/json" -Body '{"workout_name":"Evening Run 10km","duration_min":60,"type":"cardio"}'
Invoke-RestMethod -Uri "http://localhost:3001/api/workouts/2" -Method Delete
```

**4. Проверка ошибки валидации (`duration_min <= 0` → `400 Bad Request`):**
```powershell
curl.exe -i -X POST http://localhost:3001/api/workouts -H "Content-Type: application/json" -d "{\"workout_name\":\"Bad Test\",\"duration_min\":0,\"type\":\"cardio\"}"
```

## Валидация и обработка ошибок

- **Пустое `workout_name`** (или строка из пробелов) → `400 Bad Request`.
- **Некорректная длительность** (`duration_min <= 0`, нецелое число или не число) → `400 Bad Request`.
- **Недопустимый `type`** (значение вне списка `cardio`, `strength`, `yoga`) → `400 Bad Request`.
- **Некорректный `:id`** (не положительное целое число) → `400 Bad Request`.
- **Отсутствующая запись** при `GET / PUT / DELETE` по `:id` → `404 Not Found`.
- **Непредвиденные сбои БД** перехватываются блоками `try/catch` и возвращают структурированный JSON с кодом `500 Internal Server Error`.

## Ревью кода

### Читаемость
- Проект разделён на два независимых модуля: слой доступа к данным (`db.js`) и слой HTTP-маршрутизации (`server.js`).
- Общая логика проверки тела запроса вынесена в переиспользуемую функцию `validateWorkoutBody`, что устраняет дублирование между `POST` и `PUT`.

### Безопасность и производительность
- Все значения в SQL-запросах передаются через параметризованные плейсхолдеры (`?`), что защищает от SQL-инъекций.
- Суммарная длительность вычисляется средствами самой СУБД (`SUM` + `COALESCE`), а не перебором строк в памяти, при этом на уровне схемы БД дополнительно действуют ограничения `CHECK` и `NOT NULL`.
- Использование `initDb().then(() => app.listen(...))` гарантирует, что сервер не начнёт принимать запросы до создания таблицы в SQLite.

### Проверка в DevTools и инструментах БД
- Проверена корректность HTTP-статусов (`200`, `201`, `400`, `404`) и заголовка `Content-Type: application/json` для всех сценариев.
- Проверена сохранность записей в `workouts.db` через расширение SQLite Viewer и повторные `GET`-запросы после полного перезапуска процесса Node.js.

## Вывод

В ходе лабораторной работы №7 разработан REST API для учёта тренировок на базе Node.js, Express и SQLite. Реализованы все CRUD-операции, фильтрация по типу, сортировка по длительности, SQL-агрегация общего времени и валидация данных на уровне приложения и СУБД. Приложение обеспечивает персистентность данных и корректную обработку ошибочных запросов.
