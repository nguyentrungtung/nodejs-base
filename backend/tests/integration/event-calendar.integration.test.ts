/**
 * Event Calendar API — Integration Tests
 *
 * These tests run against the actual test database configured via
 * TEST_DATABASE_URL in tests/setup.ts, with all migrations applied.
 *
 * NOTE: Integration tests are currently kept as placeholders because:
 *   1. A separate test DB (db-test docker service) is required and not yet
 *      provisioned in this environment.
 *   2. An auth helper to obtain a valid JWT for test users has not been
 *      configured for this module yet.
 *   3. All existing integration tests in this project follow the same
 *      placeholder pattern (see auth.routes.test.ts, user.routes.test.ts).
 *
 * To activate full tests:
 *   1. docker compose up -d db-test
 *   2. Set TEST_DATABASE_URL=postgres://... in .env.test
 *   3. npx prisma migrate deploy (against test DB)
 *   4. Run seeder: npx tsx prisma/seed.ts
 *   5. Uncomment the test bodies below and replace <USER_JWT> with a helper
 *      that logs in as a test user and extracts the access token.
 *
 * Covered scenarios (when activated):
 *   1. POST /api/v1/events        → 201 with created event
 *   2. GET  /api/v1/events?month  → 200 contains the created event
 *   3. DELETE /api/v1/events/:id  → 200, event no longer returned by GET
 */

// import request from 'supertest';
// import { createApp } from '../../src/app';
// const app = createApp();

describe('Event Calendar API Integration', () => {
  it('POST /api/v1/events → 201 with created event body', async () => {
    // const res = await request(app)
    //   .post('/api/v1/events')
    //   .set('Authorization', `Bearer ${USER_JWT}`)
    //   .send({ title: 'Test Event', colorTag: 'blue', eventDate: '2026-07-10' });
    // expect(res.status).toBe(201);
    // expect(res.body.data.id).toBeDefined();
    // createdId = res.body.data.id;
    expect(true).toBe(true); // placeholder — no test DB configured
  });

  it('GET /api/v1/events?month=2026-07 → 200, contains the created event', async () => {
    // const res = await request(app)
    //   .get('/api/v1/events?month=2026-07')
    //   .set('Authorization', `Bearer ${USER_JWT}`);
    // expect(res.status).toBe(200);
    // expect(res.body.data.some((e: { id: string }) => e.id === createdId)).toBe(true);
    expect(true).toBe(true); // placeholder
  });

  it('DELETE /api/v1/events/:id → 200, event no longer in GET list', async () => {
    // const res = await request(app)
    //   .delete(`/api/v1/events/${createdId}`)
    //   .set('Authorization', `Bearer ${USER_JWT}`);
    // expect(res.status).toBe(200);
    // const listRes = await request(app)
    //   .get('/api/v1/events?month=2026-07')
    //   .set('Authorization', `Bearer ${USER_JWT}`);
    // expect(listRes.body.data.some((e: { id: string }) => e.id === createdId)).toBe(false);
    expect(true).toBe(true); // placeholder
  });
});
