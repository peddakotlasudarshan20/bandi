import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ConfirmButton from '../components/ConfirmButton.jsx';
import { Input, Select } from '../components/Field.jsx';
import { Failed, Loading, SampleTag } from '../components/Status.jsx';
import { api } from '../lib/api.js';
import { kg, perKg, shortDay, tripDay, tripTime } from '../lib/format.js';
import { useApi } from '../lib/useApi.js';

const TABS = { users: 'Users', trips: 'Trips', prices: 'Prices', logs: 'Activity log' };
const time = (date) => `${tripDay(date)}, ${tripTime(date)}`;

// Loads one page of a list and shows it as a table with page buttons.
function AdminTable({ path, query = {}, empty, columns, row }) {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/admin/${path}?${new URLSearchParams({ ...query, page })}`);
  if (loading) return <Loading what={path} />;
  if (error) return <Failed error={error} retry={reload} />;
  if (!data.items.length) return <p className="notice">{empty}</p>;
  return (
    <>
      <div className="table-scroll">
        <table className="admin-table">
          <thead><tr>{columns.map((name, i) => <th key={i}>{name}</th>)}</tr></thead>
          <tbody>{data.items.map((item) => <tr key={item.id}>{row(item, reload)}</tr>)}</tbody>
        </table>
      </div>
      <div className="pager">
        <button className="button button-plain button-small" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</button>
        <span>Page {data.page} of {data.pages}, {data.total} in all</span>
        <button className="button button-plain button-small" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</button>
      </div>
    </>
  );
}

function Users({ onChange }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  return (
    <>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); setSearch(text.trim()); }}>
        <Input label="Find a user" placeholder="Name, phone or email" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="button filter-button">Search</button>
      </form>
      <AdminTable
        key={search}
        path="users"
        query={{ search }}
        empty="No user matches that."
        columns={['Name', 'Phone', 'Email', 'Joined', '']}
        row={(user, reload) => (
          <>
            <td>{user.name} {user.role === 'admin' && <span className="tag">Admin</span>} {user.blocked && <span className="tag tag-bad">Blocked</span>}</td>
            <td>{user.phone}</td>
            <td>{user.email ?? 'None'}</td>
            <td>{tripDay(user.createdAt)}</td>
            <td className="row-action">
              {user.role !== 'admin' && !user.sample && (
                <ConfirmButton
                  small
                  label={user.blocked ? 'Unblock' : 'Block'}
                  action={async () => {
                    await api(`/admin/users/${user.id}`, { method: 'PATCH', body: { blocked: !user.blocked } });
                    reload();
                    onChange();
                  }}
                />
              )}{' '}
              {user.role !== 'admin' && !user.sample && !user.hasTrips && (
                <ConfirmButton
                  small
                  label="Delete"
                  question="Delete this user for good?"
                  action={async () => {
                    await api(`/admin/users/${user.id}`, { method: 'DELETE' });
                    reload();
                    onChange();
                  }}
                />
              )}
            </td>
          </>
        )}
      />
    </>
  );
}

const tripStatus = (trip) => (trip.status === 'cancelled' ? 'Cancelled' : trip.departed ? 'Left' : 'Open');

const Trips = ({ onChange }) => (
  <AdminTable
    path="trips"
    empty="Nobody has arranged a lorry yet."
    columns={['Trip', 'Leaves', 'Arranged by', 'Load', 'Status', '']}
    row={(trip, reload) => (
      <>
        <td><Link to={`/trips/${trip.id}`}>{trip.from.name} to {trip.market.name}</Link> {trip.sample && <SampleTag />}</td>
        <td>{time(trip.departAt)}</td>
        <td>{trip.owner.name}</td>
        <td>{kg(trip.bookedKg)} of {kg(trip.capacityKg)}</td>
        <td>{tripStatus(trip)}</td>
        <td className="row-action">
          {tripStatus(trip) === 'Open' && (
            <ConfirmButton
              small
              label="Cancel trip"
              action={async () => {
                await api(`/admin/trips/${trip.id}/cancel`, { method: 'POST' });
                reload();
                onChange();
              }}
            />
          )}
        </td>
      </>
    )}
  />
);

const Prices = ({ onChange }) => (
  <AdminTable
    path="prices"
    empty="Nobody has added a price yet."
    columns={['Crop', 'Market', 'Per kg', 'Sold on', 'Added by', '']}
    row={(price, reload) => (
      <>
        <td>{price.crop} {price.sample && <SampleTag />}</td>
        <td>{price.market}</td>
        <td>{perKg(price.rupeesPerKg)}</td>
        <td>{shortDay(price.soldOn)}</td>
        <td>{price.reporter}</td>
        <td className="row-action">
          <ConfirmButton
            small
            label="Delete"
            action={async () => {
              await api(`/admin/prices/${price.id}`, { method: 'DELETE' });
              reload();
              onChange();
            }}
          />
        </td>
      </>
    )}
  />
);

const sentence = (text) => text[0].toUpperCase() + text.slice(1);

function Logs({ actions }) {
  const [action, setAction] = useState('');
  return (
    <>
      <div className="filters">
        <Select
          label="Show"
          placeholder="Everything"
          options={actions.map((id) => ({ id, name: sentence(id) }))}
          value={action}
          onChange={(e) => setAction(e.target.value)}
        />
      </div>
      <AdminTable
        key={action}
        path="logs"
        query={action ? { action } : {}}
        empty="Nothing is logged here yet."
        columns={['When', 'What', 'Who', 'Details']}
        row={(log) => (
          <>
            <td>{time(log.at)}</td>
            <td>{sentence(log.action)}</td>
            <td>{log.userName || 'Unknown'}</td>
            <td>{log.detail}</td>
          </>
        )}
      />
    </>
  );
}

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'users';
  const { data, error, loading, reload } = useApi('/admin/overview');

  if (loading && !data) return <Loading what="the admin page" />;
  if (error) return <div className="wrap page"><h1>Admin</h1><Failed error={error} retry={reload} /></div>;
  const { counts, setup, actions } = data;
  const facts = [
    ['Farmers', counts.farmers], ['Blocked', counts.blocked], ['Open lorries', counts.openTrips],
    ['All trips', counts.allTrips], ['Weight booked', kg(counts.bookedKg)], ['Prices', counts.prices],
  ];

  return (
    <div className="wrap page">
      <h1>Admin</h1>
      <dl className="counts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {(!setup.email || !setup.google) && (
        <p className="notice">
          Not set up yet: {[!setup.email && 'sending emails', !setup.google && 'Continue with Google'].filter(Boolean).join(' and ')}.
          The README explains how.
        </p>
      )}
      <nav className="tabs" aria-label="Admin sections">
        {Object.entries(TABS).map(([id, name]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setParams({ tab: id }, { replace: true })}>{name}</button>
        ))}
      </nav>
      {tab === 'users' && <Users onChange={reload} />}
      {tab === 'trips' && <Trips onChange={reload} />}
      {tab === 'prices' && <Prices onChange={reload} />}
      {tab === 'logs' && <Logs actions={actions} />}
    </div>
  );
}
