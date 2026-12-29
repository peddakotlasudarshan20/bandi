import app from './app.js';
import { connectDb } from './config/db.js';

const port = process.env.PORT || 5000;

try {
  await connectDb();
  app.listen(port, () => console.log(`Bandi is running on http://localhost:${port}`));
} catch (error) {
  console.error('Could not start:', error.message);
  process.exit(1);
}
