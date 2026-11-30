// npm run db:seed — adds two synthetic applications so the reviewer queue is not empty.
// Fictional people only. The documents themselves are created by going through the real flow.
import { createDb } from './pool.js';
import { createRepositories } from '../repositories/index.js';

const db = await createDb();
await db.migrate();
const repos = createRepositories(db);
const people = [
  { fullName: 'Priya Raghavan', dateOfBirth: '1992-03-14', mobile: '9876500001', email: 'priya.demo@example.com' },
  { fullName: 'Arjun Malhotra', dateOfBirth: '1988-07-21', mobile: '9876500002', email: 'arjun.demo@example.com' }
];
for (const p of people) {
  const { application } = await repos.applications.createWithCustomer(p);
  console.log(`Seeded ${p.fullName}: application ${application.id} (DRAFT)`);
}
await db.close();
