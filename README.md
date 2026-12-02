## Requirements

- Node.js
- npm

## Run

Admin area and REST API:

```
cd server
npm install
npm start
```

Runs on http://localhost:3000

Public area:

```
cd client
npm install
npm run dev
```

Runs on http://localhost:5173

## Login credentials

| Role   | Email              | Password  |
|--------|--------------------|-----------|
| Admin  | admin@helpdesk.lt  | admin123  |
| Client | client@helpdesk.lt | client123 |

New clients can register at http://localhost:3000/register

## Database

Collections are stored in `server/data`:

- `users`: name, email (unique), password (bcrypt hash), role (`admin` / `client`)
- `questions`: userId -> users, title, description, category, status (`submitted` / `in review` / `resolved`), createdAt
- `answers`: questionId -> questions, adminId -> users, text, trusted, createdAt

## REST API

- `GET /api/categories`
- `GET /api/faq?category=&search=` returns resolved questions with answers
- `POST /api/answers/:id/trust` increments the trusted count of an answer
