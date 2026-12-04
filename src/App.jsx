import { useCallback, useEffect, useMemo, useState } from 'react';
import { queryPage, request } from './api';

const emptyPage = { items: [], pagination: { page: 1, pages: 1, total: 0 } };

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('quiet-notes-token') || '');
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [tab, setTab] = useState('notes');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notes, setNotes] = useState(emptyPage);
  const [notePage, setNotePage] = useState(1);
  const [noteDraft, setNoteDraft] = useState({ title: '', content: '' });
  const [editingNote, setEditingNote] = useState('');
  const [users, setUsers] = useState(emptyPage);
  const [userPage, setUserPage] = useState(1);
  const [adminNotes, setAdminNotes] = useState(emptyPage);
  const [adminNotePage, setAdminNotePage] = useState(1);
  const [interests, setInterests] = useState(emptyPage);
  const [interestPage, setInterestPage] = useState(1);
  const [userPosts, setUserPosts] = useState(null);
  const [postsPage, setPostsPage] = useState(1);
  const [postDraft, setPostDraft] = useState({ title: '', content: '' });
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', interests: '' });
  const [editingUserId, setEditingUserId] = useState('');
  const [userDraft, setUserDraft] = useState({ name: '', email: '', interests: '', password: '' });
  const [postOwnerId, setPostOwnerId] = useState('');

  const run = useCallback(async (task, successMessage = '') => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await task();
      if (successMessage) setNotice(successMessage);
      return result;
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      return null;
    } finally { setBusy(false); }
  }, []);

  const loadNotes = useCallback((page = 1) => run(async () => {
    const data = await request(`/notes${queryPage(page)}`, { token });
    setNotes(data); setNotePage(page); return data;
  }), [run, token]);

  useEffect(() => {
    if (!token) { setUser(null); return; }
    request('/auth/me', { token }).then(data => setUser(data.user)).catch(() => {
      localStorage.removeItem('quiet-notes-token'); setToken(''); setUser(null);
    });
  }, [token]);

  useEffect(() => { if (user) loadNotes(1); }, [user, loadNotes]);

  const signOut = () => {
    localStorage.removeItem('quiet-notes-token'); setToken(''); setUser(null); setNotes(emptyPage);
    setNotice('You have signed out.'); setError('');
  };

  async function submitAuth(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = { email: form.get('email'), password: form.get('password') };
    if (authMode === 'register') {
      payload.name = form.get('name');
      payload.interests = String(form.get('interests') || '').split(',').map(value => value.trim()).filter(Boolean);
    }
    const data = await run(() => request(`/auth/${authMode === 'register' ? 'register' : 'login'}`, {
      method: 'POST', body: JSON.stringify(payload)
    }));
    if (data) { localStorage.setItem('quiet-notes-token', data.token); setUser(data.user); setToken(data.token); setTab('notes'); }
  }

  async function saveNote(event) {
    event.preventDefault();
    const path = editingNote ? `/notes/${editingNote}` : '/notes';
    const result = await run(() => request(path, { token, method: editingNote ? 'PUT' : 'POST', body: JSON.stringify(noteDraft) }), editingNote ? 'Note updated.' : 'Note saved.');
    if (result) { setNoteDraft({ title: '', content: '' }); setEditingNote(''); await loadNotes(1); }
  }

  async function deleteNote(id) {
    if (!window.confirm('Delete this note permanently?')) return;
    const result = await run(() => request(`/notes/${id}`, { token, method: 'DELETE' }), 'Note deleted.');
    if (result) await loadNotes(notePage);
  }

  async function loadUsers(page = userPage) {
    const data = await run(() => request(`/admin/users${queryPage(page)}`, { token }));
    if (data) { setUsers(data); setUserPage(page); }
  }

  async function addUser(event) {
    event.preventDefault();
    const payload = { ...newUser, interests: newUser.interests.split(',').map(value => value.trim()).filter(Boolean) };
    const result = await run(() => request('/admin/users', { token, method: 'POST', body: JSON.stringify(payload) }), 'User added.');
    if (result) { setNewUser({ name: '', email: '', password: '', interests: '' }); await loadUsers(1); }
  }

  async function removeUser(id) {
    if (!window.confirm('Delete this user and their notes and posts?')) return;
    const result = await run(() => request(`/admin/users/${id}`, { token, method: 'DELETE' }), 'User removed.');
    if (result) await loadUsers(userPage);
  }

  async function changeRole(person) {
    const role = person.role === 'admin' ? 'user' : 'admin';
    const result = await run(() => request(`/admin/users/${person._id}`, {
      token, method: 'PUT', body: JSON.stringify({ role })
    }), `${person.name} is now ${role}.`);
    if (result) await loadUsers(userPage);
  }

  function startEditUser(person) {
    setEditingUserId(person._id);
    setUserDraft({ name: person.name, email: person.email, interests: (person.interests || []).join(', '), password: '' });
  }

  async function saveUserEdit(event) {
    event.preventDefault();
    const payload = {
      name: userDraft.name,
      email: userDraft.email,
      interests: userDraft.interests.split(',').map(value => value.trim()).filter(Boolean)
    };
    if (userDraft.password) payload.password = userDraft.password;
    const result = await run(() => request(`/admin/users/${editingUserId}`, {
      token, method: 'PUT', body: JSON.stringify(payload)
    }), 'User details updated.');
    if (result) { setEditingUserId(''); setUserDraft({ name: '', email: '', interests: '', password: '' }); await loadUsers(userPage); }
  }

  function cancelUserEdit() {
    setEditingUserId('');
    setUserDraft({ name: '', email: '', interests: '', password: '' });
  }

  async function loadAdminNotes(page = adminNotePage) {
    const data = await run(() => request(`/admin/notes${queryPage(page)}`, { token }));
    if (data) { setAdminNotes(data); setAdminNotePage(page); }
  }

  async function loadInterests(page = interestPage) {
    const data = await run(() => request(`/analytics/users-by-interests${queryPage(page)}`, { token }));
    if (data) { setInterests(data); setInterestPage(page); }
  }

  async function loadPosts(id = postOwnerId, page = postsPage) {
    if (!id.trim()) { setError('Enter a user ID to view their public posts.'); return; }
    const data = await run(() => request(`/users/${encodeURIComponent(id)}/posts${queryPage(page)}`));
    if (data) { setUserPosts(data); setPostOwnerId(id); setPostsPage(page); }
  }

  async function createPost(event) {
    event.preventDefault();
    const result = await run(() => request('/posts', { token, method: 'POST', body: JSON.stringify(postDraft) }), 'Your post is now public.');
    if (result) { setPostDraft({ title: '', content: '' }); await loadPosts(user.id, 1); }
  }

  function chooseTab(nextTab) {
    setTab(nextTab); setError(''); setNotice('');
    if (nextTab === 'users' && user?.role === 'admin') loadUsers(1);
    if (nextTab === 'admin-notes' && user?.role === 'admin') loadAdminNotes(1);
    if (nextTab === 'interests' && user?.role === 'admin') loadInterests(1);
    if (nextTab === 'posts' && user) { setPostOwnerId(user.id); loadPosts(user.id, 1); }
  }

  const tabs = useMemo(() => [
    ['notes', 'My notes'], ['posts', 'Public posts'],
    ...(user?.role === 'admin' ? [['users', 'Users'], ['admin-notes', 'All notes'], ['interests', 'Interests']] : [])
  ], [user?.role]);

  if (!user) return <main className="auth-shell">
    <section className="auth-intro">
      <a className="auth-brand" href="#home" onClick={event => event.preventDefault()} aria-label="SR Keep home">
        <span className="brand-mark">SR</span><span>SR <strong>Keep</strong></span>
      </a>
      <div className="auth-copy">
        <p className="eyebrow">A little room for your thoughts</p>
        <h1>{authMode === 'login' ? 'Welcome back.' : 'Make space for ideas.'}</h1>
        <p className="muted">Private notes, thoughtfully kept and always within reach.</p>
        <div className="privacy-note"><span className="privacy-icon" aria-hidden="true">✦</span><span><strong>Your thoughts stay yours.</strong><small>A quiet, private space for everything on your mind.</small></span></div>
      </div>
      <p className="auth-side-footer">A calmer corner of your day <span>•</span> SR Keep</p>
    </section>
    <section className="auth-panel">
      <form className="auth-card" onSubmit={submitAuth}>
        <div className="auth-card-heading"><span className="mobile-brand-mark">SR</span><p className="eyebrow">{authMode === 'login' ? 'YOUR PRIVATE SPACE' : 'GET STARTED'}</p><h2>{authMode === 'login' ? 'Sign in to your account' : 'Create your account'}</h2><p className="muted">{authMode === 'login' ? 'Pick up right where you left off.' : 'Your own space for notes and ideas.'}</p></div>
        {authMode === 'register' && <label>Your name<input name="name" autoComplete="name" required maxLength="100" /></label>}
        {authMode === 'register' && <label>Interests <span className="muted">(optional, comma separated)</span><input name="interests" placeholder="reading, chess, coding" /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
        <label>Password<span className="password-field"><input name="password" type={passwordVisible ? 'text' : 'password'} autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength="8" placeholder="Enter your password" required /><button className="password-toggle" type="button" aria-label={passwordVisible ? 'Hide password' : 'Show password'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.2-2.3 3.3M6.2 6.2C3.9 7.6 2.8 9.5 2.5 12c.7 2.1 4.2 7 9.5 7 1.1 0 2.1-.2 3-.6"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="2.7"/></svg>}</button></span></label>
        {error && <p className="alert error">{error}</p>}
        <button className="primary full auth-submit" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}<span aria-hidden="true">→</span></button>
      </form>
      <p className="switch-auth">{authMode === 'login' ? 'New to SR Keep?' : 'Already have an account?'} <button className="text-button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setPasswordVisible(false); setError(''); }}>{authMode === 'login' ? 'Create an account' : 'Sign in'}</button></p>
      <footer>SR Keep <span>•</span> Your space, thoughtfully kept</footer>
    </section>
  </main>;

  return <div className={`app-shell ${user.role === 'admin' ? 'admin-shell' : 'customer-shell'}`}>
    <aside className="sidebar">
      <a className="wordmark" href="#home" onClick={event => event.preventDefault()}><span className="brand-mark small">SR</span> SR <strong>Keep</strong></a>
      <div className="side-label">Workspace</div>
      <nav>{tabs.map(([id, title]) => <button key={id} className={`nav-item ${tab === id ? 'active' : ''}`} onClick={() => chooseTab(id)}><span className="nav-dot" />{title}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="user-chip"><div className="avatar">{user.name?.[0]?.toUpperCase()}</div><div className="user-meta"><strong>{user.name}</strong><span>{user.role}</span></div></div>
        <button className="nav-item signout" onClick={signOut}>↗ <span>Sign out</span></button>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div><p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1>{tabs.find(([id]) => id === tab)?.[1]}</h1></div><span className="topbar-avatar">{user.name?.[0]?.toUpperCase()}</span></header>
      {error && <p className="alert error dismissible">{error}<button onClick={() => setError('')}>×</button></p>}
      {notice && <p className="alert success dismissible">{notice}<button onClick={() => setNotice('')}>×</button></p>}

      {tab === 'notes' && <section className="content-grid">
        <form className="composer card" onSubmit={saveNote}>
          <div className="section-heading"><div><p className="eyebrow">{editingNote ? 'EDIT NOTE' : 'CAPTURE A THOUGHT'}</p><h2>{editingNote ? 'Make an update' : 'What’s on your mind?'}</h2></div><span className="pencil">✎</span></div>
          <input className="title-input" placeholder="Give this note a title" value={noteDraft.title} onChange={e => setNoteDraft({ ...noteDraft, title: e.target.value })} required maxLength="160" />
          <textarea placeholder="Start writing here…" value={noteDraft.content} onChange={e => setNoteDraft({ ...noteDraft, content: e.target.value })} rows="5" maxLength="20000" />
          <div className="composer-actions"><span className="muted small-text">Only you can see your notes</span><div>{editingNote && <button type="button" className="secondary" onClick={() => { setEditingNote(''); setNoteDraft({ title: '', content: '' }); }}>Cancel</button>}<button className="primary" disabled={busy}>{editingNote ? 'Save changes' : 'Save note'}</button></div></div>
        </form>
        <div className="notes-heading"><div><p className="eyebrow">YOUR COLLECTION</p><h2>Recent notes <span className="count-pill">{notes.pagination.total}</span></h2></div><span className="muted small-text">Private to your account</span></div>
        {notes.items.length === 0 ? <div className="empty card"><span>✧</span><h3>Your page is still blank.</h3><p>Save a thought above and it will be waiting here.</p></div> : <div className="note-list">{notes.items.map(note => <article className="note-card card" key={note._id}><div className="note-card-top"><span className="note-date">{new Date(note.createdAt).toLocaleDateString()}</span><div className="note-actions"><button aria-label="Edit note" onClick={() => { setEditingNote(note._id); setNoteDraft({ title: note.title, content: note.content }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button><button aria-label="Delete note" onClick={() => deleteNote(note._id)}>Delete</button></div></div><h3>{note.title}</h3><p>{note.content || <span className="muted">No extra details</span>}</p></article>)}</div>}
        <Pagination data={notes} onChange={loadNotes} />
      </section>}

      {tab === 'posts' && <section className="content-grid">
        <form className="composer card" onSubmit={createPost}><div className="section-heading"><div><p className="eyebrow">WRITE A POST</p><h2>Share something useful</h2></div><span className="pencil">↗</span></div><input className="title-input" placeholder="Post title" value={postDraft.title} onChange={e => setPostDraft({ ...postDraft, title: e.target.value })} required maxLength="160" /><textarea placeholder="This post will be visible to everyone." value={postDraft.content} onChange={e => setPostDraft({ ...postDraft, content: e.target.value })} rows="4" required maxLength="20000" /><div className="composer-actions"><span className="muted small-text">Public posts</span><button className="primary" disabled={busy}>Publish post</button></div></form>
        <div className="card lookup-card"><div><p className="eyebrow">PUBLIC POSTS</p><h2>Browse by author</h2></div><form className="lookup-form" onSubmit={e => { e.preventDefault(); loadPosts(postOwnerId, 1); }}><input value={postOwnerId} onChange={e => setPostOwnerId(e.target.value)} placeholder="Paste a user's ID" required /><button className="secondary">Find posts</button></form>{userPosts && <><p className="muted small-text">Posts by <strong>{userPosts.user.name}</strong></p>{userPosts.items.length ? userPosts.items.map(post => <article className="public-post" key={post._id}><span className="note-date">{new Date(post.createdAt).toLocaleDateString()}</span><h3>{post.title}</h3><p>{post.content}</p></article>) : <p className="muted">No posts on this page.</p>}<Pagination data={userPosts} onChange={page => loadPosts(postOwnerId, page)} /></>}</div>
      </section>}

      {tab === 'users' && <section className="content-grid">
        <form className="inline-create card" onSubmit={addUser}>
          <div><p className="eyebrow">ADMINISTRATOR</p><h2>Add a user</h2></div>
          <div className="inline-fields">
            <input placeholder="Full name" value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })} required />
            <input type="email" placeholder="Email" value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })} required />
            <input type="password" placeholder="Temporary password (8+ characters)" minLength="8" value={newUser.password} onChange={e => setNewUser({ ...newUser, password: e.target.value })} required />
            <input placeholder="Interests (comma separated)" value={newUser.interests} onChange={e => setNewUser({ ...newUser, interests: e.target.value })} />
            <button className="primary" disabled={busy}>Add user</button>
          </div>
        </form>
        <div className="card table-card">
          <div className="section-heading"><div><p className="eyebrow">ACCESS CONTROL</p><h2>All users <span className="count-pill">{users.pagination.total}</span></h2></div></div>
          <div className="table-wrap"><table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Actions</th></tr></thead>
            {users.items.map(person => <tbody key={person._id}>
              <tr>
                <td>{person.name}</td><td>{person.email}</td><td><span className={`role-tag ${person.role}`}>{person.role}</span></td>
                <td>{new Date(person.createdAt).toLocaleDateString()}</td>
                <td><div className="row-actions"><button onClick={() => startEditUser(person)}>Edit</button><button onClick={() => changeRole(person)}>{person.role === 'admin' ? 'Make user' : 'Make admin'}</button><button className="danger-text" disabled={person._id === user.id} onClick={() => removeUser(person._id)}>Remove</button></div></td>
              </tr>
              {editingUserId === person._id && <tr><td colSpan="5"><form className="user-edit-form" onSubmit={saveUserEdit}>
                <label>Full name<input value={userDraft.name} onChange={e => setUserDraft({ ...userDraft, name: e.target.value })} required maxLength="100" /></label>
                <label>Email<input type="email" value={userDraft.email} onChange={e => setUserDraft({ ...userDraft, email: e.target.value })} required maxLength="254" /></label>
                <label>Interests, comma separated<input value={userDraft.interests} onChange={e => setUserDraft({ ...userDraft, interests: e.target.value })} /></label>
                <label>New password (optional)<input type="password" placeholder="Leave blank to keep current password" value={userDraft.password} onChange={e => setUserDraft({ ...userDraft, password: e.target.value })} minLength="8" /></label>
                <div className="user-edit-actions"><button type="button" className="secondary" onClick={cancelUserEdit}>Cancel</button><button className="primary" disabled={busy}>Save user</button></div>
              </form></td></tr>}
            </tbody>)}
          </table></div>
          <Pagination data={users} onChange={loadUsers} />
        </div>
      </section>}

      {tab === 'admin-notes' && <section className="content-grid"><div className="notes-heading"><div><p className="eyebrow">ADMIN VIEW</p><h2>Notes across the workspace <span className="count-pill">{adminNotes.pagination.total}</span></h2></div></div>{adminNotes.items.map(note => <article className="note-card card" key={note._id}><div className="note-card-top"><span className="note-date">{note.userId?.name || 'Unknown user'} · {note.userId?.email || ''}</span><span className="note-date">{new Date(note.createdAt).toLocaleDateString()}</span></div><h3>{note.title}</h3><p>{note.content}</p></article>)}{adminNotes.items.length === 0 && <div className="empty card"><h3>No notes to show.</h3></div>}<Pagination data={adminNotes} onChange={loadAdminNotes} /></section>}

      {tab === 'interests' && <section className="content-grid"><div className="notes-heading"><div><p className="eyebrow">AGGREGATION PIPELINE</p><h2>People by interest</h2></div><span className="muted small-text">Grouped in MongoDB</span></div>{interests.items.map(group => <article className="interest-card card" key={group._id}><div><span className="interest-icon">✳</span><h3>{group._id}</h3></div><p>{group.users.join(', ')}</p><span className="muted small-text">{group.users.length} {group.users.length === 1 ? 'person' : 'people'}</span></article>)}{interests.items.length === 0 && <div className="empty card"><h3>No interests yet.</h3><p>Add interests to user profiles to see groups here.</p></div>}<Pagination data={interests} onChange={loadInterests} /></section>}
      <footer className="main-footer">SR Keep <span>•</span> A calmer corner of your workspace</footer>
    </main>
  </div>;
}

function Pagination({ data, onChange }) {
  const page = data?.pagination?.page || 1;
  const pages = Math.max(1, data?.pagination?.pages || 1);
  if (pages <= 1) return null;
  return <div className="pagination"><span>Page {page} of {pages}</span><div><button className="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><button className="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button></div></div>;
}
