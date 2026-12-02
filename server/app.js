const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
const { db, seed, CATEGORIES, STATUSES } = require('./db');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(session({ secret: 'helpdesk-secret', resave: false, saveUninitialized: false }));
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

const auth = role => (req, res, next) => {
  if (!req.session.user) return res.redirect('/');
  if (role && req.session.user.role !== role) return res.status(403).send('Forbidden');
  next();
};

app.get('/', (req, res) => {
  if (!req.session.user) return res.render('login', { error: null });
  res.redirect(req.session.user.role === 'admin' ? '/admin' : '/client');
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await db.users.findOneAsync({ email: (email || '').trim().toLowerCase() });
  if (!user || !bcrypt.compareSync(password || '', user.password)) {
    return res.render('login', { error: 'Invalid email or password' });
  }
  req.session.user = { id: user._id, name: user.name, role: user.role };
  res.redirect('/');
});

app.get('/register', (req, res) => res.render('register', { errors: [], values: {} }));

app.post('/register', async (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';
  const errors = [];
  if (errors.length) return res.render('register', { errors, values: { name, email } });
  await db.users.insertAsync({ name, email, password: bcrypt.hashSync(password, 10), role: 'client' });
  res.render('login', { error: null, success: 'Registration successful. Please log in.' });
});

app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/')));

async function withAnswers(questions) {
  const ids = questions.map(q => q._id);
  const answers = await db.answers.findAsync({ questionId: { $in: ids } }).sort({ createdAt: 1 });
  return questions.map(q => ({ ...q, answers: answers.filter(a => a.questionId === q._id) }));
}

app.get('/client', auth('client'), async (req, res) => {
  const questions = await db.questions.findAsync({ userId: req.session.user.id }).sort({ createdAt: -1 });
  res.render('client', { questions: await withAnswers(questions), categories: CATEGORIES, errors: [], values: {} });
});

app.post('/questions', auth('client'), async (req, res) => {
  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim();
  const category = req.body.category;
  const errors = [];
  if (title.length < 5 || title.length > 150) errors.push('Title must be 5-150 characters');
  if (description.length < 10 || description.length > 2000) errors.push('Description must be 10-2000 characters');
  if (!CATEGORIES.includes(category)) errors.push('Select a valid category');
  if (errors.length) {
    const questions = await db.questions.findAsync({ userId: req.session.user.id }).sort({ createdAt: -1 });
    return res.render('client', { questions: await withAnswers(questions), categories: CATEGORIES, errors, values: { title, description, category } });
  }
  await db.questions.insertAsync({ userId: req.session.user.id, title, description, category, status: 'submitted', createdAt: new Date() });
  res.redirect('/client');
});

app.get('/admin', auth('admin'), async (req, res) => {
  const filter = STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
  const questions = await withAnswers(await db.questions.findAsync(filter).sort({ createdAt: -1 }));
  const users = await db.users.findAsync({});
  const names = Object.fromEntries(users.map(u => [u._id, u.name]));
  res.render('admin', { questions, statuses: STATUSES, names, current: req.query.status || '' });
});

app.post('/admin/questions/:id/status', auth('admin'), async (req, res) => {
  if (STATUSES.includes(req.body.status)) {
    await db.questions.updateAsync({ _id: req.params.id }, { $set: { status: req.body.status } });
  }
  res.redirect('/admin');
});

app.post('/admin/questions/:id/answers', auth('admin'), async (req, res) => {
  const text = (req.body.text || '').trim();
  const question = await db.questions.findOneAsync({ _id: req.params.id });
  if (question && text.length >= 2) {
    await db.answers.insertAsync({ questionId: question._id, adminId: req.session.user.id, text, trusted: 0, createdAt: new Date() });
    if (question.status === 'submitted') {
      await db.questions.updateAsync({ _id: question._id }, { $set: { status: 'in review' } });
    }
  }
  res.redirect('/admin');
});

const api = express.Router();
api.use(cors());

api.get('/categories', (req, res) => res.json(CATEGORIES));

api.get('/faq', async (req, res) => {
  const query = { status: 'resolved' };
  if (CATEGORIES.includes(req.query.category)) query.category = req.query.category;
  if (req.query.search) {
    const rx = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ title: rx }, { description: rx }];
  }
  const questions = await withAnswers(await db.questions.findAsync(query).sort({ createdAt: -1 }));
  res.json(questions.filter(q => q.answers.length).map(q => ({
    id: q._id,
    title: q.title,
    description: q.description,
    category: q.category,
    answers: q.answers.map(a => ({ id: a._id, text: a.text, trusted: a.trusted }))
  })));
});

api.post('/answers/:id/trust', async (req, res) => {
  const n = await db.answers.updateAsync({ _id: req.params.id }, { $inc: { trusted: 1 } });
  if (!n) return res.status(404).json({ error: 'Answer not found' });
  const answer = await db.answers.findOneAsync({ _id: req.params.id });
  res.json({ id: answer._id, trusted: answer.trusted });
});

app.use('/api', api);

const PORT = process.env.PORT || 3000;
seed().then(() => app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`)));
