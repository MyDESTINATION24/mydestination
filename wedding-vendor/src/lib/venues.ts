import { listOf, req } from './api';

export const fetchVenues = async (): Promise<any[]> => listOf(await req.get('/wedding/vendor/venues', { timeout: 120000 }), 'venues');
