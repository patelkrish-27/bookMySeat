import { useState, useEffect } from 'react';
import { Page, Movie } from './types';
import { DEMO_MOVIES, PLACEHOLDER_POSTER, PLACEHOLDER_BACKDROP } from './data/mockData';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Nav } from './components/Nav';
import { HomePage } from './pages/HomePage';
import { ListingPage } from './pages/ListingPage';
import { DetailsPage } from './pages/DetailsPage';
import { SeatsPage } from './pages/SeatsPage';
import { FoodPage } from './pages/FoodPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { ProfilePage } from './pages/ProfilePage';
import { HistoryPage } from './pages/HistoryPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';

// ─── Root App ─────────────────────────────────────────────────────────────────
const MOVIES_API_URL = `${import.meta.env.VITE_API_BASE_URL}/api/v1/search/movies`

// Auth pages render full-screen without the main Nav
const AUTH_PAGES: Page[] = ['login', 'signup', 'verify-email']

function AppInner() {
  const [page, setPage] = useState<Page>('home')
  const [returnPage, setReturnPage] = useState<Page>('home')
  const [detailsReturnPage, setDetailsReturnPage] = useState<Page>('home')
  const [postLoginPage, setPostLoginPage] = useState<Page | null>(null)
  const [ticketFromHistory, setTicketFromHistory] = useState(false)
  const [moviesList, setMoviesList] = useState<Movie[]>([])
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null)
  const [selectedShowId, setSelectedShowId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [moviesError, setMoviesError] = useState<string | null>(null)
  const [moviesLoading, setMoviesLoading] = useState(true)
  // Email shared between SignupPage/LoginPage → VerifyEmailPage
  const [pendingEmail, setPendingEmail] = useState('')

  // ── Booking state threaded through seats → checkout → confirmation ──────────
  // bookingId: the PENDING booking created by POST /tentative
  // expiresAt: ISO-8601 string (now + 8 min) driving the checkout countdown timer
  // confirmedBookingId: the CONFIRMED bookingId passed to ConfirmationPage
  const [bookingId, setBookingId] = useState<string | null>(null)
  const [expiresAt, setExpiresAt] = useState<string | null>(null)
  const [confirmedBookingId, setConfirmedBookingId] = useState<string | null>(null)

  const { isLoggedIn } = useAuth()

  const PROTECTED_PAGES: Page[] = ['seats', 'food', 'checkout', 'confirmation', 'profile', 'history', 'admin']

  useEffect(() => {
    let cancelled = false

    setMoviesLoading(true)
    fetch(MOVIES_API_URL)
      .then(res => {
        if (!res.ok) throw new Error(`Request failed with status ${res.status}`)
        return res.json()
      })
      .then((data: any) => {
        if (cancelled) return
        const rows: any[] = Array.isArray(data) ? data : (data?.movies ?? data?.content ?? [])
        if (!Array.isArray(rows) || rows.length === 0) {
          setMoviesError('The movies API returned no data.')
          return
        }
        const backendMovies: Movie[] = rows.map((d) => ({
          id: d.id,
          title: d.title,
          synopsis: d.description ?? '',
          duration: d.durationMins != null ? `${d.durationMins} min` : '',
          language: d.language ?? '',
          releaseDate: d.releaseDate ?? '',
          poster: d.posterUrl || PLACEHOLDER_POSTER,
          backdrop: d.backdropUrl || PLACEHOLDER_BACKDROP,
          price: d.price ?? 0,
          featured: false,
        }))
        setMoviesList(backendMovies)
        setSelectedMovie(backendMovies[0])
        setMoviesError(null)
      })
      .catch(err => {
        if (cancelled) return
        console.error('Failed to fetch movies:', err)
        setMoviesError(
          err instanceof TypeError
            ? `Could not reach ${MOVIES_API_URL}. Is the backend running and CORS enabled?`
            : err.message
        )
      })
      .finally(() => { if (!cancelled) setMoviesLoading(false) })

    return () => { cancelled = true }
  }, [])

  const visibleMovies = searchQuery
    ? moviesList.filter(m => m.title.toLowerCase().includes(searchQuery.toLowerCase()))
    : moviesList

  const commitPage = (next: Page, pushHistory = true) => {
    setPage(next)
    if (pushHistory && typeof window !== 'undefined') {
      window.history.pushState({ page: next }, '', `#${next}`)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.history.replaceState({ page: 'home' }, '', '#home')
    const onPopState = (e: PopStateEvent) => {
      const target = (e.state?.page as Page | undefined) ?? 'home'
      if (PROTECTED_PAGES.includes(target) && !isLoggedIn) {
        setPage('login')
        return
      }
      if (target === 'checkout' && (!bookingId || !expiresAt)) {
        setPage(selectedShowId ? 'seats' : 'home')
        return
      }
      if (target === 'seats' && (!selectedMovie || !selectedShowId)) {
        setPage(selectedMovie ? 'details' : 'home')
        return
      }
      if (target === 'details' && !selectedMovie) {
        setPage('home')
        return
      }
      if (target === 'confirmation' && !confirmedBookingId) {
        setPage('home')
        return
      }
      setPage(target)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [isLoggedIn, bookingId, expiresAt, selectedMovie, selectedShowId, confirmedBookingId])

  const navigate = (p: Page) => {
    if (!AUTH_PAGES.includes(page) && !(PROTECTED_PAGES.includes(page) && !isLoggedIn)) {
      setReturnPage(page)
    }
    if (PROTECTED_PAGES.includes(p) && !isLoggedIn) {
      setPostLoginPage(p)
      commitPage('login')
      return
    }
    if (p !== 'login' && p !== 'signup' && p !== 'verify-email') {
      setPostLoginPage(null)
    }
    commitPage(p)
  }

  const selectAndGo = (m: Movie) => {
    if (page === 'home' || page === 'listing') {
      setDetailsReturnPage(page)
    }
    setSelectedMovie(m)
    navigate('details')
  }

  // Called by SeatsPage when /tentative succeeds
  const onTentativeBooked = (bId: string, expAt: string) => {
    setBookingId(bId)
    setExpiresAt(expAt)
    navigate('checkout')
  }

  // Called by CheckoutPage when payment is CONFIRMED
  const onPaymentConfirmed = (bId: string) => {
    setTicketFromHistory(false)
    setConfirmedBookingId(bId)
    navigate('confirmation')
  }

  const onViewBooking = (bId: string) => {
    setTicketFromHistory(true)
    setConfirmedBookingId(bId)
    navigate('confirmation')
  }

  const handleAuthSuccess = () => {
    const target = postLoginPage ?? 'home'
    setPostLoginPage(null)
    commitPage(target)
  }

  const goBackFromAuth = () => {
    setPostLoginPage(null)
    const target = PROTECTED_PAGES.includes(returnPage) && !isLoggedIn ? 'home' : returnPage
    navigate(target)
  }

  // ── Auth pages: full-screen, no Nav ──────────────────────────────────────────
  if (page === 'login') {
    return <LoginPage setPage={navigate} onPendingEmail={setPendingEmail} onBack={goBackFromAuth} onSuccess={handleAuthSuccess} />
  }
  if (page === 'signup') {
    return <SignupPage setPage={navigate} onPendingEmail={setPendingEmail} onBack={goBackFromAuth} />
  }
  if (page === 'verify-email') {
    return <VerifyEmailPage setPage={navigate} pendingEmail={pendingEmail} onBack={goBackFromAuth} onSuccess={handleAuthSuccess} />
  }

  // ── Protected pages guard: redirect to login if logged out ─────────────────
  if (PROTECTED_PAGES.includes(page) && !isLoggedIn) {
    return <LoginPage setPage={navigate} onPendingEmail={setPendingEmail} onBack={goBackFromAuth} onSuccess={handleAuthSuccess} />
  }

  // ── Main app (with Nav) ───────────────────────────────────────────────────────
  return (
    <div style={{ background: '#07070f', minHeight: '100vh' }} className="relative overflow-x-hidden">
      {/* Aurora animated gradient background for glassmorphism */}
      <div className="aurora-bg" />
      {/* Decorative floating glass orbs */}
      <div className="glass-orb glass-orb-gold" style={{ width: 500, height: 500, top: '10%', left: '-5%' }} />
      <div className="glass-orb glass-orb-blue" style={{ width: 400, height: 400, top: '50%', right: '-8%', animationDelay: '-5s' }} />
      <div className="glass-orb glass-orb-crimson" style={{ width: 350, height: 350, bottom: '10%', left: '30%', animationDelay: '-10s' }} />

      <div className="relative" style={{ zIndex: 1 }}>
      <Nav page={page} setPage={navigate} searchQuery={searchQuery} onSearch={setSearchQuery} />

      {moviesError && (
        <div className="fixed top-16 left-0 right-0 z-40 px-6 py-2 text-center text-sm"
          style={{ background: 'rgba(230,57,70,0.15)', color: '#ff8f97', borderBottom: '1px solid rgba(230,57,70,0.3)' }}>
          Couldn't load movies: {moviesError}
        </div>
      )}

      {(() => {
        if (page === 'listing') {
          return (
            <ListingPage
              movies={visibleMovies}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery('')}
              setPage={navigate}
              setSelected={selectAndGo}
            />
          )
        }
        if (page === 'details' && selectedMovie) {
          return (
            <DetailsPage
              movie={selectedMovie}
              setPage={navigate}
              onBack={() => navigate(detailsReturnPage)}
              setSelectedShowId={setSelectedShowId}
            />
          )
        }
        if (page === 'seats' && selectedMovie && selectedShowId) {
          return (
            <SeatsPage
              movie={selectedMovie}
              setPage={navigate}
              showId={selectedShowId}
              onTentativeBooked={onTentativeBooked}
            />
          )
        }
        if (page === 'food' && selectedMovie) {
          return <FoodPage movie={selectedMovie} setPage={navigate} />
        }
        if (page === 'checkout' && selectedMovie && bookingId && expiresAt) {
          return (
            <CheckoutPage
              movie={selectedMovie}
              setPage={navigate}
              bookingId={bookingId}
              expiresAt={expiresAt}
              onPaymentConfirmed={onPaymentConfirmed}
            />
          )
        }
        if (page === 'confirmation' && confirmedBookingId) {
          return (
            <ConfirmationPage
              bookingId={confirmedBookingId}
              fromHistory={ticketFromHistory}
              setPage={navigate}
            />
          )
        }
        if (page === 'profile') {
          return <ProfilePage setPage={navigate} onViewBooking={onViewBooking} />
        }
        if (page === 'history') {
          return <HistoryPage setPage={navigate} onViewBooking={onViewBooking} />
        }
        if (page === 'admin') {
          return <AdminDashboard setPage={navigate} />
        }
        return (
          <HomePage
            movies={visibleMovies}
            loading={moviesLoading}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery('')}
            setPage={navigate}
            setSelected={selectAndGo}
          />
        )
      })()}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  )
}
