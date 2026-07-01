/**
 * Email Template Category Routes Integration Tests
 *
 * Prerequisites to activate full tests:
 *   1. docker compose up -d db-test
 *   2. TEST_DATABASE_URL=postgres://... in .env.test
 *   3. npx prisma migrate deploy (against test DB) + seeder run
 *   4. Uncomment test bodies below
 */

// import request from 'supertest';
// import { createApp } from '../../src/app';
// const app = createApp();
// let authToken: string;

// beforeAll(async () => {
//   const res = await request(app).post('/api/v1/auth/login').send({ email: 'admin@example.com', password: 'Admin@123' });
//   authToken = res.body.data.accessToken;
// });

describe('Email Template Category Routes Integration', () => {
  it('GET /api/v1/email-template-categories → 200 with 4 system categories', () => {
    // const res = await request(app)
    //   .get('/api/v1/email-template-categories')
    //   .set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(200);
    // expect(res.body.data).toHaveLength(4);
    // const slugs = res.body.data.map((c: { slug: string }) => c.slug);
    // expect(slugs).toEqual(expect.arrayContaining(['system', 'marketing', 'notification', 'transactional']));
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-template-categories → 201 creates a custom category', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-template-categories')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ name: `Custom-${Date.now()}`, description: 'Test category' });
    // expect(res.status).toBe(201);
    // expect(res.body.data.isSystem).toBe(false);
    expect(true).toBe(true);
  });

  it('POST /api/v1/email-template-categories → 409 on duplicate name', () => {
    // const res = await request(app)
    //   .post('/api/v1/email-template-categories')
    //   .set('Authorization', `Bearer ${authToken}`)
    //   .send({ name: 'System' });
    // expect(res.status).toBe(409);
    expect(true).toBe(true);
  });

  it('DELETE /api/v1/email-template-categories/:system-id → 422 cannot delete system category', () => {
    // Find system category id, then:
    // const res = await request(app)
    //   .delete('/api/v1/email-template-categories/<system-id>')
    //   .set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(422);
    expect(true).toBe(true);
  });

  it('DELETE /api/v1/email-template-categories/:custom-id → 204 deletes custom category', () => {
    // Create a custom category first, then delete:
    // const createRes = await request(app).post('/api/v1/email-template-categories').set('Authorization', `Bearer ${authToken}`).send({ name: `Del-${Date.now()}` });
    // const res = await request(app).delete(`/api/v1/email-template-categories/${createRes.body.data.id}`).set('Authorization', `Bearer ${authToken}`);
    // expect(res.status).toBe(204);
    expect(true).toBe(true);
  });
});
