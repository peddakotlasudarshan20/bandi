import { Input } from './Field.jsx';

// Used when arranging a lorry and when changing its driver. `field` comes from useForm.
export default function DriverFields({ field }) {
  return (
    <>
      <div className="field-row">
        <Input label="Driver’s name" maxLength={60} {...field('driver.name')} />
        <Input label="Driver’s mobile" type="tel" inputMode="numeric" maxLength={10} {...field('driver.phone')} />
      </div>
      <div className="field-row">
        <Input label="Number plate (optional)" placeholder="AP39TB1234" autoCapitalize="characters" {...field('driver.vehicle')} />
        <Input label="Driver’s UPI ID (optional)" placeholder="name@ybl" autoCapitalize="none" {...field('driver.upi')} />
      </div>
      <p className="hint field-note">
        The UPI ID makes a payment QR code. The driver finds it on their profile in PhonePe, Google Pay or Paytm. Ask the
        driver before you add their details. Only farmers on this lorry see them.
      </p>
    </>
  );
}

export const driverValues = (driver) => ({
  'driver.name': driver?.name ?? '',
  'driver.phone': driver?.phone ?? '',
  'driver.vehicle': driver?.vehicle ?? '',
  'driver.upi': driver?.upi ?? '',
});
export const driverBody = (values) => ({
  name: values['driver.name'],
  phone: values['driver.phone'],
  vehicle: values['driver.vehicle'],
  upi: values['driver.upi'],
});
