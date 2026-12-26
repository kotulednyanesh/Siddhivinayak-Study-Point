import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight,
  Clock3, GraduationCap, Instagram, MapPin, Menu, MessageCircle, Phone,
  ShieldCheck, Sparkles, UserRound, Users, X, LogIn, LogOut, Camera, IndianRupee
} from 'lucide-react'
import { isConfigured, supabase, uploadPublicImage } from './lib/supabase'

const place = 'In front of Rajkamal Construction, Palvan Road, Beed'
const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Siddhivinayk Study Point, Palvan Road, Beed')
const fallbackPhotos = [
  { title: 'A space to focus', image: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1500&q=85', note: 'Quiet corners. Clear goals.' },
  { title: 'Make every hour count', image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1500&q=85', note: 'A calm place for serious preparation.' },
  { title: 'Your next chapter starts here', image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1500&q=85', note: 'Come study at your own pace.' }
]
const demoEvents = [
  { title: 'New study slots', detail: 'Ask us about current seat availability.', tag: 'ADMISSIONS' },
  { title: 'Exam season focus', detail: 'Build a steady routine and stay on track.', tag: 'STUDY SMART' },
  { title: 'Bring a study partner', detail: 'Ask the owner about current referral offers.', tag: 'COMMUNITY' }
]
const demoReviews = [
  { name: 'Aarohi P.', quote: 'A peaceful place where I can sit down and finish what I planned.', tag: 'Reserved seat', avatar: 'https://i.pravatar.cc/100?img=47' },
  { name: 'Rohit S.', quote: 'The quiet environment really helps me stay consistent with my preparation.', tag: 'Non-reserved seat', avatar: 'https://i.pravatar.cc/100?img=12' },
  { name: 'Sneha K.', quote: 'Simple, comfortable and focused. Exactly what I needed for study hours.', tag: 'Reserved seat', avatar: 'https://i.pravatar.cc/100?img=44' }
]
const money = value => `₹${Number(value || 0).toLocaleString('en-IN')}`

function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [fees, setFees] = useState([])
  const [photos, setPhotos] = useState([])
  const [events, setEvents] = useState([])
  const [reviews, setReviews] = useState([])
  const [slide, setSlide] = useState(0)
  const [reviewSlide, setReviewSlide] = useState(0)
  const [eventSlide, setEventSlide] = useState(0)
  const [modal, setModal] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState('')
  const [feeForm, setFeeForm] = useState({ seat_type: 'Reserved', amount: '', billing_period: 'Monthly' })
  const [studentForm, setStudentForm] = useState({ name: '', email: '', password: '', phone: '', seat_type: 'Reserved', valid_from: '', valid_until: '' })

  const gallery = photos.length ? photos : fallbackPhotos
  const offers = events.length ? events : demoEvents
  const testimonials = reviews.length ? reviews : demoReviews
  const isAdmin = profile?.role === 'admin' || profile?.role === 'owner'

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (data.session) loadProfile(data.session.user.id) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next?.user) loadProfile(next.user.id)
      else setProfile(null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!supabase) return
    loadPublicData()
    const channel = supabase.channel('public-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fees' }, loadFees)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gallery' }, loadGallery)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'feedback' }, loadFeedback)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, loadEvents)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      setSlide(v => (v + 1) % gallery.length)
      setReviewSlide(v => (v + 1) % testimonials.length)
      setEventSlide(v => (v + 1) % offers.length)
    }, 5500)
    return () => clearInterval(timer)
  }, [gallery.length, testimonials.length, offers.length])

  async function loadPublicData() { await Promise.all([loadFees(), loadGallery(), loadFeedback(), loadEvents()]) }
  async function loadProfile(id) {
    const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
    setProfile(data)
  }
  async function loadFees() {
    const { data } = await supabase.from('fees').select('*').eq('active', true).order('seat_type')
    if (data) setFees(data)
  }
  async function loadGallery() {
    const { data } = await supabase.from('gallery').select('*').eq('active', true).order('created_at', { ascending: false })
    if (data) setPhotos(data.map(p => ({ ...p, image: p.image_url, title: p.title || 'Study space', note: p.caption || '' })))
  }
  async function loadFeedback() {
    const { data } = await supabase.from('feedback').select('id, quote, seat_type, created_at, profiles(name, avatar_url)').eq('approved', true).order('created_at', { ascending: false }).limit(12)
    if (data) setReviews(data.map(r => ({ name: r.profiles?.name || 'Student', quote: r.quote, tag: r.seat_type + ' seat', avatar: r.profiles?.avatar_url || '' })))
  }
  async function loadEvents() {
    const { data } = await supabase.from('events').select('*').eq('active', true).order('created_at', { ascending: false }).limit(8)
    if (data) setEvents(data.map(e => ({ title: e.title, detail: e.description, tag: e.tag || 'UPDATE' })))
  }
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setNotice('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false); if (error) setNotice(error.message); else { setModal(''); setPassword(''); setNotice('') }
  }
  async function signOut() { await supabase.auth.signOut(); setSession(null); setProfile(null); setModal('') }
  async function addStudent(e) {
    e.preventDefault(); setBusy(true); setNotice('')
    try {
      const { data: { session: current } } = await supabase.auth.getSession()
      const { data, error } = await supabase.functions.invoke('create-student', {
        body: { ...studentForm },
        headers: { Authorization: `Bearer ${current.access_token}` }
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      setStudentForm({ name: '', email: '', password: '', phone: '', seat_type: 'Reserved', valid_from: '', valid_until: '' })
      setNotice('Student account created successfully.')
    } catch (err) { setNotice(err.message || 'Could not create student.') }
    finally { setBusy(false) }
  }
  async function saveFee(e) {
    e.preventDefault(); setBusy(true); setNotice('')
    const { error } = await supabase.from('fees').upsert({ ...feeForm, amount: Number(feeForm.amount), active: true }, { onConflict: 'seat_type,billing_period' })
    setBusy(false); setNotice(error ? error.message : 'Fee updated.')
    if (!error) { setFeeForm({ ...feeForm, amount: '' }); loadFees() }
  }
  async function updateSeat(studentId, seatType, validUntil) {
    const { error } = await supabase.from('profiles').update({ seat_type: seatType, valid_until: validUntil }).eq('id', studentId)
    setNotice(error ? error.message : 'Student seat details updated.')
  }
  async function uploadImage(e, kind) {
    const file = e.target.files?.[0]; if (!file || !session) return
    setBusy(true); setNotice('')
    try {
      const ext = file.name.split('.').pop().toLowerCase()
      const path = `${session.user.id}/${Date.now()}.${ext}`
      const url = await uploadPublicImage(kind === 'avatar' ? 'student-photos' : 'study-room-photos', file, path)
      if (kind === 'avatar') {
        const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', session.user.id)
        if (error) throw error
        await loadProfile(session.user.id)
      } else {
        const { error } = await supabase.from('gallery').insert({ title: file.name.replace(/\.[^.]+$/, ''), image_url: url, uploaded_by: session.user.id, active: true })
        if (error) throw error
        await loadGallery()
      }
      setNotice('Photo uploaded.')
    } catch (err) { setNotice(err.message) } finally { setBusy(false); e.target.value = '' }
  }
  async function submitFeedback(e) {
    e.preventDefault(); setBusy(true); setNotice('')
    const { error } = await supabase.from('feedback').insert({ student_id: session.user.id, quote: feedback.trim(), seat_type: profile?.seat_type || 'Non-reserved' })
    setBusy(false); setNotice(error ? error.message : 'Thanks! Your feedback is sent for approval.')
    if (!error) setFeedback('')
  }
  async function loadStudents() {
    const { data, error } = await supabase.from('profiles').select('id,name,email,phone,seat_type,valid_from,valid_until,avatar_url').eq('role', 'student').order('name')
    if (error) setNotice(error.message)
    return data || []
  }

  return <div className="app-shell">
    <div className="announcement"><Sparkles size={14} /> A little more focus. A little closer to your goals. <span>·</span> Siddhivinayk Study Point, Beed</div>
    <header className="site-header">
      <a className="brand" href="#home"><span className="brand-mark">S</span><span>Siddhivinayk <small>STUDY POINT · BEED</small></span></a>
      <nav className={mobileMenu ? 'nav-links open' : 'nav-links'}>
        <a href="#space" onClick={() => setMobileMenu(false)}>Our space</a><a href="#seats" onClick={() => setMobileMenu(false)}>Seats & fees</a><a href="#voices" onClick={() => setMobileMenu(false)}>Student voices</a><a href="#visit" onClick={() => setMobileMenu(false)}>Find us</a>
        <button className="nav-login" onClick={() => { setModal('login'); setMobileMenu(false) }}><LogIn size={16} /> {session ? 'My portal' : 'Login'}</button>
      </nav>
      <button className="icon-button mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle navigation">{mobileMenu ? <X /> : <Menu />}</button>
    </header>

    <main>
      <section className="hero section-wrap" id="home">
        <div className="hero-copy reveal">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR STUDY SPACE IN BEED</div>
          <h1>Good things happen<br />when you <em>focus.</em></h1>
          <p className="hero-lead">A quiet, comfortable place to put your plans into practice. Settle in, find your rhythm, and make your study hours count.</p>
          <div className="hero-actions"><a className="button button-dark" href="#seats">Explore seats <ArrowUpRight size={17} /></a><a className="text-link" href="#visit">Come say hello <ChevronRight size={16} /></a></div>
          <div className="hero-proof"><div className="avatar-stack"><i>✓</i><i>✦</i><i>◎</i></div><span>A focused space for your next step.</span></div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo" style={{ backgroundImage: `url("${gallery[slide]?.image || fallbackPhotos[0].image}")` }} key={slide}>
            <div className="photo-caption"><span>{gallery[slide]?.title}</span><small>{gallery[slide]?.note}</small></div>
          </div>
          <div className="photo-controls"><span>0{slide + 1} <i>/ 0{gallery.length}</i></span><button onClick={() => setSlide((slide + gallery.length - 1) % gallery.length)} aria-label="Previous photo"><ChevronLeft /></button><button onClick={() => setSlide((slide + 1) % gallery.length)} aria-label="Next photo"><ChevronRight /></button></div>
          <div className="floating-note"><span className="note-icon"><BookOpen size={18} /></span><span><b>Your desk. Your goals.</b><small>Make today count.</small></span></div>
        </div>
      </section>

      <section className="ticker-wrap"><div className="ticker-label"><Sparkles size={15} /> AT THE STUDY POINT</div><div className="ticker-content"><button onClick={() => setEventSlide((eventSlide + offers.length - 1) % offers.length)} aria-label="Previous update"><ChevronLeft size={17} /></button><div className="ticker-item" key={eventSlide}><b>{offers[eventSlide]?.tag || 'UPDATE'}</b><span>{offers[eventSlide]?.title}</span><small>{offers[eventSlide]?.detail}</small></div><button onClick={() => setEventSlide((eventSlide + 1) % offers.length)} aria-label="Next update"><ChevronRight size={17} /></button></div><div className="ticker-count">0{eventSlide + 1} / 0{offers.length}</div></section>

      <section className="intro section-wrap" id="space"><div className="section-kicker">A PLACE THAT GETS IT</div><div className="intro-grid"><h2>Less distraction.<br /><em>More direction.</em></h2><div><p>Some goals need a little quiet. Siddhivinayk Study Point is a welcoming study space on Palvan Road, made for students who want to show up, stay focused and do their best work.</p><a className="under-link" href="#visit">Get to know the place <ArrowUpRight size={16} /></a></div></div></section>

      <section className="seats-section" id="seats"><div className="section-wrap"><div className="section-heading"><div><div className="section-kicker">FIND YOUR KIND OF FOCUS</div><h2>A seat that suits<br /><em>your routine.</em></h2></div><p>Choose the setup that works for you. For current availability and details, get in touch with us.</p></div>
        <div className="seat-grid">{['Reserved', 'Non-Reserved'].map((type, i) => { const fee = fees.find(f => f.seat_type === type); return <article className={`seat-card ${i === 0 ? 'featured' : ''}`} key={type}><div className="seat-top"><span className="seat-number">0{i + 1}</span><span className="seat-icon">{i === 0 ? <ShieldCheck size={21} /> : <Users size={21} />}</span></div><h3>{type} Seat</h3><p>{i === 0 ? 'Your regular spot, ready when you are.' : 'A flexible spot for your study sessions.'}</p><div className="fee-display">{fee ? <><strong>{money(fee.amount)}</strong><span>/ {fee.billing_period}</span></> : <><strong>Ask us</strong><span>for current fees</span></>}</div><div className="seat-foot"><span>{i === 0 ? 'A dedicated seat' : 'Flexible seating'}</span><a href="#visit" aria-label={`Ask about ${type} seat`}><ArrowUpRight size={18} /></a></div></article> })}</div>
        <p className="fee-note"><IndianRupee size={14} /> Fees are updated by the owner. Contact us to confirm the latest rates and seat availability.</p>
      </div></section>

      <section className="voices-section section-wrap" id="voices"><div className="voices-head"><div><div className="section-kicker">A FEW WORDS FROM STUDENTS</div><h2>Small steps.<br /><em>Real progress.</em></h2></div><div className="carousel-arrows"><button onClick={() => setReviewSlide((reviewSlide + testimonials.length - 1) % testimonials.length)} aria-label="Previous review"><ChevronLeft /></button><button onClick={() => setReviewSlide((reviewSlide + 1) % testimonials.length)} aria-label="Next review"><ChevronRight /></button></div></div>
        <div className="review-card" key={reviewSlide}><div className="quote-mark">“</div><p className="review-quote">{testimonials[reviewSlide]?.quote}</p><div className="review-person">{testimonials[reviewSlide]?.avatar ? <img src={testimonials[reviewSlide].avatar} alt="Student" /> : <div className="avatar-placeholder"><UserRound /></div>}<div><b>{testimonials[reviewSlide]?.name}</b><small>{testimonials[reviewSlide]?.tag}</small></div><span className="review-index">0{reviewSlide + 1} / 0{testimonials.length}</span></div></div>
        <div className="review-dots">{testimonials.map((_, i) => <button key={i} onClick={() => setReviewSlide(i)} className={i === reviewSlide ? 'active' : ''} aria-label={`Show review ${i + 1}`} />)}</div>
      </section>

      <section className="visit-section" id="visit"><div className="section-wrap visit-grid"><div><div className="section-kicker">YOU'LL FIND US HERE</div><h2>Ready for a<br /><em>fresh start?</em></h2><p>Drop by and see the space. We'd be happy to help you find a seat that fits your study routine.</p><div className="address-line"><MapPin /><span>{place}</span></div><div className="visit-actions"><a className="button button-dark" href={mapUrl} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={17} /></a><a className="text-link" href="tel:+91">Call the study point <Phone size={15} /></a></div></div><a className="map-card" href={mapUrl} target="_blank" rel="noreferrer"><div className="map-art"><div className="map-road road-one" /><div className="map-road road-two" /><div className="map-road road-three" /><div className="map-pin"><MapPin size={22} fill="currentColor" /></div><div className="map-label">Siddhivinayk Study Point</div><span className="map-open">OPEN IN MAPS <ArrowUpRight size={14} /></span></div></a></div></section>
    </main>

    <footer className="footer"><a className="brand" href="#home"><span className="brand-mark">S</span><span>Siddhivinayk <small>STUDY POINT · BEED</small></span></a><span>Made for focus, built for progress.</span><button onClick={() => setModal('login')}>Student / Admin login <ArrowUpRight size={14} /></button><small>© {new Date().getFullYear()} Siddhivinayk Study Point</small></footer>

    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}><X size={15} /></button></div>}
    {modal && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setModal('') }}><div className="modal-panel"><button className="modal-close" onClick={() => setModal('')}><X /></button>
      {!session && modal === 'login' && <><div className="modal-icon"><LogIn /></div><div className="section-kicker">WELCOME BACK</div><h2>Your study<br /><em>portal.</em></h2><p className="modal-help">Sign in with the details shared by the study point admin.</p><form onSubmit={signIn} className="form-stack"><label>Email address<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label><label>Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" /></label><button className="button button-dark full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowUpRight size={17} /></button></form></>}
      {session && <><div className="portal-head"><div className="modal-icon"><GraduationCap /></div><div><div className="section-kicker">{isAdmin ? 'OWNER / ADMIN' : 'STUDENT'} PORTAL</div><h2>Hello, <em>{profile?.name?.split(' ')[0] || 'there'}.</em></h2></div></div>
        <div className="portal-content">
          <div className="profile-card">{profile?.avatar_url ? <img src={profile.avatar_url} alt="Your profile" /> : <div className="avatar-placeholder"><UserRound /></div>}<div><b>{profile?.name || session.user.email}</b><small>{profile?.email || session.user.email}</small><label className="upload-link"><Camera size={14} /> Change photo<input type="file" accept="image/*" onChange={e => uploadImage(e, 'avatar')} /></label></div></div>
          {!isAdmin && <div className="student-details"><div><small>YOUR SEAT</small><b>{profile?.seat_type || 'Not assigned'}</b></div><div><small>VALID UNTIL</small><b>{profile?.valid_until ? new Date(profile.valid_until + 'T00:00:00').toLocaleDateString('en-IN') : 'To be confirmed'}</b></div><div><small>STATUS</small><b className={profile?.valid_until && profile.valid_until < new Date().toISOString().slice(0, 10) ? 'expired' : 'valid'}>{profile?.valid_until && profile.valid_until < new Date().toISOString().slice(0, 10) ? 'Expired' : 'Active / Confirm'}</b></div></div>}
          {isAdmin && <AdminPanel busy={busy} notice={notice} studentForm={studentForm} setStudentForm={setStudentForm} addStudent={addStudent} feeForm={feeForm} setFeeForm={setFeeForm} saveFee={saveFee} uploadImage={uploadImage} updateSeat={updateSeat} loadStudents={loadStudents} supabase={supabase} setNotice={setNotice} fees={fees} />}
          {!isAdmin && <form className="form-stack feedback-form" onSubmit={submitFeedback}><label>Share a few words about your experience<textarea required maxLength={300} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="What helps you study here?" /></label><button className="button button-dark full" disabled={busy}>Send feedback for review <ArrowUpRight size={16} /></button></form>}
        </div><button className="logout-button" onClick={signOut}><LogOut size={15} /> Sign out</button>
      </>}
      {!isConfigured && <p className="setup-warning">Supabase isn't connected yet. Add your project URL and anon key in the .env file, then restart the app.</p>}
    </div></div>}
    {!isConfigured && <div className="config-ribbon">Preview mode · Connect Supabase to enable live accounts, fees and uploads</div>}
  </div>
}

