import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

/**
 * Credit (or debit) a taxi driver's wallet from the command line, through the
 * same service the admin panel's "Credit or Debit wallet" form uses, so the
 * balance and the wallet transaction are written exactly as an admin would.
 *
 *   node scripts/credit_driver_wallet.js <phone> <amount> [credit|debit]
 *   node scripts/credit_driver_wallet.js 7223077890 200
 */
const [phoneArg, amountArg, opArg = 'credit'] = process.argv.slice(2);
const phone = String(phoneArg || '').replace(/\D/g, '').slice(-10);
const amount = Number(amountArg);
const operation = String(opArg).toLowerCase();

if (phone.length !== 10 || !Number.isFinite(amount) || amount <= 0 || !['credit', 'debit'].includes(operation)) {
  console.error('Usage: node scripts/credit_driver_wallet.js <10-digit phone> <amount> [credit|debit]');
  process.exit(1);
}
if (!process.env.MONGODB_URL) {
  console.error('MONGODB_URL is not set.');
  process.exit(1);
}

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URL);
  const { Driver } = await import('../modules/taxi/driver/models/Driver.js');
  const { adjustDriverWallet } = await import('../modules/taxi/admin/services/adminService.js');

  const driver = await Driver.findOne({ phone: { $regex: `${phone}$` }, deletedAt: null }).select('_id name phone wallet');
  if (!driver) throw new Error(`No driver with phone ${phone}`);

  const before = Number(driver.wallet?.balance || 0);
  await adjustDriverWallet(String(driver._id), { amount, operation, description: `Manual ${operation} (script)` });
  const after = await Driver.findById(driver._id).select('wallet').lean();

  console.log(`${driver.name || 'Driver'} (${driver.phone}): ${operation} ₹${amount}  ₹${before} → ₹${after?.wallet?.balance}`);
};

run()
  .catch((e) => {
    console.error('Failed:', e?.message || e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
