import { resource, result, supabase } from './supabase.js'
export const hours = resource('business_hours')
export const exceptions = resource('special_dates')
export const bookings = resource('booking_settings')
export const availability = () => result(supabase.rpc('availability'))
