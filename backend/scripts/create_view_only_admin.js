import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
dotenv.config();

import Admin from '../modules/admin/models/Admin.js';

/**
 * Creates (or gives a new password to) a view-only admin login, e.g. for the client.
 *
 *   node scripts/create_view_only_admin.js <email> [name]
 *
 * The password is random and printed once; only its hash is stored. Running it
 * again for the same view-only email issues a new password. It refuses to touch
 * an email that belongs to a normal admin. To switch the login off, set
 * isActive: false on the account.
 */
const [email = '', ...nameParts] = process.argv.slice(2);
const cleanEmail = email.trim().toLowerCase();
const name = nameParts.join(' ').trim() || 'Client (view only)';

// 16 characters without look-alikes (0/O, 1/l/I), in groups that are easy to read out.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const makePassword = () =>
  Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''),
  ).join('-');

const run = async () => {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Usage: node scripts/create_view_only_admin.js <email> [name]');
  }
  if (!process.env.MONGODB_URL) throw new Error('MONGODB_URL is not set. Run this from the backend folder.');

  await mongoose.connect(process.env.MONGODB_URL);

  const existing = await Admin.findOne({ email: cleanEmail });
  if (existing && existing.readOnly !== true) {
    throw new Error(`${cleanEmail} is a normal admin. Use a different email for the view-only login.`);
  }

  const password = makePassword();
  const hash = await bcrypt.hash(password, 10);

  if (existing) {
    existing.password = hash;
    existing.isActive = true;
    await existing.save();
  } else {
    await Admin.create({
      name,
      email: cleanEmail,
      password: hash,
      role: 'admin',
      permissions: ['read'],
      readOnly: true,
      isActive: true,
    });
  }

  console.log(`
View-only admin login ${existing ? 'updated with a new password' : 'created'}

  Website:   https://mydestination.in/admin/login
  Email:     ${cleanEmail}
  Password:  ${password}

The password is shown only this once. Run the command again for a new one.
`);
};

run()
  .catch((error) => {
    console.error(`\nNot created: ${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
