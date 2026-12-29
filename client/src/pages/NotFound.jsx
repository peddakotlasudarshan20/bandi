import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="wrap page">
      <h1>This road goes nowhere</h1>
      <p>There is no page at this address.</p>
      <Link className="button" to="/">Go to the home page</Link>
    </div>
  );
}
