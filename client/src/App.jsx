import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/Footer.jsx';
import Header from './components/Header.jsx';
import RequireUser from './components/RequireUser.jsx';
import Account from './pages/Account.jsx';
import Admin from './pages/Admin.jsx';
import Compare from './pages/Compare.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import Home from './pages/Home.jsx';
import MyTrips from './pages/MyTrips.jsx';
import NewTrip from './pages/NewTrip.jsx';
import NotFound from './pages/NotFound.jsx';
import Prices from './pages/Prices.jsx';
import Privacy from './pages/Privacy.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Trip from './pages/Trip.jsx';
import Trips from './pages/Trips.jsx';

export default function App() {
  const { pathname } = useLocation();
  // Braces matter here: newer browsers return a promise from scrollTo, which React would treat as a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trips" element={<Trips />} />
          <Route path="/trips/new" element={<RequireUser><NewTrip /></RequireUser>} />
          <Route path="/trips/:id" element={<Trip />} />
          <Route path="/my-trips" element={<RequireUser><MyTrips /></RequireUser>} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/prices" element={<Prices />} />
          <Route path="/sign-in" element={<Account key="in" mode="signin" />} />
          <Route path="/register" element={<Account key="up" mode="register" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin" element={<RequireUser admin><Admin /></RequireUser>} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}