function AdminPanel({ busy, studentForm, setStudentForm, addStudent, feeForm, setFeeForm, saveFee, uploadImage, updateSeat, loadStudents, supabase, setNotice, fees }) {
  const [students, setStudents] = useState([])
  const [pending, setPending] = useState([])
  const [tab, setTab] = useState('students')
  useEffect(() => { refresh(); }, [])
  async function refresh() {
    const { data, error } = await supabase.from('profiles').select('id,name,email,phone,seat_type,valid_from,valid_until').eq('role', 'student').order('name')
    if (error) setNotice(error.message); else setStudents(data || [])
    const { data: fb } = await supabase.from('feedback').select('id,quote,seat_type,profiles(name)').eq('approved', false).order('created_at', { ascending: false })
    setPending(fb || [])
  }
  async function moderate(id, approved) {
    const { error } = await supabase.from('feedback').update({ approved }).eq('id', id)
    setNotice(error ? error.message : (approved ? 'Feedback approved.' : 'Feedback removed.')); refresh()
  }
  async function removePhoto(id) {
    const { error } = await supabase.from('gallery').update({ active: false }).eq('id', id)
    setNotice(error ? error.message : 'Photo hidden from gallery.')
  }
  return <div className="admin-area">
    <div className="admin-tabs"><button className={tab === 'students' ? 'selected' : ''} onClick={() => setTab('students')}>Students</button><button className={tab === 'fees' ? 'selected' : ''} onClick={() => setTab('fees')}>Fees</button><button className={tab === 'photos' ? 'selected' : ''} onClick={() => setTab('photos')}>Photos</button><button className={tab === 'feedback' ? 'selected' : ''} onClick={() => setTab('feedback')}>Feedback {pending.length > 0 && <i>{pending.length}</i>}</button></div>
    {tab === 'students' && <><h3>Create a student account</h3><form className="admin-form" onSubmit={addStudent}>
      <input required placeholder="Student full name" value={studentForm.name} onChange={e => setStudentForm({ ...studentForm, name: e.target.value })} />
      <input required type="email" placeholder="Student email" value={studentForm.email} onChange={e => setStudentForm({ ...studentForm, email: e.target.value })} />
      <input required minLength="8" type="password" placeholder="Temporary password (8+ chars)" value={studentForm.password} onChange={e => setStudentForm({ ...studentForm, password: e.target.value })} />
      <input placeholder="Phone number" value={studentForm.phone} onChange={e => setStudentForm({ ...studentForm, phone: e.target.value })} />
      <select value={studentForm.seat_type} onChange={e => setStudentForm({ ...studentForm, seat_type: e.target.value })}><option>Reserved</option><option>Non-Reserved</option></select>
      <label>Valid from<input type="date" value={studentForm.valid_from} onChange={e => setStudentForm({ ...studentForm, valid_from: e.target.value })} /></label>
      <label>Valid until<input type="date" value={studentForm.valid_until} onChange={e => setStudentForm({ ...studentForm, valid_until: e.target.value })} /></label>
      <button className="button button-dark" disabled={busy}>Create account <ArrowUpRight size={15} /></button>
    </form><h3 className="admin-subhead">Current students <button className="mini-link" onClick={refresh}>Refresh</button></h3><div className="student-list">{students.map(s => <div className="student-row" key={s.id}><div><b>{s.name}</b><small>{s.email} · {s.seat_type || 'No seat'}</small></div><button className="mini-link" onClick={() => { const seat = prompt('Seat type: Reserved or Non-Reserved', s.seat_type || 'Reserved'); if (!seat) return; const valid = prompt('Validity end date (YYYY-MM-DD)', s.valid_until || ''); updateSeat(s.id, seat, valid || null).then(refresh) }}>Edit seat</button></div>)}</div></>}
    {tab === 'fees' && <><h3>Update seat fees</h3><p className="admin-hint">Changes appear on the public page as soon as they are saved.</p><form className="form-stack" onSubmit={saveFee}><label>Seat type<select value={feeForm.seat_type} onChange={e => setFeeForm({ ...feeForm, seat_type: e.target.value })}><option>Reserved</option><option>Non-Reserved</option></select></label><label>Amount (₹)<input type="number" min="0" required value={feeForm.amount} onChange={e => setFeeForm({ ...feeForm, amount: e.target.value })} placeholder="e.g. 1000" /></label><label>Billing period<select value={feeForm.billing_period} onChange={e => setFeeForm({ ...feeForm, billing_period: e.target.value })}><option>Monthly</option><option>Weekly</option><option>Daily</option><option>Quarterly</option></select></label><button className="button button-dark" disabled={busy}>Save fee <Check size={16} /></button></form><div className="fee-admin-list">{fees.map(f => <div key={f.id}><b>{f.seat_type}</b><span>{money(f.amount)} / {f.billing_period}</span></div>)}</div></>}
    {tab === 'photos' && <><h3>Study room gallery</h3><p className="admin-hint">Upload an image to add it to the landing page slider. JPG, PNG or WebP, max 5 MB.</p><label className="upload-drop"><Camera /><b>Choose a study room photo</b><span>Click to upload an image</span><input type="file" accept="image/*" onChange={e => uploadImage(e, 'gallery')} /></label></>}
    {tab === 'feedback' && <><h3>Feedback waiting for approval</h3>{pending.length === 0 ? <p className="admin-hint">You're all caught up.</p> : pending.map(f => <div className="pending-review" key={f.id}><b>{f.profiles?.name || 'Student'}</b><p>“{f.quote}”</p><small>{f.seat_type} seat</small><div><button className="approve-btn" onClick={() => moderate(f.id, true)}>Approve</button><button className="mini-link" onClick={() => moderate(f.id, false)}>Remove</button></div></div>)}</>}
  </div>
}

export default App
