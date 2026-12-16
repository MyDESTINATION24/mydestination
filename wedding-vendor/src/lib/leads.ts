import { listOf, req } from './api';
import { rupees } from '@/theme';

/** An enquiry sent to this vendor (WeddingEnquiry). */
export type Lead = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  message?: string;
  weddingDate?: string;
  destination?: string;
  budget?: string;
  budgetRange?: string;
  guestCount?: number | string;
  status: string;
  bookingAmount?: number;
  vendorPaymentStatus?: string;
  createdAt?: string;
  [k: string]: any;
};

export const LEAD_FILTERS = ['All', 'New', 'Contacted', 'Accepted', 'Booked', 'Completed', 'Lost'];
export const FLOW = ['New', 'Contacted', 'Accepted', 'Booked', 'Completed'];

export const fetchLeads = async (): Promise<Lead[]> => listOf(await req.get('/wedding/vendor/leads'), 'leads', 'enquiries');
export const fetchLead = async (id: string): Promise<Lead> => {
  const res = await req.get(`/wedding/vendor/leads/${id}`);
  return res?.enquiry || res?.lead || res?.data || res;
};

/** "Final Booking" once there is one, otherwise the couple's budget. */
export const leadAmount = (l: Lead) => {
  if (Number(l.bookingAmount) > 0) return { label: 'Final booking', value: rupees(l.bookingAmount) };
  const budget = l.budget || l.budgetRange;
  return budget ? { label: 'Budget', value: String(budget) } : null;
};

/** Website GlobalSearch: name, email or message. */
export const matchesLead = (l: Lead, query: string) => {
  const q = query.trim().toLowerCase();
  return !q || [l.name, l.email, l.message, l.phone].some((v) => String(v || '').toLowerCase().includes(q));
};
