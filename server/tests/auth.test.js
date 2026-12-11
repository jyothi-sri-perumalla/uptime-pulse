process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const app = require('../src/app');
const db = require('./helpers/db');

const user = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.disconnect);

describe('POST /api/auth/register', () => {
  test('creates a user and returns a token without exposing the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: expect.any(String), name: 'Asha', email: 'asha@example.com' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password123/);
  });

  test('lowercases the email', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...user, email: 'ASHA@Example.com' });
    expect(res.body.user.email).toBe('asha@example.com');
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(user);
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(409);
  });

  test('rejects invalid input with field-level details', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: '123' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(user));

  test('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  test('gives the same 401 message for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: user.email, password: 'nope-nope' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'x@example.com', password: 'password123' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  test('returns the current user for a valid token', async () => {
    const { body } = await request(app).post('/api/auth/register').send(user);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
  });

  test('returns 401 without a token or with a bad token', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });
});
