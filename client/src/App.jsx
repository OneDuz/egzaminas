import { useEffect, useState } from 'react';

export default function App() {
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [faq, setFaq] = useState([]);
  const [trusted, setTrusted] = useState([]);

  useEffect(() => {
    fetch('/api/categories').then(r => r.json()).then(setCategories);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ category, search });
    fetch(`/api/faq?${params}`).then(r => r.json()).then(setFaq);
  }, [category, search]);

  const trust = async id => {
    const res = await fetch(`/api/answers/${id}/trust`, { method: 'POST' });
    if (!res.ok) return;
    const data = await res.json();
    setFaq(faq.map(q => ({ ...q, answers: q.answers.map(a => a.id === id ? { ...a, trusted: data.trusted } : a) })));
    setTrusted([...trusted, id]);
  };

  return (
    <>
      <nav className="navbar navbar-dark bg-dark mb-4">
        <div className="container">
          <span className="navbar-brand">Helpdesk FAQ</span>
          <a className="btn btn-outline-light btn-sm" href="http://localhost:3000">Login</a>
        </div>
      </nav>
      <div className="container">
        <div className="row g-2 mb-4">
          <div className="col-md-8">
            <input className="form-control" placeholder="Search questions" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <div className="col-md-4">
            <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {!faq.length && <p className="text-muted">No questions found.</p>}
        {faq.map(q => (
          <div className="card shadow-sm mb-3" key={q.id}>
            <div className="card-body">
              <span className="badge bg-secondary mb-2">{q.category}</span>
              <h5>{q.title}</h5>
              <p className="text-muted">{q.description}</p>
              {q.answers.map(a => (
                <div className="card mb-2" key={a.id}>
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <span>Trusted: <strong>{a.trusted}</strong></span>
                    <button className="btn btn-success btn-sm" disabled={trusted.includes(a.id)} onClick={() => trust(a.id)}>Trusted</button>
                  </div>
                  <div className="card-body">{a.text}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
