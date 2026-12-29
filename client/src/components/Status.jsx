export const Loading = ({ what }) => (
  <p className="wrap status" role="status">Loading {what}…</p>
);

export const Failed = ({ error, retry }) => (
  <div className="notice notice-bad" role="alert">
    <p>{error.message}</p>
    {retry && <button className="button button-plain" onClick={retry}>Try again</button>}
  </div>
);

export const SampleTag = () => (
  <span className="sample" title="Made-up data that shows how Bandi works">Sample</span>
);
