/** Website PartnerWallet / PartnerBankDetails checks. */
export type BankDetails = { accountHolderName: string; accountNumber: string; ifscCode: string; bankName: string };

export const emptyBank = (): BankDetails => ({ accountHolderName: '', accountNumber: '', ifscCode: '', bankName: '' });

export const validateBank = (b: BankDetails): string => {
  if (!b.accountHolderName || !b.accountNumber || !b.ifscCode || !b.bankName) return 'Please fill all bank details';
  if (b.accountHolderName.trim().length < 3) return 'Account holder name must be at least 3 characters';
  if (!/^[0-9]{9,18}$/.test(b.accountNumber)) return 'Enter a valid account number (9-18 digits)';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifscCode)) return 'Enter a valid IFSC code';
  if (b.bankName.trim().length < 2) return 'Enter a valid bank name';
  return '';
};

export const maskAccount = (n?: string) => (n ? `•••• ${String(n).slice(-4)}` : '');
