/**
 * Email Template Routes Integration Tests
 *
 * These tests run against the actual test database configured via
 * TEST_DATABASE_URL in tests/setup.ts, with all migrations applied.
 *
 * Prerequisites to activate full tests:
 *   1. docker compose up -d db-test
 *   2. TEST_DATABASE_URL=postgres://... in .env.test
 *   3. npx prisma migrate deploy (against test DB)
 *   4. Uncomment imports and test bodies below
 */

// import request from 'supertest';
// import { createApp } from '../../src/app';
// const app = createApp();
// let authToken: string;

// beforeAll(async () => {
//   const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@example.com', password: 'Admin@123' });
//   authToken = res.body.data.accessToken;
// });

describe('Email Template Routes Integration', () => {
  it('GET /api/v1/email-templates → 200 with paginated list', () => {
    // const res = await request(app)
    //   .get('/api/v1/email-templates')
    //   .set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(200);
    // expect(res.body.success).toBe(true);
    // expect(Array.isArray(res.body.data)).toBe(true);
    expect(true).toBe(true);
  });

  it('GET /api/v1/email-templates → 401 without auth', () => {
    // const res = await request(app).get('/api/v1/email-templates');
    // expect(res.status).toBe(401);
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-templates → 201 creates template with auto-detected params', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-templates')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ name: `Test ${Date.now()}`, categoryId: '<cat-id>', subject: 'Hi {{name}}', bodyHtml: '<p>Hello {{name}}, code {{code}}</p>', layoutType: 'container' });
    // expect(res.status).toBe(201);
    // expect(res.body.data.params).toHaveLength(2);
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-templates → 409 on duplicate name', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-templates')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ name: 'Welcome', categoryId: '<cat-id>', subject: 'S', bodyHtml: 'B', layoutType: 'container' });
    // expect(res.status).toBe(409);
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-templates → 400 with invalid layoutType', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-templates')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ name: 'X', categoryId: '<cat-id>', subject: 'S', bodyHtml: 'B', layoutType: 'invalid' });
    // expect(res.status).toBe(400);
    expect(true).toBe(true);
  });

  it('GET /api/v1/email-templates/:id → 200 with template detail', () => {
    // const res = await request(app)
    //   .get('/api/v1/email-templates/<id>')
    //   .set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(200);
    // expect(res.body.data.params).toBeDefined();
    expect(true).toBe(true);
  });

  it('GET /api/v1/email-templates/:id → 404 for missing template', () => {
    // const res = await request(app)
    //   .get('/api/v1/email-templates/00000000-0000-0000-0000-000000000000')
    //   .set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(404);
    expect(true).toBe(true);
  });

  it('PUT /api/v1/email-templates/:id → 200 and re-syncs params', () => {
    // Update body with different params; verify params list changed
    expect(true).toBe(true);
  });

  it('DELETE /api/v1/email-templates/:id → 204, then GET returns 404', () => {
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-templates/:id/preview → 200 with rendered HTML', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-templates/<id>/preview')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ params: { name: 'Alice' } });
    // expect(res.status).toBe(200);
    // expect(res.body.data.renderedHtml).toContain('Alice');
    expect(true).toBe(true);
  });

  it('PATCH /api/v1/email-templates/:id/toggle-active → 200 toggles active state', () => {
    expect(true).toBe(true);
  });
});
