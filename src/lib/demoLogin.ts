/**
 * Opens the staff screens with sample data only. This ships inside the page, so anyone who
 * looks at the code can read it: never use it, or a password like it, to protect real orders.
 * Real staff sign in with Google, and the database rules check them.
 */
const DEMO_LOGIN = { id: 'shakti-demo', password: 'neon-mojito-2693' };

export function isDemoLogin(id: string, password: string): boolean {
  return id.trim().toLowerCase() === DEMO_LOGIN.id && password === DEMO_LOGIN.password;
}
