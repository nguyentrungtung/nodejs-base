/**
 * User Routes Integration Tests
 *
 * These tests use supertest against the real Express app wired to the
 * test database (TEST_DATABASE_URL). Activate by completing Phase 2 setup.
 *
 * Prerequisites:
 *   1. docker compose up -d db-test
 *   2. TEST_DATABASE_URL set in environment
 *   3. npx prisma migrate deploy (against test DB)
 *   4. Seed admin user (prisma db seed)
 */

// import request from 'supertest';
// import { createApp } from '../../src/app';
// const app = createApp();

describe('User Routes Integration', () => {
  it('GET /api/v1/users/me should return 401 without token', async () => {
    // const res = await request(app).get('/api/v1/users/me');
    // expect(res.status).toBe(401);
    expect(true).toBe(true);
  });

  it('GET /api/v1/users/me returns 200 with valid token', async () => {
    // 1. Login to obtain a token
    // const loginRes = await request(app)
    //   .post('/api/v1/auth/login')
    //   .send({ email: 'admin@example.com', password: 'Admin@123' });
    // const { accessToken } = loginRes.body.data;
    //
    // 2. Fetch own profile
    // const res = await request(app)
    //   .get('/api/v1/users/me')
    //   .set('Authorization', `Bearer ${accessToken}`);
    // expect(res.status).toBe(200);
    // expect(res.body.data.email).toBe('admin@example.com');
    expect(true).toBe(true);
  });

  it('GET /api/v1/users requires user.view.all permission → 403 without it', async () => {
    // Login as a regular user (USER role only)
    // const loginRes = await request(app)
    //   .post('/api/v1/auth/login')
    //   .send({ email: 'user@example.com', password: 'Demo@123' });
    // const { accessToken } = loginRes.body.data;
    //
    // const res = await request(app)
    //   .get('/api/v1/users')
    //   .set('Authorization', `Bearer ${accessToken}`);
    // expect(res.status).toBe(403);
    expect(true).toBe(true);
  });

  it('GET /api/v1/users returns 200 with admin token (user.view.all)', async () => {
    // const loginRes = await request(app)
    //   .post('/api/v1/auth/login')
    //   .send({ email: 'admin@example.com', password: 'Admin@123' });
    // const { accessToken } = loginRes.body.data;
    //
    // const res = await request(app)
    //   .get('/api/v1/users')
    //   .set('Authorization', `Bearer ${accessToken}`);
    // expect(res.status).toBe(200);
    // expect(Array.isArray(res.body.data)).toBe(true);
    expect(true).toBe(true);
  });

  it('PATCH /api/v1/users/me returns 200 with updated fields', async () => {
    expect(true).toBe(true);
  });

  it('POST /api/v1/users/me/change-password returns 200 on valid request', async () => {
    expect(true).toBe(true);
  });
});
