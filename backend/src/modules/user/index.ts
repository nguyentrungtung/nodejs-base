import { findById, findByEmail, createUser, updateUser } from './user.repository';

export async function getUserById(id: string) {
  return findById(id);
}

export async function checkEmailExists(email: string): Promise<boolean> {
  const user = await findByEmail(email);
  return user !== null;
}

export async function findUserByEmail(email: string) {
  return findByEmail(email);
}

export { createUser } from './user.repository';
export { updateUser } from './user.repository';
