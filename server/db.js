const path = require('path');
const Datastore = require('@seald-io/nedb');
const bcrypt = require('bcryptjs');

const dir = path.join(__dirname, 'data');

const db = {
  users: new Datastore({ filename: path.join(dir, 'users.db'), autoload: true }),
  questions: new Datastore({ filename: path.join(dir, 'questions.db'), autoload: true }),
  answers: new Datastore({ filename: path.join(dir, 'answers.db'), autoload: true })
};

db.users.ensureIndex({ fieldName: 'email', unique: true });

const CATEGORIES = ['Account', 'Billing', 'Technical', 'Other'];
const STATUSES = ['submitted', 'in review', 'resolved'];

async function seed() {
  if (await db.users.countAsync({}) > 0) return;
  const admin = await db.users.insertAsync({
    name: 'Admin',
    email: 'admin@helpdesk.lt',
    password: bcrypt.hashSync('admin123', 10),
    role: 'admin'
  });
  const client = await db.users.insertAsync({
    name: 'Client',
    email: 'client@helpdesk.lt',
    password: bcrypt.hashSync('client123', 10),
    role: 'client'
  });
  const q = await db.questions.insertAsync({
    userId: client._id,
    title: 'How do I reset my password?',
    description: 'I forgot my password and cannot log in.',
    category: 'Account',
    status: 'resolved',
    createdAt: new Date()
  });
  await db.answers.insertAsync({
    questionId: q._id,
    adminId: admin._id,
    text: 'Contact support and we will send you a reset link.',
    trusted: 0,
    createdAt: new Date()
  });
}

module.exports = { db, seed, CATEGORIES, STATUSES };
