export function formatInr(amount) {
  return typeof amount === 'number' ? `₹${amount.toLocaleString('en-IN')}` : 'Not provided';
}
