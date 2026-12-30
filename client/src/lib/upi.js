// The standard UPI address that PhonePe, Google Pay, Paytm and BHIM all read from a QR code.
export function upiLink({ upi, name, rupees, note }) {
  const params = { pa: upi, pn: name, am: rupees.toFixed(2), cu: 'INR', tn: note };
  return `upi://pay?${Object.entries(params).map(([key, value]) => `${key}=${encodeURIComponent(value).replace('%40', '@')}`).join('&')}`;
}
